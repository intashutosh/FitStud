package com.fitstud.backend.controller;


import com.fitstud.backend.dto.personalrecord.PersonalRecordResponse;
import com.fitstud.backend.service.PersonalRecordService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/personal-records")
public class PersonalRecordController {

    private final PersonalRecordService personalRecordService;

    public PersonalRecordController(
            PersonalRecordService personalRecordService
    ){
        this.personalRecordService = personalRecordService;
    }

    private UUID getUserId(UserDetails userDetails) {
        return UUID.fromString(userDetails.getUsername());
    }

    @GetMapping
    public List<PersonalRecordResponse> getUserRecords(
            @AuthenticationPrincipal UserDetails userDetails) {

        return personalRecordService.getUserRecords(
                getUserId(userDetails)
        );
    }

    @GetMapping("/exercises/{exerciseId}")
    public List<PersonalRecordResponse> getExerciseRecords(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable UUID exerciseId) {

        return personalRecordService.getExerciseRecords(
                getUserId(userDetails),
                exerciseId
        );
    }

}
