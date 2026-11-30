package com.aischolartwin.dto.learning;

import com.aischolartwin.entity.learning.Subject;
import com.aischolartwin.entity.learning.SubjectTopic;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;

public class SubjectDtos {

    public record CreateSubjectRequest(
            @NotNull(message = "Semester ID is required")
            Long semesterId,

            @NotBlank(message = "Subject name is required")
            @Size(max = 150, message = "Subject name must not exceed 150 characters")
            String name,

            @Size(max = 50, message = "Subject code must not exceed 50 characters")
            String code,

            @Size(max = 500, message = "Description must not exceed 500 characters")
            String description,

            Integer credits,

            @Size(max = 100, message = "Instructor must not exceed 100 characters")
            String instructor,

            @Size(max = 30, message = "Color code must not exceed 30 characters")
            String color,

            @Size(max = 50, message = "Icon name must not exceed 50 characters")
            String icon
    ) {}

    public record UpdateSubjectRequest(
            Long semesterId,

            @Size(max = 150, message = "Subject name must not exceed 150 characters")
            String name,

            @Size(max = 50, message = "Subject code must not exceed 50 characters")
            String code,

            @Size(max = 500, message = "Description must not exceed 500 characters")
            String description,

            Integer credits,

            @Size(max = 100, message = "Instructor must not exceed 100 characters")
            String instructor,

            @Size(max = 30, message = "Color code must not exceed 30 characters")
            String color,

            @Size(max = 50, message = "Icon name must not exceed 50 characters")
            String icon
    ) {}

    public record CreateTopicRequest(
            @NotBlank(message = "Topic name is required")
            @Size(max = 150, message = "Topic name must not exceed 150 characters")
            String name,

            @Size(max = 500, message = "Description must not exceed 500 characters")
            String description,

            Integer orderIndex
    ) {}

    public record UpdateTopicRequest(
            @Size(max = 150, message = "Topic name must not exceed 150 characters")
            String name,

            @Size(max = 500, message = "Description must not exceed 500 characters")
            String description,

            Integer orderIndex
    ) {}

    public record TopicResponse(
            Long id,
            Long subjectId,
            String name,
            String description,
            Integer orderIndex,
            Instant createdAt,
            Instant updatedAt
    ) {
        public static TopicResponse fromEntity(SubjectTopic t) {
            return new TopicResponse(
                    t.getId(),
                    t.getSubject().getId(),
                    t.getName(),
                    t.getDescription(),
                    t.getOrderIndex(),
                    t.getCreatedAt(),
                    t.getUpdatedAt()
            );
        }
    }

    public record SubjectResponse(
            Long id,
            Long semesterId,
            String semesterName,
            String name,
            String code,
            String description,
            Integer credits,
            String instructor,
            String color,
            String icon,
            long topicCount,
            long documentCount,
            long noteCount,
            long assessmentCount,
            long revisionCount,
            Instant createdAt,
            Instant updatedAt
    ) {
        public static SubjectResponse fromEntity(Subject s, long topicCount, long documentCount, long noteCount, long assessmentCount, long revisionCount) {
            return new SubjectResponse(
                    s.getId(),
                    s.getSemester().getId(),
                    s.getSemester().getName(),
                    s.getName(),
                    s.getCode(),
                    s.getDescription(),
                    s.getCredits(),
                    s.getInstructor(),
                    s.getColor(),
                    s.getIcon(),
                    topicCount,
                    documentCount,
                    noteCount,
                    assessmentCount,
                    revisionCount,
                    s.getCreatedAt(),
                    s.getUpdatedAt()
            );
        }
    }

    public record SubjectDetailResponse(
            Long id,
            Long semesterId,
            String semesterName,
            String name,
            String code,
            String description,
            Integer credits,
            String instructor,
            String color,
            String icon,
            List<TopicResponse> topics,
            long documentCount,
            long noteCount,
            long assessmentCount,
            long revisionCount,
            Instant createdAt,
            Instant updatedAt
    ) {}

    public record AssociateMaterialRequest(
            @NotBlank(message = "Material type is required (DOCUMENT or NOTE)")
            String materialType,

            @NotNull(message = "Material ID is required")
            Long materialId,

            Long topicId
    ) {}
}
