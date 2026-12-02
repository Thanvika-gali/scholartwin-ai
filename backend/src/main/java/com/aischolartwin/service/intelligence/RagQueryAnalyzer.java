package com.aischolartwin.service.intelligence;

import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Analyzes user chat prompts into structured intent, task type, requested item count,
 * explicit note-grounding signals, and normalized retrieval terms.
 */
final class RagQueryAnalyzer {

    enum TaskType {
        GREETING,
        INTRO_HELP,
        UNRELATED_QUERY,
        QUIZ_GENERATION,
        INTERVIEW_QUESTIONS,
        LIST_OR_RANK,
        COMPARISON,
        WEAKNESS_QUERY,
        LEARNING_ADVICE,
        CAREER_READINESS,
        REVISION_QUERY,
        PROJECT_RECALL,
        EXPLANATION
    }

    record QueryPlan(
            String sanitizedQuery,
            TaskType taskType,
            String legacyIntent,
            Integer requestedCount,
            boolean explicitNotesRequested,
            boolean rankingRequested,
            List<String> primaryTerms,
            List<String> retrievalTerms,
            List<String> comparedSubjects
    ) {}

    private static final Pattern NOTES_REFERENCE_PATTERN = Pattern.compile(
            "\\b(notes?|pdfs?|uploaded|upload|documents?|docs?|slides?|lecture|course\\s+materials?|study\\s+materials?|handouts?|vault|my\\s+files?)\\b",
            Pattern.CASE_INSENSITIVE
    );

    private static final Pattern RANKING_PATTERN = Pattern.compile(
            "\\b(most\\s+important|top|best|priority|essential|key|rank|recommend(?:ed)?|frequently\\s+asked|high[-\\s]?yield|crucial|critical|core)\\b",
            Pattern.CASE_INSENSITIVE
    );

    private static final Pattern COUNT_DIGIT_PATTERN = Pattern.compile(
            "(?:give\\s+me|list|show|top|best|pick|select|find|identify|recommend|name|provide|generate|create|share)?\\s*\\b(\\d{1,2})\\b\\s*(?:most|top|best|key|important|main|essential|interview|practice|study|coding|relevant)?",
            Pattern.CASE_INSENSITIVE
    );

    private static final Map<String, Integer> WORD_NUMBERS = Map.ofEntries(
            Map.entry("one", 1), Map.entry("two", 2), Map.entry("three", 3), Map.entry("four", 4),
            Map.entry("five", 5), Map.entry("six", 6), Map.entry("seven", 7), Map.entry("eight", 8),
            Map.entry("nine", 9), Map.entry("ten", 10)
    );

    private static final Set<String> STOP_WORDS = Set.of(
            "what", "is", "the", "how", "to", "explain", "in", "for", "a", "an", "and", "or", "of",
            "my", "your", "can", "you", "tell", "me", "about", "with", "from", "at", "by", "this",
            "that", "are", "was", "were", "be", "been", "being", "have", "has", "had", "do", "does",
            "did", "show", "give", "provide", "find", "identify", "recommend", "list", "select",
            "pick", "share", "make", "notes", "note", "using", "document", "documents", "pdf",
            "pdfs", "slides", "material", "materials", "uploaded", "upload", "course", "coursework",
            "please", "help", "most", "important", "top", "best", "key", "main", "essential",
            "crucial", "useful", "relevant", "should", "focus", "based", "could", "would",
            "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
            "details", "overview", "summarize", "summary", "compare", "difference", "between", "vs",
            "versus", "why", "which", "when", "where", "who"
    );

    private static final Map<String, List<String>> SYNONYM_EXPANSIONS = Map.ofEntries(
            Map.entry("pattern", List.of("technique", "approach", "strategy")),
            Map.entry("patterns", List.of("pattern", "technique", "approach")),
            Map.entry("interview", List.of("coding", "problem", "solution", "complexity")),
            Map.entry("google", List.of("faang", "interview", "coding")),
            Map.entry("guarantee", List.of("ensures", "safety", "agreement")),
            Map.entry("guarantees", List.of("ensures", "safety", "agreement")),
            Map.entry("manage", List.of("ensures", "handles", "tolerates")),
            Map.entry("partition", List.of("partitions", "failure", "quorum")),
            Map.entry("partitions", List.of("partition", "failure", "quorum")),
            Map.entry("complexity", List.of("big-o", "runtime", "space", "time")),
            Map.entry("concurrency", List.of("locking", "lock", "mutex", "semaphore", "thread", "transaction", "2pl", "isolation")),
            Map.entry("synchronization", List.of("mutex", "semaphore", "lock", "thread", "concurrency")),
            Map.entry("normalize", List.of("normalization", "1nf", "2nf", "3nf", "bcnf")),
            Map.entry("normalization", List.of("normal", "1nf", "2nf", "3nf", "bcnf"))
    );

    private RagQueryAnalyzer() {}

    static QueryPlan analyze(String sanitizedQuery) {
        String query = sanitizedQuery == null ? "" : sanitizedQuery.trim();
        String lower = query.toLowerCase(Locale.ROOT);

        boolean explicitNotesRequested = NOTES_REFERENCE_PATTERN.matcher(lower).find();
        boolean rankingRequested = RANKING_PATTERN.matcher(lower).find();
        Integer requestedCount = extractRequestedCount(lower);
        List<String> comparedSubjects = extractComparedSubjects(query);

        TaskType taskType = classifyTaskType(lower, requestedCount, rankingRequested, comparedSubjects);
        String legacyIntent = toLegacyIntent(taskType);

        List<String> primaryTerms = extractPrimaryTerms(lower);
        List<String> retrievalTerms = buildRetrievalTerms(primaryTerms, explicitNotesRequested);

        return new QueryPlan(
                query,
                taskType,
                legacyIntent,
                requestedCount,
                explicitNotesRequested,
                rankingRequested,
                primaryTerms,
                retrievalTerms,
                comparedSubjects
        );
    }

    private static TaskType classifyTaskType(String lower, Integer requestedCount, boolean rankingRequested, List<String> comparedSubjects) {
        if (isGreeting(lower)) return TaskType.GREETING;
        if (isHelpOrIntro(lower)) return TaskType.INTRO_HELP;
        if (isUnrelatedQuery(lower)) return TaskType.UNRELATED_QUERY;

        boolean hasQuestionWord = lower.contains("question") || lower.contains("quiz") || lower.contains("mcq") || lower.contains("practice test");
        boolean asksForGeneration = lower.contains("give me") || lower.contains("generate") || lower.contains("create")
                || lower.contains("test me") || lower.contains("ask me") || lower.contains("prepare")
                || lower.matches(".*\\d+\\s+questions?.*");

        if (lower.contains("interview") && hasQuestionWord) {
            return TaskType.INTERVIEW_QUESTIONS;
        }
        if (hasQuestionWord && asksForGeneration) {
            return TaskType.QUIZ_GENERATION;
        }
        if (!comparedSubjects.isEmpty() || lower.contains("compare ") || lower.contains("difference between") || lower.contains(" vs ")) {
            return TaskType.COMPARISON;
        }
        if (requestedCount != null || rankingRequested || lower.matches(".*\\b(list|recommend|which\\s+.*should\\s+i)\\b.*")) {
            return TaskType.LIST_OR_RANK;
        }
        if (lower.contains("weak") || lower.contains("gap") || lower.contains("struggle") || lower.contains("difficulty")) {
            return TaskType.WEAKNESS_QUERY;
        }
        if (lower.contains("learn next") || lower.contains("roadmap") || lower.contains("what should i learn") || lower.contains("study plan")) {
            return TaskType.LEARNING_ADVICE;
        }
        if (lower.contains("role") || lower.contains("job") || lower.contains("career") || lower.contains("resume") || lower.contains("prepared")) {
            return TaskType.CAREER_READINESS;
        }
        if (lower.contains("revise") || lower.contains("review") || lower.contains("flashcard") || lower.contains("forget")) {
            return TaskType.REVISION_QUERY;
        }
        if (lower.contains("decision") || lower.contains("previous") || lower.contains("project")) {
            return TaskType.PROJECT_RECALL;
        }
        return TaskType.EXPLANATION;
    }

    private static String toLegacyIntent(TaskType taskType) {
        return switch (taskType) {
            case GREETING -> "GREETING";
            case INTRO_HELP -> "INTRO_HELP";
            case UNRELATED_QUERY -> "UNRELATED_QUERY";
            case QUIZ_GENERATION, INTERVIEW_QUESTIONS -> "QUIZ_GENERATION";
            case WEAKNESS_QUERY -> "WEAKNESS_QUERY";
            case LEARNING_ADVICE -> "LEARNING_ADVICE";
            case CAREER_READINESS -> "CAREER_READINESS";
            case REVISION_QUERY -> "REVISION_QUERY";
            case PROJECT_RECALL -> "PROJECT_RECALL";
            case LIST_OR_RANK, COMPARISON, EXPLANATION -> "CONCEPT_EXPLANATION";
        };
    }

    private static boolean isGreeting(String lower) {
        return lower.matches("^(hi|hello|hey|greetings|howdy|good\\s+(morning|afternoon|evening|day))(\\s+(there|twin|ai|scholar|bot))?[!.]*$");
    }

    private static boolean isHelpOrIntro(String lower) {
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

    private static boolean isUnrelatedQuery(String lower) {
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

    static Integer extractRequestedCount(String lower) {
        if (lower == null || lower.isBlank()) return null;
        // Skip normal-form tokens such as 1nf/2nf/3nf
        String cleaned = lower.replaceAll("\\b[1-5]nf\\b", " ");

        Matcher digitMatcher = COUNT_DIGIT_PATTERN.matcher(cleaned);
        while (digitMatcher.find()) {
            String numStr = digitMatcher.group(1);
            if (numStr != null) {
                int val = Integer.parseInt(numStr);
                if (val >= 1 && val <= 15) {
                    return val;
                }
            }
        }

        String[] tokens = cleaned.replaceAll("[^a-z0-9\\s]", " ").split("\\s+");
        for (String token : tokens) {
            Integer mapped = WORD_NUMBERS.get(token);
            if (mapped != null) {
                return mapped;
            }
        }
        return null;
    }

    private static List<String> extractComparedSubjects(String query) {
        Matcher m = Pattern.compile("(?i)(?:compare|difference\\s+between)\\s+([a-zA-Z0-9+.#\\s-]+?)\\s+(?:and|vs\\.?|versus)\\s+([a-zA-Z0-9+.#\\s-]+?)(?:\\s+(?:from|in|using)\\b|[?.!]|$)").matcher(query);
        if (m.find()) {
            String left = m.group(1).trim();
            String right = m.group(2).trim();
            if (!left.isEmpty() && !right.isEmpty()) {
                return List.of(left, right);
            }
        }
        Matcher vs = Pattern.compile("(?i)\\b([a-zA-Z0-9+.#-]+)\\s+vs\\.?\\s+([a-zA-Z0-9+.#-]+)\\b").matcher(query);
        if (vs.find()) {
            return List.of(vs.group(1).trim(), vs.group(2).trim());
        }
        return List.of();
    }

    private static List<String> extractPrimaryTerms(String lower) {
        String[] words = lower.replaceAll("[^a-z0-9+.#\\s-]", " ").split("\\s+");
        LinkedHashSet<String> terms = new LinkedHashSet<>();
        for (String w : words) {
            String cleaned = w.replaceAll("^[\\W_]+|[\\W_]+$", "");
            if (cleaned.length() >= 3 && !STOP_WORDS.contains(cleaned) && !cleaned.matches("\\d+")) {
                terms.add(cleaned);
            } else if (cleaned.equals("dp") || cleaned.equals("os") || cleaned.equals("db") || cleaned.equals("ai")) {
                terms.add(cleaned);
            }
        }
        return List.copyOf(terms);
    }

    private static List<String> buildRetrievalTerms(List<String> primaryTerms, boolean explicitNotesRequested) {
        LinkedHashSet<String> terms = new LinkedHashSet<>();
        for (String term : primaryTerms) {
            terms.add(term);
            if (term.endsWith("s") && term.length() > 4) {
                terms.add(term.substring(0, term.length() - 1));
            }
            List<String> expansions = SYNONYM_EXPANSIONS.get(term);
            if (expansions != null) {
                terms.addAll(expansions);
            }
        }
        if (terms.isEmpty() && explicitNotesRequested) {
            terms.add("important");
            terms.add("summary");
        }
        return terms.stream().limit(10).toList();
    }
}
