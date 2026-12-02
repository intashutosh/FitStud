package com.fitstud.backend.dto.exercisenote;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ExerciseNoteRequest(
        @NotBlank(message = "Note content cannot be empty")
        @Size(max = 1000, message = "Note cannot exceed 1000 characters")
        String content
) {}