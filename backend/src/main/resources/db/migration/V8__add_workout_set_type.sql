ALTER TABLE workout_sets
    ADD COLUMN set_type VARCHAR(20) NOT NULL DEFAULT 'NORMAL';

ALTER TABLE workout_sets
    ADD CONSTRAINT chk_workout_sets_set_type
        CHECK (set_type IN ('WARM_UP', 'NORMAL', 'FAILURE', 'DROP'));