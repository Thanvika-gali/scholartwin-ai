package com.aischolartwin.repository.learning;

import com.aischolartwin.entity.User;
import com.aischolartwin.entity.learning.AssessmentType;
import com.aischolartwin.entity.learning.LearningAssessment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface LearningAssessmentRepository extends JpaRepository<LearningAssessment, Long> {
    List<LearningAssessment> findByUserOrderByCreatedAtDesc(User user);
    List<LearningAssessment> findByUserAndSemesterIdOrderByCreatedAtDesc(User user, Long semesterId);
    List<LearningAssessment> findByUserAndSubjectIdOrderByCreatedAtDesc(User user, Long subjectId);
    List<LearningAssessment> findByUserAndTopicIgnoreCase(User user, String topic);
    List<LearningAssessment> findByUserAndAssessmentType(User user, AssessmentType assessmentType);
    Optional<LearningAssessment> findByIdAndUser(Long id, User user);

    long countByUserAndSemesterId(User user, Long semesterId);
    long countByUserAndSubjectId(User user, Long subjectId);

    @Query("SELECT a FROM LearningAssessment a LEFT JOIN FETCH a.questions WHERE a.id = :id AND a.user = :user")
    Optional<LearningAssessment> findDetailedByIdAndUser(@Param("id") Long id, @Param("user") User user);

    long countByUser(User user);

    @Query("SELECT a.subjectId, COUNT(a) FROM LearningAssessment a WHERE a.user = :user AND a.subjectId IS NOT NULL GROUP BY a.subjectId")
    List<Object[]> countGroupedBySubjectId(@Param("user") User user);
}
