
import { useCallback, useEffect, useState } from 'react';
import {
  getExercisePersonalRecords,
  getUserPersonalRecords,
} from '@/api/personal-record.api';
import { PersonalRecordResponse } from '@/types/personal-record';

interface UsePersonalRecordsResult {
  records: PersonalRecordResponse[];
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

export function usePersonalRecords(
  exerciseId?: string,
): UsePersonalRecordsResult {
  const [records, setRecords] = useState<PersonalRecordResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchRecords = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const result = exerciseId
        ? await getExercisePersonalRecords(exerciseId)
        : await getUserPersonalRecords();

      setRecords(result);
    } catch (err: any) {
      setError(
        err?.response?.data?.message ??
        err?.response?.data?.error ??
        'Could not load personal records.',
      );
    } finally {
      setLoading(false);
    }
  }, [exerciseId]);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

  return { records, loading, error, refetch: fetchRecords };
}
