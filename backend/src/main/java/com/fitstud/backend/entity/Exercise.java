package com.fitstud.backend.entity;

import com.fitstud.backend.enums.ExerciseType;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "exercises")
public class Exercise {

    @Id
    @Column(nullable = false, updatable = false)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "owner_id", foreignKey = @ForeignKey(name = "fk_exercises_owner"))
    private User owner;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(length = 500)
    private String description;

    @Column(name = "muscle_group", length = 50)
    private String muscleGroup;

    @Column(length = 50)
    private String equipment;

    @Column(name = "repdb_id", length = 120, unique = true)
    private String repdbId;

    @Column(length = 50)
    private String category;

    @Column(name = "body_part", length = 80)
    private String bodyPart;

    @Column(length = 30)
    private String difficulty;

    @Column(name = "image_start_path")
    private String imageStartPath;

    @Column(name = "image_peak_path")
    private String imagePeakPath;

    @Column(name = "image_main_path")
    private String imageMainPath;

    @Enumerated(EnumType.STRING)
    @Column(name = "exercise_type", length = 40)
    private ExerciseType exerciseType;

    @ElementCollection
    @CollectionTable(name = "exercise_primary_muscles", joinColumns = @JoinColumn(name = "exercise_id"))
    @Column(name = "muscle_name", nullable = false, length = 100)
    private List<String> primaryMuscles = new ArrayList<>();

    @ElementCollection
    @CollectionTable(name = "exercise_secondary_muscles", joinColumns = @JoinColumn(name = "exercise_id"))
    @Column(name = "muscle_name", nullable = false, length = 100)
    private List<String> secondaryMuscles = new ArrayList<>();

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected Exercise() {}

    public boolean isGlobal() { return owner == null; }

    public static Exercise createGlobal(String name, String description, String muscleGroup, String equipment) {
        Exercise exercise = new Exercise();
        exercise.setName(name);
        exercise.setDescription(description);
        exercise.setMuscleGroup(muscleGroup);
        exercise.setEquipment(equipment);
        return exercise;
    }

    public static Exercise createCustom(User owner, String name, String description, String muscleGroup, String equipment) {
        if (owner == null) throw new IllegalArgumentException("A custom exercise must have an owner");
        Exercise exercise = createGlobal(name, description, muscleGroup, equipment);
        exercise.owner = owner;
        return exercise;
    }

    public void applyRepDbData(
            String repdbId, String name, String description, String category,
            String bodyPart, String difficulty, String equipment,
            String imageStartPath, String imagePeakPath, String imageMainPath,
            List<String> primaryMuscles, List<String> secondaryMuscles) {
        if (!isGlobal()) throw new IllegalStateException("RepDB metadata can only be assigned to global exercises");
        this.repdbId = repdbId;
        setName(name);
        this.description = description;
        this.category = category;
        this.bodyPart = bodyPart;
        this.difficulty = difficulty;
        this.equipment = equipment;
        this.muscleGroup = bodyPart;
        this.imageStartPath = imageStartPath;
        this.imagePeakPath = imagePeakPath;
        this.imageMainPath = imageMainPath;
        this.primaryMuscles.clear();
        this.primaryMuscles.addAll(primaryMuscles == null ? List.of() : primaryMuscles);
        this.secondaryMuscles.clear();
        this.secondaryMuscles.addAll(secondaryMuscles == null ? List.of() : secondaryMuscles);
    }

    @PrePersist
    protected void onCreate() {
        if (id == null) id = UUID.randomUUID();
        Instant now = Instant.now();
        if (createdAt == null) createdAt = now;
        if (updatedAt == null) updatedAt = now;
    }

    @PreUpdate
    protected void onUpdate() { updatedAt = Instant.now(); }

    public UUID getId() { return id; }
    public User getOwner() { return owner; }
    public String getName() { return name; }
    public String getDescription() { return description; }
    public String getMuscleGroup() { return muscleGroup; }
    public String getEquipment() { return equipment; }
    public String getRepdbId() { return repdbId; }
    public String getCategory() { return category; }
    public String getBodyPart() { return bodyPart; }
    public String getDifficulty() { return difficulty; }
    public String getImageStartPath() { return imageStartPath; }
    public String getImagePeakPath() { return imagePeakPath; }
    public String getImageMainPath() { return imageMainPath; }
    public List<String> getPrimaryMuscles() { return List.copyOf(primaryMuscles); }
    public List<String> getSecondaryMuscles() { return List.copyOf(secondaryMuscles); }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public ExerciseType getExerciseType() {
        return exerciseType;
    }

    public void setName(String name) {
        if (name == null || name.isBlank()) throw new IllegalArgumentException("Exercise name cannot be blank");
        String normalizedName = name.trim();
        if (normalizedName.length() > 100) throw new IllegalArgumentException("Exercise name cannot exceed 100 characters");
        this.name = normalizedName;
    }
    public void setDescription(String description) { this.description = description; }
    public void setMuscleGroup(String muscleGroup) { this.muscleGroup = muscleGroup; }
    public void setEquipment(String equipment) { this.equipment = equipment; }
}
