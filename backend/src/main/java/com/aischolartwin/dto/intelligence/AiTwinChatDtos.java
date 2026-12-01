package com.aischolartwin.dto.intelligence;

import com.aischolartwin.entity.intelligence.MemoryCategory;

import java.util.List;

public class AiTwinChatDtos {

    public record ChatMessageRequest(
            String message,
            String prompt,
            String conversationTopic,
            List<MemoryCategory> includeContextCategories,
            Long documentId
    ) {
        public ChatMessageRequest(String message, String conversationTopic, List<MemoryCategory> includeContextCategories) {
            this(message, null, conversationTopic, includeContextCategories, null);
        }

        public ChatMessageRequest(String message, String prompt, String conversationTopic, List<MemoryCategory> includeContextCategories) {
            this(message, prompt, conversationTopic, includeContextCategories, null);
        }

        public String effectiveMessage() {
            if (message != null && !message.isBlank()) return message.trim();
            if (prompt != null && !prompt.isBlank()) return prompt.trim();
            return "";
        }
    }

    public record MemoryContextItem(
            Long memoryId,
            MemoryCategory category,
            String summary,
            String content
    ) {}

    public record DocumentCitationItem(
            Long documentId,
            String documentTitle,
            int startPage,
            int endPage,
            String excerpt
    ) {}

    public record ChatMessageResponse(
            String response,
            String reply,
            String intent,
            String groundingMode,
            List<MemoryContextItem> usedMemories,
            List<MemoryContextItem> groundedMemories,
            List<DocumentCitationItem> documentCitations,
            List<String> suggestedFollowUps,
            int candidateMemoriesIdentifiedCount,
            long latencyMs,
            String providerNotice
    ) {
        public ChatMessageResponse(
                String response,
                String reply,
                String intent,
                String groundingMode,
                List<MemoryContextItem> usedMemories,
                List<MemoryContextItem> groundedMemories,
                List<DocumentCitationItem> documentCitations,
                List<String> suggestedFollowUps,
                int candidateMemoriesIdentifiedCount,
                long latencyMs
        ) {
            this(response, reply, intent, groundingMode, usedMemories, groundedMemories, documentCitations, suggestedFollowUps, candidateMemoriesIdentifiedCount, latencyMs, null);
        }

        public ChatMessageResponse(
                String response,
                String reply,
                String intent,
                String groundingMode,
                List<MemoryContextItem> usedMemories,
                List<MemoryContextItem> groundedMemories,
                List<String> suggestedFollowUps,
                int candidateMemoriesIdentifiedCount,
                long latencyMs
        ) {
            this(response, reply, intent, groundingMode, usedMemories, groundedMemories, List.of(), suggestedFollowUps, candidateMemoriesIdentifiedCount, latencyMs, null);
        }
    }

    public record ChatHistoryItem(
            Long id,
            String query,
            String response,
            String intent,
            String groundingMode,
            String createdAt
    ) {}
}
