
CREATE TABLE personal_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id UUID NOT NULL,
    exercise_id UUID NOT NULL,

    record_type VARCHAR(30) NOT NULL,
    record_value NUMERIC(12, 2) NOT NULL,

    workout_id UUID NOT NULL,
    workout_set_id UUID,

    achieved_at TIMESTAMPTZ NOT NULL,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_personal_records_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE,

    CONSTRAINT fk_personal_records_exercise
        FOREIGN KEY (exercise_id)
        REFERENCES exercises(id)
        ON DELETE CASCADE,

    CONSTRAINT fk_personal_records_workout
        FOREIGN KEY (workout_id)
        REFERENCES workouts(id)
        ON DELETE CASCADE,

    CONSTRAINT fk_personal_records_workout_set
        FOREIGN KEY (workout_set_id)
        REFERENCES workout_sets(id)
        ON DELETE SET NULL,

    CONSTRAINT ck_personal_records_type
        CHECK (
            record_type IN (
                'HEAVIEST_WEIGHT',
                'ESTIMATED_1RM',
                'BEST_SET_VOLUME',
                'BEST_SESSION_VOLUME',
                'MOST_REPS'
            )
        ),

    CONSTRAINT ck_personal_records_value
        CHECK (record_value >= 0),

    CONSTRAINT uq_personal_records_user_exercise_type
        UNIQUE (user_id, exercise_id, record_type)
);

CREATE INDEX idx_personal_records_user
    ON personal_records (user_id);

CREATE INDEX idx_personal_records_exercise
    ON personal_records (exercise_id);

CREATE INDEX idx_personal_records_workout
    ON personal_records (workout_id);
