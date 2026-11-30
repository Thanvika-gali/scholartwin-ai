package com.aischolartwin.repository.learning;

import com.aischolartwin.entity.learning.Subject;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface SubjectRepository extends JpaRepository<Subject, Long> {

    List<Subject> findAllByUserIdAndSemesterIdOrderByNameAsc(Long userId, Long semesterId);

    List<Subject> findAllByUserIdOrderByNameAsc(Long userId);

    Optional<Subject> findByIdAndUserId(Long id, Long userId);

    long countBySemesterId(Long semesterId);

    long countByUserId(Long userId);
}
