package com.fitstud.backend.dto.exercise;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/** One completed set from a completed workout, used as a flat database projection. */
public class ExerciseHistorySetRow {
    private final UUID workoutId;
    private final Instant finishedAt;
    private final Integer durationSeconds;
    private final int setNumber;
    private final BigDecimal weightKg;
    private final Integer reps;

    public ExerciseHistorySetRow(
            UUID workoutId,
            Instant finishedAt,
            Integer durationSeconds,
            int setNumber,
            BigDecimal weightKg,
            Integer reps
    ) {
        this.workoutId = workoutId;
        this.finishedAt = finishedAt;
        this.durationSeconds = durationSeconds;
        this.setNumber = setNumber;
        this.weightKg = weightKg;
        this.reps = reps;
    }

    public UUID getWorkoutId() { return workoutId; }
    public Instant getFinishedAt() { return finishedAt; }
    public Integer getDurationSeconds() { return durationSeconds; }
    public int getSetNumber() { return setNumber; }
    public BigDecimal getWeightKg() { return weightKg; }
    public Integer getReps() { return reps; }
}
