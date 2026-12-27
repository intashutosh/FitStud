
-- V13: Remove four manually seeded exercises and their dependent records.
-- Preserve workout sessions and all unrelated workout entries.

BEGIN;

CREATE TEMP TABLE exercises_to_delete (
    id UUID PRIMARY KEY
) ON COMMIT DROP;

INSERT INTO exercises_to_delete (id) VALUES
('85769c75-55fa-455a-a3f7-6d84a92977c9'),
('0b401dbb-1d66-44ee-b729-31a3690be635'),
('c5a70382-8321-4d0f-922d-cfb5131781f2'),
('6bd8a5af-017d-4605-a5d6-5897072bda47');

-- Remember which workout sessions are affected.
CREATE TEMP TABLE affected_workouts (
    id UUID PRIMARY KEY
) ON COMMIT DROP;

INSERT INTO affected_workouts (id)
SELECT DISTINCT we.workout_id
FROM workout_exercises we
JOIN exercises_to_delete e ON e.id = we.exercise_id;

-- Remove notes linked to these exercises or their workout entries.
DELETE FROM exercise_notes
WHERE exercise_id IN (SELECT id FROM exercises_to_delete)
   OR workout_exercise_id IN (
       SELECT id
       FROM workout_exercises
       WHERE exercise_id IN (SELECT id FROM exercises_to_delete)
   );

-- Remove sets belonging to the four exercises.
DELETE FROM workout_sets
WHERE workout_exercise_id IN (
    SELECT id
    FROM workout_exercises
    WHERE exercise_id IN (SELECT id FROM exercises_to_delete)
);

-- Remove their workout entries, but retain the workout sessions.
DELETE FROM workout_exercises
WHERE exercise_id IN (SELECT id FROM exercises_to_delete);

-- Remove muscle mappings.
DELETE FROM exercise_primary_muscles
WHERE exercise_id IN (SELECT id FROM exercises_to_delete);

DELETE FROM exercise_secondary_muscles
WHERE exercise_id IN (SELECT id FROM exercises_to_delete);

-- Remove routine references, if any.
DELETE FROM routine_exercises
WHERE exercise_id IN (SELECT id FROM exercises_to_delete);

-- Finally, remove the exercises themselves.
DELETE FROM exercises
WHERE id IN (SELECT id FROM exercises_to_delete);

-- Recalculate metrics for affected workout sessions.
UPDATE workouts w
SET
    total_volume_kg = COALESCE((
        SELECT SUM(
            COALESCE(ws.weight_kg, 0) * COALESCE(ws.reps, 0)
        )
        FROM workout_exercises we
        JOIN workout_sets ws ON ws.workout_exercise_id = we.id
        WHERE we.workout_id = w.id
          AND ws.completed = TRUE
    ), 0),
    total_sets = (
        SELECT COUNT(*)
        FROM workout_exercises we
        JOIN workout_sets ws ON ws.workout_exercise_id = we.id
        WHERE we.workout_id = w.id
          AND ws.completed = TRUE
    )
WHERE w.id IN (SELECT id FROM affected_workouts);

COMMIT;
