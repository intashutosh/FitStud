ALTER TABLE exercises
ADD COLUMN exercise_type VARCHAR(30);

ALTER TABLE exercises
ADD CONSTRAINT chk_exercises_exercise_type
CHECK (
    exercise_type IS NULL OR exercise_type IN (
        'WEIGHT_REPS',
        'REPS_ONLY',
        'BODYWEIGHT_REPS',
        'BODYWEIGHT_ASSISTED_REPS',
        'DURATION',
        'WEIGHT_DURATION',
        'DISTANCE_DURATION',
        'SHORT_DISTANCE_WEIGHT'
    )
);