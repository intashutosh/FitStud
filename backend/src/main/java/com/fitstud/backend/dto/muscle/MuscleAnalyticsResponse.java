package com.fitstud.backend.dto.muscle;

import java.math.BigDecimal;
import java.util.List;

public record MuscleAnalyticsResponse(
        String period,
        BigDecimal totalEffectiveSets,
        List<MuscleVolumeResponse> muscles
) {}