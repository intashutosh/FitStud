package com.fitstud.backend.service;

import com.fitstud.backend.dto.muscle.MuscleAnalyticsResponse;
import com.fitstud.backend.dto.muscle.MuscleVolumeResponse;
import com.fitstud.backend.repository.MuscleSetCountProjection;
import com.fitstud.backend.repository.WorkoutSetRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.ZonedDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;

@Service
public class MuscleAnalyticsService {

    private final WorkoutSetRepository workoutSetRepository;

    public MuscleAnalyticsService(
            WorkoutSetRepository workoutSetRepository
    ) {
        this.workoutSetRepository = workoutSetRepository;
    }

    @Transactional(readOnly = true)
    public MuscleAnalyticsResponse getMuscleAnalytics(
            UUID userId,
            String period
    ) {
        Instant startAt = calculateStartDate(period);

        List<MuscleSetCountProjection> primaryResults =
                workoutSetRepository.findPrimaryMuscleSetCounts(
                        userId, startAt
                );

        List<MuscleSetCountProjection> secondaryResults =
                workoutSetRepository.findSecondaryMuscleSetCounts(
                        userId, startAt
                );

        Map<String, MuscleCounts> counts = new TreeMap<>();

        for (MuscleSetCountProjection result : primaryResults) {
            counts.computeIfAbsent(
                    result.getMuscleName(),
                    key -> new MuscleCounts()
            ).primarySets = result.getCompletedSetCount();
        }

        for (MuscleSetCountProjection result : secondaryResults) {
            counts.computeIfAbsent(
                    result.getMuscleName(),
                    key -> new MuscleCounts()
            ).secondarySets = result.getCompletedSetCount();
        }

        List<MuscleVolumeResponse> muscles = counts.entrySet()
                .stream()
                .map(entry -> {
                    MuscleCounts value = entry.getValue();

                    BigDecimal effectiveSets =
                            BigDecimal.valueOf(value.primarySets)
                                    .add(
                                            BigDecimal.valueOf(value.secondarySets)
                                                    .multiply(new BigDecimal("0.5"))
                                    );

                    return new MuscleVolumeResponse(
                            entry.getKey(),
                            value.primarySets,
                            value.secondarySets,
                            effectiveSets
                    );
                })
                .toList();

        BigDecimal totalEffectiveSets = muscles.stream()
                .map(MuscleVolumeResponse::effectiveSets)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        return new MuscleAnalyticsResponse(
                period.toUpperCase(),
                totalEffectiveSets,
                muscles
        );
    }

    private Instant calculateStartDate(String period) {
        java.time.ZonedDateTime now = java.time.ZonedDateTime.now(
                java.time.ZoneId.of("Asia/Kolkata")
        );

        return switch (period.toUpperCase()) {
            case "1M" -> now.minusMonths(1).toInstant();
            case "3M" -> now.minusMonths(3).toInstant();
            case "6M" -> now.minusMonths(6).toInstant();
            case "1Y" -> now.minusYears(1).toInstant();
            case "ALL" -> null;
            default -> throw new IllegalArgumentException(
                    "Invalid period. Supported values: 1M, 3M, 6M, 1Y, ALL"
            );
        };
    }

    private static class MuscleCounts {
        private long primarySets;
        private long secondarySets;
    }
}