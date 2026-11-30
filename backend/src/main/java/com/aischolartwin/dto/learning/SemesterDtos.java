package com.aischolartwin.dto.learning;

import com.aischolartwin.entity.learning.Semester;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public class SemesterDtos {

    public record CreateSemesterRequest(
            @NotNull(message = "Semester number is required")
            @Min(value = 1, message = "Semester number must be at least 1")
            @Max(value = 16, message = "Semester number cannot exceed 16")
            Integer semesterNumber,

            @Size(max = 100, message = "Name must not exceed 100 characters")
            String name,

            @Size(max = 50, message = "Academic year must not exceed 50 characters")
            String academicYear,

            Boolean isCurrent,

            @Size(max = 500, message = "Description must not exceed 500 characters")
            String description,

            LocalDate startDate,
            LocalDate endDate
    ) {}

    public record UpdateSemesterRequest(
            @Min(value = 1, message = "Semester number must be at least 1")
            @Max(value = 16, message = "Semester number cannot exceed 16")
            Integer semesterNumber,

            @Size(max = 100, message = "Name must not exceed 100 characters")
            String name,

            @Size(max = 50, message = "Academic year must not exceed 50 characters")
            String academicYear,

            Boolean isCurrent,

            @Size(max = 500, message = "Description must not exceed 500 characters")
            String description,

            LocalDate startDate,
            LocalDate endDate
    ) {}

    public record SemesterResponse(
            Long id,
            Integer semesterNumber,
            String name,
            String academicYear,
            boolean isCurrent,
            String description,
            LocalDate startDate,
            LocalDate endDate,
            long subjectCount,
            Instant createdAt,
            Instant updatedAt
    ) {
        public static SemesterResponse fromEntity(Semester s, long subjectCount) {
            return new SemesterResponse(
                    s.getId(),
                    s.getSemesterNumber(),
                    s.getName(),
                    s.getAcademicYear(),
                    s.isCurrent(),
                    s.getDescription(),
                    s.getStartDate(),
                    s.getEndDate(),
                    subjectCount,
                    s.getCreatedAt(),
                    s.getUpdatedAt()
            );
        }
    }

    public record SemesterDetailResponse(
            Long id,
            Integer semesterNumber,
            String name,
            String academicYear,
            boolean isCurrent,
            String description,
            LocalDate startDate,
            LocalDate endDate,
            List<SubjectDtos.SubjectResponse> subjects,
            Instant createdAt,
            Instant updatedAt
    ) {}
}
