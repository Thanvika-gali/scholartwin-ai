package com.aischolartwin.service.intelligence;

import com.aischolartwin.dto.intelligence.AiTwinChatDtos.DocumentCitationItem;
import com.aischolartwin.entity.intelligence.MemoryCategory;
import com.aischolartwin.entity.intelligence.MemoryType;
import com.aischolartwin.entity.intelligence.UserMemory;
import com.aischolartwin.service.intelligence.DocumentRagRetriever.RankedChunk;
import com.aischolartwin.service.intelligence.DocumentRagRetriever.RetrievalResult;
import com.aischolartwin.service.intelligence.RagQueryAnalyzer.QueryPlan;
import com.aischolartwin.service.intelligence.RagQueryAnalyzer.TaskType;

import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Builds structured task-aware Gemini prompts and verifiable document-grounded
 * fallback answers without generic boilerplate or fabricated citations.
 */
final class GroundedAnswerComposer {

    private static final Pattern NUMBERED_OR_BULLET_LINE = Pattern.compile(
            "^\\s*(?:[-*•]|\\d+[.)]|#+\\s+)\\s*(.+)$"
    );

    private static final Pattern TITLE_COLON_PATTERN = Pattern.compile(
            "^\\*{0,2}([A-Za-z0-9][A-Za-z0-9\\s/+&()-]{2,65}?)\\*{0,2}\\s*[:—-]\\s+(.+)$"
    );

    record FallbackOutcome(
            String text,
            String groundingMode,
            List<DocumentCitationItem> verifiedCitations,
            boolean usedGroundedFallback
    ) {}

    private record ExtractedNoteItem(
            String title,
            String detail,
            String sourceTitle,
            int startPage,
            int endPage,
            double relevanceScore
    ) {
        String citationLabel() {
            return startPage == endPage
                    ? sourceTitle + ", p. " + startPage
                    : sourceTitle + ", pp. " + startPage + "-" + endPage;
        }
    }

    private GroundedAnswerComposer() {}

    static String buildGeminiPrompt(
            QueryPlan plan,
            String targetRole,
            String memoryCtx,
            String vaultCtx,
            String docCtx
    ) {
        String taskInstruction = switch (plan.taskType()) {
            case LIST_OR_RANK -> {
                int n = plan.requestedCount() != null ? plan.requestedCount() : 3;
                yield "Task: Select and rank EXACTLY " + n + " distinct items supported by the retrieved study materials (or clearly state if fewer than " + n + " exist in the notes). Explain why each is relevant to the user's goal, and cite the document title and page range for every point from the notes.";
            }
            case INTERVIEW_QUESTIONS -> {
                int n = plan.requestedCount() != null ? plan.requestedCount() : 3;
                yield "Task: Generate " + n + " targeted interview or practice questions directly grounded in the retrieved study materials, with concise answers and citations.";
            }
            case COMPARISON ->
                    "Task: Compare the requested concepts directly (side-by-side tradeoffs, use cases, complexity where supported). Ground note-based facts with citations and label any external context as [General Knowledge].";
            case QUIZ_GENERATION ->
                    "Task: Generate clear practice quiz questions with answer choices and explanations grounded in the uploaded materials when available.";
            default ->
                    "Task: Answer the user's question directly and concisely without echoing the prompt as a generic overview.";
        };

        return """
                You are AI ScholarTwin, the student's personal academic twin and study mentor.
                Student Target Role: %s

                %s

                %s

                %s

                Student Question:
                %s

                %s

                Strict Grounding & Quality Rules:
                1. Natural Conversational Tone: Reply warmly and concisely for greetings or capability questions without unsolicited technical lectures.
                2. Unrelated Queries: For live external events/weather/non-academic topics, state your academic focus clearly without citing unrelated notes.
                3. Document Grounding & Honesty:
                   - Base your answer strictly on `RETRIEVED ACADEMIC DOCUMENTS` above whenever relevant chunks are present, citing `[DocumentTitle.pdf, p. X]` or `[DocumentTitle.pdf, pp. X-Y]`.
                   - NEVER invent document contents, section headings, page numbers, examples, or citations not shown above.
                   - Clearly distinguish information found in the user's notes from `[General Knowledge]`.
                   - If the retrieved documents do not contain enough information, state clearly: "I searched your uploaded study materials, but couldn't find any documents covering this topic in your vault." before offering clearly labeled general knowledge.
                4. Formatting: Use clean GitHub-flavored Markdown. Never repeat the question as a generic boilerplate overview. Never output internal system labels.
                """.formatted(targetRole, memoryCtx, vaultCtx, docCtx, plan.sanitizedQuery(), taskInstruction);
    }

    static FallbackOutcome composeFallback(
            QueryPlan plan,
            String targetRole,
            List<UserMemory> memories,
            RetrievalResult retrieval,
            boolean geminiAttemptFailed,
            String providerErrorSummary
    ) {
        return switch (plan.taskType()) {
            case GREETING -> new FallbackOutcome(
                    "Hello! I'm your **AI ScholarTwin**, your personal study companion.\n\n" +
                            "I can help you search and summarize your uploaded course notes with page citations, practice interview concepts, generate quizzes, and track your study progress.\n\n" +
                            "What would you like to work on today?",
                    groundingModeForNonNoteReply(geminiAttemptFailed),
                    List.of(),
                    false
            );
            case INTRO_HELP -> new FallbackOutcome(
                    "I am your **AI ScholarTwin**, a personal academic assistant tailored to your coursework and learning goals.\n\n" +
                            "### What I Can Help You With\n" +
                            "- **Course Materials & Notes:** Ask questions about your uploaded PDFs and slides with verified page citations.\n" +
                            "- **Concept Explanations & Comparisons:** Request ranked patterns, comparisons, clear explanations, or interview prep grounded in your notes.\n" +
                            "- **Practice Quizzes & Revision:** Generate practice questions and review weak areas from your learning memory.\n" +
                            "- **Career & Coding Prep:** Align DSA practice and skills toward **" + targetRole + "**.\n\n" +
                            "Try asking: *\"Explain normalization using my notes\"*, *\"Give me 2 most important patterns for Google interview from notes\"*, or *\"What topics am I weak in?\"*",
                    groundingModeForNonNoteReply(geminiAttemptFailed),
                    List.of(),
                    false
            );
            case UNRELATED_QUERY -> new FallbackOutcome(
                    "I don't have access to real-time weather forecasts or live external information.\n\n" +
                            "As your **AI ScholarTwin**, I focus on your uploaded study notes, coursework concepts, DSA practice, and interview preparation.",
                    groundingModeForNonNoteReply(geminiAttemptFailed),
                    List.of(),
                    false
            );
            case WEAKNESS_QUERY -> composeWeaknessFallback(memories, geminiAttemptFailed);
            case CAREER_READINESS -> composeCareerFallback(targetRole, memories, geminiAttemptFailed);
            case REVISION_QUERY -> composeInsufficientOrRevisionFallback(memories, geminiAttemptFailed);
            case LEARNING_ADVICE -> new FallbackOutcome(
                    "To advance toward your **" + targetRole + "** goals, focus on:\n\n" +
                            "1. **Complete scheduled Roadmap tasks** in your daily planner.\n" +
                            "2. **Reinforce active recall** on topics due today in Spaced Revision.\n" +
                            "3. **Review uploaded notes** for high-priority gaps.",
                    groundingModeForNonNoteReply(geminiAttemptFailed),
                    List.of(),
                    false
            );
            case QUIZ_GENERATION, INTERVIEW_QUESTIONS ->
                    composeQuestionGenerationFallback(plan, retrieval, geminiAttemptFailed, providerErrorSummary);
            case LIST_OR_RANK, COMPARISON, PROJECT_RECALL, EXPLANATION ->
                    composeAcademicOrDocumentFallback(plan, targetRole, retrieval, geminiAttemptFailed, providerErrorSummary);
        };
    }

    private static String groundingModeForNonNoteReply(boolean geminiAttemptFailed) {
        return geminiAttemptFailed ? "PROVIDER_UNAVAILABLE" : "RULE_BASED_FALLBACK";
    }

    private static FallbackOutcome composeWeaknessFallback(List<UserMemory> memories, boolean geminiAttemptFailed) {
        List<UserMemory> weaknesses = memories.stream()
                .filter(m -> m.getMemoryType() == MemoryType.WEAKNESS)
                .toList();
        if (memories.isEmpty() && weaknesses.isEmpty()) {
            return new FallbackOutcome(
                    "### [Insufficient Context Available]\n\n" +
                            "I cannot diagnose your weakness query because no verified activity records exist in your profile yet. " +
                            "Please complete assessments, log study sessions, or add explicit memories in the Memory Center.",
                    "INSUFFICIENT_CONTEXT",
                    List.of(),
                    false
            );
        }
        if (weaknesses.isEmpty()) {
            return new FallbackOutcome(
                    "You currently have no critical weakness memories recorded in your profile.",
                    groundingModeForNonNoteReply(geminiAttemptFailed),
                    List.of(),
                    false
            );
        }
        StringBuilder sb = new StringBuilder("Based on your **Personalized Learning Memory**, here are your recorded weak areas:\n\n");
        for (UserMemory w : weaknesses) {
            sb.append("- **").append(w.getSummary()).append("**: ").append(w.getContent()).append("\n");
        }
        return new FallbackOutcome(sb.toString().trim(), groundingModeForNonNoteReply(geminiAttemptFailed), List.of(), true);
    }

    private static FallbackOutcome composeCareerFallback(String targetRole, List<UserMemory> memories, boolean geminiAttemptFailed) {
        if (memories.isEmpty()) {
            return new FallbackOutcome(
                    "### [Insufficient Context Available]\n\n" +
                            "I cannot diagnose your career readiness because no verified activity records exist in your profile yet. " +
                            "Please complete assessments, upload your resume, or add skill memories in the Memory Center.",
                    "INSUFFICIENT_CONTEXT",
                    List.of(),
                    false
            );
        }
        StringBuilder sb = new StringBuilder();
        sb.append("Your current profile is calibrated for the **").append(targetRole).append("** benchmark.\n\n");
        List<UserMemory> tech = memories.stream().filter(m -> m.getCategory() == MemoryCategory.TECHNICAL).toList();
        if (!tech.isEmpty()) {
            sb.append("**Verified Active Skills from Profile Memory:**\n");
            for (UserMemory t : tech.stream().limit(5).toList()) {
                sb.append("- ").append(t.getContent()).append("\n");
            }
        }
        return new FallbackOutcome(sb.toString().trim(), groundingModeForNonNoteReply(geminiAttemptFailed), List.of(), true);
    }

    private static FallbackOutcome composeInsufficientOrRevisionFallback(List<UserMemory> memories, boolean geminiAttemptFailed) {
        if (memories.isEmpty()) {
            return new FallbackOutcome(
                    "### [Insufficient Context Available]\n\n" +
                            "I cannot diagnose your revision query because no verified activity records exist in your profile yet. " +
                            "Please complete assessments, log study sessions, or add explicit memories in the Memory Center.",
                    "INSUFFICIENT_CONTEXT",
                    List.of(),
                    false
            );
        }
        StringBuilder sb = new StringBuilder("Based on your **Personalized Learning Memory**, focus revision on:\n\n");
        for (UserMemory m : memories.stream().limit(5).toList()) {
            sb.append("- **").append(m.getSummary()).append("**: ").append(m.getContent()).append("\n");
        }
        return new FallbackOutcome(sb.toString().trim(), groundingModeForNonNoteReply(geminiAttemptFailed), List.of(), true);
    }

    private static FallbackOutcome composeQuestionGenerationFallback(
            QueryPlan plan,
            RetrievalResult retrieval,
            boolean geminiAttemptFailed,
            String providerErrorSummary
    ) {
        List<RankedChunk> chunks = retrieval.relevantChunks();
        if (!chunks.isEmpty()) {
            List<ExtractedNoteItem> items = extractStructuredItems(chunks, plan);
            int targetCount = plan.requestedCount() != null ? plan.requestedCount() : Math.min(3, Math.max(1, items.size()));
            List<ExtractedNoteItem> selected = selectTopDistinctItems(items, targetCount);

            if (!selected.isEmpty()) {
                StringBuilder sb = new StringBuilder();
                if (geminiAttemptFailed) {
                    sb.append("> **Grounded Fallback:** ").append(fallbackBanner(providerErrorSummary)).append("\n\n");
                }
                sb.append("Here ").append(selected.size() == 1 ? "is **1 question" : "are **" + selected.size() + " questions")
                        .append("** grounded directly in your uploaded notes:\n\n");
                for (int i = 0; i < selected.size(); i++) {
                    ExtractedNoteItem item = selected.get(i);
                    sb.append("### Question ").append(i + 1).append(": ").append(item.title()).append("\n");
                    if (plan.taskType() == TaskType.INTERVIEW_QUESTIONS) {
                        sb.append("Explain how **").append(item.title()).append("** works, when you should choose it, and what key tradeoffs or constraints appear in your notes.\n");
                    } else {
                        sb.append("Based on your notes, explain the core idea and practical role of **").append(item.title()).append("**.\n");
                    }
                    sb.append("*Key Reference from Notes ([").append(item.citationLabel()).append("]):* ").append(item.detail()).append("\n\n");
                }
                appendVerifiedSourcesFooter(sb, retrieval.citations());
                return new FallbackOutcome(
                        sb.toString().trim(),
                        geminiAttemptFailed ? "PROVIDER_UNAVAILABLE" : "DOCUMENT_GROUNDED_FALLBACK",
                        retrieval.citations(),
                        true
                );
            }
        }

        // Preserve established offline DBMS quiz when Gemini wasn't failing auth/explicitly missing notes
        String lower = plan.sanitizedQuery().toLowerCase(Locale.ROOT);
        if (!plan.explicitNotesRequested() && !geminiAttemptFailed && (lower.contains("dbms") || lower.contains("database"))) {
            return new FallbackOutcome(
                    dbmsPracticeQuizMarkdown(),
                    "RULE_BASED_FALLBACK",
                    List.of(),
                    false
            );
        }

        return composeNoMatchingNotesResponse(plan, retrieval, geminiAttemptFailed, providerErrorSummary);
    }

    private static FallbackOutcome composeAcademicOrDocumentFallback(
            QueryPlan plan,
            String targetRole,
            RetrievalResult retrieval,
            boolean geminiAttemptFailed,
            String providerErrorSummary
    ) {
        List<RankedChunk> chunks = retrieval.relevantChunks();
        if (!chunks.isEmpty()) {
            List<ExtractedNoteItem> items = extractStructuredItems(chunks, plan);
            StringBuilder sb = new StringBuilder();

            if (geminiAttemptFailed) {
                sb.append("> **Grounded Fallback:** ").append(fallbackBanner(providerErrorSummary)).append("\n\n");
            }

            if (plan.taskType() == TaskType.LIST_OR_RANK) {
                int targetCount = plan.requestedCount() != null ? plan.requestedCount() : Math.min(3, Math.max(1, items.size()));
                List<ExtractedNoteItem> selected = selectTopDistinctItems(items, targetCount);

                if (!selected.isEmpty()) {
                    sb.append("Based directly on your uploaded notes");
                    if (selected.size() < targetCount) {
                        sb.append(" (found **").append(selected.size()).append("** supported ")
                                .append(selected.size() == 1 ? "item" : "items")
                                .append(" out of the ").append(targetCount).append(" requested)");
                    }
                    sb.append(":\n\n");

                    for (int i = 0; i < selected.size(); i++) {
                        ExtractedNoteItem item = selected.get(i);
                        sb.append(i + 1).append(". **").append(item.title()).append("** — ")
                                .append(item.detail())
                                .append(" *([").append(item.citationLabel()).append("])*\n");
                    }
                    appendVaultNotesIfAny(sb, retrieval.vaultNoteSnippets());
                    appendVerifiedSourcesFooter(sb, retrieval.citations());
                    return new FallbackOutcome(
                            sb.toString().trim(),
                            geminiAttemptFailed ? "PROVIDER_UNAVAILABLE" : "DOCUMENT_GROUNDED_FALLBACK",
                            retrieval.citations(),
                            true
                    );
                }
            }

            if (plan.taskType() == TaskType.COMPARISON && !plan.comparedSubjects().isEmpty()) {
                sb.append("Comparison grounded in your uploaded notes (**")
                        .append(String.join(" vs ", plan.comparedSubjects())).append("**):\n\n");
                for (String subject : plan.comparedSubjects()) {
                    List<ExtractedNoteItem> matching = items.stream()
                            .filter(it -> (it.title() + " " + it.detail()).toLowerCase(Locale.ROOT).contains(subject.toLowerCase(Locale.ROOT)))
                            .limit(2)
                            .toList();
                    sb.append("#### ").append(subject).append("\n");
                    if (matching.isEmpty()) {
                        sb.append("- No direct details found for **").append(subject).append("** in the retrieved sections.\n");
                    } else {
                        for (ExtractedNoteItem m : matching) {
                            sb.append("- ").append(m.detail()).append(" *([").append(m.citationLabel()).append("])*\n");
                        }
                    }
                    sb.append("\n");
                }
                appendVerifiedSourcesFooter(sb, retrieval.citations());
                return new FallbackOutcome(
                        sb.toString().trim(),
                        geminiAttemptFailed ? "PROVIDER_UNAVAILABLE" : "DOCUMENT_GROUNDED_FALLBACK",
                        retrieval.citations(),
                        true
                );
            }

            // General grounded explanation synthesized directly from retrieved chunks
            List<ExtractedNoteItem> topFacts = selectTopDistinctItems(items, 4);
            if (!topFacts.isEmpty()) {
                sb.append("Based on your uploaded study materials:\n\n");
                for (ExtractedNoteItem fact : topFacts) {
                    if (!fact.title().equalsIgnoreCase("Key Note")) {
                        sb.append("- **").append(fact.title()).append(":** ").append(fact.detail());
                    } else {
                        sb.append("- ").append(fact.detail());
                    }
                    sb.append(" *([").append(fact.citationLabel()).append("])*\n");
                }
                appendVaultNotesIfAny(sb, retrieval.vaultNoteSnippets());
                appendVerifiedSourcesFooter(sb, retrieval.citations());
                return new FallbackOutcome(
                        sb.toString().trim(),
                        geminiAttemptFailed ? "PROVIDER_UNAVAILABLE" : "DOCUMENT_GROUNDED_FALLBACK",
                        retrieval.citations(),
                        true
                );
            }
        }

        // No relevant uploaded document chunks matched (or all retrieved chunks were irrelevant)
        return composeNoMatchingNotesResponse(plan, retrieval, geminiAttemptFailed, providerErrorSummary);
    }

    private static FallbackOutcome composeNoMatchingNotesResponse(
            QueryPlan plan,
            RetrievalResult retrieval,
            boolean geminiAttemptFailed,
            String providerErrorSummary
    ) {
        String lower = plan.sanitizedQuery().toLowerCase(Locale.ROOT);
        boolean isNormalization = lower.contains("normalization") || lower.contains("normal form")
                || lower.contains("1nf") || lower.contains("2nf") || lower.contains("3nf") || lower.contains("bcnf");
        boolean isPaxos = lower.contains("paxos");

        StringBuilder sb = new StringBuilder();
        if (geminiAttemptFailed) {
            sb.append(fallbackBanner(providerErrorSummary)).append("\n\n");
        }

        if (plan.explicitNotesRequested() || retrieval.candidateChunksRejectedAsIrrelevant()) {
            sb.append("I searched your uploaded study materials, but couldn't find any documents covering this topic in your vault. ");
            sb.append("Please check that the relevant PDF or lecture notes are uploaded and processed cleanly.");
            if (isNormalization || isPaxos) {
                sb.append("\n\n---\n\n*General Reference (Not from your uploaded notes):*\n\n");
                sb.append(isNormalization ? normalizationReferenceMarkdown() : paxosReferenceMarkdown());
                return new FallbackOutcome(
                        sb.toString().trim(),
                        geminiAttemptFailed ? "PROVIDER_UNAVAILABLE" : "RULE_BASED_FALLBACK",
                        List.of(),
                        false
                );
            }
            return new FallbackOutcome(
                    sb.toString().trim(),
                    geminiAttemptFailed ? "PROVIDER_UNAVAILABLE" : "INSUFFICIENT_CONTEXT",
                    List.of(),
                    false
            );
        }

        // General reference query when Gemini is not configured locally
        if (!geminiAttemptFailed && isNormalization) {
            return new FallbackOutcome(normalizationReferenceMarkdown(), "RULE_BASED_FALLBACK", List.of(), false);
        }
        if (!geminiAttemptFailed && isPaxos) {
            return new FallbackOutcome(paxosReferenceMarkdown(), "RULE_BASED_FALLBACK", List.of(), false);
        }

        if (!retrieval.vaultNoteSnippets().isEmpty()) {
            sb.append("I found matching notes in your Knowledge Vault:\n\n");
            for (String note : retrieval.vaultNoteSnippets()) {
                sb.append("- ").append(note).append("\n");
            }
            return new FallbackOutcome(
                    sb.toString().trim(),
                    geminiAttemptFailed ? "PROVIDER_UNAVAILABLE" : "RULE_BASED_FALLBACK",
                    List.of(),
                    true
            );
        }

        if (geminiAttemptFailed) {
            sb.append("Additionally, none of your uploaded documents contained verified information matching this request, so I cannot provide a grounded answer right now.");
            return new FallbackOutcome(sb.toString().trim(), "PROVIDER_UNAVAILABLE", List.of(), false);
        }

        return new FallbackOutcome(
                "I couldn't find relevant content in your uploaded notes for this request, and live Gemini AI is not configured in this environment. " +
                        "Upload study materials covering this topic or configure `GEMINI_API_KEY` for full reasoning.",
                "INSUFFICIENT_CONTEXT",
                List.of(),
                false
        );
    }

    private static String fallbackBanner(String providerErrorSummary) {
        return (providerErrorSummary != null && !providerErrorSummary.isBlank())
                ? providerErrorSummary
                : "Live Gemini AI is currently unavailable.";
    }

    private static List<ExtractedNoteItem> extractStructuredItems(List<RankedChunk> chunks, QueryPlan plan) {
        List<ExtractedNoteItem> items = new ArrayList<>();
        for (RankedChunk rc : chunks) {
            String text = rc.chunk().getChunkText().replace("\r\n", "\n").trim();
            String[] lines = text.split("\\n+");

            for (int i = 0; i < lines.length; i++) {
                String line = lines[i].trim();
                if (line.isEmpty()) continue;

                String candidate = line;
                Matcher bullet = NUMBERED_OR_BULLET_LINE.matcher(line);
                if (bullet.matches()) {
                    candidate = bullet.group(1).trim();
                }

                Matcher titleColon = TITLE_COLON_PATTERN.matcher(candidate);
                if (titleColon.matches()) {
                    String title = cleanMarkdownToken(titleColon.group(1));
                    StringBuilder detail = new StringBuilder(cleanMarkdownToken(titleColon.group(2)));
                    // Append immediate continuation line if it explains the same item
                    if (i + 1 < lines.length && !NUMBERED_OR_BULLET_LINE.matcher(lines[i + 1]).matches()
                            && !TITLE_COLON_PATTERN.matcher(lines[i + 1].trim()).matches()) {
                        String nextLine = cleanMarkdownToken(lines[i + 1]);
                        if (!nextLine.isEmpty() && detail.length() + nextLine.length() < 340) {
                            detail.append(" ").append(nextLine);
                            i++;
                        }
                    }
                    double itemScore = scoreExtractedItem(title + " " + detail, rc.score(), plan);
                    items.add(new ExtractedNoteItem(title, detail.toString(), rc.documentTitle(), rc.startPage(), rc.endPage(), itemScore));
                    continue;
                }

                if (bullet.matches() && candidate.length() >= 18) {
                    String title = inferShortHeading(candidate);
                    double itemScore = scoreExtractedItem(candidate, rc.score(), plan);
                    items.add(new ExtractedNoteItem(title, cleanMarkdownToken(candidate), rc.documentTitle(), rc.startPage(), rc.endPage(), itemScore));
                }
            }

            // Fallback sentence extraction if chunk contains prose without bullet/title formatting
            if (items.stream().noneMatch(it -> it.sourceTitle().equals(rc.documentTitle()) && it.startPage() == rc.startPage())) {
                String[] sentences = text.split("(?<=[.!?])\\s+");
                for (String sentence : sentences) {
                    String cleaned = cleanMarkdownToken(sentence);
                    if (cleaned.length() >= 25) {
                        double itemScore = scoreExtractedItem(cleaned, rc.score(), plan);
                        items.add(new ExtractedNoteItem("Key Note", cleaned, rc.documentTitle(), rc.startPage(), rc.endPage(), itemScore));
                    }
                }
            }
        }

        items.sort(Comparator.comparingDouble(ExtractedNoteItem::relevanceScore).reversed());
        return items;
    }

    private static double scoreExtractedItem(String content, double parentChunkScore, QueryPlan plan) {
        String lower = content.toLowerCase(Locale.ROOT);
        double score = parentChunkScore;

        for (String term : plan.primaryTerms()) {
            if (lower.contains(term)) {
                score += 2.5;
            }
        }
        if (plan.rankingRequested()) {
            if (lower.contains("most important") || lower.contains("high frequency") || lower.contains("top")
                    || lower.contains("essential") || lower.contains("frequently asked")
                    || lower.contains("critical") || lower.contains("recommended")
                    || lower.contains("#1") || lower.contains("#2")) {
                score += 3.0;
            }
            if (lower.contains("google") || lower.contains("interview") || lower.contains("complexity") || lower.contains("o(")) {
                score += 1.5;
            }
        }
        return score;
    }

    private static List<ExtractedNoteItem> selectTopDistinctItems(List<ExtractedNoteItem> items, int maxCount) {
        List<ExtractedNoteItem> result = new ArrayList<>();
        Set<String> seenKeys = new HashSet<>();
        for (ExtractedNoteItem item : items) {
            String key = (item.title().equalsIgnoreCase("Key Note") ? item.detail() : item.title())
                    .toLowerCase(Locale.ROOT)
                    .replaceAll("[^a-z0-9]", "");
            if (seenKeys.add(key)) {
                result.add(item);
                if (result.size() >= maxCount) {
                    break;
                }
            }
        }
        return result;
    }

    private static String inferShortHeading(String text) {
        String cleaned = cleanMarkdownToken(text);
        int sep = cleaned.indexOf(" - ");
        if (sep > 3 && sep < 55) {
            return cleaned.substring(0, sep).trim();
        }
        String[] words = cleaned.split("\\s+");
        if (words.length <= 5) return cleaned;
        return String.join(" ", Arrays.copyOfRange(words, 0, 5)) + "...";
    }

    private static String cleanMarkdownToken(String raw) {
        if (raw == null) return "";
        return raw.replaceAll("\\*{1,2}", "").replaceAll("`", "").trim();
    }

    private static void appendVaultNotesIfAny(StringBuilder sb, List<String> vaultSnippets) {
        if (vaultSnippets == null || vaultSnippets.isEmpty()) return;
        sb.append("\n### Matching Vault Notes\n");
        for (String note : vaultSnippets) {
            sb.append("- ").append(note).append("\n");
        }
    }

    private static void appendVerifiedSourcesFooter(StringBuilder sb, List<DocumentCitationItem> citations) {
        if (citations == null || citations.isEmpty()) return;
        sb.append("\n### Verified Course Material Sources\n");
        for (DocumentCitationItem cite : citations) {
            sb.append("- **[Document: ").append(cite.documentTitle()).append(" (Pages ").append(cite.startPage())
                    .append("-").append(cite.endPage()).append(")]**\n")
                    .append("  > \"").append(cite.excerpt()).append("\"\n");
        }
    }

    private static String normalizationReferenceMarkdown() {
        return """
                ### Database Normalization

                **Database Normalization** is the systematic process of organizing fields and tables of a relational database to minimize data redundancy and eliminate insertion, update, and deletion anomalies.

                | Normal Form | Core Rule | Anomaly Eliminated |
                | :--- | :--- | :--- |
                | **1NF** (First Normal Form) | Atomic (single) column values with no repeating groups and a unique primary key. | Multivalued attributes |
                | **2NF** (Second Normal Form) | Meets 1NF and all non-key attributes are fully functionally dependent on the entire primary key. | Partial functional dependency |
                | **3NF** (Third Normal Form) | Meets 2NF and has no transitive dependencies among non-prime attributes. | Transitive dependency ($X \\to Y \\to Z$) |
                | **BCNF** (Boyce-Codd) | For every non-trivial functional dependency $X \\to Y$, $X$ must be a superkey. | Overlapping candidate-key anomalies |
                """.trim();
    }

    private static String paxosReferenceMarkdown() {
        return """
                ### Paxos Consensus Algorithm

                **Paxos** achieves fault-tolerant agreement across distributed nodes over an asynchronous network:
                1. **Phase 1a/1b (Prepare & Promise):** A Proposer sends proposal number $n$; Acceptors promise not to accept proposals $< n$ and return any prior accepted value.
                2. **Phase 2a/2b (Accept & Accepted):** Once a quorum promises, the Proposer proposes value $v$, achieving consensus when a majority ($N/2 + 1$) accepts.
                """.trim();
    }

    private static String dbmsPracticeQuizMarkdown() {
        return """
                Here are **5 practice questions on Database Management Systems (DBMS)** to test your knowledge:

                ### Question 1: Normalization
                What is the primary objective of normalizing a relational database to Third Normal Form (3NF)?
                - **A)** Eliminating all foreign key constraints
                - **B)** Removing transitive dependencies on the primary key
                - **C)** Ensuring every attribute is multivalued
                - **D)** Combining all tables into a single wide schema
                *Answer: **B** — 3NF requires a relation to be in 2NF with no transitive dependencies.*

                ### Question 2: ACID Properties
                Which ACID property ensures that once a transaction commits, its updates survive a crash?
                - **A)** Atomicity  - **B)** Consistency  - **C)** Isolation  - **D)** Durability
                *Answer: **D** — Durability guarantees committed updates persist in non-volatile write-ahead logs.*

                ### Question 3: Indexing Data Structures
                Why are B+ Trees preferred over Hash Tables for range queries (`BETWEEN`)?
                - **A)** O(1) point lookups  - **B)** Linked sorted leaf nodes  - **C)** Smaller disk size  - **D)** No equality support
                *Answer: **B** — Linked leaf nodes enable sequential range scans.*

                ### Question 4: Concurrency Control
                In Two-Phase Locking (2PL), what characterizes the Shrinking Phase?
                - **A)** Acquiring locks only  - **B)** Shrinking buffer pool  - **C)** Releasing locks only, acquiring none  - **D)** Converting all locks to shared
                *Answer: **C** — Once a lock is released, no new locks may be acquired.*

                ### Question 5: SQL & Views
                What distinguishes a Materialized View from a standard View?
                - **A)** Standard views store disk data  - **B)** Materialized Views persist cached query results on disk; standard Views store the query definition
                - **C)** Materialized Views forbid indexes  - **D)** Standard Views disallow SELECT
                *Answer: **B** — Materialized views cache results physically and are refreshed periodically.*
                """.trim();
    }
}
