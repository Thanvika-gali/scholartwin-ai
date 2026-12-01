package com.aischolartwin.service;

import com.aischolartwin.dto.*;
import com.aischolartwin.entity.*;
import com.aischolartwin.exception.InvalidPayloadException;
import com.aischolartwin.exception.UserNotFoundException;
import com.aischolartwin.repository.*;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.Resource;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.time.Instant;
import java.util.*;

/**
 * Service managing user profile queries, settings center, data export, and account lifecycle.
 */
@Service
public class UserService {

    private static final Logger log = LoggerFactory.getLogger(UserService.class);

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final ObjectMapper objectMapper;
    private final KnowledgeItemRepository knowledgeItemRepository;
    private final DocumentRepository documentRepository;
    private final DocumentChunkRepository chunkRepository;
    private final FileStorageService storageService;
    private final DSAProblemRepository dsaProblemRepository;
    private final DSAAttemptRepository dsaAttemptRepository;
    private final DSARevisionRepository dsaRevisionRepository;
    private final ResumeRepository resumeRepository;
    private final ResumeAnalysisRepository resumeAnalysisRepository;
    private final CareerSkillRepository careerSkillRepository;
    private final JobDescriptionAnalysisRepository jobDescriptionAnalysisRepository;
    private final CareerActionRepository careerActionRepository;

    @PersistenceContext
    private EntityManager entityManager;

    @Autowired
    public UserService(UserRepository userRepository,
                       PasswordEncoder passwordEncoder,
                       ObjectMapper objectMapper,
                       KnowledgeItemRepository knowledgeItemRepository,
                       DocumentRepository documentRepository,
                       DocumentChunkRepository chunkRepository,
                       FileStorageService storageService,
                       DSAProblemRepository dsaProblemRepository,
                       DSAAttemptRepository dsaAttemptRepository,
                       DSARevisionRepository dsaRevisionRepository,
                       ResumeRepository resumeRepository,
                       ResumeAnalysisRepository resumeAnalysisRepository,
                       CareerSkillRepository careerSkillRepository,
                       JobDescriptionAnalysisRepository jobDescriptionAnalysisRepository,
                       CareerActionRepository careerActionRepository) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.objectMapper = objectMapper;
        this.knowledgeItemRepository = knowledgeItemRepository;
        this.documentRepository = documentRepository;
        this.chunkRepository = chunkRepository;
        this.storageService = storageService;
        this.dsaProblemRepository = dsaProblemRepository;
        this.dsaAttemptRepository = dsaAttemptRepository;
        this.dsaRevisionRepository = dsaRevisionRepository;
        this.resumeRepository = resumeRepository;
        this.resumeAnalysisRepository = resumeAnalysisRepository;
        this.careerSkillRepository = careerSkillRepository;
        this.jobDescriptionAnalysisRepository = jobDescriptionAnalysisRepository;
        this.careerActionRepository = careerActionRepository;
    }

    public UserService(UserRepository userRepository) {
        this(userRepository, null, new ObjectMapper(), null, null, null, null, null, null, null, null, null, null, null, null);
    }

    /**
     * Retrieves the profile of the user identified by email.
     */
    @Transactional(readOnly = true)
    public UserResponse getProfile(String email) {
        User user = getByEmail(email);
        return UserResponse.fromEntity(user);
    }

    /**
     * Retrieves the User entity by email.
     */
    @Transactional(readOnly = true)
    public User getByEmail(String email) {
        return userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new UserNotFoundException("User not found with email: " + email));
    }

    /**
     * Updates legacy fullName profile request.
     */
    @Transactional
    public UserResponse updateProfile(String email, UpdateProfileRequest request) {
        User user = getByEmail(email);
        if (request.fullName() != null && !request.fullName().isBlank()) {
            user.setFullName(request.fullName().trim());
        }
        User savedUser = userRepository.save(user);
        return UserResponse.fromEntity(savedUser);
    }

    /**
     * Updates comprehensive profile information.
     */
    @Transactional
    public UserResponse updateFullProfile(String email, UserProfileUpdateRequest request) {
        User user = getByEmail(email);

        if (request.fullName() != null && !request.fullName().isBlank()) {
            user.setFullName(request.fullName().trim());
        }
        user.setInstitution(request.institution() != null ? request.institution().trim() : null);
        user.setDegree(request.degree() != null ? request.degree().trim() : null);
        user.setGraduationYear(request.graduationYear());
        user.setAcademicYear(request.academicYear() != null ? request.academicYear().trim() : null);
        user.setCurrentSemester(request.currentSemester());
        user.setBio(request.bio() != null ? request.bio().trim() : null);
        user.setAvatarUrl(request.avatarUrl() != null ? request.avatarUrl().trim() : null);
        user.setGithubUrl(request.githubUrl() != null ? request.githubUrl().trim() : null);
        user.setLinkedinUrl(request.linkedinUrl() != null ? request.linkedinUrl().trim() : null);
        user.setPortfolioUrl(request.portfolioUrl() != null ? request.portfolioUrl().trim() : null);

        User saved = userRepository.save(user);
        return UserResponse.fromEntity(saved);
    }

    /**
     * Updates Academic Preferences.
     */
    @Transactional
    public UserResponse updateAcademicPreferences(String email, AcademicPreferencesDto dto) {
        User user = getByEmail(email);
        try {
            user.setAcademicPreferencesJson(objectMapper.writeValueAsString(dto));
        } catch (JsonProcessingException e) {
            throw new InvalidPayloadException("Invalid academic preferences format.");
        }
        User saved = userRepository.save(user);
        return UserResponse.fromEntity(saved);
    }

    /**
     * Updates AI Preferences.
     */
    @Transactional
    public UserResponse updateAiPreferences(String email, AiPreferencesDto dto) {
        User user = getByEmail(email);
        try {
            user.setAiPreferencesJson(objectMapper.writeValueAsString(dto));
        } catch (JsonProcessingException e) {
            throw new InvalidPayloadException("Invalid AI preferences format.");
        }
        User saved = userRepository.save(user);
        return UserResponse.fromEntity(saved);
    }

    /**
     * Updates Notification Preferences.
     */
    @Transactional
    public UserResponse updateNotificationPreferences(String email, NotificationPreferencesDto dto) {
        User user = getByEmail(email);
        try {
            user.setNotificationPreferencesJson(objectMapper.writeValueAsString(dto));
        } catch (JsonProcessingException e) {
            throw new InvalidPayloadException("Invalid notification preferences format.");
        }
        User saved = userRepository.save(user);
        return UserResponse.fromEntity(saved);
    }

    /**
     * Updates UI theme preference.
     */
    @Transactional
    public UserResponse updateThemePreference(String email, String theme) {
        User user = getByEmail(email);
        String cleanTheme = theme != null ? theme.trim().toUpperCase() : "SYSTEM";
        if (!Set.of("DARK", "LIGHT", "SYSTEM").contains(cleanTheme)) {
            cleanTheme = "SYSTEM";
        }
        user.setThemePreference(cleanTheme);
        User saved = userRepository.save(user);
        return UserResponse.fromEntity(saved);
    }

    /**
     * Uploads and updates the user's avatar image.
     * Validates image format (JPEG, PNG, WEBP, GIF) and 5MB size limit.
     */
    @Transactional
    public UserResponse uploadAvatar(String email, MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new InvalidPayloadException("Avatar file cannot be empty.");
        }

        // Limit size to 5MB
        long maxSizeBytes = 5L * 1024 * 1024;
        if (file.getSize() > maxSizeBytes) {
            throw new InvalidPayloadException("Avatar image file size must not exceed 5MB.");
        }

        // Validate content type
        String contentType = file.getContentType();
        if (contentType == null || (!contentType.equalsIgnoreCase("image/jpeg")
                && !contentType.equalsIgnoreCase("image/jpg")
                && !contentType.equalsIgnoreCase("image/png")
                && !contentType.equalsIgnoreCase("image/webp")
                && !contentType.equalsIgnoreCase("image/gif"))) {
            throw new InvalidPayloadException("Invalid image format. Allowed formats: JPEG, JPG, PNG, WEBP, GIF.");
        }

        String extension = switch (contentType.toLowerCase()) {
            case "image/png" -> "png";
            case "image/webp" -> "webp";
            case "image/gif" -> "gif";
            default -> "jpg";
        };

        User user = getByEmail(email);

        // Remove old avatar file if stored locally
        if (user.getAvatarUrl() != null && user.getAvatarUrl().startsWith("/api/users/avatar/")) {
            String oldFilename = user.getAvatarUrl().substring("/api/users/avatar/".length());
            try {
                storageService.delete(oldFilename);
            } catch (Exception e) {
                log.warn("Could not delete old avatar file {}: {}", oldFilename, e.getMessage());
            }
        }

        String storedFilename = storageService.store(file, extension);
        user.setAvatarUrl("/api/users/avatar/" + storedFilename);

        User saved = userRepository.save(user);
        log.info("Updated avatar for user {} to {}", email, user.getAvatarUrl());
        return UserResponse.fromEntity(saved);
    }

    /**
     * Removes the user's avatar image and deletes the physical file.
     */
    @Transactional
    public UserResponse deleteAvatar(String email) {
        User user = getByEmail(email);

        if (user.getAvatarUrl() != null && user.getAvatarUrl().startsWith("/api/users/avatar/")) {
            String oldFilename = user.getAvatarUrl().substring("/api/users/avatar/".length());
            try {
                storageService.delete(oldFilename);
            } catch (Exception e) {
                log.warn("Could not delete avatar file {}: {}", oldFilename, e.getMessage());
            }
        }

        user.setAvatarUrl(null);
        User saved = userRepository.save(user);
        log.info("Removed avatar for user {}", email);
        return UserResponse.fromEntity(saved);
    }

    /**
     * Loads avatar resource for streaming/serving.
     */
    @Transactional(readOnly = true)
    public Resource loadAvatarResource(String filename) {
        return storageService.loadAsResource(filename);
    }

    /**
     * Changes user password verifying the current password first.
     */
    @Transactional
    public void changePassword(String email, ChangePasswordRequest request) {
        User user = getByEmail(email);

        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new InvalidPayloadException("Current password does not match.");
        }

        if (request.newPassword() == null || request.newPassword().length() < 8) {
            throw new InvalidPayloadException("New password must be at least 8 characters long.");
        }

        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        userRepository.save(user);
        log.info("Password successfully changed for user {}", user.getEmail());
    }

    /**
     * Aggregates and exports all user data across all modules in JSON.
     */
    @Transactional(readOnly = true)
    public DataExportResponse exportUserData(String email) {
        User user = getByEmail(email);

        List<KnowledgeItemResponse> knowledgeItems = knowledgeItemRepository.findByUserOrderByUpdatedAtDesc(user)
                .stream().map(KnowledgeItemResponse::fromEntity).toList();

        List<DocumentResponse> documents = documentRepository.findByUserOrderByUpdatedAtDesc(user)
                .stream().map(DocumentResponse::fromEntity).toList();

        List<DSAProblemResponse> dsaProblems = dsaProblemRepository.findByUserOrderByUpdatedAtDesc(user)
                .stream().map(DSAProblemResponse::fromEntity).toList();

        List<CareerSkillResponse> careerSkills = careerSkillRepository.findByUserOrderByCategoryAscSkillNameAsc(user)
                .stream().map(CareerSkillResponse::fromEntity).toList();

        List<JobDescriptionAnalysisResponse> jobAnalyses = jobDescriptionAnalysisRepository.findByUserOrderByCreatedAtDesc(user)
                .stream().map(this::toJobAnalysisResponse).toList();

        List<CareerActionResponse> careerActions = careerActionRepository.findByUserOrderBySuggestedDeadlineAscCreatedAtDesc(user)
                .stream().map(CareerActionResponse::fromEntity).toList();

        long resumesCount = resumeRepository.countByUser(user);
        long dsaAttemptsCount = dsaAttemptRepository.countByUser(user);

        Map<String, Long> counts = new LinkedHashMap<>();
        counts.put("knowledgeItems", (long) knowledgeItems.size());
        counts.put("documents", (long) documents.size());
        counts.put("dsaProblems", (long) dsaProblems.size());
        counts.put("dsaAttempts", dsaAttemptsCount);
        counts.put("resumes", resumesCount);
        counts.put("careerSkills", (long) careerSkills.size());
        counts.put("jobAnalyses", (long) jobAnalyses.size());
        counts.put("careerActions", (long) careerActions.size());

        return new DataExportResponse(
                "AI ScholarTwin",
                "1.0.0",
                Instant.now(),
                UserResponse.fromEntity(user),
                counts,
                knowledgeItems,
                documents,
                dsaProblems,
                careerSkills,
                jobAnalyses,
                careerActions
        );
    }

    /**
     * Deletes user account and cascades deletion across all tables and physical disk files.
     */
    @Transactional
    public void deleteAccount(String email) {
        User user = getByEmail(email);
        log.warn("Initiating account deletion for user: {}", email);

        List<String> filesToDelete = new ArrayList<>();

        // 1. Delete Documents & Chunks (defer disk file removal until DB delete succeeds)
        if (documentRepository != null) {
            List<Document> documents = documentRepository.findByUserOrderByUpdatedAtDesc(user);
            for (Document doc : documents) {
                if (chunkRepository != null) {
                    chunkRepository.deleteByDocument(doc);
                }
                if (doc.getStoragePath() != null) {
                    filesToDelete.add(doc.getStoragePath());
                }
            }
            documentRepository.deleteAll(documents);
        }

        // 2. Delete Resumes & Career Modules
        if (jobDescriptionAnalysisRepository != null) {
            jobDescriptionAnalysisRepository.deleteAll(jobDescriptionAnalysisRepository.findByUserOrderByCreatedAtDesc(user));
        }
        if (resumeRepository != null) {
            List<Resume> resumes = resumeRepository.findByUserOrderByCreatedAtDesc(user);
            for (Resume resume : resumes) {
                if (resumeAnalysisRepository != null) {
                    resumeAnalysisRepository.deleteByResume(resume);
                }
                if (resume.getStoragePath() != null) {
                    filesToDelete.add(resume.getStoragePath());
                }
            }
            resumeRepository.deleteAll(resumes);
        }
        if (careerActionRepository != null) {
            careerActionRepository.deleteAll(careerActionRepository.findByUserOrderBySuggestedDeadlineAscCreatedAtDesc(user));
        }
        if (careerSkillRepository != null) {
            careerSkillRepository.deleteAll(careerSkillRepository.findByUserOrderByCategoryAscSkillNameAsc(user));
        }

        // 3. Delete DSA Modules
        if (dsaAttemptRepository != null) {
            dsaAttemptRepository.deleteAll(dsaAttemptRepository.findByUserOrderByAttemptDateDescCreatedAtDesc(user));
        }
        if (dsaRevisionRepository != null) {
            dsaRevisionRepository.deleteAll(dsaRevisionRepository.findByUserOrderByScheduledDateAsc(user));
        }
        if (dsaProblemRepository != null) {
            dsaProblemRepository.deleteAll(dsaProblemRepository.findByUserOrderByUpdatedAtDesc(user));
        }

        // 4. Delete Knowledge Hub child metadata, folders & items
        if (entityManager != null) {
            entityManager.flush();
            List<String> knowledgeCleanupQueries = List.of(
                    "DELETE FROM KnowledgeViewHistory x WHERE x.user = :user",
                    "DELETE FROM KnowledgeResourceRelation x WHERE x.user = :user",
                    "DELETE FROM KnowledgeResourceTag x WHERE x.tag IN (SELECT t FROM KnowledgeTag t WHERE t.user = :user)",
                    "DELETE FROM KnowledgeTag x WHERE x.user = :user",
                    "DELETE FROM KnowledgeCollectionItem x WHERE x.collection IN (SELECT c FROM KnowledgeCollection c WHERE c.user = :user)",
                    "DELETE FROM KnowledgeCollection x WHERE x.user = :user",
                    "DELETE FROM KnowledgeOrganizationSuggestion x WHERE x.user = :user",
                    "DELETE FROM KnowledgeOrganizationRule x WHERE x.user = :user"
            );
            for (String jpql : knowledgeCleanupQueries) {
                entityManager.createQuery(jpql).setParameter("user", user).executeUpdate();
            }
            entityManager.createQuery("UPDATE KnowledgeFolder x SET x.parent = null WHERE x.user = :user")
                    .setParameter("user", user).executeUpdate();
            entityManager.createQuery("DELETE FROM KnowledgeFolder x WHERE x.user = :user")
                    .setParameter("user", user).executeUpdate();
        }
        if (knowledgeItemRepository != null) {
            knowledgeItemRepository.deleteAll(knowledgeItemRepository.findByUserOrderByUpdatedAtDesc(user));
        }

        // 5. Delete Intelligence & Learning Module Entities in FK-safe order
        if (entityManager != null) {
            List<String> domainCleanupQueries = List.of(
                    "DELETE FROM AIInteractionLog x WHERE x.user = :user",
                    "DELETE FROM AIRecommendation x WHERE x.user = :user",
                    "DELETE FROM InsightEvidence x WHERE x.insight IN (SELECT i FROM Insight i WHERE i.user = :user)",
                    "DELETE FROM Insight x WHERE x.user = :user",
                    "DELETE FROM KnowledgeRelationship x WHERE x.user = :user",
                    "DELETE FROM KnowledgeNode x WHERE x.user = :user",
                    "DELETE FROM UserMemory x WHERE x.user = :user",
                    "DELETE FROM MemoryPreference x WHERE x.user = :user",
                    "DELETE FROM RevisionAttempt x WHERE x.user = :user",
                    "DELETE FROM SpacedRevisionItem x WHERE x.user = :user",
                    "DELETE FROM AssessmentAttempt x WHERE x.user = :user",
                    "DELETE FROM AssessmentQuestion x WHERE x.assessment IN (SELECT a FROM LearningAssessment a WHERE a.user = :user)",
                    "DELETE FROM LearningAssessment x WHERE x.user = :user",
                    "DELETE FROM LearningResourceAssociation x WHERE x.user = :user",
                    "DELETE FROM LearningTask x WHERE x.user = :user",
                    "DELETE FROM RoadmapPhase x WHERE x.roadmap IN (SELECT r FROM LearningRoadmap r WHERE r.user = :user)",
                    "DELETE FROM LearningRoadmap x WHERE x.user = :user",
                    "DELETE FROM StudySession x WHERE x.user = :user",
                    "DELETE FROM PlannerTask x WHERE x.user = :user",
                    "DELETE FROM LearningGoal x WHERE x.user = :user",
                    "DELETE FROM LearningProfile x WHERE x.user = :user",
                    "DELETE FROM SubjectTopic x WHERE x.user = :user",
                    "DELETE FROM Subject x WHERE x.user = :user",
                    "DELETE FROM Semester x WHERE x.user = :user"
            );
            for (String jpql : domainCleanupQueries) {
                entityManager.createQuery(jpql).setParameter("user", user).executeUpdate();
            }
            entityManager.flush();
        }

        // 6. Queue Avatar filename if stored locally
        if (user.getAvatarUrl() != null && user.getAvatarUrl().startsWith("/api/users/avatar/")) {
            filesToDelete.add(user.getAvatarUrl().substring("/api/users/avatar/".length()));
        }

        // 7. Delete User Entity & flush before deleting physical files
        userRepository.delete(user);
        userRepository.flush();

        if (storageService != null) {
            for (String path : filesToDelete) {
                try {
                    storageService.delete(path);
                } catch (Exception ignored) {
                }
            }
        }
        log.info("User account {} and all associated entities successfully deleted.", email);
    }

    private JobDescriptionAnalysisResponse toJobAnalysisResponse(JobDescriptionAnalysis analysis) {
        return JobDescriptionAnalysisResponse.fromEntity(
                analysis,
                fromJsonList(analysis.getResponsibilitiesJson()),
                fromJsonList(analysis.getMatchedRequiredSkillsJson()),
                fromJsonList(analysis.getMissingRequiredSkillsJson()),
                fromJsonList(analysis.getMatchedPreferredSkillsJson()),
                fromJsonList(analysis.getMissingPreferredSkillsJson()),
                fromJsonList(analysis.getKeywordCoverageJson()),
                fromJsonList(analysis.getTailoredSuggestionsJson())
        );
    }

    private List<String> fromJsonList(String json) {
        if (json == null || json.isBlank()) return List.of();
        try {
            return objectMapper.readValue(json, new com.fasterxml.jackson.core.type.TypeReference<List<String>>() {});
        } catch (Exception e) {
            return List.of();
        }
    }
}
