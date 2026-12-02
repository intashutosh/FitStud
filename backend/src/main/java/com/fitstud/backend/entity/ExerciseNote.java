package com.fitstud.backend.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(
        name = "exercise_notes",
        indexes = {
                @Index(
                        name = "idx_exercise_notes_user_exercise",
                        columnList = "user_id, exercise_id"
                )
        }
)
public class ExerciseNote {

    @Id
    @GeneratedValue
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "exercise_id", nullable = false)
    private Exercise exercise;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "routine_exercise_id")
    private RoutineExercise routineExercise;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "workout_exercise_id")
    private WorkoutExercise workoutExercise;

    @Column(nullable = false, length = 1000)
    private String content;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected ExerciseNote() {
    }

    public static ExerciseNote create(
            User user,
            Exercise exercise,
            RoutineExercise routineExercise,
            WorkoutExercise workoutExercise,
            String content
    ) {
        ExerciseNote note = new ExerciseNote();
        note.user = user;
        note.exercise = exercise;
        note.routineExercise = routineExercise;
        note.workoutExercise = workoutExercise;
        note.setContent(content);
        return note;
    }

    @PrePersist
    protected void onCreate() {
        Instant now = Instant.now();
        this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public void setContent(String content) {
        if (content == null || content.isBlank()) {
            throw new IllegalArgumentException("Note content cannot be empty");
        }

        String trimmed = content.trim();

        if (trimmed.length() > 1000) {
            throw new IllegalArgumentException("Note cannot exceed 1000 characters");
        }

        this.content = trimmed;
    }

    public UUID getId() {
        return id;
    }

    public User getUser() {
        return user;
    }

    public Exercise getExercise() {
        return exercise;
    }

    public RoutineExercise getRoutineExercise() {
        return routineExercise;
    }

    public WorkoutExercise getWorkoutExercise() {
        return workoutExercise;
    }

    public String getContent() {
        return content;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}