package com.fitstud.backend.dto.personalrecord;

import com.fitstud.backend.enums.ExerciseType;
import com.fitstud.backend.enums.PersonalRecordType;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record PersonalRecordResponse(
        UUID id,
        UUID exerciseId,
        String exerciseName,
        ExerciseType exerciseType,
        PersonalRecordType recordType,
        BigDecimal recordValue,
        UUID workoutId,
        UUID workoutSetId,
        Instant achievedAt
) {}