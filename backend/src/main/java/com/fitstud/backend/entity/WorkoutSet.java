package com.fitstud.backend.entity;

import com.fitstud.backend.enums.SetType;
import com.fitstud.backend.enums.ExerciseType;

import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(
        name = "workout_sets",
        uniqueConstraints = {
                @UniqueConstraint(
                        name = "uq_workout_sets_number",
                        columnNames = {"workout_exercise_id", "set_number"}
                )
        }
)
public class WorkoutSet {

    @Id
    @Column(nullable = false, updatable = false)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(
            name = "workout_exercise_id",
            nullable = false,
            foreignKey = @ForeignKey(
                    name = "fk_workout_sets_workout_exercise"
            )
    )
    private WorkoutExercise workoutExercise;

    @Column(name = "set_number", nullable = false)
    private int setNumber;

    @Enumerated(EnumType.STRING)
    @Column(name = "set_type", nullable = false, length = 20)
    private SetType setType = SetType.NORMAL;

    @Column(name = "weight_kg", precision = 7, scale = 2)
    private BigDecimal weightKg;

    @Column(name = "reps")
    private Integer reps;

    @Column(name = "duration_seconds")
    private Integer durationSeconds;

    @Column(name = "distance_meters", precision = 12, scale = 2)
    private BigDecimal distanceMeters;

    @Column(nullable = false)
    private boolean completed;

    @Column(name = "completed_at")
    private Instant completedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected WorkoutSet() {
    }

    public static WorkoutSet create(
            WorkoutExercise workoutExercise,
            int setNumber,
            BigDecimal weightKg,
            Integer reps,
            Integer durationSeconds,
            BigDecimal distanceMeters
    ) {
        if (workoutExercise == null) {
            throw new IllegalArgumentException(
                    "Workout exercise cannot be null"
            );
        }

        WorkoutSet workoutSet = new WorkoutSet();
        workoutSet.workoutExercise = workoutExercise;
        workoutSet.setSetNumber(setNumber);
        workoutSet.setType(SetType.NORMAL);
        workoutSet.setWeightKg(weightKg);
        workoutSet.setReps(reps);
        workoutSet.setDurationSeconds(durationSeconds);
        workoutSet.setDistanceMeters(distanceMeters);
        workoutSet.completed = false;
        workoutSet.completedAt = null;

        return workoutSet;
    }

    @PrePersist
    protected void onCreate() {
        if (id == null) {
            id = UUID.randomUUID();
        }

        Instant now = Instant.now();

        if (createdAt == null) {
            createdAt = now;
        }

        if (updatedAt == null) {
            updatedAt = now;
        }
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = Instant.now();
    }

    public void setSetNumber(int setNumber) {
        if (setNumber < 1) {
            throw new IllegalArgumentException(
                    "Set number must be at least 1"
            );
        }

        this.setNumber = setNumber;
    }

    public void setWeightKg(BigDecimal weightKg) {
        if (weightKg != null && weightKg.compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("Weight cannot be negative");
        }

        if (completed && weightKg == null) {
            throw new IllegalStateException(
                    "Cannot clear weight of a completed set"
            );
        }

        this.weightKg = weightKg;
    }
    public void setType(SetType setType) {
        if (setType == null) {
            throw new IllegalArgumentException("Set type cannot be null");
        }

        this.setType = setType;
    }

    public void setReps(Integer reps) {
        if (reps != null && reps < 1) {
            throw new IllegalArgumentException("Reps must be at least 1");
        }

        if (completed && reps == null) {
            throw new IllegalStateException(
                    "Cannot clear reps of a completed set"
            );
        }

        this.reps = reps;
    }

    public void setDurationSeconds(Integer durationSeconds) {
        if (durationSeconds != null && durationSeconds <= 0) {
            throw new IllegalArgumentException(
                    "Duration must be greater than 0"
            );
        }

        if (completed && durationSeconds == null) {
            throw new IllegalStateException(
                    "Cannot clear duration of a completed set"
            );
        }

        this.durationSeconds = durationSeconds;
    }

    public void setDistanceMeters(BigDecimal distanceMeters) {
        if (distanceMeters != null &&
                distanceMeters.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException(
                    "Distance must be greater than 0"
            );
        }

        if (completed && distanceMeters == null) {
            throw new IllegalStateException(
                    "Cannot clear distance of a completed set"
            );
        }

        this.distanceMeters = distanceMeters;
    }

    public void markCompleted() {
        if (completed) {
            return;
        }

        ExerciseType exerciseType = workoutExercise
                .getExercise()
                .getExerciseType();

        boolean valid = switch (exerciseType) {
            case WEIGHT_REPS ->
                    weightKg != null && reps != null;

            case REPS_ONLY ->
                    reps != null;

            case BODYWEIGHT_REPS ->
                    reps != null;

            case BODYWEIGHT_ASSISTED_REPS ->
                    weightKg != null && reps != null;

            case DURATION ->
                    durationSeconds != null;

            case WEIGHT_DURATION ->
                    weightKg != null && durationSeconds != null;

            case DISTANCE_DURATION ->
                    distanceMeters != null && durationSeconds != null;

            case SHORT_DISTANCE_WEIGHT ->
                    weightKg != null && distanceMeters != null;
        };

        if (!valid) {
            throw new IllegalStateException(
                    "Enter all required exercise values before completing a set"
            );
        }

        this.completed = true;
        this.completedAt = Instant.now();
    }

    public void markIncomplete() {
        this.completed = false;
        this.completedAt = null;
    }

    public UUID getId() {
        return id;
    }

    public WorkoutExercise getWorkoutExercise() {
        return workoutExercise;
    }

    public int getSetNumber() {
        return setNumber;
    }

    public SetType getSetType() {
        return setType;
    }

    public BigDecimal getWeightKg() {
        return weightKg;
    }

    public Integer getReps() {
        return reps;
    }

    public Integer getDurationSeconds() {
        return durationSeconds;
    }

    public BigDecimal getDistanceMeters() {
        return distanceMeters;
    }

    public boolean isCompleted() {
        return completed;
    }

    public Instant getCompletedAt() {
        return completedAt;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}