package com.fitstud.backend.controller;

import com.fitstud.backend.dto.muscle.MuscleAnalyticsResponse;
import com.fitstud.backend.service.MuscleAnalyticsService;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/analytics")
public class MuscleAnalyticsController {

    private final MuscleAnalyticsService muscleAnalyticsService;

    public MuscleAnalyticsController(
            MuscleAnalyticsService muscleAnalyticsService
    ) {
        this.muscleAnalyticsService = muscleAnalyticsService;
    }

    @GetMapping("/muscles")
    public MuscleAnalyticsResponse getMuscleAnalytics(
            @AuthenticationPrincipal UserDetails userDetails,
            @RequestParam(defaultValue = "1M") String period
    ) {
        UUID userId = UUID.fromString(userDetails.getUsername());

        return muscleAnalyticsService.getMuscleAnalytics(
                userId, period
        );
    }
}