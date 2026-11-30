package com.aischolartwin.entity.learning;

import com.aischolartwin.entity.User;
import jakarta.persistence.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/**
 * JPA entity representing an academic Subject / Course within a specific Semester.
 */
@Entity
@Table(
        name = "subjects",
        indexes = {
                @Index(name = "idx_subjects_user_semester", columnList = "user_id, semester_id"),
                @Index(name = "idx_subjects_user_name", columnList = "user_id, name")
        }
)
public class Subject {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "semester_id", nullable = false)
    private Semester semester;

    @Column(name = "name", nullable = false, length = 150)
    private String name;

    @Column(name = "code", length = 50)
    private String code;

    @Column(name = "description", length = 500)
    private String description;

    @Column(name = "credits")
    private Integer credits;

    @Column(name = "instructor", length = 100)
    private String instructor;

    @Column(name = "color", length = 30)
    private String color = "#178582";

    @Column(name = "icon", length = 50)
    private String icon = "book";

    @OneToMany(mappedBy = "subject", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("orderIndex ASC, name ASC")
    private List<SubjectTopic> topics = new ArrayList<>();

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public Subject() {}

    public Subject(User user, Semester semester, String name, String code, String description, Integer credits, String instructor, String color, String icon) {
        this.user = user;
        this.semester = semester;
        this.name = name != null ? name.trim() : "Untitled Subject";
        this.code = code != null ? code.trim() : null;
        this.description = description != null ? description.trim() : null;
        this.credits = credits;
        this.instructor = instructor != null ? instructor.trim() : null;
        if (color != null && !color.isBlank()) this.color = color.trim();
        if (icon != null && !icon.isBlank()) this.icon = icon.trim();
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public User getUser() {
        return user;
    }

    public void setUser(User user) {
        this.user = user;
    }

    public Semester getSemester() {
        return semester;
    }

    public void setSemester(Semester semester) {
        this.semester = semester;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getCode() {
        return code;
    }

    public void setCode(String code) {
        this.code = code;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public Integer getCredits() {
        return credits;
    }

    public void setCredits(Integer credits) {
        this.credits = credits;
    }

    public String getInstructor() {
        return instructor;
    }

    public void setInstructor(String instructor) {
        this.instructor = instructor;
    }

    public String getColor() {
        return color;
    }

    public void setColor(String color) {
        this.color = color;
    }

    public String getIcon() {
        return icon;
    }

    public void setIcon(String icon) {
        this.icon = icon;
    }

    public List<SubjectTopic> getTopics() {
        return topics;
    }

    public void setTopics(List<SubjectTopic> topics) {
        this.topics = topics;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
