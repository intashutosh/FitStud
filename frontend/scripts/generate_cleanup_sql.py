import json
from pathlib import Path

JSON_PATH = Path(r"C:\Users\coder\Documents\Backup\projects_sem5\FitStud\backend\src\main\resources\repdb\exercises.json")
OUT_SQL = Path(r"C:\Users\coder\Documents\Backup\projects_sem5\FitStud\cleanup_removed_exercises.sql")

data = json.loads(JSON_PATH.read_text(encoding="utf-8"))
ids = ", ".join("'" + e["id"].replace("'", "''") + "'" for e in data["exercises"])

sql = f"""BEGIN;

CREATE TEMP TABLE _to_delete AS
SELECT e.id
FROM exercises e
WHERE e.owner_id IS NULL
  AND e.repdb_id IS NOT NULL
  AND e.repdb_id NOT IN ({ids})
  AND NOT EXISTS (SELECT 1 FROM routine_exercises re WHERE re.exercise_id = e.id)
  AND NOT EXISTS (SELECT 1 FROM workout_exercises we WHERE we.exercise_id = e.id);

DELETE FROM exercise_primary_muscles   WHERE exercise_id IN (SELECT id FROM _to_delete);
DELETE FROM exercise_secondary_muscles WHERE exercise_id IN (SELECT id FROM _to_delete);
DELETE FROM exercises                  WHERE id          IN (SELECT id FROM _to_delete);

SELECT COUNT(*) AS remaining_global_repdb_exercises
FROM exercises
WHERE owner_id IS NULL AND repdb_id IS NOT NULL;

COMMIT;
"""

OUT_SQL.write_text(sql, encoding="utf-8")
print(f"Generated {OUT_SQL} ({len(data['exercises'])} kept IDs)")