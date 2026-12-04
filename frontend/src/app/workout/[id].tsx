  import ExerciseImage from '@/components/ExerciseImage';
  import { colors } from '@/theme/colors';
  import { useCallback, useState, useEffect } from 'react';
  import {
    AppState,
    View,
    ScrollView,
    Pressable,
    StyleSheet,
    Modal,
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Platform,
  } from 'react-native';
  import { Text, TextInput } from '@/components/app-text';
  import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';

  import Svg, { Circle } from 'react-native-svg';

  import {
    getExerciseNotes,
    getRoutineNotes,
    getWorkoutNotes,
    createWorkoutNote,
    updateExerciseNote,
    deleteExerciseNote,
  } from '@/api/exerciseNotes.api';

  import { getRoutineDetails } from '@/api/routine.api';

  import {
    getWorkoutDetails,
    addWorkoutSet,
    updateWorkoutSet,
    updateSetCompletion,
    updateWorkoutSetType,
    deleteWorkoutSet,
    deleteWorkoutExercise,
    getPreviousPerformance,
    finishWorkout,
  } from '@/api/workout.api';

  import { getExerciseCatalog } from '@/api/exercise.api';
  import {
    WorkoutDetailsResponse,
    WorkoutSetResponse,
  } from '@/types/workout';
  import { ExerciseResponse, ExerciseNote } from '@/types/exercise';

  const DONE_GREEN = '#48C78E';
  const DONE_ROW = '#14281E';

  type SetValues = Record<string, { weight: string; reps: string }>;

  type WorkoutNoteGroups = {
    exercise: ExerciseNote[];
    routine: ExerciseNote[];
    workout: ExerciseNote[];
  };

  type NoteEditor = {
    workoutExerciseId: string;
    noteId: string | null;
  } | null;

  type ClockMode = 'TIMER' | 'STOPWATCH';

  /**
  - Builds the input values from server data, but keeps whatever the user has
  - already typed locally. Without this, refreshing after one action wipes
  - unsaved values in every other set.
  */
  function buildValues(data: WorkoutDetailsResponse, current: SetValues): SetValues {
    const values: SetValues = {};
    data.exercises.forEach((item) => {
      item.sets.forEach((set) => {
        values[set.id] = current[set.id] ?? {
          weight: set.weightKg?.toString() ?? '',
          reps: set.reps?.toString() ?? '',
        };
      });
    });
    return values;
  }

  function formatPrevious(set?: WorkoutSetResponse) {
    if (!set) return '—';
    const weight = set.weightKg === null || set.weightKg === undefined ? 'BW' : `${set.weightKg}kg`;
    return `${weight} × ${set.reps ?? '-'}`;
  }

  export default function ActiveWorkoutScreen() {
    const { id: rawId } = useLocalSearchParams<{ id: string }>();
    const id = Array.isArray(rawId) ? rawId[0] : rawId;
    const router = useRouter();

    const [notesByExercise, setNotesByExercise] = useState<
      Record<string, WorkoutNoteGroups>
    >({});

    const [now, setNow] = useState(Date.now());

    const [restEndTime, setRestEndTime] = useState<number | null>(null);
    const [restRemaining, setRestRemaining] = useState(0);
    const [restExerciseName, setRestExerciseName] = useState('');

    const [clockModalVisible, setClockModalVisible] = useState(false);
    const [clockMode, setClockMode] = useState<ClockMode>('TIMER');
    const [selectedMinutes, setSelectedMinutes] = useState(1);
    const [selectedSeconds, setSelectedSeconds] = useState(30);
    const [clockRunning, setClockRunning] = useState(false);
    const [clockEndTime, setClockEndTime] = useState<number | null>(null);
    const [clockStopwatchStartedAt, setClockStopwatchStartedAt] = useState<number | null>(null);
    const [clockStopwatchElapsed, setClockStopwatchElapsed] = useState(0);

    const [expandedNotesId, setExpandedNotesId] = useState<string | null>(null);
    const [noteEditor, setNoteEditor] = useState<NoteEditor>(null);
    const [noteDraft, setNoteDraft] = useState('');
    const [savingNote, setSavingNote] = useState(false);

    const [workout, setWorkout] = useState<WorkoutDetailsResponse | null>(null);
    const [exercises, setExercises] = useState<ExerciseResponse[]>([]);
    const [previous, setPrevious] = useState<Record<string, WorkoutSetResponse[]>>({});
    const [setValues, setSetValues] = useState<SetValues>({});

    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);

    const isCompleted = workout?.workout.status === 'COMPLETED';

    // Keep the display updated. Timestamps, not interval increments,
    // remain the source of truth.
    useEffect(() => {
      const interval = setInterval(() => {
        setNow(Date.now());
      }, 1000);

      const subscription = AppState.addEventListener('change', (state) => {
        if (state === 'active') {
          setNow(Date.now());
        }
      });

      return () => {
        clearInterval(interval);
        subscription.remove();
      };
    }, []);

    useEffect(() => {
    if (
      clockMode === 'TIMER' &&
      clockRunning &&
      clockEndTime !== null &&
      now >= clockEndTime
    ) {
      setClockRunning(false);
    }
  }, [now, clockMode, clockRunning, clockEndTime]);

    useEffect(() => {
      if (restEndTime === null) return;

      const remaining = Math.max(
        0,
        Math.ceil((restEndTime - now) / 1000),
      );

      setRestRemaining(remaining);

      if (remaining === 0) {
        setRestEndTime(null);
      }
    }, [now, restEndTime]);

    const [selectedSet, setSelectedSet] = useState<{
      workoutExerciseId: string;
      set: WorkoutSetResponse;
    } | null>(null);

    function startRestTimer(seconds: number, exerciseName: string) {
      if (seconds <= 0) {
        setRestEndTime(null);
        setRestRemaining(0);
        return;
      }

      setRestExerciseName(exerciseName);
      setRestRemaining(seconds);
      setRestEndTime(Date.now() + seconds * 1000);
    }

    function adjustRestTimer(seconds: number) {
      if (restEndTime === null) return;

      const newEndTime = Math.max(
        Date.now(),
        restEndTime + seconds * 1000,
      );

      setRestEndTime(newEndTime);
      setNow(Date.now());
    }

    function skipRestTimer() {
      setRestEndTime(null);
      setRestRemaining(0);
    }

    function openClockModal() {
      setClockModalVisible(true);
    }

    function closeClockModal() {
      setClockModalVisible(false);
    }

    const clockTimerRemaining =
      clockEndTime !== null
        ? Math.max(0, Math.ceil((clockEndTime - now) / 1000))
        : selectedMinutes * 60 + selectedSeconds;

    const timerTotalDuration = selectedMinutes * 60 + selectedSeconds;

  const timerProgress =
    timerTotalDuration > 0
      ? Math.min(1, clockTimerRemaining / timerTotalDuration)
      : 0;

  const timerRadius = 88;
  const timerCircumference = 2 * Math.PI * timerRadius;

    const clockStopwatchTime =
      clockStopwatchElapsed +
      (clockRunning && clockStopwatchStartedAt !== null
        ? Math.floor((now - clockStopwatchStartedAt) / 1000)
        : 0);

    function formatTime(totalSeconds: number) {
      const minutes = Math.floor(totalSeconds / 60);
      const seconds = totalSeconds % 60;

      return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    }

    function startClock() {
      if (clockMode === 'TIMER') {
        const duration = selectedMinutes * 60 + selectedSeconds;
        if (duration <= 0) return;

        setClockEndTime(Date.now() + duration * 1000);
        setClockRunning(true);
        return;
      }

      setClockStopwatchStartedAt(Date.now());
      setClockRunning(true);
    }

    function cancelClockTimer() {
      setClockRunning(false);
      setClockEndTime(null);
    }

    function stopClockStopwatch() {
      if (clockStopwatchStartedAt !== null) {
        setClockStopwatchElapsed((previous) =>
          previous + Math.floor((Date.now() - clockStopwatchStartedAt) / 1000),
        );
      }

      setClockStopwatchStartedAt(null);
      setClockRunning(false);
    }

    function resetClock() {
      setClockRunning(false);
      setClockEndTime(null);
      setClockStopwatchStartedAt(null);
      setClockStopwatchElapsed(0);
    }

    function adjustClockTimer(seconds: number) {
      if (clockMode !== 'TIMER') return;

      if (clockRunning && clockEndTime !== null) {
        const newEndTime = Math.max(
          Date.now(),
          clockEndTime + seconds * 1000,
        );

        setClockEndTime(newEndTime);
        return;
      }

      const currentDuration = selectedMinutes * 60 + selectedSeconds;
      const newDuration = Math.max(0, currentDuration + seconds);

      setSelectedMinutes(Math.floor(newDuration / 60));
      setSelectedSeconds(newDuration % 60);
    }

    function formatStopwatchTime(totalSeconds: number) {
      const hours = Math.floor(totalSeconds / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      const seconds = totalSeconds % 60;

      return [hours, minutes, seconds]
        .map((value) => String(value).padStart(2, '0'))
        .join(':');
    }

    const elapsedSeconds = workout
      ? Math.max(
          0,
          Math.floor(
            (new Date(workout.workout.finishedAt ?? now).getTime() -
              new Date(workout.workout.startedAt).getTime()) /
              1000,
          ),
        )
      : 0;

    const loadWorkout = useCallback(async () => {
      if (!id) return;

      try {
        const [data, catalog] = await Promise.all([
          getWorkoutDetails(id),
          getExerciseCatalog(),
        ]);

        setWorkout(data);
        setExercises(catalog);
        setSetValues((current) => buildValues(data, current));

        let routineExerciseByExerciseId = new Map<string, string>();

        if (data.workout.sourceRoutineId) {
          try {
            const routine = await getRoutineDetails(data.workout.sourceRoutineId);

            routineExerciseByExerciseId = new Map(
              routine.exercises.map((item) => [item.exerciseId, item.id]),
            );
          } catch {
            // The workout remains usable even if inherited routine notes fail to load.
          }
        }

        const noteEntries = await Promise.all(
          data.exercises.map(async (item) => {
            const exerciseId = item.exercise.exerciseId;
            const workoutExerciseId = item.exercise.id;
            const routineExerciseId = routineExerciseByExerciseId.get(exerciseId);

            const [exerciseNotes, routineNotes, workoutNotes] = await Promise.all([
              getExerciseNotes(exerciseId).catch(() => []),
              routineExerciseId
                ? getRoutineNotes(routineExerciseId).catch(() => [])
                : Promise.resolve([]),
              getWorkoutNotes(workoutExerciseId).catch(() => []),
            ]);

            return [
              workoutExerciseId,
              {
                exercise: exerciseNotes,
                routine: routineNotes,
                workout: workoutNotes,
              },
            ] as const;
          }),
        );

        setNotesByExercise(Object.fromEntries(noteEntries));

        const previousResults = await Promise.all(
          data.exercises.map(async (item) => {
            try {
              const result = await getPreviousPerformance(id, item.exercise.exerciseId);
              return [item.exercise.exerciseId, result] as const;
            } catch {
              return [item.exercise.exerciseId, []] as const;
            }
          }),
        );

        setPrevious(Object.fromEntries(previousResults));
      } catch (error: any) {
        Alert.alert(
          'Unable to load workout',
          error?.response?.data?.error || 'Please try again.',
        );
      } finally {
        setLoading(false);
      }
    }, [id]);

    // Reloads when returning from the exercise picker
    useFocusEffect(
      useCallback(() => {
        loadWorkout();
      }, [loadWorkout]),
    );

    async function refreshWorkout() {
      const data = await getWorkoutDetails(id);
      setWorkout(data);
      setSetValues((current) => buildValues(data, current));
    }

    /** Updates one set in local state so ticking doesn't need a full refetch. */
    function patchSet(setId: string, patch: Partial<WorkoutSetResponse>) {
      setWorkout((current) =>
        current
          ? {
              ...current,
              exercises: current.exercises.map((ex) => ({
                ...ex,
                sets: ex.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)),
              })),
            }
          : current,
      );
    }

    function setInput(setId: string, field: 'weight' | 'reps', value: string) {
      setSetValues((current) => ({
        ...current,
        [setId]: { weight: '', reps: '', ...current[setId], [field]: value },
      }));
    }

    function fillFromPrevious(setId: string, prev?: WorkoutSetResponse) {
      if (!prev) return;
      setSetValues((current) => ({
        ...current,
        [setId]: {
          weight: prev.weightKg?.toString() ?? '',
          reps: prev.reps?.toString() ?? '',
        },
      }));
    }

    async function handleAddSet(workoutExerciseId: string) {
      try {
        setBusy(true);
        await addWorkoutSet(id, workoutExerciseId);
        await refreshWorkout();
      } catch (error: any) {
        Alert.alert('Unable to add set', error?.response?.data?.error || 'Please try again.');
      } finally {
        setBusy(false);
      }
    }

    /**
  - The tick does everything: validates, saves the weight/reps, then marks the
  - set complete. Ticking again un-completes it so the values can be edited.
    */
    async function handleToggleSet(
      workoutExerciseId: string,
      set: WorkoutSetResponse,
      previousSet?: WorkoutSetResponse,
    ) {
      try {
        if (set.completed) {
          setBusy(true);
          await updateSetCompletion(id, workoutExerciseId, set.id, false);
          patchSet(set.id, { completed: false });
          return;
        }

        const typed = setValues[set.id] ?? { weight: '', reps: '' };
        const nothingTyped = typed.weight.trim() === '' && typed.reps.trim() === '';

        // Like Hevy: an empty row falls back to last session's numbers
        const weightText = nothingTyped
          ? previousSet?.weightKg?.toString() ?? ''
          : typed.weight.trim();
        const repsText = nothingTyped
          ? previousSet?.reps?.toString() ?? ''
          : typed.reps.trim();

        const weight = weightText === '' ? null : Number(weightText);
        const reps = repsText === '' ? null : Number(repsText);

        if (reps === null || !Number.isInteger(reps) || reps < 1) {
          Alert.alert('Reps needed', 'Enter the number of reps before completing this set.');
          return;
        }

        if (weight !== null && (!Number.isFinite(weight) || weight < 0)) {
          Alert.alert('Invalid weight', 'Enter a valid weight.');
          return;
        }

        setBusy(true);
        await updateWorkoutSet(id, workoutExerciseId, set.id, weight, reps);
        await updateSetCompletion(id, workoutExerciseId, set.id, true);

        patchSet(set.id, { weightKg: weight, reps, completed: true });
        const completedExercise = workout?.exercises.find(
          (item) => item.exercise.id === workoutExerciseId,
        );

        if (completedExercise) {
          startRestTimer(
            completedExercise.exercise.restTimerSeconds,
            completedExercise.exercise.exerciseName,
          );
        }
        setSetValues((current) => ({
          ...current,
          [set.id]: { weight: weightText, reps: repsText },
        }));
      } catch (error: any) {
        Alert.alert('Unable to update set', error?.response?.data?.error || 'Please try again.');
      } finally {
        setBusy(false);
      }
    }

    async function handleDeleteSet(workoutExerciseId: string, setId: string) {
      try {
        setBusy(true);
        await deleteWorkoutSet(id, workoutExerciseId, setId);
        await refreshWorkout();
      } catch (error: any) {
        Alert.alert('Unable to delete set', error?.response?.data?.error || 'Please try again.');
      } finally {
        setBusy(false);
      }
    }

    async function handleSetTypeChange(
      workoutExerciseId: string,
      set: WorkoutSetResponse,
      setType: WorkoutSetResponse['setType'],
    ) {
      try {
        setBusy(true);

        const updatedSet = await updateWorkoutSetType(
          id,
          workoutExerciseId,
          set.id,
          setType,
        );

        patchSet(set.id, { setType: updatedSet.setType });
      } catch (error: any) {
        Alert.alert(
          'Unable to update set type',
          error?.response?.data?.error || 'Please try again.',
        );
      } finally {
        setBusy(false);
      }
    }

    function openSetOptions(
      workoutExerciseId: string,
      set: WorkoutSetResponse,
    ) {
      setSelectedSet({ workoutExerciseId, set });
    }

    async function selectSetType(
      setType: WorkoutSetResponse['setType'],
    ) {
      if (!selectedSet) return;

      const { workoutExerciseId, set } = selectedSet;
      setSelectedSet(null);

      await handleSetTypeChange(workoutExerciseId, set, setType);
    }

    function confirmRemoveSelectedSet() {
      if (!selectedSet) return;

      const { workoutExerciseId, set } = selectedSet;
      setSelectedSet(null);

      Alert.alert('Remove set?', 'This set will be permanently removed.', [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => handleDeleteSet(workoutExerciseId, set.id),
        },
      ]);
    }

    function handleDeleteExercise(workoutExerciseId: string) {
      Alert.alert(
        'Remove exercise?',
        'This will remove the exercise and its sets from this workout.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Remove',
            style: 'destructive',
            onPress: async () => {
              try {
                setBusy(true);
                await deleteWorkoutExercise(id, workoutExerciseId);
                await refreshWorkout();
              } catch (error: any) {
                Alert.alert(
                  'Unable to remove exercise',
                  error?.response?.data?.error || 'Please try again.',
                );
              } finally {
                setBusy(false);
              }
            },
          },
        ],
      );
    }

    function openWorkoutNoteEditor(workoutExerciseId: string, note?: ExerciseNote) {
      setNoteEditor({
        workoutExerciseId,
        noteId: note?.id ?? null,
      });
      setNoteDraft(note?.content ?? '');
    }

    function closeWorkoutNoteEditor() {
      setNoteEditor(null);
      setNoteDraft('');
    }

    async function handleSaveWorkoutNote() {
      if (!noteEditor || !noteDraft.trim()) {
        Alert.alert('Note required', 'Enter some note content.');
        return;
      }

      const { workoutExerciseId, noteId } = noteEditor;
      const content = noteDraft.trim();

      try {
        setSavingNote(true);

        if (noteId) {
          const updated = await updateExerciseNote(noteId, content);

          setNotesByExercise((current) => ({
            ...current,
            [workoutExerciseId]: {
              ...current[workoutExerciseId],
              workout: (current[workoutExerciseId]?.workout ?? []).map((note) =>
                note.id === updated.id ? updated : note,
              ),
            },
          }));
        } else {
          const created = await createWorkoutNote(workoutExerciseId, content);

          setNotesByExercise((current) => ({
            ...current,
            [workoutExerciseId]: {
              ...current[workoutExerciseId],
              workout: [
                ...(current[workoutExerciseId]?.workout ?? []),
                created,
              ],
            },
          }));
        }

        closeWorkoutNoteEditor();
      } catch (error: any) {
        Alert.alert(
          'Could not save note',
          error?.response?.data?.error ?? 'Please try again.',
        );
      } finally {
        setSavingNote(false);
      }
    }

    function handleDeleteWorkoutNote(workoutExerciseId: string, noteId: string) {
      Alert.alert('Delete note?', 'This workout note will be permanently deleted.', [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteExerciseNote(noteId);

              setNotesByExercise((current) => ({
                ...current,
                [workoutExerciseId]: {
                  ...current[workoutExerciseId],
                  workout: (current[workoutExerciseId]?.workout ?? []).filter(
                    (note) => note.id !== noteId,
                  ),
                },
              }));

              if (noteEditor?.noteId === noteId) {
                closeWorkoutNoteEditor();
              }
            } catch (error: any) {
              Alert.alert(
                'Could not delete note',
                error?.response?.data?.error ?? 'Please try again.',
              );
            }
          },
        },
      ]);
    }

    function handleFinishWorkout() {
      if (!workout || workout.workout.status !== 'IN_PROGRESS') return;

      const allSets = workout.exercises.flatMap((item) => item.sets);
      const incomplete = allSets.filter((set) => !set.completed).length;

      const message =
        allSets.length === 0
          ? 'This workout has no sets yet.'
          : incomplete > 0
            ? `${incomplete} set${incomplete === 1 ? ' is' : 's are'} not completed and won't be saved to your history.`
            : 'Your completed sets will be saved to workout history.';

      Alert.alert('Finish workout?', message, [
        { text: 'Keep training', style: 'cancel' },
        {
          text: 'Finish',
          onPress: async () => {
            try {
              setBusy(true);
              await finishWorkout(id);
              Alert.alert('Workout completed!', 'Great work. Keep it consistent.', [
                { text: 'Done', onPress: () => router.replace('/(tabs)') },
              ]);
            } catch (error: any) {
              Alert.alert(
                'Unable to finish workout',
                error?.response?.data?.error || 'Please try again.',
              );
            } finally {
              setBusy(false);
            }
          },
        },
      ]);
    }

    const exerciseById = new Map(exercises.map((exercise) => [exercise.id, exercise]));

    if (loading || !workout) {
      return (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      );
    }

    const allSets = workout.exercises.flatMap((item) => item.sets);
    const completedSets = allSets.filter((set) => set.completed);
    const totalVolume = completedSets.reduce(
      (sum, set) => sum + (set.weightKg ?? 0) * (set.reps ?? 0),
      0,
    );

    return (
      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()} hitSlop={10}>
            <Text style={styles.backText}>‹ Back</Text>
          </Pressable>

          <Text style={styles.topTitle}>
            {isCompleted ? 'WORKOUT DETAILS' : 'ACTIVE WORKOUT'}
          </Text>

          {!isCompleted ? (
            <Pressable onPress={handleFinishWorkout} hitSlop={10} disabled={busy}>
              <Text style={styles.finishText}>FINISH</Text>
            </Pressable>
          ) : (
            <View style={styles.readOnlyBadge}>
              <Text style={styles.readOnlyText}>COMPLETED</Text>
            </View>
          )}
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.summaryCard}>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>EXERCISES</Text>
              <Text style={styles.summaryValue}>{workout.exercises.length}</Text>
            </View>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>SETS DONE</Text>
              <Text style={styles.summaryValue}>
                {completedSets.length}/{allSets.length}
              </Text>
            </View>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>VOLUME</Text>
              <Text style={styles.summaryValue}>
                {totalVolume.toLocaleString(undefined, { maximumFractionDigits: 0 })} kg
              </Text>
            </View>
          </View>

          <View style={styles.timerCard}>
            <View style={styles.timerSection}>
              <Text style={styles.timerLabel}>WORKOUT DURATION</Text>
              <Text style={styles.stopwatchValue}>
                {formatTime(elapsedSeconds)}
              </Text>
            </View>

            <View style={styles.timerDivider} />

            <View style={styles.timerSection}>
              <Text style={styles.timerLabel}>REST TIMER</Text>
              <Text style={styles.restTimerValue}>
                {formatTime(restRemaining)}
              </Text>

              {restEndTime !== null && (
                <Text style={styles.restExerciseName}>
                  Resting after {restExerciseName}
                </Text>
              )}

              <View style={styles.timerActions}>
                <Pressable
                  style={styles.timerButton}
                  onPress={() => adjustRestTimer(-15)}
                  disabled={restEndTime === null}
                >
                  <Text style={styles.timerButtonText}>−15s</Text>
                </Pressable>

                <Pressable
                  style={styles.timerButton}
                  onPress={() => adjustRestTimer(15)}
                  disabled={restEndTime === null}
                >
                  <Text style={styles.timerButtonText}>+15s</Text>
                </Pressable>

                <Pressable
                  style={styles.timerButton}
                  onPress={skipRestTimer}
                  disabled={restEndTime === null}
                >
                  <Text style={styles.timerButtonText}>SKIP</Text>
                </Pressable>
              </View>
            </View>
            <Pressable
              style={styles.openClockButton}
              onPress={openClockModal}
            >
              <Text style={styles.openClockText}>＋ CLOCK</Text>
            </Pressable>
          </View>

          {workout.exercises.length === 0 && (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No exercises yet</Text>
              <Text style={styles.emptyText}>Add your first exercise to start logging sets.</Text>
            </View>
          )}

          {workout.exercises.map((item) => {
            const exercise = item.exercise;
            const previousSets = previous[exercise.exerciseId] || [];

            const noteGroups = notesByExercise[exercise.id] ?? {
              exercise: [],
              routine: [],
              workout: [],
            };

            const notesExpanded = expandedNotesId === exercise.id;

            const totalNotes =
              noteGroups.exercise.length +
              noteGroups.routine.length +
              noteGroups.workout.length;

            return (
              <View key={exercise.id} style={styles.exerciseCard}>
                <View style={styles.exerciseHeader}>
                  <ExerciseImage
                    repdbId={exerciseById.get(exercise.exerciseId)?.repdbId}
                    size={52}
                  />

                  <View style={styles.exerciseInfo}>
                    <Pressable
                      onPress={() =>
                        router.push({
                          pathname: '/exercise/[id]',
                          params: { id: exercise.exerciseId },
                        })
                      }
                      hitSlop={6}
                    >
                      <Text style={styles.exerciseName}>{exercise.exerciseName}</Text>
                    </Pressable>
                    <Text style={styles.exerciseSub}>
                      {item.sets.filter((s) => s.completed).length}/{item.sets.length} sets done
                    </Text>
                  </View>

                  {!isCompleted && (
                    <Pressable
                      onPress={() => handleDeleteExercise(exercise.id)}
                      disabled={busy}
                      hitSlop={8}
                    >
                      <Text style={styles.removeText}>REMOVE</Text>
                    </Pressable>
                  )}
                </View>

                <View style={styles.setHeader}>
                  <Text style={[styles.column, styles.colSet]}>SET</Text>
                  <Text style={[styles.column, styles.colPrev]}>PREVIOUS</Text>
                  <Text style={[styles.column, styles.colInput]}>KG</Text>
                  <Text style={[styles.column, styles.colInput]}>REPS</Text>
                  <Text style={[styles.column, styles.colCheck]}>✓</Text>
                  {!isCompleted && <View style={styles.deleteSpacer} />}
                </View>

                {item.sets.map((set, index) => {
                  const values = setValues[set.id] ?? { weight: '', reps: '' };
                  const previousSet = previousSets[index];
                  const locked = isCompleted || set.completed;

                  return (
                    <View key={set.id} style={[styles.setRow, set.completed && styles.completedRow]}>
                      <Pressable
                        style={[styles.colSet, styles.setNumber]}
                        onPress={() => openSetOptions(exercise.id, set)}
                        disabled={isCompleted || busy}
                      >
                        <Text style={styles.setNumberText}>
                          {set.setType === 'WARM_UP'
                            ? 'W'
                            : set.setType === 'FAILURE'
                              ? 'F'
                              : set.setType === 'DROP'
                                ? 'D'
                                : item.sets
                                    .slice(0, index + 1)
                                    .filter((s) => s.setType === 'NORMAL').length}
                        </Text>
                      </Pressable>

                      <Pressable
                        style={styles.colPrev}
                        disabled={locked || !previousSet}
                        onPress={() => fillFromPrevious(set.id, previousSet)}
                      >
                        <Text style={styles.previousText} numberOfLines={1}>
                          {formatPrevious(previousSet)}
                        </Text>
                      </Pressable>

                      <TextInput
                        style={[styles.setInput, styles.colInput, set.completed && styles.completedInput]}
                        value={values.weight}
                        onChangeText={(value) => setInput(set.id, 'weight', value)}
                        keyboardType="decimal-pad"
                        placeholder={previousSet?.weightKg?.toString() ?? '0'}
                        placeholderTextColor="#555"
                        editable={!locked}
                        selectTextOnFocus
                      />

                      <TextInput
                        style={[styles.setInput, styles.colInput, set.completed && styles.completedInput]}
                        value={values.reps}
                        onChangeText={(value) => setInput(set.id, 'reps', value)}
                        keyboardType="number-pad"
                        placeholder={previousSet?.reps?.toString() ?? '0'}
                        placeholderTextColor="#555"
                        editable={!locked}
                        selectTextOnFocus
                      />

                      <View style={styles.colCheck}>
                        <Pressable
                          style={[styles.checkButton, set.completed && styles.checkedButton]}
                          disabled={isCompleted || busy}
                          onPress={() => handleToggleSet(exercise.id, set, previousSet)}
                        >
                          <Text style={styles.checkText}>{set.completed ? '✓' : ''}</Text>
                        </Pressable>
                      </View>
                    </View>
                  );
                })}

                {!isCompleted && (
                  <Pressable
                    style={styles.addSetButton}
                    onPress={() => handleAddSet(exercise.id)}
                    disabled={busy}
                  >
                    <Text style={styles.addSetText}>+ ADD SET</Text>
                  </Pressable>
                )}
                <View style={styles.notesSection}>
                  <Pressable
                    style={styles.notesHeader}
                    onPress={() => {
                      setExpandedNotesId(notesExpanded ? null : exercise.id);
                      closeWorkoutNoteEditor();
                    }}
                  >
                    <Text style={styles.notesTitle}>
                      NOTES ({totalNotes})
                    </Text>
                    <Text style={styles.notesToggle}>
                      {notesExpanded ? '−' : '+'}
                    </Text>
                  </Pressable>

                  {notesExpanded && (
                    <View>
                      {([
                        {
                          key: 'exercise',
                          title: 'EXERCISE REMINDERS',
                          notes: noteGroups.exercise,
                        },
                        {
                          key: 'routine',
                          title: 'ROUTINE REMINDERS',
                          notes: noteGroups.routine,
                        },
                        {
                          key: 'workout',
                          title: 'THIS WORKOUT',
                          notes: noteGroups.workout,
                        },
                      ] as const).map((group) => (
                        <View key={group.key} style={styles.noteGroup}>
                          <Text style={styles.noteGroupTitle}>{group.title}</Text>

                          {group.notes.length === 0 ? (
                            <Text style={styles.noNotesText}>No notes yet</Text>
                          ) : (
                            group.notes.map((note) => (
                              <View key={note.id} style={styles.noteRow}>
                                <Text style={styles.noteText}>{note.content}</Text>

                                {group.key === 'workout' && !isCompleted && (
                                  <View style={styles.noteActions}>
                                    <Pressable
                                      onPress={() =>
                                        openWorkoutNoteEditor(exercise.id, note)
                                      }
                                    >
                                      <Text style={styles.noteEdit}>Edit</Text>
                                    </Pressable>

                                    <Pressable
                                      onPress={() =>
                                        handleDeleteWorkoutNote(exercise.id, note.id)
                                      }
                                    >
                                      <Text style={styles.noteDelete}>Delete</Text>
                                    </Pressable>
                                  </View>
                                )}
                              </View>
                            ))
                          )}
                        </View>
                      ))}

                      {!isCompleted && (
                        <View style={styles.noteEditor}>
                          {noteEditor?.workoutExerciseId === exercise.id ? (
                            <>
                              <TextInput
                                value={noteDraft}
                                onChangeText={setNoteDraft}
                                placeholder="Write a reminder for this workout..."
                                placeholderTextColor={colors.textSecondary}
                                style={styles.noteInput}
                                multiline
                                maxLength={1000}
                              />

                              <View style={styles.noteEditorActions}>
                                <Pressable onPress={closeWorkoutNoteEditor}>
                                  <Text style={styles.noteCancel}>Cancel</Text>
                                </Pressable>

                                <Pressable
                                  style={styles.noteSaveButton}
                                  disabled={savingNote}
                                  onPress={handleSaveWorkoutNote}
                                >
                                  {savingNote ? (
                                    <ActivityIndicator color="#FFFFFF" size="small" />
                                  ) : (
                                    <Text style={styles.noteSaveText}>
                                      {noteEditor.noteId ? 'Update note' : 'Save note'}
                                    </Text>
                                  )}
                                </Pressable>
                              </View>
                            </>
                          ) : (
                            <Pressable
                              style={styles.addNoteButton}
                              onPress={() => openWorkoutNoteEditor(exercise.id)}
                            >
                              <Text style={styles.addNoteText}>+ Add workout note</Text>
                            </Pressable>
                          )}
                        </View>
                      )}
                    </View>
                  )}
                </View>
              </View>
            );
          })}

          {!isCompleted && (
            <Pressable
              style={styles.addExerciseButton}
              onPress={() =>
                router.push({
                  pathname: '/exercises',
                  params: { mode: 'workout', workoutId: id },
                })
              }
            >
              <Text style={styles.addExerciseText}>+ ADD EXERCISE</Text>
            </Pressable>
          )}
        </ScrollView>
        <Modal
          visible={selectedSet !== null}
          transparent
          animationType="fade"
          onRequestClose={() => setSelectedSet(null)}
        >
          <Pressable
            style={styles.modalOverlay}
            onPress={() => setSelectedSet(null)}
          >
            <Pressable
              style={styles.setOptionsCard}
              onPress={(event) => event.stopPropagation()}
            >
              <Text style={styles.setOptionsTitle}>Set options</Text>
              <Text style={styles.setOptionsSubtitle}>
                Choose how this set should be classified.
              </Text>

              {([
                { type: 'WARM_UP', label: 'W', title: 'Warm-up' },
                { type: 'NORMAL', label: '1', title: 'Normal' },
                { type: 'FAILURE', label: 'F', title: 'Failure' },
                { type: 'DROP', label: 'D', title: 'Drop set' },
              ] as const).map((option) => (
                <Pressable
                  key={option.type}
                  style={[
                    styles.setOption,
                    selectedSet?.set.setType === option.type &&
                      styles.selectedSetOption,
                  ]}
                  disabled={busy}
                  onPress={() => selectSetType(option.type)}
                >
                  <Text style={styles.setOptionLabel}>{option.label}</Text>
                  <Text style={styles.setOptionTitle}>{option.title}</Text>
                  {selectedSet?.set.setType === option.type && (
                    <Text style={styles.optionCheck}>✓</Text>
                  )}
                </Pressable>
              ))}

              <Pressable
                style={styles.removeSetOption}
                disabled={busy}
                onPress={confirmRemoveSelectedSet}
              >
                <Text style={styles.removeSetOptionText}>×  Remove Set</Text>
              </Pressable>

              <Pressable
                style={styles.cancelSetOption}
                onPress={() => setSelectedSet(null)}
              >
                <Text style={styles.cancelSetOptionText}>Cancel</Text>
              </Pressable>
            </Pressable>
          </Pressable>
        </Modal>
        <Modal
          visible={clockModalVisible}
          transparent
          animationType="slide"
          onRequestClose={closeClockModal}
        >
          <View style={styles.clockOverlay}>
            <View style={styles.clockModal}>
              <View style={styles.clockHeader}>
                <Text style={styles.clockTitle}>Clock</Text>

                <Pressable onPress={closeClockModal}>
                  <Text style={styles.clockClose}>✕</Text>
                </Pressable>
              </View>

              <View style={styles.clockTabs}>
                {(['TIMER', 'STOPWATCH'] as ClockMode[]).map((mode) => (
                  <Pressable
                    key={mode}
                    style={[
                      styles.clockTab,
                      clockMode === mode && styles.clockTabActive,
                    ]}
                    onPress={() => {
                      resetClock();
                      setClockMode(mode);
                    }}
                  >
                    <Text
                      style={[
                        styles.clockTabText,
                        clockMode === mode && styles.clockTabTextActive,
                      ]}
                    >
                      {mode}
                    </Text>
                  </Pressable>
                ))}
              </View>

              {clockMode === 'TIMER' && (
    <View style={styles.timerRingContainer}>
      <Svg width={210} height={210} viewBox="0 0 210 210">
        {/* Background ring */}
        <Circle
          cx="105"
          cy="105"
          r={timerRadius}
          stroke="#596273"
  strokeWidth="5"
          fill="none"
        />

        {/* Progress ring */}
        <Circle
          cx="105"
          cy="105"
          r={timerRadius}
          stroke="#008CFF"
          strokeWidth="4"
          fill="none"
          strokeDasharray={`${timerCircumference}`}
          strokeDashoffset={
            timerCircumference * (1 - timerProgress)
          }
          strokeLinecap="round"
          rotation="-90"
          origin="105, 105"
        />
      </Svg>

      <View style={styles.timerRingContent}>
        <Text style={styles.durationValue}>
          {formatTime(clockTimerRemaining)}
        </Text>
      </View>

      <View style={styles.timerAdjustControls}>
        <Pressable onPress={() => adjustClockTimer(-15)}>
          <Text style={styles.durationAdjust}>-15s</Text>
        </Pressable>

        <Pressable onPress={() => adjustClockTimer(15)}>
          <Text style={styles.durationAdjust}>+15s</Text>
        </Pressable>
      </View>
    </View>
  )}

              {clockMode === 'STOPWATCH' && (
                <View style={styles.clockDisplay}>
                  <Text style={styles.stopwatchDigits}>
                    {formatStopwatchTime(clockStopwatchTime)}
                  </Text>
                </View>
              )}

              <View style={styles.clockControls}>
                {clockMode === 'TIMER' ? (
                  <Pressable
                    style={styles.clockStartButton}
                    onPress={clockRunning ? cancelClockTimer : startClock}
                  >
                    <Text style={styles.clockStartText}>
                      {clockRunning ? 'CANCEL' : 'START'}
                    </Text>
                  </Pressable>
                ) : (
                  <>
                    {!clockRunning && clockStopwatchElapsed > 0 && (
                      <Pressable
                        style={styles.clockSecondaryButton}
                        onPress={resetClock}
                      >
                        <Text style={styles.clockSecondaryText}>RESET</Text>
                      </Pressable>
                    )}

                    <Pressable
                      style={styles.clockStartButton}
                      onPress={clockRunning ? stopClockStopwatch : startClock}
                    >
                      <Text style={styles.clockStartText}>
                        {clockRunning ? 'STOP' : 'START'}
                      </Text>
                    </Pressable>
                  </>
                )}
              </View>
            </View>
          </View>
        </Modal>
      </KeyboardAvoidingView>
    );
  }

  const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    loading: {
      flex: 1,
      backgroundColor: colors.background,
      justifyContent: 'center',
      alignItems: 'center',
    },
    topBar: {
      height: 58,
      paddingHorizontal: 18,
      paddingTop: 8,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      borderBottomWidth: 1,
      borderBottomColor: colors.surfaceSubtle,
    },
    deleteSetButton: {
      width: 24,
      height: 24,
      borderRadius: 7,
      borderWidth: 1,
      borderColor: colors.danger,
      backgroundColor: 'rgba(228, 119, 119, 0.10)',
      alignItems: 'center',
      justifyContent: 'center',
    },

    stopwatchDigits: {
      color: '#FFFFFF',
      fontSize: 38,
      fontWeight: '400',
      fontVariant: ['tabular-nums'],
      textAlign: 'center',
    },

    openClockButton: {
      marginTop: 16,
      backgroundColor: '#1C2B40',
      borderRadius: 12,
      paddingVertical: 13,
      alignItems: 'center',
    },

    openClockText: {
      color: colors.primary,
      fontSize: 13,
      fontWeight: '800',
      letterSpacing: 1,
    },

    clockOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.75)',
      justifyContent: 'flex-end',
    },

    clockModal: {
      backgroundColor: '#111820',
      borderTopLeftRadius: 26,
      borderTopRightRadius: 26,
      padding: 24,
      paddingBottom: 36,
    },

    clockHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },

    clockTitle: {
      color: '#FFFFFF',
      fontSize: 17,
      fontWeight: '800',
      letterSpacing: 1,
    },

    clockClose: {
      color: '#A0AAB8',
      fontSize: 22,
      padding: 4,
    },

    clockTabs: {
      flexDirection: 'row',
      backgroundColor: '#1A222D',
      borderRadius: 12,
      padding: 4,
      marginTop: 24,
    },

    clockTab: {
      flex: 1,
      paddingVertical: 12,
      alignItems: 'center',
      borderRadius: 9,
    },

    timerRingContainer: {
    alignItems: 'center',
    marginTop: 28,
    marginBottom: 24,
  },

  timerRingContent: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 210,
    alignItems: 'center',
    justifyContent: 'center',
  },

  timerAdjustControls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: 180,
    marginTop: 20,
  },

    clockTabActive: {
      backgroundColor: colors.primary,
    },

    clockTabText: {
      color: '#9AA5B3',
      fontSize: 13,
      fontWeight: '700',
    },

    clockTabTextActive: {
      color: '#FFFFFF',
    },

    durationPicker: {
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
      marginTop: 28,
      gap: 24,
    },

    durationColumn: {
      alignItems: 'center',
      gap: 8,
    },

    durationAdjust: {
      color: colors.primary,
      fontSize: 25,
      fontWeight: '600',
      paddingHorizontal: 18,
    },

    durationValue: {
      color: '#FFFFFF',
      fontSize: 42,
      fontWeight: '800',
      fontVariant: ['tabular-nums'],
    },

    durationColon: {
      color: '#FFFFFF',
      fontSize: 38,
      fontWeight: '700',
      marginBottom: 22,
    },

    durationLabel: {
      color: '#7F8A99',
      fontSize: 11,
      fontWeight: '700',
      letterSpacing: 1,
    },

    clockDisplay: {
      alignItems: 'center',
      marginTop: 30,
      marginBottom: 28,
    },

    clockDigits: {
      color: '#FFFFFF',
      fontSize: 64,
      fontWeight: '800',
      fontVariant: ['tabular-nums'],
    },

    clockStatus: {
      color: colors.primary,
      fontSize: 11,
      fontWeight: '800',
      letterSpacing: 2,
      marginTop: 8,
    },

    clockControls: {
      flexDirection: 'row',
      gap: 12,
    },

    clockSecondaryButton: {
      flex: 1,
      backgroundColor: '#25303D',
      paddingVertical: 17,
      borderRadius: 14,
      alignItems: 'center',
    },

    clockSecondaryText: {
      color: '#D0D7E2',
      fontSize: 14,
      fontWeight: '800',
    },

    clockStartButton: {
      flex: 2,
      backgroundColor: colors.primary,
      paddingVertical: 17,
      borderRadius: 14,
      alignItems: 'center',
    },

    clockStartText: {
      color: '#FFFFFF',
      fontSize: 14,
      fontWeight: '900',
      letterSpacing: 1,
    },

    deleteSetText: {
      color: colors.danger,
      fontSize: 18,
      fontWeight: '700',
      lineHeight: 21,
    },

    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.7)',
      justifyContent: 'center',
      alignItems: 'center',
      padding: 24,
    },

    setOptionsCard: {
      width: '100%',
      maxWidth: 380,
      backgroundColor: colors.surface,
      borderRadius: 16,
      padding: 20,
    },

    setOptionsTitle: {
      color: colors.text,
      fontSize: 18,
      fontWeight: '900',
    },

    setOptionsSubtitle: {
      color: colors.textSecondary,
      fontSize: 12,
      marginTop: 5,
      marginBottom: 16,
    },

    setOption: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: 13,
      borderRadius: 9,
      backgroundColor: colors.surfaceSubtle,
      marginBottom: 8,
    },

    selectedSetOption: {
      borderWidth: 1,
      borderColor: colors.primary,
      backgroundColor: colors.surfaceBlue,
    },

    setOptionLabel: {
      width: 32,
      color: colors.primary,
      fontSize: 14,
      fontWeight: '900',
    },

    setOptionTitle: {
      flex: 1,
      color: colors.text,
      fontSize: 13,
      fontWeight: '700',
    },

    optionCheck: {
      color: colors.primary,
      fontWeight: '900',
    },

    removeSetOption: {
      padding: 13,
      alignItems: 'center',
      marginTop: 5,
    },

    removeSetOptionText: {
      color: colors.danger,
      fontSize: 13,
      fontWeight: '800',
    },

    cancelSetOption: {
      padding: 12,
      alignItems: 'center',
      borderTopWidth: 1,
      borderTopColor: colors.surfaceSubtle,
    },

    timerCard: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.surfaceSubtle,
      padding: 18,
      marginBottom: 16,
      flexDirection: 'row',
      alignItems: 'center',
    },

    timerSection: {
      flex: 1,
      alignItems: 'center',
    },

    timerDivider: {
      width: 1,
      height: 75,
      backgroundColor: colors.surfaceSubtle,
      marginHorizontal: 12,
    },

    timerLabel: {
      color: colors.textSecondary,
      fontSize: 10,
      fontWeight: '700',
      letterSpacing: 1,
      marginBottom: 8,
    },

    stopwatchValue: {
      color: colors.text,
      fontSize: 27,
      fontWeight: '800',
      fontVariant: ['tabular-nums'],
    },

    restTimerValue: {
      color: colors.primary,
      fontSize: 27,
      fontWeight: '800',
      fontVariant: ['tabular-nums'],
    },

    restExerciseName: {
      color: colors.textSecondary,
      fontSize: 10,
      marginTop: 4,
    },

    timerActions: {
      flexDirection: 'row',
      gap: 6,
      marginTop: 12,
    },

    timerButton: {
      backgroundColor: colors.surfaceElevated,
      paddingHorizontal: 9,
      paddingVertical: 7,
      borderRadius: 7,
    },

    timerButtonText: {
      color: colors.text,
      fontSize: 11,
      fontWeight: '700',
    },

    cancelSetOptionText: {
      color: colors.textSecondary,
      fontSize: 13,
      fontWeight: '700',
    },
    backText: { color: colors.primary, fontSize: 15, fontWeight: '600' },
    topTitle: { color: colors.text, fontSize: 11, fontWeight: '900' },
    finishText: { color: colors.primary, fontSize: 12, fontWeight: '900' },
    scroll: { flex: 1 },
    content: { padding: 18, paddingBottom: 45 },

    summaryCard: {
      backgroundColor: colors.surface,
      borderRadius: 13,
      padding: 16,
      marginBottom: 18,
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    summaryItem: { flex: 1, alignItems: 'center' },
    summaryLabel: {
      color: colors.textSecondary,
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 1,
    },
    summaryValue: {
      color: colors.primary,
      fontSize: 19,
      fontWeight: '900',
      marginTop: 7,
    },

    notesSection: {
      marginTop: 12,
      borderTopWidth: 1,
      borderTopColor: colors.surfaceSubtle,
    },

    notesHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 12,
    },

    notesTitle: {
      color: colors.textSecondary,
      fontSize: 11,
      fontWeight: '900',
      letterSpacing: 0.8,
    },

    notesToggle: {
      color: colors.primary,
      fontSize: 20,
      fontWeight: '800',
    },

    noteGroup: {
      marginBottom: 14,
    },

    noteGroupTitle: {
      color: colors.primary,
      fontSize: 9,
      fontWeight: '900',
      letterSpacing: 0.9,
      marginBottom: 7,
    },

    noNotesText: {
      color: colors.textSecondary,
      fontSize: 11,
      fontStyle: 'italic',
    },

    noteRow: {
      backgroundColor: colors.surfaceSubtle,
      borderRadius: 9,
      padding: 10,
      marginBottom: 7,
    },

    noteText: {
      color: colors.text,
      fontSize: 12,
      lineHeight: 18,
    },

    noteActions: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      gap: 16,
      marginTop: 8,
    },

    noteEdit: {
      color: colors.primary,
      fontSize: 11,
      fontWeight: '700',
    },

    noteDelete: {
      color: colors.danger,
      fontSize: 11,
      fontWeight: '700',
    },

    noteEditor: {
      marginTop: 4,
    },

    noteInput: {
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.surfaceBlue,
      borderRadius: 9,
      color: colors.text,
      minHeight: 65,
      padding: 11,
      fontSize: 12,
      textAlignVertical: 'top',
    },

    noteEditorActions: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      alignItems: 'center',
      gap: 15,
      marginTop: 9,
    },

    noteCancel: {
      color: colors.textSecondary,
      fontSize: 12,
      fontWeight: '600',
    },

    noteSaveButton: {
      backgroundColor: colors.primary,
      borderRadius: 8,
      minWidth: 95,
      paddingHorizontal: 14,
      paddingVertical: 9,
      alignItems: 'center',
    },

    noteSaveText: {
      color: '#FFFFFF',
      fontSize: 11,
      fontWeight: '800',
    },

    addNoteButton: {
      backgroundColor: colors.surfaceSubtle,
      borderRadius: 9,
      paddingVertical: 11,
      alignItems: 'center',
    },

    addNoteText: {
      color: colors.primary,
      fontSize: 11,
      fontWeight: '800',
    },

    emptyCard: {
      backgroundColor: colors.surface,
      borderRadius: 14,
      padding: 24,
      alignItems: 'center',
      marginBottom: 16,
    },
    emptyTitle: { color: colors.text, fontSize: 16, fontWeight: '800' },
    emptyText: { color: colors.textSecondary, fontSize: 12, marginTop: 6, textAlign: 'center' },

    exerciseCard: {
      backgroundColor: colors.surface,
      borderRadius: 14,
      padding: 15,
      marginBottom: 16,
    },
    exerciseHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 15,
    },
    exerciseName: { color: colors.text, fontSize: 17, fontWeight: '800' },
    exerciseInfo: { flex: 1, marginLeft: 12 },
    exerciseSub: { color: colors.textSecondary, fontSize: 11, marginTop: 5 },
    removeText: {
      color: colors.danger,
      fontSize: 10,
      fontWeight: '800',
      padding: 8,
    },

    // Shared column widths so the header lines up with every set row
    colSet: { flex: 0.6 },
    colPrev: { flex: 1.5, alignItems: 'center', justifyContent: 'center' },
    colInput: { flex: 1 },
    colCheck: { flex: 0.8, alignItems: 'center' },
    deleteSpacer: { width: 24 },

    setHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 8,
      gap: 5,
    },
    column: {
      color: colors.textSecondary,
      textAlign: 'center',
      fontSize: 10,
      fontWeight: '800',
    },
    setRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 6,
      paddingVertical: 4,
      gap: 5,
      borderRadius: 9,
    },
    completedRow: { backgroundColor: DONE_ROW },
    setNumber: { alignItems: 'center', justifyContent: 'center' },
    setNumberText: { color: colors.primary, fontWeight: '800', fontSize: 13 },
    previousText: { color: colors.textSecondary, fontSize: 11 },
    setInput: {
      height: 39,
      backgroundColor: colors.surfaceSubtle,
      borderRadius: 7,
      color: colors.text,
      textAlign: 'center',
      fontSize: 14,
      fontWeight: '700',
      paddingHorizontal: 2,
    },
    completedInput: { opacity: 0.7 },
    checkButton: {
      width: 36,
      height: 34,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: '#555',
      justifyContent: 'center',
      alignItems: 'center',
    },
    checkedButton: {
      backgroundColor: DONE_GREEN,
      borderColor: DONE_GREEN,
    },
    checkText: { color: colors.background, fontWeight: '900', fontSize: 16 },
    deleteSetButton: { width: 24, alignItems: 'center', justifyContent: 'center' },
    deleteSetText: { color: colors.danger, fontSize: 19 },

    addSetButton: {
      backgroundColor: colors.surfaceSubtle,
      borderRadius: 9,
      marginTop: 6,
      paddingVertical: 12,
      alignItems: 'center',
    },
    addSetText: { color: colors.primary, fontSize: 11, fontWeight: '900' },
    addExerciseButton: {
      borderWidth: 1,
      borderColor: colors.primary,
      borderRadius: 11,
      padding: 16,
      alignItems: 'center',
      marginTop: 5,
    },
    addExerciseText: { color: colors.primary, fontSize: 12, fontWeight: '900' },

    readOnlyBadge: {
      backgroundColor: '#173326',
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 20,
    },
    readOnlyText: {
      color: DONE_GREEN,
      fontSize: 9,
      fontWeight: '900',
      letterSpacing: 0.5,
    },
  });