package com.aischolartwin.repository.learning;

import com.aischolartwin.entity.learning.SubjectTopic;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface SubjectTopicRepository extends JpaRepository<SubjectTopic, Long> {

    List<SubjectTopic> findAllByUserIdAndSubjectIdOrderByOrderIndexAscNameAsc(Long userId, Long subjectId);

    Optional<SubjectTopic> findByIdAndUserId(Long id, Long userId);

    long countBySubjectId(Long subjectId);
}
