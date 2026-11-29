package com.fitstud.backend.dto.routine;

import java.time.Instant;
import java.util.UUID;

public record RoutineResponse(
        UUID id,
        UUID folderId,
        String name,
        String description,
        Instant createdAt,
        Instant updatedAt

) {}