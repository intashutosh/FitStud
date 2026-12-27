package com.fitstud.backend.entity;

import com.fitstud.backend.enums.PersonalRecordType;

import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(
        name = "personal_records",
        uniqueConstraints = {
                @UniqueConstraint(
                        name = "uq_personal_records_user_exercise_type",
                        columnNames = {
                                "user_id",
                                "exercise_id",
                                "record_type"
                        }
                )
        }
)
public class PersonalRecord {

    @Id
    @Column(nullable = false, updatable = false)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(
            name = "user_id",
            nullable = false,
            foreignKey = @ForeignKey(name = "fk_personal_records_user")
    )
    private User user;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(
            name = "exercise_id",
            nullable = false,
            foreignKey = @ForeignKey(name = "fk_personal_records_exercise")
    )
    private Exercise exercise;

    @Enumerated(EnumType.STRING)
    @Column(name = "record_type", nullable = false, length = 30)
    private PersonalRecordType recordType;

    @Column(name = "record_value", nullable = false, precision = 12, scale = 2)
    private BigDecimal recordValue;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(
            name = "workout_id",
            nullable = false,
            foreignKey = @ForeignKey(name = "fk_personal_records_workout")
    )
    private Workout workout;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(
            name = "workout_set_id",
            foreignKey = @ForeignKey(name = "fk_personal_records_workout_set")
    )
    private WorkoutSet workoutSet;

    @Column(name = "achieved_at", nullable = false)
    private Instant achievedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected PersonalRecord() {
    }

    public static PersonalRecord create(
            User user,
            Exercise exercise,
            PersonalRecordType recordType,
            BigDecimal recordValue,
            Workout workout,
            WorkoutSet workoutSet,
            Instant achievedAt
    ) {
        if (user == null || exercise == null || workout == null) {
            throw new IllegalArgumentException(
                    "User, exercise and workout cannot be null"
            );
        }

        if (recordType == null || recordValue == null || achievedAt == null) {
            throw new IllegalArgumentException(
                    "Record type, value and achieved time cannot be null"
            );
        }

        if (recordValue.compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException(
                    "Record value cannot be negative"
            );
        }

        PersonalRecord record = new PersonalRecord();
        record.user = user;
        record.exercise = exercise;
        record.recordType = recordType;
        record.recordValue = recordValue;
        record.workout = workout;
        record.workoutSet = workoutSet;
        record.achievedAt = achievedAt;

        return record;
    }

    public void updateRecord(
            BigDecimal recordValue,
            Workout workout,
            WorkoutSet workoutSet,
            Instant achievedAt
    ) {
        if (recordValue == null || workout == null || achievedAt == null) {
            throw new IllegalArgumentException(
                    "Record value, workout and achieved time cannot be null"
            );
        }

        if (recordValue.compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException(
                    "Record value cannot be negative"
            );
        }

        this.recordValue = recordValue;
        this.workout = workout;
        this.workoutSet = workoutSet;
        this.achievedAt = achievedAt;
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

    public UUID getId() {
        return id;
    }

    public User getUser() {
        return user;
    }

    public Exercise getExercise() {
        return exercise;
    }

    public PersonalRecordType getRecordType() {
        return recordType;
    }

    public BigDecimal getRecordValue() {
        return recordValue;
    }

    public Workout getWorkout() {
        return workout;
    }

    public WorkoutSet getWorkoutSet() {
        return workoutSet;
    }

    public Instant getAchievedAt() {
        return achievedAt;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}