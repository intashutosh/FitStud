package com.fitstud.backend.dto.exercise;

import java.math.BigDecimal;

public record ExerciseHistorySetResponse(
        int setNumber,
        BigDecimal weightKg,
        int reps,
        BigDecimal volumeKg
) {}
