package com.fitstud.backend.dto.muscle;

import java.math.BigDecimal;

public record MuscleVolumeResponse(
        String muscle,
        long primarySets,
        long secondarySets,
        BigDecimal effectiveSets
) {}