package com.fitstud.backend.repository;

import com.fitstud.backend.entity.PersonalRecord;
import com.fitstud.backend.enums.PersonalRecordType;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface PersonalRecordRepository
        extends JpaRepository<PersonalRecord, UUID> {

    Optional<PersonalRecord> findByUser_IdAndExercise_IdAndRecordType(
            UUID userId,
            UUID exerciseId,
            PersonalRecordType recordType
    );

    List<PersonalRecord> findByUser_IdAndExercise_Id(UUID userId, UUID exerciseId);

    List<PersonalRecord> findByUser_Id(UUID userId);
}