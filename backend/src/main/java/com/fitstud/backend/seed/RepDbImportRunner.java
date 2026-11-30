package com.fitstud.backend.seed;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import com.fitstud.backend.entity.Exercise;
import com.fitstud.backend.repository.ExerciseRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.io.InputStream;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Component
@ConditionalOnProperty(name = "app.repdb.import.enabled", havingValue = "true")
public class RepDbImportRunner implements CommandLineRunner {
    private final ExerciseRepository exerciseRepository;
    private final ObjectMapper objectMapper;

    public RepDbImportRunner(ExerciseRepository exerciseRepository, ObjectMapper objectMapper) {
        this.exerciseRepository = exerciseRepository;
        this.objectMapper = objectMapper;
    }

    @Override
    @Transactional
    public void run(String... args) throws Exception {
        JsonNode root;
        try (InputStream input = new ClassPathResource("repdb/exercises.json").getInputStream()) {
            root = objectMapper.readTree(input);
        }

        JsonNode exercises = root.path("exercises");
        if (!exercises.isArray()) throw new IllegalStateException("RepDB JSON does not contain an exercises array");

        Map<String, Exercise> existingByRepDbId = exerciseRepository.findByOwnerIsNullOrderByNameAsc()
                .stream().filter(e -> e.getRepdbId() != null)
                .collect(Collectors.toMap(Exercise::getRepdbId, Function.identity(), (a, b) -> a));
        Map<String, Exercise> existingByName = exerciseRepository.findByOwnerIsNullOrderByNameAsc()
                .stream().collect(Collectors.toMap(e -> normalize(e.getName()), Function.identity(), (a, b) -> a));

        int created = 0;
        int updated = 0;
        for (JsonNode item : exercises) {
            String repdbId = text(item, "id");
            String name = text(item, "name_en");
            if (repdbId == null || name == null) continue;

            Exercise exercise = existingByRepDbId.get(repdbId);
            if (exercise == null) exercise = existingByName.get(normalize(name));
            boolean isNew = exercise == null;
            if (isNew) exercise = Exercise.createGlobal(name, null, null, null);

            JsonNode flat = item.path("images").path("flat");
            String start = text(flat, "start");
            String peak = text(flat, "peak");
            String main = text(flat, "main");

            exercise.applyRepDbData(
                    repdbId, name, text(item, "description_en"), text(item, "category"),
                    text(item, "body_part"), text(item, "difficulty"), text(item, "equipment"),
                    start, peak, main,
                    stringList(item.path("primary_muscles")),
                    stringList(item.path("secondary_muscles"))
            );
            Exercise saved = exerciseRepository.save(exercise);
            existingByRepDbId.put(repdbId, saved);
            existingByName.put(normalize(name), saved);
            if (isNew) created++; else updated++;
        }

        exerciseRepository.flush();
        System.out.printf("RepDB import complete: %d created, %d updated, %d source records%n",
                created, updated, exercises.size());
    }

    private static String text(JsonNode node, String field) {
        JsonNode value = node.path(field);
        return value.isMissingNode() || value.isNull() || value.asText().isBlank() ? null : value.asText();
    }

    private static List<String> stringList(JsonNode node) {
        if (!node.isArray()) return List.of();
        List<String> values = new ArrayList<>();
        node.forEach(value -> { if (value.isTextual() && !value.asText().isBlank()) values.add(value.asText()); });
        return values;
    }

    private static String normalize(String value) {
        return value == null ? "" : value.trim().toLowerCase(Locale.ROOT).replaceAll("\\s+", " ");
    }
}
