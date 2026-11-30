package com.aischolartwin.dto.learning;

import com.aischolartwin.entity.learning.LearningResourceAssociation;
import com.aischolartwin.entity.learning.LearningResourceType;

import java.time.Instant;

public class LearningResourceDtos {

    public record AssociateResourceRequest(
            Long taskId,
            String topic,
            LearningResourceType resourceType,
            Long resourceId,
            String title,
            String url,
            String notes,
            Long semesterId,
            Long subjectId,
            Long topicId
    ) {
        public AssociateResourceRequest(Long taskId, String topic, LearningResourceType resourceType, Long resourceId, String title, String url, String notes) {
            this(taskId, topic, resourceType, resourceId, title, url, notes, null, null, null);
        }
    }

    public record LearningResourceResponse(
            Long id,
            Long taskId,
            String topic,
            LearningResourceType resourceType,
            Long resourceId,
            String title,
            String url,
            String notes,
            Boolean studied,
            Instant studiedAt,
            Instant createdAt,
            Long semesterId,
            Long subjectId,
            Long topicId
    ) {
        public static LearningResourceResponse fromEntity(LearningResourceAssociation assoc) {
            return new LearningResourceResponse(
                    assoc.getId(),
                    assoc.getTask() != null ? assoc.getTask().getId() : null,
                    assoc.getTopic(),
                    assoc.getResourceType(),
                    assoc.getResourceId(),
                    assoc.getTitle(),
                    assoc.getUrl(),
                    assoc.getNotes(),
                    assoc.getStudied(),
                    assoc.getStudiedAt(),
                    assoc.getCreatedAt(),
                    assoc.getSemesterId(),
                    assoc.getSubjectId(),
                    assoc.getTopicId()
            );
        }

        public LearningResourceResponse(Long id, Long taskId, String topic, LearningResourceType resourceType,
                                        Long resourceId, String title, String url, String notes,
                                        Boolean studied, Instant studiedAt, Instant createdAt) {
            this(id, taskId, topic, resourceType, resourceId, title, url, notes, studied, studiedAt, createdAt, null, null, null);
        }
    }
}
