package com.fitstud.backend.repository;

import com.fitstud.backend.entity.WorkoutSet;
import com.fitstud.backend.dto.exercise.ExerciseHistorySetRow;
import com.fitstud.backend.enums.WorkoutStatus;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface WorkoutSetRepository extends JpaRepository<WorkoutSet, UUID> {

    List<WorkoutSet> findByWorkoutExercise_IdOrderBySetNumberAsc(
            UUID workoutExerciseId
    );

    Optional<WorkoutSet> findByIdAndWorkoutExercise_Id(
            UUID setId,
            UUID workoutExerciseId
    );

    boolean existsByWorkoutExercise_IdAndSetNumber(
            UUID workoutExerciseId,
            int setNumber
    );

    long countByWorkoutExercise_Id(UUID workoutExerciseId);

    long countByWorkoutExercise_IdAndCompletedTrue(UUID workoutExerciseId);

    Optional<WorkoutSet>
    findTopByWorkoutExercise_IdOrderBySetNumberDesc(UUID workoutExerciseId);

    @Query("""
            SELECT new com.fitstud.backend.dto.exercise.ExerciseHistorySetRow(
                w.id, w.finishedAt, w.durationSeconds,
                ws.setNumber, ws.weightKg, ws.reps
            )
            FROM WorkoutSet ws
            JOIN ws.workoutExercise we
            JOIN we.workout w
            WHERE we.exercise.id = :exerciseId
              AND w.user.id = :userId
              AND w.status = :status
              AND ws.completed = true
            ORDER BY w.finishedAt DESC, ws.setNumber ASC
            """)
    List<ExerciseHistorySetRow> findCompletedExerciseHistory(
            @Param("userId") UUID userId,
            @Param("exerciseId") UUID exerciseId,
            @Param("status") WorkoutStatus status
    );

}