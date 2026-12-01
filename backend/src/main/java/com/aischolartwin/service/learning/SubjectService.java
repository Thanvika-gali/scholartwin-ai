package com.aischolartwin.service.learning;

import com.aischolartwin.dto.learning.SubjectDtos.*;
import com.aischolartwin.entity.Document;
import com.aischolartwin.entity.KnowledgeItem;
import com.aischolartwin.entity.User;
import com.aischolartwin.entity.learning.Semester;
import com.aischolartwin.entity.learning.Subject;
import com.aischolartwin.entity.learning.SubjectTopic;
import com.aischolartwin.exception.ResourceNotFoundException;
import com.aischolartwin.repository.DocumentRepository;
import com.aischolartwin.repository.KnowledgeItemRepository;
import com.aischolartwin.repository.learning.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
@Transactional
public class SubjectService {

    private final SubjectRepository subjectRepository;
    private final SemesterRepository semesterRepository;
    private final SubjectTopicRepository topicRepository;
    private final DocumentRepository documentRepository;
    private final KnowledgeItemRepository knowledgeItemRepository;
    private final LearningAssessmentRepository assessmentRepository;
    private final SpacedRevisionItemRepository revisionRepository;

    public SubjectService(SubjectRepository subjectRepository,
                          SemesterRepository semesterRepository,
                          SubjectTopicRepository topicRepository,
                          DocumentRepository documentRepository,
                          KnowledgeItemRepository knowledgeItemRepository,
                          LearningAssessmentRepository assessmentRepository,
                          SpacedRevisionItemRepository revisionRepository) {
        this.subjectRepository = subjectRepository;
        this.semesterRepository = semesterRepository;
        this.topicRepository = topicRepository;
        this.documentRepository = documentRepository;
        this.knowledgeItemRepository = knowledgeItemRepository;
        this.assessmentRepository = assessmentRepository;
        this.revisionRepository = revisionRepository;
    }

    @Transactional(readOnly = true)
    public List<SubjectResponse> getSubjects(User user, Long semesterId) {
        List<Subject> subjects;
        if (semesterId != null) {
            subjects = subjectRepository.findAllByUserIdAndSemesterIdOrderByNameAsc(user.getId(), semesterId);
        } else {
            subjects = subjectRepository.findAllByUserIdOrderByNameAsc(user.getId());
        }

        return mapSubjectsWithCounts(
                user,
                subjects,
                topicRepository,
                documentRepository,
                knowledgeItemRepository,
                assessmentRepository,
                revisionRepository
        );
    }

    static List<SubjectResponse> mapSubjectsWithCounts(
            User user,
            List<Subject> subjects,
            SubjectTopicRepository topicRepository,
            DocumentRepository documentRepository,
            KnowledgeItemRepository knowledgeItemRepository,
            LearningAssessmentRepository assessmentRepository,
            SpacedRevisionItemRepository revisionRepository
    ) {
        if (subjects == null || subjects.isEmpty()) {
            return List.of();
        }
        Map<Long, Long> topicCounts = toCountMap(topicRepository.countGroupedBySubjectId(user.getId()));
        Map<Long, Long> docCounts = toCountMap(documentRepository.countGroupedBySubjectId(user));
        Map<Long, Long> noteCounts = toCountMap(knowledgeItemRepository.countGroupedBySubjectId(user));
        Map<Long, Long> quizCounts = toCountMap(assessmentRepository.countGroupedBySubjectId(user));
        Map<Long, Long> revCounts = toCountMap(revisionRepository.countGroupedBySubjectId(user));

        return subjects.stream().map(s -> SubjectResponse.fromEntity(
                s,
                topicCounts.getOrDefault(s.getId(), 0L),
                docCounts.getOrDefault(s.getId(), 0L),
                noteCounts.getOrDefault(s.getId(), 0L),
                quizCounts.getOrDefault(s.getId(), 0L),
                revCounts.getOrDefault(s.getId(), 0L)
        )).toList();
    }

    static Map<Long, Long> toCountMap(List<Object[]> rows) {
        Map<Long, Long> map = new HashMap<>();
        if (rows == null) {
            return map;
        }
        for (Object[] row : rows) {
            if (row != null && row.length >= 2 && row[0] instanceof Number id && row[1] instanceof Number cnt) {
                map.put(id.longValue(), cnt.longValue());
            }
        }
        return map;
    }

    @Transactional(readOnly = true)
    public SubjectDetailResponse getSubjectDetail(User user, Long subjectId) {
        Subject subject = subjectRepository.findByIdAndUserId(subjectId, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Subject not found: " + subjectId));

        List<SubjectTopic> topics = topicRepository.findAllByUserIdAndSubjectIdOrderByOrderIndexAscNameAsc(user.getId(), subjectId);
        List<TopicResponse> topicResponses = topics.stream().map(TopicResponse::fromEntity).toList();

        long docCount = documentRepository.countByUserAndSubjectId(user, subjectId);
        long noteCount = knowledgeItemRepository.countByUserAndSubjectId(user, subjectId);
        long quizCount = assessmentRepository.countByUserAndSubjectId(user, subjectId);
        long revCount = revisionRepository.countByUserAndSubjectId(user, subjectId);

        return new SubjectDetailResponse(
                subject.getId(),
                subject.getSemester().getId(),
                subject.getSemester().getName(),
                subject.getName(),
                subject.getCode(),
                subject.getDescription(),
                subject.getCredits(),
                subject.getInstructor(),
                subject.getColor(),
                subject.getIcon(),
                topicResponses,
                docCount,
                noteCount,
                quizCount,
                revCount,
                subject.getCreatedAt(),
                subject.getUpdatedAt()
        );
    }

    public SubjectResponse createSubject(User user, CreateSubjectRequest req) {
        Semester semester = semesterRepository.findByIdAndUserId(req.semesterId(), user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Semester not found: " + req.semesterId()));

        Subject subject = new Subject(
                user,
                semester,
                req.name(),
                req.code(),
                req.description(),
                req.credits(),
                req.instructor(),
                req.color(),
                req.icon()
        );

        Subject saved = subjectRepository.save(subject);
        return SubjectResponse.fromEntity(saved, 0, 0, 0, 0, 0);
    }

    public SubjectResponse updateSubject(User user, Long subjectId, UpdateSubjectRequest req) {
        Subject subject = subjectRepository.findByIdAndUserId(subjectId, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Subject not found: " + subjectId));

        if (req.semesterId() != null && !req.semesterId().equals(subject.getSemester().getId())) {
            Semester newSemester = semesterRepository.findByIdAndUserId(req.semesterId(), user.getId())
                    .orElseThrow(() -> new ResourceNotFoundException("Target semester not found: " + req.semesterId()));
            subject.setSemester(newSemester);

            // Update associated documents & notes to new semester as well
            documentRepository.findByUserAndSubjectIdOrderByUpdatedAtDesc(user, subjectId)
                    .forEach(d -> {
                        d.setSemesterId(newSemester.getId());
                        documentRepository.save(d);
                    });
            knowledgeItemRepository.findByUserAndSubjectIdOrderByUpdatedAtDesc(user, subjectId)
                    .forEach(k -> {
                        k.setSemesterId(newSemester.getId());
                        knowledgeItemRepository.save(k);
                    });
        }

        if (req.name() != null && !req.name().isBlank()) {
            subject.setName(req.name().trim());
        }
        if (req.code() != null) {
            subject.setCode(req.code().trim());
        }
        if (req.description() != null) {
            subject.setDescription(req.description().trim());
        }
        if (req.credits() != null) {
            subject.setCredits(req.credits());
        }
        if (req.instructor() != null) {
            subject.setInstructor(req.instructor().trim());
        }
        if (req.color() != null && !req.color().isBlank()) {
            subject.setColor(req.color().trim());
        }
        if (req.icon() != null && !req.icon().isBlank()) {
            subject.setIcon(req.icon().trim());
        }

        Subject updated = subjectRepository.save(subject);
        long topicCount = topicRepository.countBySubjectId(updated.getId());
        long docCount = documentRepository.countByUserAndSubjectId(user, updated.getId());
        long noteCount = knowledgeItemRepository.countByUserAndSubjectId(user, updated.getId());
        long quizCount = assessmentRepository.countByUserAndSubjectId(user, updated.getId());
        long revCount = revisionRepository.countByUserAndSubjectId(user, updated.getId());

        return SubjectResponse.fromEntity(updated, topicCount, docCount, noteCount, quizCount, revCount);
    }

    public void deleteSubject(User user, Long subjectId) {
        Subject subject = subjectRepository.findByIdAndUserId(subjectId, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Subject not found: " + subjectId));

        // Safe unlinking: don't delete student documents, quizzes or notes, just detach them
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

        subjectRepository.delete(subject);
    }

    public TopicResponse createTopic(User user, Long subjectId, CreateTopicRequest req) {
        Subject subject = subjectRepository.findByIdAndUserId(subjectId, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Subject not found: " + subjectId));

        int nextOrder = req.orderIndex() != null ? req.orderIndex() : (int) topicRepository.countBySubjectId(subjectId);
        SubjectTopic topic = new SubjectTopic(
                user,
                subject,
                req.name(),
                req.description(),
                nextOrder
        );

        SubjectTopic saved = topicRepository.save(topic);
        return TopicResponse.fromEntity(saved);
    }

    public TopicResponse updateTopic(User user, Long subjectId, Long topicId, UpdateTopicRequest req) {
        // Verify subject belongs to user
        subjectRepository.findByIdAndUserId(subjectId, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Subject not found: " + subjectId));

        SubjectTopic topic = topicRepository.findByIdAndUserId(topicId, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Topic not found: " + topicId));

        if (req.name() != null && !req.name().isBlank()) {
            topic.setName(req.name().trim());
        }
        if (req.description() != null) {
            topic.setDescription(req.description().trim());
        }
        if (req.orderIndex() != null) {
            topic.setOrderIndex(req.orderIndex());
        }

        SubjectTopic updated = topicRepository.save(topic);
        return TopicResponse.fromEntity(updated);
    }

    public void deleteTopic(User user, Long subjectId, Long topicId) {
        subjectRepository.findByIdAndUserId(subjectId, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Subject not found: " + subjectId));

        SubjectTopic topic = topicRepository.findByIdAndUserId(topicId, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Topic not found: " + topicId));

        // Unlink topic from docs and items
        documentRepository.findByUserAndSubjectIdAndTopicIdOrderByUpdatedAtDesc(user, subjectId, topicId)
                .forEach(d -> {
                    d.setTopicId(null);
                    documentRepository.save(d);
                });

        knowledgeItemRepository.findByUserAndSubjectIdAndTopicIdOrderByUpdatedAtDesc(user, subjectId, topicId)
                .forEach(k -> {
                    k.setTopicId(null);
                    knowledgeItemRepository.save(k);
                });

        topicRepository.delete(topic);
    }

    public void associateMaterial(User user, Long subjectId, AssociateMaterialRequest req) {
        Subject subject = subjectRepository.findByIdAndUserId(subjectId, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Subject not found: " + subjectId));

        Long semesterId = subject.getSemester().getId();
        Long topicId = req.topicId();
        if (topicId != null) {
            topicRepository.findByIdAndUserId(topicId, user.getId())
                    .orElseThrow(() -> new ResourceNotFoundException("Topic not found: " + topicId));
        }

        String type = req.materialType() != null ? req.materialType().toUpperCase() : "DOCUMENT";
        if ("DOCUMENT".equals(type)) {
            Document doc = documentRepository.findByIdAndUser(req.materialId(), user)
                    .orElseThrow(() -> new ResourceNotFoundException("Document not found: " + req.materialId()));
            doc.setSemesterId(semesterId);
            doc.setSubjectId(subjectId);
            doc.setTopicId(topicId);
            documentRepository.save(doc);
        } else {
            KnowledgeItem item = knowledgeItemRepository.findByIdAndUser(req.materialId(), user)
                    .orElseThrow(() -> new ResourceNotFoundException("Knowledge item not found: " + req.materialId()));
            item.setSemesterId(semesterId);
            item.setSubjectId(subjectId);
            item.setTopicId(topicId);
            knowledgeItemRepository.save(item);
        }
    }
}
