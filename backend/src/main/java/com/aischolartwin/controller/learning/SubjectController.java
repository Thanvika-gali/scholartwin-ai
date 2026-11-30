package com.aischolartwin.controller.learning;

import com.aischolartwin.dto.learning.SubjectDtos.*;
import com.aischolartwin.entity.User;
import com.aischolartwin.service.UserService;
import com.aischolartwin.service.learning.SubjectService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/learning/subjects")
public class SubjectController {

    private final SubjectService subjectService;
    private final UserService userService;

    public SubjectController(SubjectService subjectService, UserService userService) {
        this.subjectService = subjectService;
        this.userService = userService;
    }

    @GetMapping
    public ResponseEntity<List<SubjectResponse>> getSubjects(
            Authentication authentication,
            @RequestParam(required = false) Long semesterId
    ) {
        User user = userService.getByEmail(authentication.getName());
        return ResponseEntity.ok(subjectService.getSubjects(user, semesterId));
    }

    @GetMapping("/{id}")
    public ResponseEntity<SubjectDetailResponse> getSubjectDetail(
            Authentication authentication,
            @PathVariable Long id
    ) {
        User user = userService.getByEmail(authentication.getName());
        return ResponseEntity.ok(subjectService.getSubjectDetail(user, id));
    }

    @PostMapping
    public ResponseEntity<SubjectResponse> createSubject(
            Authentication authentication,
            @Valid @RequestBody CreateSubjectRequest request
    ) {
        User user = userService.getByEmail(authentication.getName());
        SubjectResponse created = subjectService.createSubject(user, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PutMapping("/{id}")
    public ResponseEntity<SubjectResponse> updateSubject(
            Authentication authentication,
            @PathVariable Long id,
            @Valid @RequestBody UpdateSubjectRequest request
    ) {
        User user = userService.getByEmail(authentication.getName());
        return ResponseEntity.ok(subjectService.updateSubject(user, id, request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteSubject(
            Authentication authentication,
            @PathVariable Long id
    ) {
        User user = userService.getByEmail(authentication.getName());
        subjectService.deleteSubject(user, id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/topics")
    public ResponseEntity<TopicResponse> createTopic(
            Authentication authentication,
            @PathVariable Long id,
            @Valid @RequestBody CreateTopicRequest request
    ) {
        User user = userService.getByEmail(authentication.getName());
        TopicResponse created = subjectService.createTopic(user, id, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PutMapping("/{id}/topics/{topicId}")
    public ResponseEntity<TopicResponse> updateTopic(
            Authentication authentication,
            @PathVariable Long id,
            @PathVariable Long topicId,
            @Valid @RequestBody UpdateTopicRequest request
    ) {
        User user = userService.getByEmail(authentication.getName());
        return ResponseEntity.ok(subjectService.updateTopic(user, id, topicId, request));
    }

    @DeleteMapping("/{id}/topics/{topicId}")
    public ResponseEntity<Void> deleteTopic(
            Authentication authentication,
            @PathVariable Long id,
            @PathVariable Long topicId
    ) {
        User user = userService.getByEmail(authentication.getName());
        subjectService.deleteTopic(user, id, topicId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/associate-material")
    public ResponseEntity<Void> associateMaterial(
            Authentication authentication,
            @PathVariable Long id,
            @Valid @RequestBody AssociateMaterialRequest request
    ) {
        User user = userService.getByEmail(authentication.getName());
        subjectService.associateMaterial(user, id, request);
        return ResponseEntity.ok().build();
    }
}
