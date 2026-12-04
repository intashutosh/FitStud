
package com.fitstud.backend.dto.routine;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

public record UpdateRestTimerRequest(
        @Min(0)
        @Max(3600)
        int restTimerSeconds
) {}
