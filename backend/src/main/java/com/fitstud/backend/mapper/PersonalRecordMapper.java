package com.fitstud.backend.mapper;

import com.fitstud.backend.dto.personalrecord.PersonalRecordResponse;
import com.fitstud.backend.entity.PersonalRecord;
import org.springframework.stereotype.Component;

@Component
public class PersonalRecordMapper {

    public PersonalRecordResponse toResponse(PersonalRecord record) {
        return new PersonalRecordResponse(
                record.getId(),
                record.getExercise().getId(),
                record.getExercise().getName(),
                record.getExercise().getExerciseType(),
                record.getRecordType(),
                record.getRecordValue(),
                record.getWorkout().getId(),
                record.getWorkoutSet() != null
                        ? record.getWorkoutSet().getId()
                        : null,
                record.getAchievedAt()
        );
    }
}
