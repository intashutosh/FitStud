CREATE TABLE exercise_notes (
                                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

                                user_id UUID NOT NULL
                                    REFERENCES users(id) ON DELETE CASCADE,

                                exercise_id UUID NOT NULL
                                    REFERENCES exercises(id) ON DELETE CASCADE,

                                routine_exercise_id UUID
                                    REFERENCES routine_exercises(id) ON DELETE CASCADE,

                                workout_exercise_id UUID
                                    REFERENCES workout_exercises(id) ON DELETE CASCADE,

                                content VARCHAR(1000) NOT NULL,

                                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                                updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

                                CONSTRAINT chk_exercise_notes_content
                                    CHECK (LENGTH(TRIM(content)) > 0),

                                CONSTRAINT chk_exercise_notes_scope
                                    CHECK (
                                        (routine_exercise_id IS NULL AND workout_exercise_id IS NULL)
                                            OR
                                        (routine_exercise_id IS NOT NULL AND workout_exercise_id IS NULL)
                                            OR
                                        (routine_exercise_id IS NULL AND workout_exercise_id IS NOT NULL)
                                        )
);

CREATE INDEX idx_exercise_notes_user_exercise
    ON exercise_notes(user_id, exercise_id);

CREATE INDEX idx_exercise_notes_routine_exercise
    ON exercise_notes(routine_exercise_id)
    WHERE routine_exercise_id IS NOT NULL;

CREATE INDEX idx_exercise_notes_workout_exercise
    ON exercise_notes(workout_exercise_id)
    WHERE workout_exercise_id IS NOT NULL;