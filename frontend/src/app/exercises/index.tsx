import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';

import {
  addRoutineExercise,
  getRoutineDetails,
} from '@/api/routine.api';

import {
  addWorkoutExercise,
  getWorkoutDetails,
  getPreviousPerformance,
} from '@/api/workout.api';

import { Text, TextInput } from '@/components/app-text';
import ExerciseImage from '@/components/ExerciseImage';

import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';

import { getExerciseCatalog } from '@/api/exercise.api';
import { ExerciseResponse } from '@/types/exercise';

export default function ExercisesScreen() {
    const router = useRouter();

    const { mode, routineId, workoutId } = useLocalSearchParams<{
    mode: 'routine' | 'workout';
    routineId?: string;
    workoutId?: string;
    }>();

    const resolvedRoutineId = Array.isArray(routineId)
    ? routineId[0]
    : routineId;

    const resolvedWorkoutId = Array.isArray(workoutId)
    ? workoutId[0]
    : workoutId;

    const [exercises, setExercises] = useState<ExerciseResponse[]>([]);
    const [search, setSearch] = useState('');
    const [loading, setLoading] = useState(true);

    const [addedExerciseIds, setAddedExerciseIds] = useState<Set<string>>(
  new Set(),
);

const [addingExerciseId, setAddingExerciseId] = useState<string | null>(null);

const [currentExerciseCount, setCurrentExerciseCount] = useState(0);

    const loadExercises = useCallback(async () => {
    try {
        setLoading(true);
        const data = await getExerciseCatalog();
        setExercises(data);
    } catch (error: any) {
        Alert.alert(
        'Unable to load exercises',
        error?.response?.data?.error || 'Please try again.',
        );
    } finally {
        setLoading(false);
    }
    }, []);

    const loadExistingExercises = useCallback(async () => {
  try {
    if (mode === 'routine' && resolvedRoutineId) {
      const details = await getRoutineDetails(resolvedRoutineId);

      setAddedExerciseIds(
        new Set(details.exercises.map((item) => item.exerciseId)),
      );

      setCurrentExerciseCount(details.exercises.length);
    } else if (mode === 'workout' && resolvedWorkoutId) {
      const details = await getWorkoutDetails(resolvedWorkoutId);

      setAddedExerciseIds(
        new Set(
          details.exercises.map((item) => item.exercise.exerciseId),
        ),
      );

      setCurrentExerciseCount(details.exercises.length);
    }
  } catch {
    Alert.alert('Unable to load selection', 'Please try again.');
  }
}, [mode, resolvedRoutineId, resolvedWorkoutId]);

const handleAddExercise = async (exercise: ExerciseResponse) => {
  if (addedExerciseIds.has(exercise.id)) return;

  try {
    setAddingExerciseId(exercise.id);

    if (mode === 'routine' && resolvedRoutineId) {
      await addRoutineExercise(resolvedRoutineId, {
        exerciseId: exercise.id,
        position: currentExerciseCount,
      });
    } else if (mode === 'workout' && resolvedWorkoutId) {
      await addWorkoutExercise(
        resolvedWorkoutId,
        exercise.id,
        currentExerciseCount,
      );

      await getPreviousPerformance(resolvedWorkoutId, exercise.id);
    } else {
      Alert.alert('Unable to add exercise', 'Invalid selection context.');
      return;
    }

    setAddedExerciseIds((previous) => {
      const updated = new Set(previous);
      updated.add(exercise.id);
      return updated;
    });

    setCurrentExerciseCount((count) => count + 1);
  } catch (error: any) {
    Alert.alert(
      'Could not add exercise',
      error?.response?.data?.error || 'Please try again.',
    );
  } finally {
    setAddingExerciseId(null);
  }
};

    useFocusEffect(
  useCallback(() => {
    loadExercises();
    loadExistingExercises();
  }, [loadExercises, loadExistingExercises]),
);

    const filteredExercises = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return exercises;

    return exercises.filter((exercise) => {
        return (
        exercise.name.toLowerCase().includes(query) ||
        exercise.muscleGroup?.toLowerCase().includes(query) ||
        exercise.equipment?.toLowerCase().includes(query) ||
        exercise.primaryMuscles?.some((muscle) =>
            muscle.toLowerCase().includes(query)
        )
        );
    });
    }, [exercises, search]);

    

    return (
    <View style={styles.screen}>
    <View style={styles.header}>
        <Pressable onPress={() => router.back()}>
        <Text style={styles.backText}>← Back</Text>
        </Pressable>

        <Text style={styles.title}>Exercise Library</Text>
        <View style={{ width: 45 }} />
    </View>

    <TextInput
        value={search}
        onChangeText={setSearch}
        placeholder="Search exercises, muscles or equipment..."
        placeholderTextColor="#777"
        style={styles.searchInput}
        autoCapitalize="none"
    />

    {loading ? (
        <ActivityIndicator color="#579BFF" size="large" />
    ) : (
        <FlatList
        data={filteredExercises}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
        renderItem={({ item }) => {
  const isAdded = addedExerciseIds.has(item.id);
  const isAdding = addingExerciseId === item.id;

  return (
    <View style={styles.exerciseCard}>
      <Pressable
        style={styles.exerciseContent}
        onPress={() =>
          router.push({
            pathname: '/exercise/[id]',
            params: { id: item.id },
          })
        }
      >
        <ExerciseImage repdbId={item.repdbId} size={58} />

        <View style={styles.exerciseInfo}>
          <Text style={styles.exerciseName}>{item.name}</Text>

          <Text style={styles.exerciseMeta}>
            {[item.muscleGroup, item.equipment]
              .filter(Boolean)
              .join(' · ') || 'Exercise'}
          </Text>

          <Text style={styles.exerciseMeta}>
            {(item.primaryMuscles ?? [])
              .map((muscle) => muscle.replace(/_/g, ' '))
              .join(', ')}
          </Text>
        </View>
      </Pressable>

      <Pressable
        style={[
          styles.addButton,
          isAdded && styles.addedButton,
        ]}
        disabled={isAdded || isAdding}
        onPress={() => handleAddExercise(item)}
      >
        <Text style={styles.addButtonText}>
          {isAdding ? '...' : isAdded ? 'ADDED' : '+ ADD'}
        </Text>
      </Pressable>
    </View>
  );
}}
        ListEmptyComponent={
            <Text style={styles.emptyText}>No exercises found.</Text>
        }
        />
    )}
    </View>);
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#101010',
    paddingTop: 50,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  exerciseContent: {
  flex: 1,
  flexDirection: 'row',
  alignItems: 'center',
  gap: 12,
},

addButton: {
  backgroundColor: '#579BFF',
  paddingHorizontal: 12,
  paddingVertical: 8,
  borderRadius: 8,
},

addedButton: {
  backgroundColor: '#303030',
},

addButtonText: {
  color: '#FFFFFF',
  fontSize: 11,
  fontWeight: '800',
},
  backText: {
    color: '#579BFF',
    fontSize: 15,
    fontWeight: '600',
  },
  title: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '800',
  },
  searchInput: {
    backgroundColor: '#1B1B1B',
    color: '#FFFFFF',
    marginHorizontal: 16,
    marginVertical: 12,
    padding: 14,
    borderRadius: 10,
  },
  list: {
    paddingHorizontal: 16,
    paddingBottom: 30,
  },
  exerciseCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1B1B1B',
    padding: 12,
    borderRadius: 12,
    marginBottom: 10,
    gap: 12,
  },
  exerciseInfo: {
    flex: 1,
  },
  exerciseName: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  exerciseMeta: {
    color: '#929292',
    fontSize: 12,
    marginTop: 4,
  },
  emptyText: {
    color: '#929292',
    textAlign: 'center',
    marginTop: 40,
  },
});