package com.aischolartwin.repository.learning;

import com.aischolartwin.entity.learning.Semester;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface SemesterRepository extends JpaRepository<Semester, Long> {

    List<Semester> findAllByUserIdOrderBySemesterNumberAsc(Long userId);

    Optional<Semester> findByIdAndUserId(Long id, Long userId);

    boolean existsByUserIdAndSemesterNumber(Long userId, Integer semesterNumber);

    Optional<Semester> findFirstByUserIdAndIsCurrentTrue(Long userId);
}
