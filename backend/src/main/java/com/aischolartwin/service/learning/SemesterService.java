package com.aischolartwin.service.learning;

import com.aischolartwin.dto.learning.SemesterDtos.*;
import com.aischolartwin.dto.learning.SubjectDtos;
import com.aischolartwin.entity.User;
import com.aischolartwin.entity.learning.Semester;
import com.aischolartwin.entity.learning.Subject;
import com.aischolartwin.exception.ResourceNotFoundException;
import com.aischolartwin.repository.DocumentRepository;
import com.aischolartwin.repository.KnowledgeItemRepository;
import com.aischolartwin.repository.learning.LearningAssessmentRepository;
import com.aischolartwin.repository.learning.SemesterRepository;
import com.aischolartwin.repository.learning.SpacedRevisionItemRepository;
import com.aischolartwin.repository.learning.SubjectRepository;
import com.aischolartwin.repository.learning.SubjectTopicRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional
public class SemesterService {

    private final SemesterRepository semesterRepository;
    private final SubjectRepository subjectRepository;
    private final SubjectTopicRepository topicRepository;
    private final DocumentRepository documentRepository;
    private final KnowledgeItemRepository knowledgeItemRepository;
    private final LearningAssessmentRepository assessmentRepository;
    private final SpacedRevisionItemRepository revisionRepository;

    public SemesterService(SemesterRepository semesterRepository,
                           SubjectRepository subjectRepository,
                           SubjectTopicRepository topicRepository,
                           DocumentRepository documentRepository,
                           KnowledgeItemRepository knowledgeItemRepository,
                           LearningAssessmentRepository assessmentRepository,
                           SpacedRevisionItemRepository revisionRepository) {
        this.semesterRepository = semesterRepository;
        this.subjectRepository = subjectRepository;
        this.topicRepository = topicRepository;
        this.documentRepository = documentRepository;
        this.knowledgeItemRepository = knowledgeItemRepository;
        this.assessmentRepository = assessmentRepository;
        this.revisionRepository = revisionRepository;
    }

    @Transactional(readOnly = true)
    public List<SemesterResponse> getSemesters(User user) {
        List<Semester> semesters = semesterRepository.findAllByUserIdOrderBySemesterNumberAsc(user.getId());
        return semesters.stream().map(s -> {
            long count = subjectRepository.countBySemesterId(s.getId());
            return SemesterResponse.fromEntity(s, count);
        }).toList();
    }

    @Transactional(readOnly = true)
    public SemesterDetailResponse getSemesterDetail(User user, Long semesterId) {
        Semester semester = semesterRepository.findByIdAndUserId(semesterId, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Semester not found: " + semesterId));

        List<Subject> subjects = subjectRepository.findAllByUserIdAndSemesterIdOrderByNameAsc(user.getId(), semesterId);
        List<SubjectDtos.SubjectResponse> subjectResponses = subjects.stream().map(sub -> {
            long topicCount = topicRepository.countBySubjectId(sub.getId());
            long docCount = documentRepository.countByUserAndSubjectId(user, sub.getId());
            long noteCount = knowledgeItemRepository.countByUserAndSubjectId(user, sub.getId());
            long quizCount = assessmentRepository.countByUserAndSubjectId(user, sub.getId());
            long revCount = revisionRepository.countByUserAndSubjectId(user, sub.getId());
            return SubjectDtos.SubjectResponse.fromEntity(sub, topicCount, docCount, noteCount, quizCount, revCount);
        }).toList();

        return new SemesterDetailResponse(
                semester.getId(),
                semester.getSemesterNumber(),
                semester.getName(),
                semester.getAcademicYear(),
                semester.isCurrent(),
                semester.getDescription(),
                semester.getStartDate(),
                semester.getEndDate(),
                subjectResponses,
                semester.getCreatedAt(),
                semester.getUpdatedAt()
        );
    }

    public SemesterResponse createSemester(User user, CreateSemesterRequest req) {
        // If this is set as current, clear current from other semesters of this user
        if (Boolean.TRUE.equals(req.isCurrent())) {
            clearCurrentSemesters(user.getId());
        }

        String name = req.name() != null && !req.name().isBlank()
                ? req.name().trim()
                : ("Semester " + req.semesterNumber());

        Semester semester = new Semester(
                user,
                req.semesterNumber(),
                name,
                req.academicYear(),
                Boolean.TRUE.equals(req.isCurrent()),
                req.description(),
                req.startDate(),
                req.endDate()
        );

        Semester saved = semesterRepository.save(semester);
        return SemesterResponse.fromEntity(saved, 0);
    }

    public SemesterResponse updateSemester(User user, Long semesterId, UpdateSemesterRequest req) {
        Semester semester = semesterRepository.findByIdAndUserId(semesterId, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Semester not found: " + semesterId));

        if (req.semesterNumber() != null) {
            semester.setSemesterNumber(req.semesterNumber());
        }
        if (req.name() != null && !req.name().isBlank()) {
            semester.setName(req.name().trim());
        }
        if (req.academicYear() != null) {
            semester.setAcademicYear(req.academicYear().trim());
        }
        if (req.description() != null) {
            semester.setDescription(req.description().trim());
        }
        if (req.startDate() != null) {
            semester.setStartDate(req.startDate());
        }
        if (req.endDate() != null) {
            semester.setEndDate(req.endDate());
        }
        if (req.isCurrent() != null) {
            if (req.isCurrent()) {
                clearCurrentSemesters(user.getId());
            }
            semester.setCurrent(req.isCurrent());
        }

        Semester updated = semesterRepository.save(semester);
        long count = subjectRepository.countBySemesterId(updated.getId());
        return SemesterResponse.fromEntity(updated, count);
    }

    public void deleteSemester(User user, Long semesterId) {
        Semester semester = semesterRepository.findByIdAndUserId(semesterId, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Semester not found: " + semesterId));

        // Unlink documents, knowledge items, assessments and revisions associated with this semester to prevent data loss
        List<Subject> subjects = subjectRepository.findAllByUserIdAndSemesterIdOrderByNameAsc(user.getId(), semesterId);
        for (Subject sub : subjects) {
            unlinkSubjectResources(user, sub.getId());
        }

        // Unlink direct semester references
        documentRepository.findByUserAndSemesterIdOrderByUpdatedAtDesc(user, semesterId)
                .forEach(d -> {
                    d.setSemesterId(null);
                    d.setSubjectId(null);
                    d.setTopicId(null);
                    documentRepository.save(d);
                });

        knowledgeItemRepository.findByUserAndSemesterIdOrderByUpdatedAtDesc(user, semesterId)
                .forEach(k -> {
                    k.setSemesterId(null);
                    k.setSubjectId(null);
                    k.setTopicId(null);
                    knowledgeItemRepository.save(k);
                });

        assessmentRepository.findByUserAndSemesterIdOrderByCreatedAtDesc(user, semesterId)
                .forEach(a -> {
                    a.setSemesterId(null);
                    a.setSubjectId(null);
                    assessmentRepository.save(a);
                });

        revisionRepository.findByUserAndSemesterIdOrderByScheduledDateAsc(user, semesterId)
                .forEach(r -> {
                    r.setSemesterId(null);
                    r.setSubjectId(null);
                    revisionRepository.save(r);
                });

        semesterRepository.delete(semester);
    }

    public SemesterResponse setCurrentSemester(User user, Long semesterId) {
        Semester semester = semesterRepository.findByIdAndUserId(semesterId, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Semester not found: " + semesterId));

        clearCurrentSemesters(user.getId());
        semester.setCurrent(true);
        Semester updated = semesterRepository.save(semester);
        long count = subjectRepository.countBySemesterId(updated.getId());
        return SemesterResponse.fromEntity(updated, count);
    }

    private void clearCurrentSemesters(Long userId) {
        List<Semester> list = semesterRepository.findAllByUserIdOrderBySemesterNumberAsc(userId);
        for (Semester s : list) {
            if (s.isCurrent()) {
                s.setCurrent(false);
                semesterRepository.save(s);
            }
        }
    }

    private void unlinkSubjectResources(User user, Long subjectId) {
        documentRepository.findByUserAndSubjectIdOrderByUpdatedAtDesc(user, subjectId)
                .forEach(d -> {
                    d.setSubjectId(null);
                    d.setTopicId(null);
                    documentRepository.save(d);
                });

        knowledgeItemRepository.findByUserAndSubjectIdOrderByUpdatedAtDesc(user, subjectId)
                .forEach(k -> {
                    k.setSubjectId(null);
                    k.setTopicId(null);
                    knowledgeItemRepository.save(k);
                });

        assessmentRepository.findByUserAndSubjectIdOrderByCreatedAtDesc(user, subjectId)
                .forEach(a -> {
                    a.setSubjectId(null);
                    assessmentRepository.save(a);
                });

        revisionRepository.findByUserAndSubjectIdOrderByScheduledDateAsc(user, subjectId)
                .forEach(r -> {
                    r.setSubjectId(null);
                    revisionRepository.save(r);
                });
    }
}
