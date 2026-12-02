import api from './client';
import { ExerciseNote } from '@/types/exercise';

// Reusable exercise notes

export async function getExerciseNotes(
  exerciseId: string
): Promise<ExerciseNote[]> {
  const response = await api.get<ExerciseNote[]>(
    `/exercise-notes/exercises/${exerciseId}`
  );
  return response.data;
}

export async function createExerciseNote(
  exerciseId: string,
  content: string
): Promise<ExerciseNote> {
  const response = await api.post<ExerciseNote>(
    `/exercise-notes/exercises/${exerciseId}`,
    { content }
  );
  return response.data;
}

// Routine-specific notes

export async function getRoutineNotes(
  routineExerciseId: string
): Promise<ExerciseNote[]> {
  const response = await api.get<ExerciseNote[]>(
    `/exercise-notes/routine-exercises/${routineExerciseId}`
  );
  return response.data;
}

export async function createRoutineNote(
  routineExerciseId: string,
  content: string
): Promise<ExerciseNote> {
  const response = await api.post<ExerciseNote>(
    `/exercise-notes/routine-exercises/${routineExerciseId}`,
    { content }
  );
  return response.data;
}

// Workout-specific notes

export async function getWorkoutNotes(
  workoutExerciseId: string
): Promise<ExerciseNote[]> {
  const response = await api.get<ExerciseNote[]>(
    `/exercise-notes/workout-exercises/${workoutExerciseId}`
  );
  return response.data;
}

export async function createWorkoutNote(
  workoutExerciseId: string,
  content: string
): Promise<ExerciseNote> {
  const response = await api.post<ExerciseNote>(
    `/exercise-notes/workout-exercises/${workoutExerciseId}`,
    { content }
  );
  return response.data;
}

// Update and delete

export async function updateExerciseNote(
  noteId: string,
  content: string
): Promise<ExerciseNote> {
  const response = await api.put<ExerciseNote>(
    `/exercise-notes/${noteId}`,
    { content }
  );
  return response.data;
}

export async function deleteExerciseNote(
  noteId: string
): Promise<void> {
  await api.delete(`/exercise-notes/${noteId}`);
}