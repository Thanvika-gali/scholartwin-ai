package com.aischolartwin.repository.learning;

import com.aischolartwin.entity.learning.SubjectTopic;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface SubjectTopicRepository extends JpaRepository<SubjectTopic, Long> {

    List<SubjectTopic> findAllByUserIdAndSubjectIdOrderByOrderIndexAscNameAsc(Long userId, Long subjectId);

    Optional<SubjectTopic> findByIdAndUserId(Long id, Long userId);

    long countBySubjectId(Long subjectId);

    @Query("SELECT t.subject.id, COUNT(t) FROM SubjectTopic t WHERE t.user.id = :userId GROUP BY t.subject.id")
    List<Object[]> countGroupedBySubjectId(@Param("userId") Long userId);
}
