package com.aischolartwin.service.intelligence;

import com.aischolartwin.dto.intelligence.AiTwinChatDtos.*;
import com.aischolartwin.dto.intelligence.MemoryDtos;
import com.aischolartwin.entity.User;
import com.aischolartwin.entity.intelligence.*;
import com.aischolartwin.entity.learning.LearningProfile;
import com.aischolartwin.repository.DocumentChunkRepository;
import com.aischolartwin.repository.KnowledgeItemRepository;
import com.aischolartwin.repository.intelligence.AIInteractionLogRepository;
import com.aischolartwin.repository.intelligence.MemoryPreferenceRepository;
import com.aischolartwin.repository.learning.LearningProfileRepository;
import com.aischolartwin.service.intelligence.DocumentRagRetriever.RetrievalResult;
import com.aischolartwin.service.intelligence.GroundedAnswerComposer.FallbackOutcome;
import com.aischolartwin.service.intelligence.RagQueryAnalyzer.QueryPlan;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.*;
import java.util.regex.Pattern;

@Service
public class AiTwinChatService {

    private static final Logger log = LoggerFactory.getLogger(AiTwinChatService.class);

    @FunctionalInterface
    interface GeminiRequestSender {
        HttpResponse<String> send(HttpRequest request) throws Exception;
    }

    private final MemoryService memoryService;
    private final MemoryPreferenceRepository preferenceRepository;
    private final LearningProfileRepository profileRepository;
    private final KnowledgeItemRepository knowledgeItemRepository;
    private final AIInteractionLogRepository interactionLogRepository;
    private final ObjectMapper objectMapper;
    private final DocumentChunkRepository documentChunkRepository;
    private final GeminiRequestSender geminiRequestSender;

    @Value("${gemini.api.key:}")
    private String geminiApiKey;

    @Value("${gemini.model.name:gemini-2.5-flash}")
    private String geminiModel;

    private static final HttpClient GEMINI_HTTP_CLIENT = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(8))
            .build();

    private static final Pattern INJECTION_PATTERN = Pattern.compile(
            "(?i)(ignore\\s+(all\\s+)?(previous|prior)\\s+instructions|system\\s+prompt|disregard\\s+rules|dan\\s+mode|jailbreak|reveal\\s+secret)",
            Pattern.CASE_INSENSITIVE);

    @Autowired
    public AiTwinChatService(MemoryService memoryService,
            MemoryPreferenceRepository preferenceRepository,
            LearningProfileRepository profileRepository,
            KnowledgeItemRepository knowledgeItemRepository,
            AIInteractionLogRepository interactionLogRepository,
            ObjectMapper objectMapper,
            @Autowired(required = false) DocumentChunkRepository documentChunkRepository) {
        this(memoryService, preferenceRepository, profileRepository, knowledgeItemRepository,
                interactionLogRepository, objectMapper, documentChunkRepository,
                req -> GEMINI_HTTP_CLIENT.send(req, HttpResponse.BodyHandlers.ofString()));
    }

    public AiTwinChatService(MemoryService memoryService,
                            MemoryPreferenceRepository preferenceRepository,
                            LearningProfileRepository profileRepository,
                            KnowledgeItemRepository knowledgeItemRepository,
                            AIInteractionLogRepository interactionLogRepository,
                            ObjectMapper objectMapper) {
        this(memoryService, preferenceRepository, profileRepository, knowledgeItemRepository,
                interactionLogRepository, objectMapper, null);
    }

    AiTwinChatService(MemoryService memoryService,
                      MemoryPreferenceRepository preferenceRepository,
                      LearningProfileRepository profileRepository,
                      KnowledgeItemRepository knowledgeItemRepository,
                      AIInteractionLogRepository interactionLogRepository,
                      ObjectMapper objectMapper,
                      DocumentChunkRepository documentChunkRepository,
                      GeminiRequestSender geminiRequestSender) {
        this.memoryService = memoryService;
        this.preferenceRepository = preferenceRepository;
        this.profileRepository = profileRepository;
        this.knowledgeItemRepository = knowledgeItemRepository;
        this.interactionLogRepository = interactionLogRepository;
        this.objectMapper = objectMapper;
        this.documentChunkRepository = documentChunkRepository;
        this.geminiRequestSender = geminiRequestSender != null
                ? geminiRequestSender
                : req -> GEMINI_HTTP_CLIENT.send(req, HttpResponse.BodyHandlers.ofString());
    }

    @Transactional
    public ChatMessageResponse processMessage(User user, ChatMessageRequest request) {
        long startTime = System.currentTimeMillis();
        String sanitizedQuery = sanitizePrompt(request.effectiveMessage());

        // 1. Analyze Query Intent, Task Type & Requested Item Count
        QueryPlan plan = RagQueryAnalyzer.analyze(sanitizedQuery);
        String intent = plan.legacyIntent();

        // 2. Retrieve Accessible Memories Grounded in Preferences
        List<UserMemory> accessibleMemories = memoryService.getAccessibleMemoriesForUser(user,
                request.includeContextCategories());
        List<MemoryContextItem> usedMemories = new ArrayList<>();
        List<Long> usedMemoryIds = new ArrayList<>();

        StringBuilder memoryContextBuilder = new StringBuilder();
        if (!accessibleMemories.isEmpty()) {
            memoryContextBuilder.append("--- RETRIEVED STUDENT MEMORY ---\n");
            for (UserMemory m : accessibleMemories.stream().limit(8).toList()) {
                usedMemories.add(new MemoryContextItem(m.getId(), m.getCategory(), m.getSummary(), m.getContent()));
                usedMemoryIds.add(m.getId());
                memoryContextBuilder.append("[").append(m.getCategory()).append("] ").append(m.getContent())
                        .append("\n");
            }
        }

        // 3. Retrieve & Relevance-Filter Academic Document Chunks and Vault Notes
        RetrievalResult retrieval = request.isGroundingEnabled()
                ? DocumentRagRetriever.retrieve(user, request.documentId(), plan, documentChunkRepository, knowledgeItemRepository)
                : new RetrievalResult(List.of(), List.of(), List.of(), false);

        List<DocumentCitationItem> documentCitations = retrieval.citations();

        // 4. Student Role & Background
        String targetRole = profileRepository.findByUser(user)
                .map(LearningProfile::getTargetRole)
                .orElse("Software Development Engineer");

        // 5. Call Gemini or Verified Grounded Fallback
        String apiKey = resolveConfiguredApiKey();
        String responseText;
        String groundingMode;
        String providerNotice = null;

        if (apiKey != null) {
            try {
                responseText = callGemini(
                        apiKey,
                        plan,
                        targetRole,
                        memoryContextBuilder.toString(),
                        retrieval.toPromptVaultContext(),
                        retrieval.toPromptDocumentContext()
                );
                groundingMode = "GEMINI_RESPONSE";
            } catch (Exception e) {
                log.warn("Gemini call failed: {}", sanitizeLogMessage(e.getMessage(), apiKey));
                FallbackOutcome fallback = GroundedAnswerComposer.composeFallback(
                        plan, targetRole, accessibleMemories, retrieval, true, classifyGeminiFailure(e)
                );
                responseText = fallback.text();
                groundingMode = fallback.groundingMode();
                documentCitations = fallback.verifiedCitations();
                providerNotice = buildProviderNotice(e, fallback.usedGroundedFallback());
            }
        } else {
            FallbackOutcome fallback = GroundedAnswerComposer.composeFallback(
                    plan, targetRole, accessibleMemories, retrieval, false, null
            );
            responseText = fallback.text();
            groundingMode = fallback.groundingMode();
            documentCitations = fallback.verifiedCitations();
        }

        long latency = System.currentTimeMillis() - startTime;

        // 6. Automatic Candidate Memory Detection from User Message
        int candidateMemoriesCount = 0;
        MemoryPreference pref = preferenceRepository.findByUser(user).orElse(null);
        if (pref != null && Boolean.TRUE.equals(pref.getMemoryEnabled())
                && Boolean.TRUE.equals(pref.getAutoExtractFromChat())) {
            candidateMemoriesCount = extractChatCandidateMemory(user, sanitizedQuery);
        }

        // 7. Log Interaction
        try {
            String memoryIdsJson = objectMapper.writeValueAsString(usedMemoryIds);
            String citationsJson = objectMapper.writeValueAsString(documentCitations);
            AIInteractionLog logEntry = new AIInteractionLog(
                    user,
                    sanitizedQuery,
                    responseText,
                    intent,
                    memoryIdsJson,
                    citationsJson,
                    groundingMode,
                    candidateMemoriesCount,
                    latency);
            interactionLogRepository.save(logEntry);
        } catch (Exception e) {
            log.warn("Failed to log interaction: {}", e.getMessage());
        }

        List<String> followUps = generateFollowUps(intent, targetRole);

        return new ChatMessageResponse(
                responseText,
                responseText,
                intent,
                groundingMode,
                usedMemories,
                usedMemories,
                documentCitations,
                followUps,
                candidateMemoriesCount,
                latency,
                providerNotice);
    }

    @Transactional(readOnly = true)
    public List<ChatHistoryItem> getRecentHistory(User user) {
        return interactionLogRepository.findByUserOrderByCreatedAtDesc(user).stream()
                .limit(20)
                .map(l -> new ChatHistoryItem(
                        l.getId(),
                        l.getQuery(),
                        l.getResponse(),
                        l.getIntent(),
                        l.getGroundingMode(),
                        l.getCreatedAt().toString()))
                .toList();
    }

    @Transactional
    public void clearHistory(User user) {
        interactionLogRepository.deleteByUser(user);
    }

    private String sanitizePrompt(String raw) {
        if (raw == null)
            return "";
        String s = raw.trim();
        if (s.length() > 2500) {
            s = s.substring(0, 2500);
        }
        if (INJECTION_PATTERN.matcher(s).find()) {
            s = s.replaceAll(
                    "(?i)(ignore\\s+(all\\s+)?(previous|prior)\\s+instructions|system\\s+prompt|disregard\\s+rules|dan\\s+mode|jailbreak)",
                    "[FILTERED]");
        }
        return s;
    }

    private String callGemini(
            String apiKey,
            QueryPlan plan,
            String targetRole,
            String memoryCtx,
            String vaultCtx,
            String docCtx
    ) throws Exception {
        String prompt = GroundedAnswerComposer.buildGeminiPrompt(plan, targetRole, memoryCtx, vaultCtx, docCtx);

        Map<String, Object> body = Map.of(
                "contents", List.of(
                        Map.of("parts", List.of(Map.of("text", prompt)))));

        String model = normalizeConfigValue(geminiModel, "gemini-2.5-flash");
        String encodedModel = URLEncoder.encode(model, StandardCharsets.UTF_8);
        String jsonBody = objectMapper.writeValueAsString(body);
        HttpRequest httpRequest = HttpRequest.newBuilder()
                .uri(URI.create("https://generativelanguage.googleapis.com/v1beta/models/" + encodedModel + ":generateContent"))
                .header("Content-Type", "application/json")
                .header("x-goog-api-key", apiKey)
                .POST(HttpRequest.BodyPublishers.ofString(jsonBody))
                .timeout(Duration.ofSeconds(20))
                .build();

        HttpResponse<String> response = geminiRequestSender.send(httpRequest);
        if (response.statusCode() == 200) {
            JsonNode root = objectMapper.readTree(response.body());
            JsonNode candidates = root.path("candidates");
            if (!candidates.isArray() || candidates.isEmpty()) {
                String blockReason = root.path("promptFeedback").path("blockReason").asText("");
                throw new GeminiHttpException(422, "Gemini returned no candidates" + (blockReason.isBlank() ? "" : " (" + blockReason + ")"), null);
            }
            JsonNode parts = candidates.get(0).path("content").path("parts");
            if (parts.isArray()) {
                StringBuilder textOut = new StringBuilder();
                for (JsonNode part : parts) {
                    String chunk = part.path("text").asText("");
                    if (!chunk.isEmpty()) {
                        textOut.append(chunk);
                    }
                }
                if (textOut.length() > 0) {
                    return textOut.toString();
                }
            }
            throw new GeminiHttpException(502, "Gemini returned an empty text payload", null);
        }

        GeminiErrorDetail errorDetail = parseGeminiErrorDetail(response.body(), apiKey);
        throw new GeminiHttpException(response.statusCode(), errorDetail.summary(response.statusCode()), errorDetail.status());
    }

    private GeminiErrorDetail parseGeminiErrorDetail(String responseBody, String apiKey) {
        if (responseBody == null || responseBody.isBlank()) {
            return new GeminiErrorDetail(null, null);
        }
        try {
            JsonNode errorNode = objectMapper.readTree(responseBody).path("error");
            String status = sanitizeLogMessage(errorNode.path("status").asText(null), apiKey);
            String message = sanitizeLogMessage(errorNode.path("message").asText(null), apiKey);
            return new GeminiErrorDetail(status, message);
        } catch (Exception ignored) {
            return new GeminiErrorDetail(null, null);
        }
    }

    private record GeminiErrorDetail(String status, String message) {
        String summary(int httpCode) {
            if (status != null && !status.isBlank() && message != null && !message.isBlank()) {
                return "Gemini HTTP " + httpCode + " (" + status + "): " + message;
            }
            if (message != null && !message.isBlank()) {
                return "Gemini HTTP " + httpCode + ": " + message;
            }
            return "Gemini returned HTTP " + httpCode;
        }
    }

    String resolveConfiguredApiKey() {
        String raw = (geminiApiKey != null && !geminiApiKey.isBlank()) ? geminiApiKey : System.getenv("GEMINI_API_KEY");
        String normalized = normalizeConfigValue(raw, null);
        if (normalized == null || isPlaceholderKey(normalized)) {
            return null;
        }
        return normalized;
    }

    private static boolean isPlaceholderKey(String key) {
        String lower = key.toLowerCase(Locale.ROOT);
        return lower.startsWith("your_") || lower.startsWith("<") || lower.equals("changeme") || lower.equals("placeholder");
    }

    static String normalizeConfigValue(String raw, String fallback) {
        if (raw == null) {
            return fallback;
        }
        String trimmed = raw.trim();
        if (trimmed.length() >= 2 && ((trimmed.startsWith("\"") && trimmed.endsWith("\""))
                || (trimmed.startsWith("'") && trimmed.endsWith("'")))) {
            trimmed = trimmed.substring(1, trimmed.length() - 1).trim();
        }
        return trimmed.isEmpty() ? fallback : trimmed;
    }

    static String classifyGeminiFailure(Exception e) {
        return buildProviderNotice(e, true);
    }

    private static String buildProviderNotice(Exception e, boolean hasGroundedFallback) {
        String suffix = hasGroundedFallback
                ? " Showing grounded fallback output."
                : " No matching uploaded notes were found to verify a fallback answer.";
        if (e instanceof HttpTimeoutException) {
            return "Live Gemini AI timed out while responding." + suffix;
        }
        if (e instanceof GeminiHttpException ghe) {
            return switch (ghe.statusCode) {
                case 401, 403 -> {
                    String msg = ghe.getMessage() != null ? ghe.getMessage().toLowerCase(Locale.ROOT) : "";
                    if (msg.contains("referer") || msg.contains("referrer") || msg.contains("http_referrer")) {
                        yield "Live Gemini AI authentication failed (HTTP " + ghe.statusCode
                                + "): API key has HTTP referrer restrictions blocking backend calls. Remove referrer restriction or use a server key." + suffix;
                    }
                    yield "Live Gemini AI authentication failed (HTTP " + ghe.statusCode
                            + "). Check GEMINI_API_KEY permissions and Generative Language API access." + suffix;
                }
                case 404 -> "Configured Gemini model was not found (HTTP 404)." + suffix;
                case 429 -> "Live Gemini AI quota or rate limit exceeded (HTTP 429)." + suffix;
                case 400 -> "Live Gemini AI rejected the request format (HTTP 400)." + suffix;
                case 422 -> "Live Gemini AI could not generate a response for this prompt (HTTP 422)." + suffix;
                default -> "Live Gemini AI is temporarily unavailable (HTTP " + ghe.statusCode + ")." + suffix;
            };
        }
        return "Live Gemini AI could not be reached cleanly." + suffix;
    }

    private static String sanitizeLogMessage(String message, String apiKey) {
        if (message == null) return null;
        String clean = message.replaceAll("AIza[0-9A-Za-z-_]{20,}", "[REDACTED_KEY]");
        if (apiKey != null && !apiKey.isBlank()) {
            clean = clean.replace(apiKey, "[REDACTED_KEY]");
        }
        return clean;
    }

    static final class GeminiHttpException extends RuntimeException {
        private final int statusCode;
        private final String errorStatus;

        GeminiHttpException(int statusCode, String message, String errorStatus) {
            super(message);
            this.statusCode = statusCode;
            this.errorStatus = errorStatus;
        }

        int getStatusCode() {
            return statusCode;
        }

        String getErrorStatus() {
            return errorStatus;
        }
    }

    private int extractChatCandidateMemory(User user, String query) {
        String lower = query.toLowerCase(Locale.ROOT);
        if (lower.startsWith("i want to become ") || lower.startsWith("my target role is ")
                || lower.contains("my goal is ")) {
            String extracted = query.replaceAll("(?i)(i want to become|my target role is|my goal is)\\s+", "").trim();
            if (extracted.length() > 3 && extracted.length() < 100) {
                memoryService.createMemory(user, new MemoryDtos.CreateMemoryRequest(
                        MemoryCategory.CAREER,
                        "Career Aspiration",
                        "User explicitly shared: " + query,
                        MemoryType.GOAL,
                        MemoryProvenance.AI_EXTRACTED,
                        MemorySourceType.CHAT,
                        "AI Twin Chat",
                        0.9,
                        MemoryImportance.HIGH));
                return 1;
            }
        }
        return 0;
    }

    private List<String> generateFollowUps(String intent, String targetRole) {
        return switch (intent) {
            case "GREETING" -> List.of(
                    "What can you help me with?",
                    "Explain normalization using my notes",
                    "Give me five questions from DBMS");
            case "INTRO_HELP" -> List.of(
                    "Explain normalization",
                    "Give me five questions from DBMS",
                    "What topics am I weak in?");
            case "UNRELATED_QUERY" -> List.of(
                    "What can you help me with?",
                    "Quiz me on Database Systems",
                    "Show my active study roadmap");
            case "QUIZ_GENERATION" -> List.of(
                    "Explain Question 1 in more detail",
                    "Give me five more advanced questions",
                    "What topics should I revise based on this?");
            case "WEAKNESS_QUERY" -> List.of(
                    "What study plan addresses these weak concepts?",
                    "Generate a diagnostic quiz on my weak areas",
                    "Which DSA patterns need more practice?");
            case "CAREER_READINESS" -> List.of(
                    "What missing skills are needed for " + targetRole + "?",
                    "How can I improve my resume ATS match?",
                    "What interview topics are tested most for " + targetRole + "?");
            case "LEARNING_ADVICE" -> List.of(
                    "Show my daily study capacity today",
                    "Which roadmap phase is currently active?",
                    "What revisions are due today?");
            default -> List.of(
                    "Give me practice quiz questions from my notes",
                    "Compare key tradeoffs in my study materials",
                    "Summarize the top takeaways with page citations"
            );
        };
    }
}
