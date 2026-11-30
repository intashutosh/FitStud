package com.fitstud.backend.dto.exercise;

import java.util.List;

public record ExerciseDetailsResponse(
        ExerciseResponse exercise,
        ExerciseSummaryResponse summary,
        List<ExerciseHistorySessionResponse> history
) {}
