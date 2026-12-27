ALTER TABLE workout_sets
ADD COLUMN duration_seconds INTEGER,
ADD COLUMN distance_meters NUMERIC(12, 2);

ALTER TABLE workout_sets
ADD CONSTRAINT chk_workout_sets_duration
CHECK (duration_seconds IS NULL OR duration_seconds > 0);

ALTER TABLE workout_sets
ADD CONSTRAINT chk_workout_sets_distance
CHECK (distance_meters IS NULL OR distance_meters > 0);