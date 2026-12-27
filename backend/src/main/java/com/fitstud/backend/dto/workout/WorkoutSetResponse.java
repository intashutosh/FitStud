package com.fitstud.backend.dto.workout;

import com.fitstud.backend.enums.SetType;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record WorkoutSetResponse(
        UUID id,
        int setNumber,
        SetType setType,
        BigDecimal weightKg,
        Integer reps,
        Integer durationSeconds,
        BigDecimal distanceMeters,
        boolean completed,
        Instant completedAt
) {}