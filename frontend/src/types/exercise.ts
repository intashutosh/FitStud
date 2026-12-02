export interface ExerciseResponse {
  id: string;
  name: string;
  description: string | null;
  muscleGroup: string | null;
  equipment: string | null;
  global: boolean;
  createdAt: string;
  updatedAt: string;

  // RepDB metadata. Custom exercises may not have these values.
  repdbId: string | null;
  category: string | null;
  bodyPart: string | null;
  difficulty: string | null;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  imageStartPath: string | null;
  imagePeakPath: string | null;
  imageMainPath: string | null;
}

export interface ExerciseNote {
  id: string;
  exerciseId: string;
  routineExerciseId: string | null;
  workoutExerciseId: string | null;
  content: string;
  createdAt: string;
  updatedAt: string;
}
