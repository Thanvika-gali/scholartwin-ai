package com.aischolartwin.repository.learning;

import com.aischolartwin.entity.User;
import com.aischolartwin.entity.learning.AssessmentQuestion;
import com.aischolartwin.entity.learning.LearningAssessment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface AssessmentQuestionRepository extends JpaRepository<AssessmentQuestion, Long> {
    List<AssessmentQuestion> findByAssessmentOrderByQuestionOrderAsc(LearningAssessment assessment);

    @Query("SELECT q.assessment.id, COUNT(q) FROM AssessmentQuestion q WHERE q.assessment.user = :user GROUP BY q.assessment.id")
    List<Object[]> countGroupedByAssessmentIdForUser(@Param("user") User user);
}
