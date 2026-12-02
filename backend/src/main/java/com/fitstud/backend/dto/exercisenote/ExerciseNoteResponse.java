package com.fitstud.backend.dto.exercisenote;

import java.time.Instant;
import java.util.UUID;

public record ExerciseNoteResponse(
        UUID id,
        UUID exerciseId,
        UUID routineExerciseId,
        UUID workoutExerciseId,
        String content,
        Instant createdAt,
        Instant updatedAt
) {}