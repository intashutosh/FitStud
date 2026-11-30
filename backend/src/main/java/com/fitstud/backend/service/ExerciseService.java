package com.fitstud.backend.service;

import com.fitstud.backend.dto.exercise.*;
import com.fitstud.backend.entity.Exercise;
import com.fitstud.backend.entity.User;
import com.fitstud.backend.mapper.ExerciseMapper;
import com.fitstud.backend.repository.ExerciseRepository;
import com.fitstud.backend.repository.UserRepository;
import com.fitstud.backend.repository.WorkoutSetRepository;
import com.fitstud.backend.enums.WorkoutStatus;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.List;
import java.util.UUID;
import java.util.stream.Stream;

@Service
public class ExerciseService {

    private final ExerciseRepository exerciseRepository;
    private final UserRepository userRepository;
    private final ExerciseMapper exerciseMapper;
    private final WorkoutSetRepository workoutSetRepository;

    public ExerciseService(
            ExerciseRepository exerciseRepository,
            UserRepository userRepository,
            ExerciseMapper exerciseMapper,
            WorkoutSetRepository workoutSetRepository
    ) {
        this.exerciseRepository = exerciseRepository;
        this.userRepository = userRepository;
        this.exerciseMapper = exerciseMapper;
        this.workoutSetRepository = workoutSetRepository;
    }

    // Get global exercises and the current user's custom exercises.
    @Transactional(readOnly = true)
    public List<ExerciseResponse> getExerciseCatalog(UUID userId) {

        List<Exercise> globalExercises =
                exerciseRepository.findByOwnerIsNullOrderByNameAsc();

        List<Exercise> customExercises =
                exerciseRepository.findByOwner_IdOrderByNameAsc(userId);

        return Stream.concat(
                        globalExercises.stream(),
                        customExercises.stream()
                )
                .sorted(Comparator.comparing(
                        Exercise::getName,
                        String.CASE_INSENSITIVE_ORDER
                ))
                .map(exerciseMapper::toResponse)
                .toList();
    }

    // Get one exercise, provided it is global or belongs to the user.
    @Transactional(readOnly = true)
    public ExerciseResponse getExercise(UUID userId, UUID exerciseId) {

        Exercise exercise = exerciseRepository.findById(exerciseId)
                .orElseThrow(() ->
                        new IllegalArgumentException("Exercise not found"));

        validateVisibility(exercise, userId);

        return exerciseMapper.toResponse(exercise);
    }

    /**
     * Returns the exercise metadata, lifetime performance summary and all
     * completed sessions containing at least one completed set for this user.
     */
    @Transactional(readOnly = true)
    public ExerciseDetailsResponse getExerciseDetails(UUID userId, UUID exerciseId) {
        ExerciseResponse exercise = getExercise(userId, exerciseId);
        List<ExerciseHistorySetRow> rows = workoutSetRepository
                .findCompletedExerciseHistory(userId, exerciseId, WorkoutStatus.COMPLETED);

        Map<UUID, MutableHistorySession> sessions = new LinkedHashMap<>();
        BigDecimal totalVolume = BigDecimal.ZERO;
        BigDecimal maxWeight = null;
        BigDecimal bestSetVolume = null;
        Integer maxReps = null;
        long totalSets = 0;

        for (ExerciseHistorySetRow row : rows) {
            BigDecimal weight = row.getWeightKg();
            int reps = row.getReps();
            BigDecimal setVolume = weight.multiply(BigDecimal.valueOf(reps));

            MutableHistorySession session = sessions.computeIfAbsent(
                    row.getWorkoutId(),
                    ignored -> new MutableHistorySession(
                            row.getWorkoutId(), row.getFinishedAt(), row.getDurationSeconds())
            );
            session.addSet(new ExerciseHistorySetResponse(
                    row.getSetNumber(), weight, reps, setVolume));

            totalVolume = totalVolume.add(setVolume);
            totalSets++;
            if (maxWeight == null || weight.compareTo(maxWeight) > 0) maxWeight = weight;
            if (maxReps == null || reps > maxReps) maxReps = reps;
            if (bestSetVolume == null || setVolume.compareTo(bestSetVolume) > 0) {
                bestSetVolume = setVolume;
            }
        }

        List<ExerciseHistorySessionResponse> history = sessions.values().stream()
                .map(MutableHistorySession::toResponse)
                .toList();

        ExerciseSummaryResponse summary = new ExerciseSummaryResponse(
                sessions.size(), totalSets, totalVolume, maxWeight, maxReps, bestSetVolume);

        return new ExerciseDetailsResponse(exercise, summary, history);
    }

    private static class MutableHistorySession {
        private final UUID workoutId;
        private final java.time.Instant finishedAt;
        private final Integer durationSeconds;
        private final List<ExerciseHistorySetResponse> sets = new ArrayList<>();
        private BigDecimal totalVolume = BigDecimal.ZERO;

        private MutableHistorySession(UUID workoutId, java.time.Instant finishedAt,
                                      Integer durationSeconds) {
            this.workoutId = workoutId;
            this.finishedAt = finishedAt;
            this.durationSeconds = durationSeconds;
        }

        private void addSet(ExerciseHistorySetResponse set) {
            sets.add(set);
            totalVolume = totalVolume.add(set.volumeKg());
        }

        private ExerciseHistorySessionResponse toResponse() {
            return new ExerciseHistorySessionResponse(
                    workoutId, finishedAt, durationSeconds, totalVolume, List.copyOf(sets));
        }
    }

    // Create a custom exercise.
    @Transactional
    public ExerciseResponse createExercise(
            UUID userId,
            CreateExerciseRequest request
    ) {

        String name = request.name().trim();

        if (exerciseRepository.existsByOwner_IdAndNameIgnoreCase(
                userId, name)) {
            throw new IllegalArgumentException(
                    "You already have a custom exercise with this name");
        }

        User owner = userRepository.findById(userId)
                .orElseThrow(() ->
                        new IllegalArgumentException("User not found"));

        Exercise exercise = Exercise.createCustom(
                owner,
                name,
                request.description(),
                request.muscleGroup(),
                request.equipment()
        );

        exercise = exerciseRepository.save(exercise);

        return exerciseMapper.toResponse(exercise);
    }

    // Update a custom exercise.
    @Transactional
    public ExerciseResponse updateExercise(
            UUID userId,
            UUID exerciseId,
            UpdateExerciseRequest request
    ) {

        Exercise exercise = exerciseRepository
                .findByIdAndOwner_Id(exerciseId, userId)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Custom exercise not found"));

        String name = request.name().trim();

        if (exerciseRepository
                .existsByOwner_IdAndNameIgnoreCaseAndIdNot(
                        userId, name, exerciseId)) {
            throw new IllegalArgumentException(
                    "You already have a custom exercise with this name");
        }

        exercise.setName(name);
        exercise.setDescription(request.description());
        exercise.setMuscleGroup(request.muscleGroup());
        exercise.setEquipment(request.equipment());

        return exerciseMapper.toResponse(exerciseRepository.saveAndFlush(exercise));
    }

    // Delete a custom exercise.
    @Transactional
    public void deleteExercise(UUID userId, UUID exerciseId) {

        Exercise exercise = exerciseRepository
                .findByIdAndOwner_Id(exerciseId, userId)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Custom exercise not found"));

        try {
            exerciseRepository.delete(exercise);
            exerciseRepository.flush();
        } catch (DataIntegrityViolationException ex) {
            throw new IllegalStateException(
                    "Cannot delete this exercise because it is used in a routine or workout"
            );
        }
    }

    private void validateVisibility(Exercise exercise, UUID userId) {

        if (!exercise.isGlobal()
                && !exercise.getOwner().getId().equals(userId)) {
            throw new IllegalArgumentException("Exercise not found");
        }
    }
}