
ALTER TABLE routine_exercises
    ADD COLUMN rest_timer_seconds INTEGER NOT NULL DEFAULT 90;

ALTER TABLE workout_exercises
    ADD COLUMN rest_timer_seconds INTEGER NOT NULL DEFAULT 90;

ALTER TABLE routine_exercises
    ADD CONSTRAINT chk_routine_exercises_rest_timer
        CHECK (rest_timer_seconds BETWEEN 0 AND 3600);

ALTER TABLE workout_exercises
    ADD CONSTRAINT chk_workout_exercises_rest_timer
        CHECK (rest_timer_seconds BETWEEN 0 AND 3600);
