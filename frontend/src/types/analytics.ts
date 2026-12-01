export type MusclePeriod = '1M' | '3M' | '6M' | '1Y' | 'ALL';

export interface MuscleVolume {
  muscle: string;
  primarySets: number;
  secondarySets: number;
  effectiveSets: number;
}

export interface MuscleAnalyticsResponse {
  period: MusclePeriod;
  totalEffectiveSets: number;
  muscles: MuscleVolume[];
}