package com.fitstud.backend.dto.exercise;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record ExerciseHistorySessionResponse(
        UUID workoutId,
        Instant finishedAt,
        Integer durationSeconds,
        BigDecimal totalVolumeKg,
        List<ExerciseHistorySetResponse> sets
) {}
