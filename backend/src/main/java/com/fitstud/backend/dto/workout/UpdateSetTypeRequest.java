package com.fitstud.backend.dto.workout;

import com.fitstud.backend.enums.SetType;
import jakarta.validation.constraints.NotNull;

public record UpdateSetTypeRequest(
        @NotNull    SetType setType
) {}