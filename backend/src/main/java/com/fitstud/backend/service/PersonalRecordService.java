package com.fitstud.backend.service;

import com.fitstud.backend.entity.PersonalRecord;
import com.fitstud.backend.entity.WorkoutSet;
import com.fitstud.backend.enums.ExerciseType;
import com.fitstud.backend.enums.PersonalRecordType;
import com.fitstud.backend.enums.SetType;
import com.fitstud.backend.repository.PersonalRecordRepository;
import org.springframework.stereotype.Service;
import com.fitstud.backend.entity.User;
import com.fitstud.backend.entity.Exercise;
import com.fitstud.backend.entity.Workout;
import com.fitstud.backend.dto.personalrecord.PersonalRecordResponse;

import java.util.Comparator;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.EnumMap;
import java.util.Map;
import java.util.UUID;


@Service
public class PersonalRecordService {

    private static final BigDecimal EPLEY_DIVISOR = BigDecimal.valueOf(30);
    private static final BigDecimal MIN_PACE_DISTANCE_METERS = BigDecimal.valueOf(1000);
    private static final int MAX_1RM_REPS = 10;

    private final PersonalRecordRepository personalRecordRepository;

    public PersonalRecordService(PersonalRecordRepository personalRecordRepository) {
        this.personalRecordRepository = personalRecordRepository;
    }

    private record PrCandidate(
            PersonalRecordType recordType,
            BigDecimal recordValue,
            WorkoutSet workoutSet,
            Instant achievedAt
    ) {}

    private boolean isBetterThanExisting(PrCandidate candidate, PersonalRecord existingRecord) {
        if (existingRecord == null) {
            return true;
        }

        int comparison = candidate.recordValue().compareTo(existingRecord.getRecordValue());
        return candidate.recordType() == PersonalRecordType.BEST_PACE
                ? comparison < 0
                : comparison > 0;
    }

    private boolean isEligibleForPr(WorkoutSet set) {
        return set.isCompleted() && set.getSetType() != SetType.WARM_UP;
    }

    private List<PrCandidate> calculateSetPrCandidates(WorkoutSet set, ExerciseType exerciseType) {
        List<PrCandidate> candidates = new ArrayList<>();

        if (!isEligibleForPr(set)) {
            return candidates;
        }

        switch (exerciseType) {
            case WEIGHT_REPS -> {
                addWeightAndVolumePrs(candidates, set);
                addEstimated1RmPr(candidates, set);
            }
            case REPS_ONLY, BODYWEIGHT_ASSISTED_REPS -> addMostRepsPr(candidates, set);
            case BODYWEIGHT_REPS -> {
                addMostRepsPr(candidates, set);
                // Only external added weight counts, not bodyweight.
                addWeightAndVolumePrs(candidates, set);
            }
            case DURATION -> addLongestDurationPr(candidates, set);
            case WEIGHT_DURATION -> {
                addHeaviestWeightPr(candidates, set);
                addLongestDurationPr(candidates, set);
            }
            case DISTANCE_DURATION -> {
                addLongestDistancePr(candidates, set);
                addLongestDurationPr(candidates, set);
                addBestPacePr(candidates, set);
            }
            case SHORT_DISTANCE_WEIGHT -> {
                addHeaviestWeightPr(candidates, set);
                addLongestDistancePr(candidates, set);
            }
        }

        return candidates;
    }

    private void addHeaviestWeightPr(List<PrCandidate> candidates, WorkoutSet set) {
        if (isPositive(set.getWeightKg())) {
            addCandidate(candidates, PersonalRecordType.HEAVIEST_WEIGHT, set.getWeightKg(), set);
        }
    }

    private void addWeightAndVolumePrs(List<PrCandidate> candidates, WorkoutSet set) {
        BigDecimal weight = set.getWeightKg();
        Integer reps = set.getReps();

        if (!isPositive(weight) || !isPositive(reps)) {
            return;
        }

        addCandidate(candidates, PersonalRecordType.HEAVIEST_WEIGHT, weight, set);
        addCandidate(candidates, PersonalRecordType.BEST_SET_VOLUME, weight.multiply(BigDecimal.valueOf(reps)), set);
    }

    private void addEstimated1RmPr(List<PrCandidate> candidates, WorkoutSet set) {
        BigDecimal weight = set.getWeightKg();
        Integer reps = set.getReps();

        if (!isPositive(weight) || !isPositive(reps) || reps > MAX_1RM_REPS) {
            return;
        }

        BigDecimal estimated1Rm = (reps == 1)
                ? weight
                : weight.multiply(
                BigDecimal.ONE.add(
                        BigDecimal.valueOf(reps).divide(EPLEY_DIVISOR, 4, RoundingMode.HALF_UP)
                )
        ).setScale(2, RoundingMode.HALF_UP);

        addCandidate(candidates, PersonalRecordType.ESTIMATED_1RM, estimated1Rm, set);
    }

    private void addMostRepsPr(List<PrCandidate> candidates, WorkoutSet set) {
        if (isPositive(set.getReps())) {
            addCandidate(candidates, PersonalRecordType.MOST_REPS, BigDecimal.valueOf(set.getReps()), set);
        }
    }

    private void addLongestDurationPr(List<PrCandidate> candidates, WorkoutSet set) {
        if (isPositive(set.getDurationSeconds())) {
            addCandidate(candidates, PersonalRecordType.LONGEST_DURATION, BigDecimal.valueOf(set.getDurationSeconds()), set);
        }
    }

    private void addLongestDistancePr(List<PrCandidate> candidates, WorkoutSet set) {
        if (isPositive(set.getDistanceMeters())) {
            addCandidate(candidates, PersonalRecordType.LONGEST_DISTANCE, set.getDistanceMeters(), set);
        }
    }

    private void addBestPacePr(List<PrCandidate> candidates, WorkoutSet set) {
        BigDecimal distance = set.getDistanceMeters();
        Integer duration = set.getDurationSeconds();

        // Best pace is considered only for distances >= 1 km with positive duration.
        if (!isPositive(duration) || distance == null || distance.compareTo(MIN_PACE_DISTANCE_METERS) < 0) {
            return;
        }

        BigDecimal pace = BigDecimal.valueOf(duration)
                .multiply(MIN_PACE_DISTANCE_METERS)
                .divide(distance, 2, RoundingMode.HALF_UP);

        addCandidate(candidates, PersonalRecordType.BEST_PACE, pace, set);
    }

    private void addCandidate(
            List<PrCandidate> candidates,
            PersonalRecordType type,
            BigDecimal value,
            WorkoutSet set
    ) {
        candidates.add(new PrCandidate(type, value, set, set.getCompletedAt()));
    }

    private boolean isPositive(BigDecimal value) {
        return value != null && value.compareTo(BigDecimal.ZERO) > 0;
    }

    private boolean isPositive(Integer value) {
        return value != null && value > 0;
    }

    private List<PrCandidate> calculateSessionPrCandidates(
            List<WorkoutSet> sets,
            ExerciseType exerciseType
    ) {
        List<WorkoutSet> eligibleSets = sets.stream()
                .filter(this::isEligibleForPr)
                .toList();

        if (eligibleSets.isEmpty()) {
            return List.of();
        }

        BigDecimal sessionValue = BigDecimal.ZERO;
        boolean hasContributingSet = false;

        switch (exerciseType) {

            case WEIGHT_REPS -> {
                for (WorkoutSet set : eligibleSets) {
                    if (!isPositive(set.getWeightKg())
                            || !isPositive(set.getReps())) {
                        continue;
                    }

                    sessionValue = sessionValue.add(
                            set.getWeightKg()
                                    .multiply(BigDecimal.valueOf(set.getReps()))
                    );

                    hasContributingSet = true;
                }

                if (!hasContributingSet) {
                    return List.of();
                }

                return List.of(new PrCandidate(
                        PersonalRecordType.BEST_SESSION_VOLUME,
                        sessionValue,
                        null,
                        getLatestCompletionTime(eligibleSets)
                ));
            }

            case BODYWEIGHT_REPS -> {
                for (WorkoutSet set : eligibleSets) {
                    // Only externally weighted sets contribute.
                    if (!isPositive(set.getWeightKg())
                            || !isPositive(set.getReps())) {
                        continue;
                    }

                    sessionValue = sessionValue.add(
                            BigDecimal.valueOf(set.getReps())
                    );

                    hasContributingSet = true;
                }

                if (!hasContributingSet) {
                    return List.of();
                }

                return List.of(new PrCandidate(
                        PersonalRecordType.MOST_SESSION_REPS,
                        sessionValue,
                        null,
                        getLatestCompletionTime(eligibleSets)
                ));
            }

            case BODYWEIGHT_ASSISTED_REPS -> {
                for (WorkoutSet set : eligibleSets) {
                    if (!isPositive(set.getReps())) {
                        continue;
                    }

                    sessionValue = sessionValue.add(
                            BigDecimal.valueOf(set.getReps())
                    );

                    hasContributingSet = true;
                }

                if (!hasContributingSet) {
                    return List.of();
                }

                return List.of(new PrCandidate(
                        PersonalRecordType.MOST_SESSION_REPS,
                        sessionValue,
                        null,
                        getLatestCompletionTime(eligibleSets)
                ));
            }

            default -> {
                return List.of();
            }
        }
    }

    private Instant getLatestCompletionTime(List<WorkoutSet> sets) {
        return sets.stream()
                .map(WorkoutSet::getCompletedAt)
                .filter(time -> time != null)
                .max(Comparator.naturalOrder())
                .orElseThrow(() -> new IllegalStateException(
                        "Eligible sets must have a completion time"
                ));
    }

    private List<PrCandidate> findImprovedCandidates(
            List<PrCandidate> candidates,
            List<PersonalRecord> existingRecords
    ) {
        Map<PersonalRecordType, PersonalRecord> existingByType =
                new EnumMap<>(PersonalRecordType.class);

        for (PersonalRecord record : existingRecords) {
            existingByType.put(record.getRecordType(), record);
        }

        Map<PersonalRecordType, PrCandidate> bestCandidates =
                new EnumMap<>(PersonalRecordType.class);

        for (PrCandidate candidate : candidates) {
            bestCandidates.merge(
                    candidate.recordType(),
                    candidate,
                    (current, next) ->
                            isBetterCandidate(next, current) ? next : current
            );
        }

        return bestCandidates.values().stream()
                .filter(candidate -> isBetterThanExisting(
                        candidate,
                        existingByType.get(candidate.recordType())
                ))
                .toList();
    }

    private boolean isBetterCandidate(
            PrCandidate candidate,
            PrCandidate current
    ) {
        int comparison = candidate.recordValue()
                .compareTo(current.recordValue());

        return candidate.recordType() == PersonalRecordType.BEST_PACE
                ? comparison < 0
                : comparison > 0;
    }

    private List<PrCandidate> findImprovedCandidatesForExercise(
            UUID userId,
            UUID exerciseId,
            ExerciseType exerciseType,
            List<WorkoutSet> sets
    ) {
        List<PrCandidate> candidates = new ArrayList<>();

        // Set-level PRs
        for (WorkoutSet set : sets) {
            candidates.addAll(calculateSetPrCandidates(set, exerciseType));
        }

        // Session-level PRs
        candidates.addAll(calculateSessionPrCandidates(sets, exerciseType));

        // Compare against the user's existing records for this exercise
        List<PersonalRecord> existingRecords =
                personalRecordRepository.findByUser_IdAndExercise_Id(
                        userId,
                        exerciseId
                );

        return findImprovedCandidates(candidates, existingRecords);
    }

    private int persistImprovedCandidates(
            User user,
            Exercise exercise,
            Workout workout,
            List<PrCandidate> improvedCandidates
    ) {
        if (improvedCandidates.isEmpty()) {
            return 0;
        }

        List<PersonalRecord> existingRecords =
                personalRecordRepository.findByUser_IdAndExercise_Id(
                        user.getId(),
                        exercise.getId()
                );

        Map<PersonalRecordType, PersonalRecord> existingByType =
                new EnumMap<>(PersonalRecordType.class);

        for (PersonalRecord record : existingRecords) {
            existingByType.put(record.getRecordType(), record);
        }

        List<PersonalRecord> recordsToSave = new ArrayList<>();

        for (PrCandidate candidate : improvedCandidates) {
            PersonalRecord existing = existingByType.get(candidate.recordType());

            if (existing == null) {
                PersonalRecord newRecord = PersonalRecord.create(
                        user,
                        exercise,
                        candidate.recordType(),
                        candidate.recordValue(),
                        workout,
                        candidate.workoutSet(),
                        candidate.achievedAt()
                );

                recordsToSave.add(newRecord);
            } else {
                existing.updateRecord(
                        candidate.recordValue(),
                        workout,
                        candidate.workoutSet(),
                        candidate.achievedAt()
                );

                recordsToSave.add(existing);
            }
        }

        personalRecordRepository.saveAll(recordsToSave);

        return recordsToSave.size();
    }

    public int processExerciseRecords(
            User user,
            Exercise exercise,
            Workout workout,
            List<WorkoutSet> sets
    ) {
        List<PrCandidate> improvedCandidates =
                findImprovedCandidatesForExercise(
                        user.getId(),
                        exercise.getId(),
                        exercise.getExerciseType(),
                        sets
                );

        return persistImprovedCandidates(
                user,
                exercise,
                workout,
                improvedCandidates
        );
    }

    private PersonalRecordResponse toResponse(PersonalRecord record) {
        Exercise exercise = record.getExercise();

        return new PersonalRecordResponse(
                record.getId(),
                exercise.getId(),
                exercise.getName(),
                exercise.getExerciseType(),
                record.getRecordType(),
                record.getRecordValue(),
                record.getWorkout().getId(),
                record.getWorkoutSet() != null
                        ? record.getWorkoutSet().getId()
                        : null,
                record.getAchievedAt()
        );
    }

    public List<PersonalRecordResponse> getUserRecords(UUID userId) {
        return personalRecordRepository.findByUser_Id(userId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    public List<PersonalRecordResponse> getExerciseRecords(
            UUID userId,
            UUID exerciseId
    ) {
        return personalRecordRepository
                .findByUser_IdAndExercise_Id(userId, exerciseId)
                .stream()
                .map(this::toResponse)
                .toList();
    }
}