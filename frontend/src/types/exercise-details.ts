import { ExerciseResponse } from './exercise';

export interface ExerciseSummaryResponse {
  sessionsPerformed: number;
  totalSets: number;
  totalVolumeKg: number | null;
  maxWeightKg: number | null;
  maxReps: number | null;
  bestSetVolumeKg: number | null;
}

export interface ExerciseHistorySetResponse {
  setNumber: number;
  weightKg: number | null;
  reps: number;
  volumeKg: number | null;
}

export interface ExerciseHistorySessionResponse {
  workoutId: string;
  finishedAt: string;
  durationSeconds: number | null;
  totalVolumeKg: number | null;
  sets: ExerciseHistorySetResponse[];
}

export interface ExerciseDetailsResponse {
  exercise: ExerciseResponse;
  summary: ExerciseSummaryResponse;
  history: ExerciseHistorySessionResponse[];
}
