package com.fitstud.backend.repository;

import com.fitstud.backend.entity.ExerciseNote;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ExerciseNoteRepository extends JpaRepository<ExerciseNote, UUID> {

    // Reusable exercise notes
    List<ExerciseNote>
    findAllByUser_IdAndExercise_IdAndRoutineExerciseIsNullAndWorkoutExerciseIsNullOrderByCreatedAtAsc(
            UUID userId,
            UUID exerciseId
    );

    // Notes attached to an exercise inside a routine
    List<ExerciseNote>
    findAllByUser_IdAndRoutineExercise_IdOrderByCreatedAtAsc(
            UUID userId,
            UUID routineExerciseId
    );

    // Notes attached to an exercise inside a workout
    List<ExerciseNote>
    findAllByUser_IdAndWorkoutExercise_IdOrderByCreatedAtAsc(
            UUID userId,
            UUID workoutExerciseId
    );

    Optional<ExerciseNote> findByIdAndUser_Id(UUID noteId, UUID userId);
}