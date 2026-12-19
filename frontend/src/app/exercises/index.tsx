import { useCallback, useMemo, useState } from 'react';

import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '@/theme/colors';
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
    const isSelectionMode =
  (mode === 'routine' && Boolean(resolvedRoutineId)) ||
  (mode === 'workout' && Boolean(resolvedWorkoutId));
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
  <SafeAreaView style={styles.screen} edges={['top']}>
    <View style={styles.header}>
      <Pressable onPress={() => router.back()} hitSlop={10}>
        <Text style={styles.backText}>← Back</Text>
      </Pressable>

      <Text style={styles.title}>Exercise Library</Text>
      <View style={{ width: 52 }} />
    </View>

    <TextInput
      value={search}
      onChangeText={setSearch}
      placeholder="Search exercises, muscles or equipment..."
      placeholderTextColor={colors.textMuted}
      style={styles.searchInput}
      autoCapitalize="none"
    />

    {loading ? (
      <View style={styles.loadingWrap}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    ) : (
      <FlatList
        data={filteredExercises}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => {
          const isAdded = addedExerciseIds.has(item.id);
          const isAdding = addingExerciseId === item.id;
          const primaryText = (item.primaryMuscles ?? [])
            .map((muscle) => muscle.replace(/_/g, ' '))
            .join(', ');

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
                <ExerciseImage repdbId={item.repdbId} size={54} />

                <View style={styles.exerciseInfo}>
                  <Text style={styles.exerciseName} numberOfLines={2}>
                    {item.name}
                  </Text>

                  <Text style={styles.exerciseMeta} numberOfLines={1}>
                    {[item.muscleGroup, item.equipment]
                      .filter(Boolean)
                      .join(' · ') || 'Exercise'}
                  </Text>

                  {!!primaryText && (
                    <Text style={styles.exerciseMuscles} numberOfLines={1}>
                      {primaryText}
                    </Text>
                  )}
                </View>
              </Pressable>

              {isSelectionMode && (
                <Pressable
                  style={[
                    styles.addButton,
                    isAdded && styles.addedButton,
                  ]}
                  disabled={isAdded || isAdding}
                  onPress={() => handleAddExercise(item)}
                >
                  {isAdding ? (
                    <ActivityIndicator size="small" color={colors.onPrimary} />
                  ) : (
                    <Text
                      style={[
                        styles.addButtonText,
                        isAdded && styles.addedButtonText,
                      ]}
                    >
                      {isAdded ? '✓ Added' : '+ Add'}
                    </Text>
                  )}
                </Pressable>
              )}
            </View>
          );
        }}
        ListEmptyComponent={
          <Text style={styles.emptyText}>No exercises found.</Text>
        }
      />
    )}
  </SafeAreaView>
);}
        
const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  backText: {
    color: colors.primary,
    fontSize: 15,
    fontWeight: '500',
  },
  title: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '600',
  },
  searchInput: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    color: colors.text,
    fontSize: 15,
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 10,
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  exerciseCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    padding: 12,
    borderRadius: 12,
    marginBottom: 10,
    gap: 12,
  },
  exerciseContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  exerciseInfo: {
    flex: 1,
  },
  exerciseName: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  exerciseMeta: {
    color: colors.textSecondary,
    fontSize: 12,
    marginTop: 3,
  },
  exerciseMuscles: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  addButton: {
    backgroundColor: colors.primary,
    minWidth: 74,
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addedButton: {
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  addButtonText: {
    color: colors.onPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  addedButtonText: {
    color: colors.textSecondary,
    fontWeight: '500',
  },
  emptyText: {
    color: colors.textSecondary,
    textAlign: 'center',
    fontSize: 14,
    marginTop: 40,
  },
});