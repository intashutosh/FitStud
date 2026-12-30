export type PersonalRecordType =
  | 'HEAVIEST_WEIGHT'
  | 'ESTIMATED_1RM'
  | 'BEST_SET_VOLUME'
  | 'BEST_SESSION_VOLUME'
  | 'MOST_REPS'
  | 'MOST_SESSION_REPS'
  | 'LONGEST_DURATION'
  | 'LONGEST_DISTANCE'
  | 'BEST_PACE';

export interface PersonalRecordResponse {
  id: string;
  exerciseId: string;
  exerciseName: string;
  exerciseType: string;
  recordType: PersonalRecordType;
  recordValue: number;
  workoutId: string;
  workoutSetId: string | null;
  achievedAt: string;
}