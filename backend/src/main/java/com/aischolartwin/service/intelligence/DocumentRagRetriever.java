package com.aischolartwin.service.intelligence;

import com.aischolartwin.dto.intelligence.AiTwinChatDtos.DocumentCitationItem;
import com.aischolartwin.entity.Document;
import com.aischolartwin.entity.DocumentChunk;
import com.aischolartwin.entity.KnowledgeItem;
import com.aischolartwin.entity.User;
import com.aischolartwin.repository.DocumentChunkRepository;
import com.aischolartwin.repository.KnowledgeItemRepository;
import org.springframework.data.domain.PageRequest;

import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Retrieves, scores, diversifies across uploaded documents, and relevance-filters
 * academic chunks and knowledge notes for grounded RAG answering.
 */
final class DocumentRagRetriever {

    private static final int MAX_CHUNKS_PER_QUERY = 8;
    private static final int MAX_SELECTED_CHUNKS = 5;
    private static final int MAX_CHUNKS_PER_DOCUMENT = 3;
    private static final double MIN_RELEVANCE_SCORE = 3.0;

    private static final Set<String> BROAD_CONTEXT_TERMS = Set.of(
            "interview", "interviews", "coding", "problem", "problems", "study", "guide",
            "concept", "concepts", "topic", "topics", "practice", "example", "examples"
    );

    record RankedChunk(
            DocumentChunk chunk,
            String documentTitle,
            int startPage,
            int endPage,
            double score,
            int primaryTermHits
    ) {}

    record RetrievalResult(
            List<RankedChunk> relevantChunks,
            List<DocumentCitationItem> citations,
            List<String> vaultNoteSnippets,
            boolean candidateChunksRejectedAsIrrelevant
    ) {
        String toPromptDocumentContext() {
            if (relevantChunks.isEmpty()) {
                return "";
            }
            StringBuilder sb = new StringBuilder("--- RETRIEVED ACADEMIC DOCUMENTS ---\n");
            for (RankedChunk rc : relevantChunks) {
                sb.append("[Document: ").append(rc.documentTitle())
                        .append(" (Pages ").append(rc.startPage()).append("-").append(rc.endPage()).append(")]\n")
                        .append(rc.chunk().getChunkText()).append("\n\n");
            }
            return sb.toString();
        }

        String toPromptVaultContext() {
            if (vaultNoteSnippets.isEmpty()) {
                return "";
            }
            StringBuilder sb = new StringBuilder("--- VAULT REFERENCES ---\n");
            for (String snippet : vaultNoteSnippets) {
                sb.append(snippet).append("\n");
            }
            return sb.toString();
        }
    }

    private DocumentRagRetriever() {}

    static RetrievalResult retrieve(
            User user,
            Long documentId,
            RagQueryAnalyzer.QueryPlan plan,
            DocumentChunkRepository chunkRepository,
            KnowledgeItemRepository knowledgeItemRepository
    ) {
        List<String> vaultSnippets = retrieveRelevantVaultNotes(user, plan, knowledgeItemRepository);

        if (chunkRepository == null) {
            return new RetrievalResult(List.of(), List.of(), vaultSnippets, false);
        }

        Map<Long, DocumentChunk> candidates = new LinkedHashMap<>();
        for (String term : plan.retrievalTerms()) {
            List<DocumentChunk> fetched = (documentId != null)
                    ? chunkRepository.findByDocumentIdAndUserAndKeyword(documentId, user, term, PageRequest.of(0, MAX_CHUNKS_PER_QUERY))
                    : chunkRepository.findByUserAndKeyword(user, term, PageRequest.of(0, MAX_CHUNKS_PER_QUERY));
            addCandidates(candidates, fetched);
        }

        // Pull recent chunks as an additional pool when keyword matches are sparse (e.g. different phrasing)
        if (candidates.size() < MAX_SELECTED_CHUNKS) {
            List<DocumentChunk> recent = (documentId != null)
                    ? chunkRepository.findByDocumentIdAndUserAndKeyword(documentId, user, "", PageRequest.of(0, 12))
                    : chunkRepository.findRecentByUser(user, PageRequest.of(0, 20));
            addCandidates(candidates, recent);
        }

        if (candidates.isEmpty()) {
            return new RetrievalResult(List.of(), List.of(), vaultSnippets, false);
        }

        List<RankedChunk> scored = new ArrayList<>();
        for (DocumentChunk chunk : candidates.values()) {
            if (chunk.getChunkText() == null || chunk.getChunkText().isBlank()) {
                continue;
            }
            RankedChunk ranked = scoreCandidate(chunk, plan);
            if (passesRelevanceGate(ranked, plan)) {
                scored.add(ranked);
            }
        }

        boolean rejectedIrrelevant = scored.isEmpty();

        scored.sort(Comparator
                .comparingDouble(RankedChunk::score).reversed()
                .thenComparingInt(rc -> rc.chunk().getChunkIndex()));

        List<RankedChunk> diversified = diversifyAcrossDocuments(scored);
        List<DocumentCitationItem> citations = new ArrayList<>();
        for (RankedChunk rc : diversified) {
            String text = rc.chunk().getChunkText().trim();
            String excerpt = text.length() > 260 ? text.substring(0, 260).trim() + "..." : text;
            Document doc = rc.chunk().getDocument();
            citations.add(new DocumentCitationItem(
                    doc != null ? doc.getId() : null,
                    rc.documentTitle(),
                    rc.startPage(),
                    rc.endPage(),
                    excerpt
            ));
        }

        return new RetrievalResult(diversified, citations, vaultSnippets, rejectedIrrelevant);
    }

    private static void addCandidates(Map<Long, DocumentChunk> target, List<DocumentChunk> incoming) {
        if (incoming == null) return;
        for (DocumentChunk chunk : incoming) {
            if (chunk != null && chunk.getChunkText() != null) {
                Long key = chunk.getId() != null ? chunk.getId() : (long) System.identityHashCode(chunk);
                target.putIfAbsent(key, chunk);
            }
        }
    }

    private static RankedChunk scoreCandidate(DocumentChunk chunk, RagQueryAnalyzer.QueryPlan plan) {
        Document doc = chunk.getDocument();
        String title = (doc != null && doc.getOriginalFilename() != null && !doc.getOriginalFilename().isBlank())
                ? doc.getOriginalFilename() : "Academic Document";
        int startPage = chunk.getStartPage() > 0 ? chunk.getStartPage() : 1;
        int endPage = chunk.getEndPage() > 0 ? chunk.getEndPage() : startPage;

        String lowerText = chunk.getChunkText().toLowerCase(Locale.ROOT);
        String lowerTitle = title.toLowerCase(Locale.ROOT);

        double score = 0.0;
        int primaryHits = 0;
        int specificPrimaryTerms = 0;
        int specificPrimaryHits = 0;

        for (String term : plan.primaryTerms()) {
            boolean isBroad = BROAD_CONTEXT_TERMS.contains(term);
            if (!isBroad) specificPrimaryTerms++;

            String stem = (term.endsWith("s") && term.length() > 4) ? term.substring(0, term.length() - 1) : term;
            int occurrences = countTermOccurrences(lowerText, term);
            if (occurrences == 0 && !stem.equals(term)) {
                occurrences = countTermOccurrences(lowerText, stem);
            }

            boolean inTitle = lowerTitle.contains(term) || (!stem.equals(term) && lowerTitle.contains(stem));
            if (occurrences > 0 || inTitle) {
                primaryHits++;
                if (!isBroad) specificPrimaryHits++;
                if (occurrences > 0) {
                    score += isBroad ? 2.0 : 4.0;
                    score += Math.min(1.5, 0.5 * (occurrences - 1));
                }
                if (inTitle) {
                    score += 2.0;
                }
            }
        }

        // Secondary credit for synonym/paraphrase matches when direct query terms differ in wording
        int secondaryHits = 0;
        for (String term : plan.retrievalTerms()) {
            if (plan.primaryTerms().contains(term)) continue;
            if (countTermOccurrences(lowerText, term) > 0) {
                secondaryHits++;
                score += 1.75;
            }
        }

        // Penalize chunks that match only one generic word while ignoring all specific topic words
        if (specificPrimaryTerms > 0 && specificPrimaryHits == 0 && secondaryHits == 0) {
            score = Math.min(score, 1.5);
        }

        if (plan.rankingRequested()) {
            if (lowerText.contains("important") || lowerText.contains("frequency") || lowerText.contains("high-yield")
                    || lowerText.contains("essential") || lowerText.contains("top") || lowerText.contains("interview")) {
                score += 1.5;
            }
        }

        return new RankedChunk(chunk, title, startPage, endPage, score, primaryHits + secondaryHits);
    }

    private static boolean passesRelevanceGate(RankedChunk ranked, RagQueryAnalyzer.QueryPlan plan) {
        if (plan.primaryTerms().isEmpty()) {
            return plan.explicitNotesRequested() && !ranked.chunk().getChunkText().isBlank();
        }
        return ranked.primaryTermHits() > 0 && ranked.score() >= MIN_RELEVANCE_SCORE;
    }

    private static List<RankedChunk> diversifyAcrossDocuments(List<RankedChunk> sorted) {
        List<RankedChunk> selected = new ArrayList<>();
        Map<String, Integer> perDocCounts = new HashMap<>();

        for (RankedChunk rc : sorted) {
            String docKey = (rc.chunk().getDocument() != null && rc.chunk().getDocument().getId() != null)
                    ? "id:" + rc.chunk().getDocument().getId()
                    : "title:" + rc.documentTitle();
            int count = perDocCounts.getOrDefault(docKey, 0);
            if (count >= MAX_CHUNKS_PER_DOCUMENT) {
                continue;
            }
            selected.add(rc);
            perDocCounts.put(docKey, count + 1);
            if (selected.size() >= MAX_SELECTED_CHUNKS) {
                break;
            }
        }
        return selected;
    }

    private static int countTermOccurrences(String text, String term) {
        if (term == null || term.isBlank()) return 0;
        Pattern p = Pattern.compile("\\b" + Pattern.quote(term.toLowerCase(Locale.ROOT)) + "(?:s|es|ed|ing)?\\b");
        Matcher m = p.matcher(text);
        int count = 0;
        while (m.find()) {
            count++;
            if (count >= 6) break;
        }
        if (count == 0 && term.length() >= 4 && text.contains(term)) {
            return 1;
        }
        return count;
    }

    private static List<String> retrieveRelevantVaultNotes(
            User user,
            RagQueryAnalyzer.QueryPlan plan,
            KnowledgeItemRepository knowledgeItemRepository
    ) {
        if (knowledgeItemRepository == null) return List.of();
        try {
            List<KnowledgeItem> notes = knowledgeItemRepository.findByUserOrderByUpdatedAtDesc(user);
            if (notes == null || notes.isEmpty()) return List.of();

            List<String> snippets = new ArrayList<>();
            for (KnowledgeItem item : notes) {
                if (item.getTitle() == null && item.getContent() == null) continue;
                String title = item.getTitle() != null ? item.getTitle() : "Knowledge Note";
                String content = item.getContent() != null ? item.getContent() : "";
                String combined = (title + " " + content).toLowerCase(Locale.ROOT);

                boolean titleDirectHit = item.getTitle() != null && !item.getTitle().isBlank()
                        && plan.sanitizedQuery().toLowerCase(Locale.ROOT).contains(item.getTitle().toLowerCase(Locale.ROOT));
                boolean termHit = plan.primaryTerms().stream().anyMatch(combined::contains);

                if (titleDirectHit || termHit) {
                    String preview = content.length() > 280 ? content.substring(0, 280).trim() + "..." : content.trim();
                    snippets.add(preview.isEmpty()
                            ? "Knowledge Item: " + title
                            : "Knowledge Item: " + title + " — " + preview);
                    if (snippets.size() >= 3) break;
                }
            }
            return snippets;
        } catch (Exception ignored) {
            return List.of();
        }
    }
}
