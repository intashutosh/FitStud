package com.fitstud.backend.controller;

import com.fitstud.backend.dto.exercisenote.ExerciseNoteRequest;
import com.fitstud.backend.dto.exercisenote.ExerciseNoteResponse;
import com.fitstud.backend.entity.ExerciseNote;
import com.fitstud.backend.service.ExerciseNoteService;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/exercise-notes")
public class ExerciseNoteController {

    private final ExerciseNoteService noteService;

    public ExerciseNoteController(ExerciseNoteService noteService) {
        this.noteService = noteService;
    }

    private UUID getUserId(UserDetails userDetails) {
        return UUID.fromString(userDetails.getUsername());
    }

    private ExerciseNoteResponse toResponse(ExerciseNote note) {
        return new ExerciseNoteResponse(
                note.getId(),
                note.getExercise().getId(),
                note.getRoutineExercise() != null
                        ? note.getRoutineExercise().getId() : null,
                note.getWorkoutExercise() != null
                        ? note.getWorkoutExercise().getId() : null,
                note.getContent(),
                note.getCreatedAt(),
                note.getUpdatedAt()
        );
    }

    // Reusable exercise notes

    @PostMapping("/exercises/{exerciseId}")
    public ExerciseNoteResponse createExerciseNote(
            @PathVariable UUID exerciseId,
            @Valid @RequestBody ExerciseNoteRequest request,
            @AuthenticationPrincipal UserDetails userDetails
            ) {
        return toResponse(noteService.createExerciseNote(
                getUserId(userDetails), exerciseId, request.content()
        ));
    }

    @GetMapping("/exercises/{exerciseId}")
    public List<ExerciseNoteResponse> getExerciseNotes(
            @PathVariable UUID exerciseId,
            @AuthenticationPrincipal UserDetails userDetails
    ) {
        return noteService.getExerciseNotes(
                getUserId(userDetails), exerciseId
        ).stream().map(this::toResponse).toList();
    }

    // Routine-specific notes

    @PostMapping("/routine-exercises/{routineExerciseId}")
    public ExerciseNoteResponse createRoutineNote(
            @PathVariable UUID routineExerciseId,
            @Valid @RequestBody ExerciseNoteRequest request,
            @AuthenticationPrincipal UserDetails userDetails
    ) {
        return toResponse(noteService.createRoutineNote(
                getUserId(userDetails), routineExerciseId, request.content()
        ));
    }

    @GetMapping("/routine-exercises/{routineExerciseId}")
    public List<ExerciseNoteResponse> getRoutineNotes(
            @PathVariable UUID routineExerciseId,
            @AuthenticationPrincipal UserDetails userDetails
    ) {
        return noteService.getRoutineNotes(
                getUserId(userDetails), routineExerciseId
        ).stream().map(this::toResponse).toList();
    }

    // Workout-specific notes

    @PostMapping("/workout-exercises/{workoutExerciseId}")
    public ExerciseNoteResponse createWorkoutNote(
            @PathVariable UUID workoutExerciseId,
            @Valid @RequestBody ExerciseNoteRequest request,
            @AuthenticationPrincipal UserDetails userDetails
    ) {
        return toResponse(noteService.createWorkoutNote(
                getUserId(userDetails), workoutExerciseId, request.content()
        ));
    }

    @GetMapping("/workout-exercises/{workoutExerciseId}")
    public List<ExerciseNoteResponse> getWorkoutNotes(
            @PathVariable UUID workoutExerciseId,
            @AuthenticationPrincipal UserDetails userDetails
    ) {
        return noteService.getWorkoutNotes(
                getUserId(userDetails), workoutExerciseId
        ).stream().map(this::toResponse).toList();
    }

    // Update and delete

    @PutMapping("/{noteId}")
    public ExerciseNoteResponse updateNote(
            @PathVariable UUID noteId,
            @Valid @RequestBody ExerciseNoteRequest request,
            @AuthenticationPrincipal UserDetails userDetails
    ) {
        return toResponse(noteService.updateNote(
                getUserId(userDetails), noteId, request.content()
        ));
    }

    @DeleteMapping("/{noteId}")
    public void deleteNote(
            @PathVariable UUID noteId,
            @AuthenticationPrincipal UserDetails userDetails
    ) {
        noteService.deleteNote(getUserId(userDetails), noteId);
    }
}