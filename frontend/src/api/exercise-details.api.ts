import api from './client';
import { ExerciseDetailsResponse } from '@/types/exercise-details';

export async function getExerciseDetails(
  exerciseId: string,
): Promise<ExerciseDetailsResponse> {
  const response = await api.get<ExerciseDetailsResponse>(
    `/exercises/${exerciseId}/details`,
  );
  return response.data;
}
