package com.aischolartwin.controller.learning;

import com.aischolartwin.dto.learning.SemesterDtos.*;
import com.aischolartwin.entity.User;
import com.aischolartwin.service.UserService;
import com.aischolartwin.service.learning.SemesterService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/learning/semesters")
public class SemesterController {

    private final SemesterService semesterService;
    private final UserService userService;

    public SemesterController(SemesterService semesterService, UserService userService) {
        this.semesterService = semesterService;
        this.userService = userService;
    }

    @GetMapping
    public ResponseEntity<List<SemesterResponse>> getSemesters(Authentication authentication) {
        User user = userService.getByEmail(authentication.getName());
        return ResponseEntity.ok(semesterService.getSemesters(user));
    }

    @GetMapping("/{id}")
    public ResponseEntity<SemesterDetailResponse> getSemesterDetail(
            Authentication authentication,
            @PathVariable Long id
    ) {
        User user = userService.getByEmail(authentication.getName());
        return ResponseEntity.ok(semesterService.getSemesterDetail(user, id));
    }

    @PostMapping
    public ResponseEntity<SemesterResponse> createSemester(
            Authentication authentication,
            @Valid @RequestBody CreateSemesterRequest request
    ) {
        User user = userService.getByEmail(authentication.getName());
        SemesterResponse created = semesterService.createSemester(user, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PutMapping("/{id}")
    public ResponseEntity<SemesterResponse> updateSemester(
            Authentication authentication,
            @PathVariable Long id,
            @Valid @RequestBody UpdateSemesterRequest request
    ) {
        User user = userService.getByEmail(authentication.getName());
        return ResponseEntity.ok(semesterService.updateSemester(user, id, request));
    }

    @PutMapping("/{id}/current")
    public ResponseEntity<SemesterResponse> setCurrentSemester(
            Authentication authentication,
            @PathVariable Long id
    ) {
        User user = userService.getByEmail(authentication.getName());
        return ResponseEntity.ok(semesterService.setCurrentSemester(user, id));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteSemester(
            Authentication authentication,
            @PathVariable Long id
    ) {
        User user = userService.getByEmail(authentication.getName());
        semesterService.deleteSemester(user, id);
        return ResponseEntity.noContent().build();
    }
}
