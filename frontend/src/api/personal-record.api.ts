import api from './client';
import { PersonalRecordResponse } from '@/types/personal-record';

export async function getUserPersonalRecords(): Promise<PersonalRecordResponse[]> {
  const response = await api.get<PersonalRecordResponse[]>('/personal-records');
  return response.data;
}

export async function getExercisePersonalRecords(
  exerciseId: string,
): Promise<PersonalRecordResponse[]> {
  const response = await api.get<PersonalRecordResponse[]>(
    `/personal-records/exercises/${exerciseId}`,
  );
  return response.data;
}