-- RepDB metadata is attached to FitStud's existing exercise rows.
-- Existing FitStud UUIDs remain unchanged.

ALTER TABLE exercises
    ADD COLUMN repdb_id VARCHAR(120),
    ADD COLUMN category VARCHAR(50),
    ADD COLUMN body_part VARCHAR(80),
    ADD COLUMN difficulty VARCHAR(30),
    ADD COLUMN image_start_path TEXT,
    ADD COLUMN image_peak_path TEXT,
    ADD COLUMN image_main_path TEXT;

CREATE UNIQUE INDEX uq_exercises_repdb_id
    ON exercises (repdb_id)
    WHERE repdb_id IS NOT NULL;

CREATE TABLE exercise_primary_muscles (
                                          exercise_id UUID NOT NULL,
                                          muscle_name VARCHAR(100) NOT NULL,
                                          CONSTRAINT fk_exercise_primary_muscles_exercise
                                              FOREIGN KEY (exercise_id) REFERENCES exercises(id) ON DELETE CASCADE,
                                          CONSTRAINT uq_exercise_primary_muscle UNIQUE (exercise_id, muscle_name)
);

CREATE TABLE exercise_secondary_muscles (
                                            exercise_id UUID NOT NULL,
                                            muscle_name VARCHAR(100) NOT NULL,
                                            CONSTRAINT fk_exercise_secondary_muscles_exercise
                                                FOREIGN KEY (exercise_id) REFERENCES exercises(id) ON DELETE CASCADE,
                                            CONSTRAINT uq_exercise_secondary_muscle UNIQUE (exercise_id, muscle_name)
);

CREATE INDEX idx_exercises_repdb_category ON exercises(category);
CREATE INDEX idx_exercises_repdb_body_part ON exercises(body_part);
CREATE INDEX idx_exercise_primary_muscles_name ON exercise_primary_muscles(muscle_name);
CREATE INDEX idx_exercise_secondary_muscles_name ON exercise_secondary_muscles(muscle_name);

-- Remove only unreferenced global test rows. Rows used by routines/workouts
-- are deliberately retained so no existing foreign-key relationship is broken.
DELETE FROM exercises e
WHERE e.owner_id IS NULL
  AND e.repdb_id IS NULL
  AND NOT EXISTS (
    SELECT 1 FROM routine_exercises re WHERE re.exercise_id = e.id
)
  AND NOT EXISTS (
    SELECT 1 FROM workout_exercises we WHERE we.exercise_id = e.id
);
