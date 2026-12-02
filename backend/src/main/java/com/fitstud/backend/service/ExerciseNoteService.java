package com.fitstud.backend.service;

import com.fitstud.backend.entity.*;
import com.fitstud.backend.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
public class ExerciseNoteService {

    private final ExerciseNoteRepository noteRepository;
    private final ExerciseRepository exerciseRepository;
    private final RoutineExerciseRepository routineExerciseRepository;
    private final WorkoutExerciseRepository workoutExerciseRepository;
    private final UserRepository userRepository;

    public ExerciseNoteService(
            ExerciseNoteRepository noteRepository,
            ExerciseRepository exerciseRepository,
            RoutineExerciseRepository routineExerciseRepository,
            WorkoutExerciseRepository workoutExerciseRepository,
            UserRepository userRepository
    ) {
        this.noteRepository = noteRepository;
        this.exerciseRepository = exerciseRepository;
        this.routineExerciseRepository = routineExerciseRepository;
        this.workoutExerciseRepository = workoutExerciseRepository;
        this.userRepository = userRepository;
    }

    // 1. Reusable exercise notes

    @Transactional
    public ExerciseNote createExerciseNote(
            UUID userId,
            UUID exerciseId,
            String content
    ) {
        User user = getUser(userId);
        Exercise exercise = getAccessibleExercise(exerciseId, userId);

        ExerciseNote note = ExerciseNote.create(
                user, exercise, null, null, content
        );

        return noteRepository.save(note);
    }

    @Transactional(readOnly = true)
    public List<ExerciseNote> getExerciseNotes(
            UUID userId,
            UUID exerciseId
    ) {
        getAccessibleExercise(exerciseId, userId);

        return noteRepository
                .findAllByUser_IdAndExercise_IdAndRoutineExerciseIsNullAndWorkoutExerciseIsNullOrderByCreatedAtAsc(
                        userId, exerciseId
                );
    }

    // 2. Routine-specific notes

    @Transactional
    public ExerciseNote createRoutineNote(
            UUID userId,
            UUID routineExerciseId,
            String content
    ) {
        User user = getUser(userId);

        RoutineExercise routineExercise = routineExerciseRepository
                .findById(routineExerciseId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Routine exercise not found"
                ));

        if (!routineExercise.getRoutine().getUser().getId().equals(userId)) {
            throw new IllegalArgumentException("Routine exercise not found");
        }

        ExerciseNote note = ExerciseNote.create(
                user,
                routineExercise.getExercise(),
                routineExercise,
                null,
                content
        );

        return noteRepository.save(note);
    }

    @Transactional(readOnly = true)
    public List<ExerciseNote> getRoutineNotes(
            UUID userId,
            UUID routineExerciseId
    ) {
        validateRoutineExerciseOwnership(routineExerciseId, userId);

        return noteRepository
                .findAllByUser_IdAndRoutineExercise_IdOrderByCreatedAtAsc(
                        userId, routineExerciseId
                );
    }

    // 3. Workout-specific notes

    @Transactional
    public ExerciseNote createWorkoutNote(
            UUID userId,
            UUID workoutExerciseId,
            String content
    ) {
        User user = getUser(userId);

        WorkoutExercise workoutExercise = workoutExerciseRepository
                .findById(workoutExerciseId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Workout exercise not found"
                ));

        if (!workoutExercise.getWorkout().getUser().getId().equals(userId)) {
            throw new IllegalArgumentException("Workout exercise not found");
        }

        ExerciseNote note = ExerciseNote.create(
                user,
                workoutExercise.getExercise(),
                null,
                workoutExercise,
                content
        );

        return noteRepository.save(note);
    }

    @Transactional(readOnly = true)
    public List<ExerciseNote> getWorkoutNotes(
            UUID userId,
            UUID workoutExerciseId
    ) {
        validateWorkoutExerciseOwnership(workoutExerciseId, userId);

        return noteRepository
                .findAllByUser_IdAndWorkoutExercise_IdOrderByCreatedAtAsc(
                        userId, workoutExerciseId
                );
    }

    // 4. Update and delete

    @Transactional
    public ExerciseNote updateNote(
            UUID userId,
            UUID noteId,
            String content
    ) {
        ExerciseNote note = getOwnedNote(noteId, userId);
        note.setContent(content);
        return note;
    }

    @Transactional
    public void deleteNote(UUID userId, UUID noteId) {
        ExerciseNote note = getOwnedNote(noteId, userId);
        noteRepository.delete(note);
    }

    // 5. Validation helpers

    private User getUser(UUID userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
    }

    private Exercise getAccessibleExercise(UUID exerciseId, UUID userId) {
        Exercise exercise = exerciseRepository.findById(exerciseId)
                .orElseThrow(() -> new IllegalArgumentException("Exercise not found"));

        if (exercise.getOwner() != null
                && !exercise.getOwner().getId().equals(userId)) {
            throw new IllegalArgumentException("Exercise not found");
        }

        return exercise;
    }

    private ExerciseNote getOwnedNote(UUID noteId, UUID userId) {
        return noteRepository.findByIdAndUser_Id(noteId, userId)
                .orElseThrow(() -> new IllegalArgumentException("Note not found"));
    }

    private void validateRoutineExerciseOwnership(
            UUID routineExerciseId,
            UUID userId
    ) {
        RoutineExercise routineExercise = routineExerciseRepository
                .findById(routineExerciseId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Routine exercise not found"
                ));

        if (!routineExercise.getRoutine().getUser().getId().equals(userId)) {
            throw new IllegalArgumentException("Routine exercise not found");
        }
    }

    private void validateWorkoutExerciseOwnership(
            UUID workoutExerciseId,
            UUID userId
    ) {
        WorkoutExercise workoutExercise = workoutExerciseRepository
                .findById(workoutExerciseId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Workout exercise not found"
                ));

        if (!workoutExercise.getWorkout().getUser().getId().equals(userId)) {
            throw new IllegalArgumentException("Workout exercise not found");
        }
    }
}