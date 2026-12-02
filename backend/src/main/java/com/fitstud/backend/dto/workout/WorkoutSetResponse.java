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
        boolean completed,
        Instant completedAt
) {}