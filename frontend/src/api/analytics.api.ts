import api from './client';
import {
  MuscleAnalyticsResponse,
  MusclePeriod,
} from '@/types/analytics';


export async function getMuscleAnalytics(
  period: MusclePeriod
): Promise<MuscleAnalyticsResponse> {
  const response = await api.get<MuscleAnalyticsResponse>(
    '/analytics/muscles',
    { params: { period } }
  );

  return response.data;
}