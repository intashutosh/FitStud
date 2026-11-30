package com.fitstud.backend.dto.exercise;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record ExerciseResponse(
        UUID id,
        String name,
        String description,
        String muscleGroup,
        String equipment,
        boolean global,
        Instant createdAt,
        Instant updatedAt,
        String repdbId,
        String category,
        String bodyPart,
        String difficulty,
        List<String> primaryMuscles,
        List<String> secondaryMuscles,
        String imageStartPath,
        String imagePeakPath,
        String imageMainPath
) {}
