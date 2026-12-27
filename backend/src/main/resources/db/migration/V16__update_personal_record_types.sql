ALTER TABLE personal_records
DROP CONSTRAINT ck_personal_records_type;

ALTER TABLE personal_records
ADD CONSTRAINT ck_personal_records_type
CHECK (
    record_type IN (
        'HEAVIEST_WEIGHT',
        'ESTIMATED_1RM',
        'BEST_SET_VOLUME',
        'BEST_SESSION_VOLUME',
        'MOST_REPS',
        'MOST_SESSION_REPS',
        'LONGEST_DURATION',
        'LONGEST_DISTANCE',
        'BEST_PACE'
    )
);