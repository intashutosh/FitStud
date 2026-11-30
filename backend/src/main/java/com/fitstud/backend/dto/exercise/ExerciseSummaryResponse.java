package com.fitstud.backend.dto.exercise;

import java.math.BigDecimal;

public record ExerciseSummaryResponse(
        long sessionsPerformed,
        long totalSets,
        BigDecimal totalVolumeKg,
        BigDecimal maxWeightKg,
        Integer maxReps,
        BigDecimal bestSetVolumeKg
) {}
