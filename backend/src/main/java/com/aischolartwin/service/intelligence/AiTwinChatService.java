package com.aischolartwin.service.intelligence;

import com.aischolartwin.dto.intelligence.AiTwinChatDtos.*;
import com.aischolartwin.dto.intelligence.MemoryDtos;
import com.aischolartwin.entity.DocumentChunk;
import com.aischolartwin.entity.KnowledgeItem;
import com.aischolartwin.entity.User;
import com.aischolartwin.entity.intelligence.*;
import com.aischolartwin.entity.learning.LearningProfile;
import com.aischolartwin.repository.DocumentChunkRepository;
import com.aischolartwin.repository.KnowledgeItemRepository;
import com.aischolartwin.repository.intelligence.AIInteractionLogRepository;
import com.aischolartwin.repository.intelligence.MemoryPreferenceRepository;
import com.aischolartwin.repository.learning.LearningProfileRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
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

    private final MemoryService memoryService;
    private final MemoryPreferenceRepository preferenceRepository;
    private final LearningProfileRepository profileRepository;
    private final KnowledgeItemRepository knowledgeItemRepository;
    private final AIInteractionLogRepository interactionLogRepository;
    private final ObjectMapper objectMapper;
    private final DocumentChunkRepository documentChunkRepository;

    @Value("${gemini.api.key:}")
    private String geminiApiKey;

    @Value("${gemini.model.name:gemini-2.5-flash}")
    private String geminiModel;

    private static final HttpClient GEMINI_HTTP_CLIENT = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(8))
            .build();

    private static final Pattern INJECTION_PATTERN = Pattern.compile(
            "(?i)(ignore\\s+(all\\s+)?(previous|prior)\\s+instructions|system\\s+prompt|disregard\\s+rules|dan\\s+mode|jailbreak|reveal\\s+secret)",
            Pattern.CASE_INSENSITIVE
    );

    @Autowired
    public AiTwinChatService(MemoryService memoryService,
                            MemoryPreferenceRepository preferenceRepository,
                            LearningProfileRepository profileRepository,
                            KnowledgeItemRepository knowledgeItemRepository,
                            AIInteractionLogRepository interactionLogRepository,
                            ObjectMapper objectMapper,
                            @Autowired(required = false) DocumentChunkRepository documentChunkRepository) {
        this.memoryService = memoryService;
        this.preferenceRepository = preferenceRepository;
        this.profileRepository = profileRepository;
        this.knowledgeItemRepository = knowledgeItemRepository;
        this.interactionLogRepository = interactionLogRepository;
        this.objectMapper = objectMapper;
        this.documentChunkRepository = documentChunkRepository;
    }

    public AiTwinChatService(MemoryService memoryService,
                            MemoryPreferenceRepository preferenceRepository,
                            LearningProfileRepository profileRepository,
                            KnowledgeItemRepository knowledgeItemRepository,
                            AIInteractionLogRepository interactionLogRepository,
                            ObjectMapper objectMapper) {
        this(memoryService, preferenceRepository, profileRepository, knowledgeItemRepository, interactionLogRepository, objectMapper, null);
    }

    @Transactional
    public ChatMessageResponse processMessage(User user, ChatMessageRequest request) {
        long startTime = System.currentTimeMillis();
        String rawQuery = request.effectiveMessage();
        String sanitizedQuery = sanitizePrompt(rawQuery);

        // 1. Determine Intent
        String intent = detectIntent(sanitizedQuery);

        // 2. Retrieve Accessible Memories Grounded in Preferences
        List<UserMemory> accessibleMemories = memoryService.getAccessibleMemoriesForUser(user, request.includeContextCategories());
        List<MemoryContextItem> usedMemories = new ArrayList<>();
        List<Long> usedMemoryIds = new ArrayList<>();

        StringBuilder memoryContextBuilder = new StringBuilder();
        if (!accessibleMemories.isEmpty()) {
            memoryContextBuilder.append("--- RETRIEVED STUDENT MEMORY ---\n");
            for (UserMemory m : accessibleMemories.stream().limit(8).toList()) {
                usedMemories.add(new MemoryContextItem(m.getId(), m.getCategory(), m.getSummary(), m.getContent()));
                usedMemoryIds.add(m.getId());
                memoryContextBuilder.append("[").append(m.getCategory()).append("] ").append(m.getContent()).append("\n");
            }
        }

        // 3. Retrieve Relevant Knowledge Vault Notes
        StringBuilder vaultContextBuilder = new StringBuilder();
        try {
            List<KnowledgeItem> notes = knowledgeItemRepository.findByUserOrderByUpdatedAtDesc(user);
            List<String> matchingTitles = new ArrayList<>();
            for (KnowledgeItem n : notes) {
                if (n.getTitle() != null && sanitizedQuery.toLowerCase().contains(n.getTitle().toLowerCase())) {
                    matchingTitles.add(n.getTitle());
                }
            }
            if (!matchingTitles.isEmpty()) {
                vaultContextBuilder.append("--- VAULT REFERENCES ---\n");
                for (String t : matchingTitles.stream().limit(3).toList()) {
                    vaultContextBuilder.append("Knowledge Item: ").append(t).append("\n");
                }
            }
        } catch (Exception ignored) {}

        // 3.5. Retrieve Academic Document Chunks (RAG Grounding)
        List<DocumentCitationItem> documentCitations = new ArrayList<>();
        StringBuilder docContextBuilder = new StringBuilder();
        if (documentChunkRepository != null) {
            try {
                List<String> searchKeywords = extractSearchKeywords(sanitizedQuery);
                List<DocumentChunk> matchedChunks = new ArrayList<>();
                Set<Long> seenChunkIds = new HashSet<>();

                for (String kw : searchKeywords) {
                    if (matchedChunks.size() >= 4) break;
                    List<DocumentChunk> chunks;
                    if (request.documentId() != null) {
                        chunks = documentChunkRepository.findByDocumentIdAndUserAndKeyword(
                                request.documentId(), user, kw, PageRequest.of(0, 4)
                        );
                    } else {
                        chunks = documentChunkRepository.findByUserAndKeyword(
                                user, kw, PageRequest.of(0, 4)
                        );
                    }
                    if (chunks != null) {
                        for (DocumentChunk c : chunks) {
                            if (seenChunkIds.add(c.getId())) {
                                matchedChunks.add(c);
                                if (matchedChunks.size() >= 4) break;
                            }
                        }
                    }
                }

                if (!matchedChunks.isEmpty()) {
                    docContextBuilder.append("--- RETRIEVED ACADEMIC DOCUMENTS ---\n");
                    for (DocumentChunk chunk : matchedChunks) {
                        String docTitle = (chunk.getDocument() != null && chunk.getDocument().getOriginalFilename() != null)
                                ? chunk.getDocument().getOriginalFilename() : "Academic Document";
                        int startP = chunk.getStartPage() > 0 ? chunk.getStartPage() : 1;
                        int endP = chunk.getEndPage() > 0 ? chunk.getEndPage() : startP;
                        String excerpt = chunk.getChunkText();
                        if (excerpt != null && excerpt.length() > 250) {
                            excerpt = excerpt.substring(0, 250) + "...";
                        }
                        documentCitations.add(new DocumentCitationItem(
                                chunk.getDocument() != null ? chunk.getDocument().getId() : null,
                                docTitle,
                                startP,
                                endP,
                                excerpt
                        ));
                        docContextBuilder.append("[Document: ").append(docTitle)
                                .append(" (Pages ").append(startP).append("-").append(endP).append(")]\n")
                                .append(chunk.getChunkText()).append("\n\n");
                    }
                }
            } catch (Exception e) {
                log.warn("Failed retrieving document chunks for RAG: {}", e.getMessage());
            }
        }

        // 4. Student Role & Background
        String targetRole = profileRepository.findByUser(user)
                .map(LearningProfile::getTargetRole)
                .orElse("Software Development Engineer");

        // 5. Check for Gemini Key
        String apiKey = resolveConfiguredApiKey();
        String responseText;
        String groundingMode;
        String providerNotice = null;

        if (apiKey != null) {
            try {
                responseText = callGemini(apiKey, sanitizedQuery, targetRole, memoryContextBuilder.toString(), vaultContextBuilder.toString(), docContextBuilder.toString());
                groundingMode = "GEMINI_RESPONSE";
            } catch (Exception e) {
                providerNotice = classifyGeminiFailure(e);
                log.warn("Gemini call failed ({}), falling back to rule-based engine: {}", providerNotice, e.getMessage());
                if (isContextRequiringQuery(intent) && accessibleMemories.isEmpty()) {
                    responseText = "### [Insufficient Context Available]\n\n" +
                            "I cannot diagnose your " + intent.toLowerCase().replace('_', ' ') + " because no verified activity records exist in your profile yet. " +
                            "Please complete assessments, log study sessions, or add explicit memories in the Memory Center.";
                    groundingMode = "INSUFFICIENT_CONTEXT";
                } else {
                    responseText = generateGroundedFallback(sanitizedQuery, intent, targetRole, accessibleMemories, documentCitations);
                    groundingMode = "PROVIDER_UNAVAILABLE";
                }
            }
        } else {
            if (isContextRequiringQuery(intent) && accessibleMemories.isEmpty()) {
                responseText = "### [Insufficient Context Available]\n\n" +
                        "I cannot diagnose your " + intent.toLowerCase().replace('_', ' ') + " because no verified activity records exist in your profile yet. " +
                        "Please complete assessments, log study sessions, or add explicit memories in the Memory Center.";
                groundingMode = "INSUFFICIENT_CONTEXT";
            } else {
                responseText = generateGroundedFallback(sanitizedQuery, intent, targetRole, accessibleMemories, documentCitations);
                groundingMode = "RULE_BASED_FALLBACK";
            }
        }

        long latency = System.currentTimeMillis() - startTime;

        // 6. Automatic Candidate Memory Detection from User Message
        int candidateMemoriesCount = 0;
        MemoryPreference pref = preferenceRepository.findByUser(user).orElse(null);
        if (pref != null && Boolean.TRUE.equals(pref.getMemoryEnabled()) && Boolean.TRUE.equals(pref.getAutoExtractFromChat())) {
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
                    latency
            );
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
                providerNotice
        );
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
                        l.getCreatedAt().toString()
                ))
                .toList();
    }

    @Transactional
    public void clearHistory(User user) {
        interactionLogRepository.deleteByUser(user);
    }

    private String sanitizePrompt(String raw) {
        if (raw == null) return "";
        String s = raw.trim();
        if (s.length() > 2500) {
            s = s.substring(0, 2500);
        }
        if (INJECTION_PATTERN.matcher(s).find()) {
            s = s.replaceAll("(?i)(ignore\\s+(all\\s+)?(previous|prior)\\s+instructions|system\\s+prompt|disregard\\s+rules|dan\\s+mode|jailbreak)", "[FILTERED]");
        }
        return s;
    }

    private String detectIntent(String query) {
        String lower = query.toLowerCase().trim();
        if (isGreeting(lower)) {
            return "GREETING";
        }
        if (isHelpOrIntro(lower)) {
            return "INTRO_HELP";
        }
        if (isUnrelatedQuery(lower)) {
            return "UNRELATED_QUERY";
        }
        if (isQuizRequest(lower)) {
            return "QUIZ_GENERATION";
        }
        if (lower.contains("weak") || lower.contains("gap") || lower.contains("struggle") || lower.contains("difficulty")) {
            return "WEAKNESS_QUERY";
        } else if (lower.contains("learn next") || lower.contains("roadmap") || lower.contains("what should i")) {
            return "LEARNING_ADVICE";
        } else if (lower.contains("role") || lower.contains("job") || lower.contains("career") || lower.contains("resume") || lower.contains("prepared")) {
            return "CAREER_READINESS";
        } else if (lower.contains("revise") || lower.contains("review") || lower.contains("flashcard") || lower.contains("forget")) {
            return "REVISION_QUERY";
        } else if (lower.contains("decision") || lower.contains("previous") || lower.contains("project")) {
            return "PROJECT_RECALL";
        } else {
            return "CONCEPT_EXPLANATION";
        }
    }

    private boolean isGreeting(String lower) {
        return lower.matches("^(hi|hello|hey|greetings|howdy|good\\s+(morning|afternoon|evening|day))(\\s+(there|twin|ai|scholar|bot))?[!.]*$");
    }

    private boolean isHelpOrIntro(String lower) {
        return lower.contains("what can you help me with") ||
               lower.contains("what can you do") ||
               lower.contains("who are you") ||
               lower.contains("what do you do") ||
               lower.contains("how can you help") ||
               lower.contains("how does this work") ||
               lower.contains("what are your capabilities") ||
               lower.equals("help") ||
               lower.equals("help me");
    }

    private boolean isUnrelatedQuery(String lower) {
        return lower.contains("weather") ||
               lower.contains("temperature") ||
               lower.contains("who won") ||
               lower.contains("football") ||
               lower.contains("cricket score") ||
               lower.contains("movie recommendation") ||
               lower.contains("current time") ||
               lower.contains("what time is it") ||
               lower.contains("recipe");
    }

    private boolean isQuizRequest(String lower) {
        return (lower.contains("question") || lower.contains("quiz") || lower.contains("mcq") || lower.contains("practice test"))
                && (lower.contains("give me") || lower.contains("generate") || lower.contains("create") || lower.contains("test me") || lower.contains("ask me") || lower.matches(".*\\d+\\s+questions?.*"));
    }

    private List<String> extractSearchKeywords(String query) {
        if (query == null || query.isBlank()) return Collections.emptyList();
        Set<String> stopWords = Set.of(
                "what", "is", "the", "how", "to", "explain", "in", "for", "a", "an", "and", "or", "of",
                "my", "your", "can", "you", "tell", "me", "about", "with", "from", "at", "by", "this",
                "that", "are", "was", "were", "be", "been", "being", "have", "has", "had", "do", "does", "did", "show",
                "notes", "using", "document", "documents", "material", "materials", "give", "five", "three", "ten",
                "question", "questions", "quiz", "course", "coursework", "please", "help"
        );
        String[] words = query.toLowerCase().replaceAll("[^a-zA-Z0-9\\s]", " ").split("\\s+");
        List<String> keywords = new ArrayList<>();
        for (String w : words) {
            if (w.length() >= 3 && !stopWords.contains(w)) {
                keywords.add(w);
            }
        }
        return keywords;
    }

    private String callGemini(String apiKey, String query, String targetRole, String memoryCtx, String vaultCtx, String docCtx) throws Exception {
        String prompt = """
                You are AI ScholarTwin, the student's personal academic twin and supportive study mentor.
                Student Target Role: %s

                %s

                %s

                %s

                Student Question:
                %s

                Instructions:
                1. Natural Conversational Tone:
                   - If the student sends a greeting (e.g. "hi", "hello") or asks about your capabilities, reply warmly, concisely, and naturally as their personal AI study assistant. Do not give unsolicited technical lectures for simple greetings.
                   - If the student asks "What can you help me with?", introduce your core capabilities (coursework notes, concepts, quizzes, DSA, career prep).
                2. Unrelated / Out-of-Scope Questions:
                   - If the student asks about live external events, weather, or non-academic topics (e.g. "What is the weather?"), politely explain that as an academic study twin you specialize in coursework, study notes, DSA coding, and career preparation.
                3. Course Material Grounding:
                   - When academic document chunks are provided above, ground your explanation directly in them and cite the document title and page numbers (e.g., [DocumentTitle.pdf, p. X]).
                   - If the student explicitly asks to use their notes or uploaded materials (e.g. "using my notes", "from my documents"), and the retrieved academic documents above do not contain the answer, explicitly state: "I searched your uploaded study materials, but couldn't find any documents covering this topic. [Then provide a general academic explanation if helpful, clearly distinguishing it from their notes, or invite them to upload their notes]." Never fabricate that an answer comes from their notes if no matching chunks were found.
                4. Academic & Concept Queries:
                   - For questions like "Explain normalization", provide a clear, well-structured academic explanation with definitions, progressive steps (1NF, 2NF, 3NF, BCNF), and tables or examples where helpful.
                5. Practice Questions & Quizzes:
                   - If the student asks for practice questions or a quiz (e.g. "Give me five questions from DBMS"), provide clear, high-quality questions with answer choices and detailed explanations.
                6. Formatting:
                   - Format all responses with clean GitHub-flavored Markdown (proper headings, bullet points, bold key terms, tables, and fenced code blocks with language identifiers where relevant).
                   - Never output raw JSON, internal prompt markers, or system debug labels.
                """.formatted(targetRole, memoryCtx, vaultCtx, docCtx, query);

        Map<String, Object> body = Map.of(
                "contents", List.of(
                        Map.of("parts", List.of(Map.of("text", prompt)))
                )
        );

        String model = normalizeConfigValue(geminiModel, "gemini-2.5-flash");
        String encodedModel = URLEncoder.encode(model, StandardCharsets.UTF_8);
        String encodedKey = URLEncoder.encode(apiKey, StandardCharsets.UTF_8);
        String jsonBody = objectMapper.writeValueAsString(body);
        HttpRequest httpRequest = HttpRequest.newBuilder()
                .uri(URI.create("https://generativelanguage.googleapis.com/v1beta/models/" + encodedModel + ":generateContent?key=" + encodedKey))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(jsonBody))
                .timeout(Duration.ofSeconds(20))
                .build();

        HttpResponse<String> response = GEMINI_HTTP_CLIENT.send(httpRequest, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() == 200) {
            JsonNode root = objectMapper.readTree(response.body());
            JsonNode candidates = root.path("candidates");
            if (!candidates.isArray() || candidates.isEmpty()) {
                String blockReason = root.path("promptFeedback").path("blockReason").asText("");
                throw new GeminiHttpException(422, "Gemini returned no candidates" + (blockReason.isBlank() ? "" : " (" + blockReason + ")"));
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
            throw new GeminiHttpException(502, "Gemini returned an empty text payload");
        } else {
            throw new GeminiHttpException(response.statusCode(), "Gemini returned HTTP " + response.statusCode());
        }
    }

    String resolveConfiguredApiKey() {
        String raw = (geminiApiKey != null && !geminiApiKey.isBlank()) ? geminiApiKey : System.getenv("GEMINI_API_KEY");
        return normalizeConfigValue(raw, null);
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
        if (e instanceof HttpTimeoutException) {
            return "Live Gemini AI timed out while responding. Showing grounded fallback output.";
        }
        if (e instanceof GeminiHttpException ghe) {
            return switch (ghe.statusCode) {
                case 401, 403 -> "Live Gemini AI authentication failed (HTTP " + ghe.statusCode + "). Check GEMINI_API_KEY permissions; showing grounded fallback output.";
                case 404 -> "Configured Gemini model was not found (HTTP 404). Showing grounded fallback output.";
                case 429 -> "Live Gemini AI quota or rate limit exceeded (HTTP 429). Showing grounded fallback output.";
                case 400 -> "Live Gemini AI rejected the request format (HTTP 400). Showing grounded fallback output.";
                case 422 -> "Live Gemini AI could not generate a response for this prompt. Showing grounded fallback output.";
                default -> "Live Gemini AI is temporarily unavailable (HTTP " + ghe.statusCode + "). Showing grounded fallback output.";
            };
        }
        return "Live Gemini AI could not be reached cleanly. Showing grounded fallback output.";
    }

    private static final class GeminiHttpException extends RuntimeException {
        private final int statusCode;

        private GeminiHttpException(int statusCode, String message) {
            super(message);
            this.statusCode = statusCode;
        }
    }

    private boolean isContextRequiringQuery(String intent) {
        return "WEAKNESS_QUERY".equals(intent) || "CAREER_READINESS".equals(intent) || "REVISION_QUERY".equals(intent);
    }

    private String generateGroundedFallback(String query, String intent, String targetRole, List<UserMemory> memories, List<DocumentCitationItem> citations) {
        if ("GREETING".equals(intent)) {
            return "Hello! 👋 I'm your **AI ScholarTwin**, your personal study companion.\n\n" +
                   "I can help you review your course notes, explain complex engineering concepts, generate practice quizzes, track your DSA coding progress, and prepare for career interviews.\n\n" +
                   "What would you like to work on today?";
        }

        if ("INTRO_HELP".equals(intent)) {
            return "I am your **AI ScholarTwin**, a personal academic intelligence assistant tailored to your coursework and learning goals.\n\n" +
                   "### Here is what I can help you with:\n" +
                   "- 📚 **Course Materials & Notes:** Ask questions about your uploaded PDFs, lecture slides, and notes. I'll search your documents and cite exact pages.\n" +
                   "- 💡 **Concept Explanations:** Get clear, structured explanations of computer science and engineering topics (DBMS, Operating Systems, Computer Networks, System Design, etc.).\n" +
                   "- 📝 **Practice Quizzes:** Request quick multiple-choice or short-answer quizzes to test your understanding before exams.\n" +
                   "- 💻 **DSA & Coding:** Receive targeted recommendations on algorithmic patterns, complexity tradeoffs, and practice problems.\n" +
                   "- 🎯 **Career & Resume:** Review your skill alignments, role readiness, and resume ATS optimization.\n\n" +
                   "Try asking: *\"Explain normalization using my notes\"*, *\"Give me five questions from DBMS\"*, or *\"What topics am I weak in?\"*";
        }

        if ("UNRELATED_QUERY".equals(intent)) {
            return "I don't have access to real-time weather forecasts or live external information.\n\n" +
                   "As your **AI ScholarTwin**, I specialize in helping you with your academic coursework, study notes, DSA coding practice, and career preparation.\n\n" +
                   "Let me know what subject, concept, or document you'd like to dive into!";
        }

        if ("QUIZ_GENERATION".equals(intent)) {
            String lower = query.toLowerCase();
            if (lower.contains("dbms") || lower.contains("database")) {
                return """
                        Here are **5 practice questions on Database Management Systems (DBMS)** to test your knowledge:

                        ### Question 1: Normalization
                        What is the primary objective of normalizing a relational database to Third Normal Form (3NF)?
                        - **A)** Eliminating all foreign key constraints
                        - **B)** Removing transitive dependencies on the primary key
                        - **C)** Ensuring every attribute is multivalued
                        - **D)** Combining all tables into a single wide schema
                        *Answer: **B** — 3NF requires a relation to be in 2NF and have no transitive dependencies (non-prime attributes depending on other non-prime attributes).*

                        ### Question 2: ACID Properties
                        Which ACID property ensures that once a database transaction commits, its updates survive any subsequent system crash?
                        - **A)** Atomicity
                        - **B)** Consistency
                        - **C)** Isolation
                        - **D)** Durability
                        *Answer: **D** — Durability guarantees that committed data is written to non-volatile storage (WAL/redo log) and survives crashes.*

                        ### Question 3: Indexing Data Structures
                        Why are B+ Trees preferred over Hash Tables for indexing database columns supporting range queries (e.g., `WHERE age BETWEEN 20 AND 30`)?
                        - **A)** B+ Trees have $O(1)$ point lookup complexity
                        - **B)** Leaf nodes in a B+ Tree are linked sequentially in sorted order
                        - **C)** Hash tables require more disk space than trees
                        - **D)** B+ Trees do not support equality lookups
                        *Answer: **B** — Leaf nodes form a linked list, allowing efficient sequential range scans.*

                        ### Question 4: Concurrency Control
                        In Two-Phase Locking (2PL), what characterizes the "Shrinking Phase"?
                        - **A)** The transaction only acquires locks and releases none
                        - **B)** The database buffer pool shrinks in memory size
                        - **C)** The transaction may release locks, but can acquire no new locks
                        - **D)** All locks are converted into shared read locks
                        *Answer: **C** — In the shrinking phase, once a lock is released, no further locks can be obtained.*

                        ### Question 5: SQL & Views
                        What is the difference between a regular View and a Materialized View in a relational database?
                        - **A)** Views store data physically on disk; Materialized Views do not
                        - **B)** A Materialized View physically caches query results on disk and must be refreshed, while a standard View is a saved virtual query
                        - **C)** Materialized Views cannot use indexes
                        - **D)** Standard Views cannot be queried with `SELECT` statements
                        *Answer: **B** — Materialized views persist the computation on disk for fast read performance.*
                        """;
            } else {
                return """
                        Here are **5 practice questions** to test your knowledge on this topic:

                        ### Question 1: Fundamental Concepts
                        Which of the following best describes the core invariant of this architecture?
                        - **A)** Guarantees linearizability under partition
                        - **B)** Sacrifices consistency for immediate availability
                        - **C)** Eliminates single points of failure through redundancy
                        - **D)** Pre-allocates fixed memory pages
                        *Answer: **C** — Redundancy and replication prevent single points of failure.*

                        ### Question 2: Complexity Analysis
                        What is the worst-case time complexity tradeoff for unbalanced tree search?
                        - **A)** $O(1)$
                        - **B)** $O(\\log n)$
                        - **C)** $O(n)$
                        - **D)** $O(n \\log n)$
                        *Answer: **C** — In the worst-case (skewed tree), tree search degenerates to a linked list with $O(n)$ time.*

                        ### Question 3: Data Invariants
                        What condition must hold for binary search to execute correctly over a collection?
                        - **A)** Elements must be linked with pointers
                        - **B)** Elements must be sorted in monotonic order with random access
                        - **C)** Array length must be an even power of 2
                        - **D)** Collection must not contain duplicate values
                        *Answer: **B** — Binary search requires monotonic ordering and $O(1)$ indexable access.*

                        ### Question 4: Edge Cases
                        Which scenario typically causes off-by-one errors during pointer convergence?
                        - **A)** Integer overflow in midpoint calculation: `low + (high - low) / 2`
                        - **B)** Mismatch between inclusive `high = n - 1` vs exclusive `high = n` loop guards
                        - **C)** Using 64-bit integer indexing
                        - **D)** Allocating memory on the heap
                        *Answer: **B** — Mixing inclusive and exclusive bounds in loop condition guards is the most common cause.*

                        ### Question 5: Practical Application
                        In production microservices, what pattern prevents cascading failures when a downstream database slows down?
                        - **A)** Circuit Breaker
                        - **B)** Infinite exponential retry
                        - **C)** Direct synchronous blocking calls
                        - **D)** Thread pool starvation
                        *Answer: **A** — Circuit breakers fail fast when error or latency thresholds are breached, protecting the caller.*
                        """;
            }
        }

        if ("WEAKNESS_QUERY".equals(intent)) {
            List<UserMemory> weaknesses = memories.stream().filter(m -> m.getMemoryType() == MemoryType.WEAKNESS).toList();
            if (!weaknesses.isEmpty()) {
                StringBuilder sb = new StringBuilder();
                sb.append("Based on your **Personalized Learning Memory**, here are your currently diagnosed weak areas:\n\n");
                for (UserMemory w : weaknesses) {
                    sb.append("- **").append(w.getSummary()).append("**: ").append(w.getContent()).append("\n");
                }
                sb.append("\n**Recommended Next Action:** Schedule active recall flashcards in the **Spaced Revision Engine** to reinforce these topics before your next assessment.");
                return sb.toString();
            } else {
                return "You currently have no critical weakness memories recorded! Keep tackling new medium-difficulty problem sets to uncover edge-case gaps.";
            }
        }

        if ("CAREER_READINESS".equals(intent)) {
            StringBuilder sb = new StringBuilder();
            sb.append("Your current profile is optimized for the **").append(targetRole).append("** engineering benchmark.\n\n");
            List<UserMemory> tech = memories.stream().filter(m -> m.getCategory() == MemoryCategory.TECHNICAL).toList();
            if (!tech.isEmpty()) {
                sb.append("**Verified Active Skills:**\n");
                for (UserMemory t : tech.stream().limit(5).toList()) {
                    sb.append("- ").append(t.getContent()).append("\n");
                }
            }
            sb.append("\n**Preparation Strategy:** Ensure your resume bullet points quantify system throughput and latency improvements.");
            return sb.toString();
        }

        if ("LEARNING_ADVICE".equals(intent)) {
            return "To advance towards your **" + targetRole + "** milestones, focus on:\n\n" +
                   "1. **Complete scheduled Roadmap tasks** in your daily planner.\n" +
                   "2. **Reinforce active recall** on topics scheduled for today in Spaced Revision.\n" +
                   "3. **Practice algorithmic patterns** in trees, graphs, and two-pointer convergence.\n";
        }

        // Academic concept explanation (default)
        return explainAcademicConcept(query, targetRole, memories, citations);
    }

    private String explainAcademicConcept(String query, String targetRole, List<UserMemory> memories, List<DocumentCitationItem> citations) {
        StringBuilder sb = new StringBuilder();
        String lower = query.toLowerCase();

        boolean explicitlyRequestedNotes = lower.matches(".*\\b(notes|uploaded|course materials?|documents?|slides?)\\b.*");

        if (explicitlyRequestedNotes && (citations == null || citations.isEmpty())) {
            sb.append("I searched your uploaded study materials, but couldn't find any documents covering this topic in your vault. ")
              .append("You can upload your lecture slides or notes in **My Learning → Study Materials**, and I will be happy to explain concepts with direct citations to your coursework!\n\n")
              .append("---\n\n");
        }

        if (lower.contains("normalization") || lower.contains("normal form") || lower.contains("1nf") || lower.contains("2nf") || lower.contains("3nf") || lower.contains("bcnf")) {
            sb.append("### Database Normalization\n\n");
            sb.append("**Database Normalization** is the systematic process of organizing fields and tables of a relational database to minimize data redundancy and eliminate anomalies during data modification.\n\n");
            sb.append("#### Why Normalization Matters:\n");
            sb.append("- **Insertion Anomaly:** Inability to insert data without inserting unnecessary details.\n");
            sb.append("- **Deletion Anomaly:** Unintentional loss of required data when deleting another attribute.\n");
            sb.append("- **Update Anomaly:** Multiple inconsistent copies of the same data across rows.\n\n");
            sb.append("#### The Progressive Normal Forms:\n\n");
            sb.append("| Normal Form | Core Rule | Anomaly Eliminated |\n");
            sb.append("| :--- | :--- | :--- |\n");
            sb.append("| **1NF** (First Normal Form) | Table columns contain atomic (single) values with no repeating groups; unique primary key identified. | Eliminates multivalued attributes. |\n");
            sb.append("| **2NF** (Second Normal Form) | Meets 1NF **AND** all non-key attributes are fully functionally dependent on the entire primary key. | Eliminates partial functional dependency. |\n");
            sb.append("| **3NF** (Third Normal Form) | Meets 2NF **AND** no transitive dependencies exist (non-prime attributes must not depend on other non-prime attributes). | Eliminates transitive dependency ($X \\to Y \\to Z$). |\n");
            sb.append("| **BCNF** (Boyce-Codd) | For every non-trivial functional dependency $X \\to Y$, $X$ must be a super key. | Eliminates anomalies from overlapping candidate keys. |\n\n");
            sb.append("#### Summary & Practice Advice:\n");
            sb.append("In practical relational systems (OLTP), database schemas are typically normalized up to **3NF** or **BCNF** to maintain transactional consistency and integrity.");
        } else if (lower.contains("paxos")) {
            sb.append("### Paxos Consensus Algorithm\n\n");
            sb.append("**Paxos** is a foundational consensus protocol designed to achieve agreement on a single data value or state transition among a distributed cluster of nodes across an asynchronous, unreliable network.\n\n");
            sb.append("#### Core Protocol Phases:\n");
            sb.append("1. **Phase 1a (Prepare):** A Proposer chooses a unique proposal number $n$ and sends a Prepare request to a quorum of Acceptors.\n");
            sb.append("2. **Phase 1b (Promise):** Acceptors promise not to accept any future proposals with a number less than $n$ and reply with the highest proposal number they have accepted so far.\n");
            sb.append("3. **Phase 2a (Accept):** If a majority of Acceptors promise, the Proposer sends an Accept request with proposal number $n$ and the agreed value $v$.\n");
            sb.append("4. **Phase 2b (Accepted):** Acceptors accept the proposal if they have not promised a higher proposal number in the interim.\n\n");
            sb.append("#### Key Properties:\n");
            sb.append("- **Safety (Agreement):** Only a single value can be chosen across all non-faulty nodes.\n");
            sb.append("- **Fault Tolerance:** Progress is guaranteed as long as a strict majority ($N/2 + 1$) of nodes remain reachable.");
        } else {
            // General academic concept
            String cleanTitle = query.replaceAll("(?i)(explain|what is|how does|tell me about|using my notes|from my documents|in my notes|please)\\s*", "").trim();
            if (cleanTitle.isEmpty()) cleanTitle = query.trim();
            sb.append("### Concept Overview: ").append(cleanTitle).append("\n\n");
            sb.append(cleanTitle).append(" is a key concept in computer science and software engineering. ");
            sb.append("When studying this topic, focus on:\n\n");
            sb.append("1. **Fundamental Definition:** Understand the theoretical foundation, core invariants, and state transitions.\n");
            sb.append("2. **Tradeoffs:** Analyze time complexity, space complexity, and concurrency or distributed constraints.\n");
            sb.append("3. **Practical Implementation:** Implement edge cases, boundary handling, and test invariants under load.\n");
            if (!memories.isEmpty()) {
                sb.append("\n*Grounded in your active profile goals for ").append(targetRole).append(".*");
            }
        }

        if (citations != null && !citations.isEmpty()) {
            sb.append("\n\n### Verified Course Material Sources\n");
            for (DocumentCitationItem cite : citations) {
                sb.append("- **[Document: ").append(cite.documentTitle()).append(" (Pages ").append(cite.startPage())
                        .append("-").append(cite.endPage()).append(")]**\n")
                        .append("  > \"").append(cite.excerpt()).append("\"\n");
            }
        }

        return sb.toString();
    }

    private int extractChatCandidateMemory(User user, String query) {
        String lower = query.toLowerCase();
        if (lower.startsWith("i want to become ") || lower.startsWith("my target role is ") || lower.contains("my goal is ")) {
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
                        MemoryImportance.HIGH
                ));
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
                    "Give me five questions from DBMS"
            );
            case "INTRO_HELP" -> List.of(
                    "Explain normalization",
                    "Give me five questions from DBMS",
                    "What topics am I weak in?"
            );
            case "UNRELATED_QUERY" -> List.of(
                    "What can you help me with?",
                    "Quiz me on Database Systems",
                    "Show my active study roadmap"
            );
            case "QUIZ_GENERATION" -> List.of(
                    "Explain Question 1 in more detail",
                    "Give me five more advanced questions",
                    "What topics should I revise based on this?"
            );
            case "WEAKNESS_QUERY" -> List.of(
                    "What study plan addresses these weak concepts?",
                    "Generate a diagnostic quiz on my weak areas",
                    "Which DSA patterns need more practice?"
            );
            case "CAREER_READINESS" -> List.of(
                    "What missing skills are needed for " + targetRole + "?",
                    "How can I improve my resume ATS match?",
                    "What interview topics are tested most for " + targetRole + "?"
            );
            case "LEARNING_ADVICE" -> List.of(
                    "Show my daily study capacity today",
                    "Which roadmap phase is currently active?",
                    "What revisions are due today?"
            );
            default -> List.of(
                    "Give me practice quiz questions on this",
                    "How is this used in real software engineering?",
                    "What are the time and space complexity tradeoffs?"
            );
        };
    }
}
