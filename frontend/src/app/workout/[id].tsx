import ExerciseImage from '@/components/ExerciseImage';

import MuscleHeatmap from '@/components/analytics/MuscleHeatmap';

import { colors } from '@/theme/colors';
import { useCallback, useState, useEffect, useRef, useMemo } from 'react';
import {
  Keyboard,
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
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text, TextInput } from '@/components/app-text';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';

import Svg, { Circle, Path, Polyline, Rect } from 'react-native-svg';

import {
  getExerciseNotes,
  getRoutineNotes,
  getWorkoutNotes,
  createWorkoutNote,
  createExerciseNote,
  createRoutineNote,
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
  discardWorkout,
  finishWorkout,
  updateWorkoutExerciseRestTimer,
} from '@/api/workout.api';

import { getExerciseCatalog } from '@/api/exercise.api';
import {
  WorkoutDetailsResponse,
  WorkoutSetResponse,
} from '@/types/workout';
import { ExerciseResponse, ExerciseNote } from '@/types/exercise';

const BRAND_GOLD = '#F8CB46';
const BRAND_ON_GOLD = '#0B0B0D';
const BRAND_GOLD_SOFT = 'rgba(248, 203, 70, 0.14)';
const DONE_GREEN = '#3FC24B';
const DONE_ROW = '#2B4220';
const WARMUP_AMBER = '#FF8A00'; // nudged toward orange so it stays distinct from gold
const FAILURE_RED = '#FF5C5C';
const DROP_BLUE = '#3B9EFF';
const BORDER_SUBTLE = '#1C1F24';
const SURFACE_SHEET = '#161618';
const SURFACE_CONTROL = '#1E2024';

type SetValues = Record<string, { weight: string; reps: string }>;

type WorkoutNoteGroups = {
  exercise: ExerciseNote[];
  routine: ExerciseNote[];
  workout: ExerciseNote[];
};

type NoteKind = 'exercise' | 'routine' | 'workout';

type NoteSheetTarget =
  | {
      isDraft: false;
      workoutExerciseId: string;
      exerciseId: string;
      note: ExerciseNote;
      kind: NoteKind;
    }
  | {
      isDraft: true;
      draftId: string;
      workoutExerciseId: string;
      exerciseId: string;
      kind: NoteKind;
    }
  | null;

type NewNoteDraft = {
  id: string;
  workoutExerciseId: string;
  exerciseId: string;
  kind: NoteKind;
  text: string;
  focusTick: number;
};

const NOTE_KIND_OPTIONS: {
  kind: NoteKind;
  title: string;
  description: string;
}[] = [
  {
    kind: 'exercise',
    title: 'Pinned Exercise Note',
    description: 'Appears every time you log this exercise.\nHidden from workout posts.',
  },
  {
    kind: 'routine',
    title: 'Pinned Routine Note',
    description: 'Appears every time you log this routine.\nHidden from workout posts.',
  },
  {
    kind: 'workout',
    title: 'Workout Note',
    description: 'Appears only in this workout.\nVisible to friends and followers.',
  },
];

function NoteIcon({ color = '#E5EAF2', size = 18 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"
        stroke={color}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <Polyline points="14 3 14 8 19 8" stroke={color} strokeWidth="1.8" strokeLinejoin="round" />
    </Svg>
  );
}

function NotePlusIcon({ color = '#E5EAF2', size = 18 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"
        stroke={color}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <Polyline points="14 3 14 8 19 8" stroke={color} strokeWidth="1.8" strokeLinejoin="round" />
      <Path d="M12 12v5M9.5 14.5h5" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
    </Svg>
  );
}

function PinIcon({ color = '#E5EAF2', size = 18 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M12 17v5" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
      <Path
        d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"
        stroke={color}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function ClipboardIcon({ color = '#E5EAF2', size = 18 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="8" y="2" width="8" height="4" rx="1" stroke={color} strokeWidth="1.8" />
      <Path
        d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"
        stroke={color}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function TrashIcon({ color = FAILURE_RED, size = 18 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M3 6h18" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
      <Path d="M8 6V4h8v2" stroke={color} strokeWidth="1.8" strokeLinejoin="round" />
      <Path
        d="M6 6l1 14h10l1-14"
        stroke={color}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function NoteKindIcon({ kind, size = 18 }: { kind: NoteKind; size?: number }) {
  if (kind === 'exercise') return <PinIcon size={size} />;
  if (kind === 'routine') return <ClipboardIcon size={size} />;
  return <NoteIcon size={size} />;
}

type ExerciseMenuTarget = {
  workoutExerciseId: string;
  exerciseId: string;
  exerciseName: string;
} | null;

type ClockMode = 'TIMER' | 'STOPWATCH';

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
  const weight =
    set.weightKg === null || set.weightKg === undefined
      ? 'BW'
      : `${set.weightKg}kg`;
  return `${weight} × ${set.reps ?? '-'}`;
}

function formatDurationCompact(totalSeconds: number) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${hours}h ${minutes}min`;
  }
  if (minutes > 0) {
    return `${minutes}min ${seconds}s`;
  }
  return `${seconds}s`;
}

function formatRestDurationLabel(seconds: number) {
  if (!seconds || seconds <= 0) return 'OFF';
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins > 0 && secs > 0) return `${mins}min ${secs}s`;
  if (mins > 0) return `${mins}min`;
  return `${secs}s`;
}

function getSetTypeColor(setType: WorkoutSetResponse['setType']) {
  switch (setType) {
    case 'WARM_UP':
      return WARMUP_AMBER;
    case 'FAILURE':
      return FAILURE_RED;
    case 'DROP':
      return DROP_BLUE;
    default:
      return '#E5EAF2';
  }
}

function ClockIcon({ color = '#FFFFFF', size = 20 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="13" r="8" stroke={color} strokeWidth="2" />
      <Polyline
        points="12 9 12 13 15 15"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path d="M9 2h6" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </Svg>
  );
}

function TimerSmallIcon({ color = BRAND_GOLD, size = 14 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="13" r="8" stroke={color} strokeWidth="2.2" />
      <Polyline
        points="12 9 12 13 14.5 14.5"
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </Svg>
  );
}

export default function ActiveWorkoutScreen() {
  const { id: rawId } = useLocalSearchParams<{ id: string }>();
  const id = Array.isArray(rawId) ? rawId[0] : rawId;
  const router = useRouter();

  const insets = useSafeAreaInsets();

  const [notesByExercise, setNotesByExercise] = useState<
    Record<string, WorkoutNoteGroups>
  >({});

  const [now, setNow] = useState(Date.now());

  const [restEndTime, setRestEndTime] = useState<number | null>(null);
  const [restTotalSeconds, setRestTotalSeconds] = useState(0);
  const [restRemaining, setRestRemaining] = useState(0);
  const [restExerciseName, setRestExerciseName] = useState('');

  const [showMuscleDistribution, setShowMuscleDistribution] = useState(false);

  const [restTimerEditor, setRestTimerEditor] = useState<{
    workoutExerciseId: string;
    exerciseName: string;
    seconds: string;
  } | null>(null);

  const [savingRestTimer, setSavingRestTimer] = useState(false);

  const [clockModalVisible, setClockModalVisible] = useState(false);
  const [clockMode, setClockMode] = useState<ClockMode>('TIMER');
  const [selectedMinutes, setSelectedMinutes] = useState(1);
  const [selectedSeconds, setSelectedSeconds] = useState(30);
  const [clockRunning, setClockRunning] = useState(false);
  const [clockEndTime, setClockEndTime] = useState<number | null>(null);
  const [clockStopwatchStartedAt, setClockStopwatchStartedAt] = useState<number | null>(null);
  const [clockStopwatchElapsed, setClockStopwatchElapsed] = useState(0);

  // ---- Notes state + refs ----
  const [noteEdits, setNoteEdits] = useState<Record<string, string>>({});
  const [draftNotes, setDraftNotes] = useState<NewNoteDraft[]>([]);
  const [noteSheet, setNoteSheet] = useState<NoteSheetTarget>(null);
  const [routineExerciseMap, setRoutineExerciseMap] = useState<Record<string, string>>({});

  const noteEditsRef = useRef<Record<string, string>>({});
  const draftNotesRef = useRef<NewNoteDraft[]>([]);
  const notesRef = useRef<Record<string, WorkoutNoteGroups>>({});
  const routineExerciseMapRef = useRef<Record<string, string>>({});
  const activeSheetDraftIdRef = useRef<string | null>(null);
  const savingDraftIdsRef = useRef<Set<string>>(new Set());
  const saveQueue = useRef<Promise<void>>(Promise.resolve());

  function setNoteEdit(noteId: string, value?: string) {
    if (value === undefined) delete noteEditsRef.current[noteId];
    else noteEditsRef.current[noteId] = value;
    setNoteEdits({ ...noteEditsRef.current });
  }

  function updateDraftNotes(updater: (current: NewNoteDraft[]) => NewNoteDraft[]) {
    const next = updater(draftNotesRef.current);
    draftNotesRef.current = next;
    setDraftNotes(next);
  }

  // Runs saves one after another, so they can never race each other
  function enqueue(task: () => Promise<void>) {
    saveQueue.current = saveQueue.current.then(task).catch(() => {});
    return saveQueue.current;
  }

  function findNote(noteId: string) {
    for (const [workoutExerciseId, groups] of Object.entries(notesRef.current)) {
      for (const kind of ['exercise', 'routine', 'workout'] as NoteKind[]) {
        const note = groups[kind].find((n) => n.id === noteId);
        if (note) return { workoutExerciseId, kind, note };
      }
    }
    return null;
  }

  const [exerciseMenu, setExerciseMenu] = useState<ExerciseMenuTarget>(null);

  const [workout, setWorkout] = useState<WorkoutDetailsResponse | null>(null);
  const [exercises, setExercises] = useState<ExerciseResponse[]>([]);
  const [previous, setPrevious] = useState<Record<string, WorkoutSetResponse[]>>({});
  const [setValues, setSetValues] = useState<SetValues>({});

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const isCompleted = workout?.workout.status === 'COMPLETED';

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

  // Tapping anywhere hides the keyboard -> save whatever is being typed
  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidHide', () => {
      const openingSheetForDraft = activeSheetDraftIdRef.current !== null;
      flushDrafts({ removeEmpty: !openingSheetForDraft });
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

    const remaining = Math.max(0, Math.ceil((restEndTime - now) / 1000));
    setRestRemaining(remaining);

    if (remaining === 0) {
      setRestEndTime(null);
      setRestTotalSeconds(0);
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
      setRestTotalSeconds(0);
      return;
    }

    setRestExerciseName(exerciseName);
    setRestTotalSeconds(seconds);
    setRestRemaining(seconds);
    setRestEndTime(Date.now() + seconds * 1000);
  }

  function adjustRestTimer(seconds: number) {
    if (restEndTime === null) return;

    const newEndTime = Math.max(Date.now(), restEndTime + seconds * 1000);
    const updatedRemaining = Math.max(0, Math.ceil((newEndTime - Date.now()) / 1000));

    setRestEndTime(newEndTime);
    setRestTotalSeconds((prev) => Math.max(prev, updatedRemaining));
    setNow(Date.now());
  }

  function skipRestTimer() {
    setRestEndTime(null);
    setRestRemaining(0);
    setRestTotalSeconds(0);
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

  const timerRadius = 90;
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
      setClockStopwatchElapsed(
        (prev) => prev + Math.floor((Date.now() - clockStopwatchStartedAt) / 1000),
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
      const newEndTime = Math.max(Date.now(), clockEndTime + seconds * 1000);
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
      routineExerciseMapRef.current = {};
      setRoutineExerciseMap({});

      if (data.workout.sourceRoutineId) {
        try {
          const routine = await getRoutineDetails(data.workout.sourceRoutineId);
          routineExerciseByExerciseId = new Map(
            routine.exercises.map((item) => [item.exerciseId, item.id]),
          );
          const mapObj = Object.fromEntries(routineExerciseByExerciseId);
          routineExerciseMapRef.current = mapObj;
          setRoutineExerciseMap(mapObj);
        } catch {
          // Inherited routine notes are optional.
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

      notesRef.current = Object.fromEntries(noteEntries);
      setNotesByExercise(notesRef.current);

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

  useFocusEffect(
    useCallback(() => {
      loadWorkout();
    }, [loadWorkout]),
  );

  async function refreshWorkout() {
    if (!id) return;
    const data = await getWorkoutDetails(id);
    setWorkout(data);
    setSetValues((current) => buildValues(data, current));
  }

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

  function openSetOptions(workoutExerciseId: string, set: WorkoutSetResponse) {
    setSelectedSet({ workoutExerciseId, set });
  }

  async function selectSetType(setType: WorkoutSetResponse['setType']) {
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

  async function handleSaveRestTimer() {
    if (!restTimerEditor) return;

    const seconds = Number(restTimerEditor.seconds);

    if (!Number.isInteger(seconds) || seconds < 0 || seconds > 3600) {
      Alert.alert('Invalid duration', 'Enter a value between 0 and 3600 seconds.');
      return;
    }

    try {
      setSavingRestTimer(true);

      const updated = await updateWorkoutExerciseRestTimer(
        id,
        restTimerEditor.workoutExerciseId,
        seconds,
      );

      setWorkout((current) =>
        current
          ? {
              ...current,
              exercises: current.exercises.map((item) =>
                item.exercise.id === updated.id
                  ? {
                      ...item,
                      exercise: {
                        ...item.exercise,
                        restTimerSeconds: updated.restTimerSeconds,
                      },
                    }
                  : item,
              ),
            }
          : current,
      );

      setRestTimerEditor(null);
    } catch (error: any) {
      Alert.alert(
        'Unable to update rest timer',
        error?.response?.data?.error || 'Please try again.',
      );
    } finally {
      setSavingRestTimer(false);
    }
  }

  // ---------------------------------------------------------------------
  // Notes
  // ---------------------------------------------------------------------

  function showNoteError(title: string, error: any) {
    Alert.alert(title, error?.response?.data?.error ?? 'Please try again.');
  }

  function replaceNotes(
    workoutExerciseId: string,
    kind: NoteKind,
    fn: (list: ExerciseNote[]) => ExerciseNote[],
  ) {
    const current = notesRef.current;
    const existing = current[workoutExerciseId] ?? { exercise: [], routine: [], workout: [] };
    const next = {
      ...current,
      [workoutExerciseId]: { ...existing, [kind]: fn(existing[kind]) },
    };
    notesRef.current = next;
    setNotesByExercise(next);
  }

  async function removeNote(workoutExerciseId: string, kind: NoteKind, noteId: string) {
    try {
      await deleteExerciseNote(noteId);
      replaceNotes(workoutExerciseId, kind, (list) => list.filter((n) => n.id !== noteId));
    } catch (error: any) {
      showNoteError('Could not delete note', error);
    }
  }

  // Saves the open "new note" draft. Takes and clears it synchronously, so it is safe to call twice.
  // If forExerciseId is given, it only saves when the open draft belongs to that exercise
  // (protects against a stale blur from an editor that was already replaced).
  async function createNoteByKind(
    kind: NoteKind,
    workoutExerciseId: string,
    exerciseId: string,
    content: string,
  ): Promise<ExerciseNote> {
    if (kind === 'exercise') {
      return createExerciseNote(exerciseId, content);
    }
    if (kind === 'routine') {
      const routineExerciseId = routineExerciseMapRef.current[exerciseId];
      if (!routineExerciseId) {
        throw new Error('Routine exercise mapping not found.');
      }
      return createRoutineNote(routineExerciseId, content);
    }
    return createWorkoutNote(workoutExerciseId, content);
  }

  // Commits a single draft. Empty drafts are only removed when removeEmpty is true
  // (keyboard dismissed / workout finished), never on blur.
  function commitDraft(draftId: string, { removeEmpty }: { removeEmpty: boolean }) {
    if (savingDraftIdsRef.current.has(draftId)) return Promise.resolve();
    if (activeSheetDraftIdRef.current === draftId) return Promise.resolve();

    const draft = draftNotesRef.current.find((d) => d.id === draftId);
    if (!draft) return Promise.resolve();

    const content = draft.text.trim();
    if (!content) {
      if (removeEmpty) {
        updateDraftNotes((list) => list.filter((d) => d.id !== draftId));
      }
      return Promise.resolve();
    }

    savingDraftIdsRef.current.add(draftId);

    return enqueue(async () => {
      try {
        const latestDraft = draftNotesRef.current.find((d) => d.id === draftId) ?? draft;
        const finalContent = latestDraft.text.trim();
        if (!finalContent) {
          updateDraftNotes((list) => list.filter((d) => d.id !== draftId));
          return;
        }

        const created = await createNoteByKind(
          latestDraft.kind,
          latestDraft.workoutExerciseId,
          latestDraft.exerciseId,
          finalContent,
        );
        replaceNotes(latestDraft.workoutExerciseId, latestDraft.kind, (list) => [
          ...list,
          created,
        ]);
        updateDraftNotes((list) => list.filter((d) => d.id !== draftId));
      } catch (error: any) {
        showNoteError('Could not save note', error);
      } finally {
        savingDraftIdsRef.current.delete(draftId);
      }
    });
  }

  // Saves an edited existing note (deletes it if cleared)
  function commitNoteEdit(noteId: string) {
    const text = noteEditsRef.current[noteId];
    if (text === undefined) return Promise.resolve();
    setNoteEdit(noteId, undefined);

    const found = findNote(noteId);
    if (!found) return Promise.resolve();
    const { workoutExerciseId, kind, note } = found;

    const content = text.trim();
    if (content === note.content) return Promise.resolve();

    if (content) {
      replaceNotes(workoutExerciseId, kind, (list) =>
        list.map((n) => (n.id === noteId ? { ...n, content } : n)),
      );
    }

    return enqueue(async () => {
      if (!content) {
        await removeNote(workoutExerciseId, kind, noteId);
        return;
      }
      try {
        const updated = await updateExerciseNote(noteId, content);
        replaceNotes(workoutExerciseId, kind, (list) =>
          list.map((n) => (n.id === updated.id ? updated : n)),
        );
      } catch (error: any) {
        replaceNotes(workoutExerciseId, kind, (list) =>
          list.map((n) => (n.id === noteId ? note : n)),
        );
        showNoteError('Could not update note', error);
      }
    });
  }

  // Saves everything that is currently being typed
  function flushDrafts({ removeEmpty = true }: { removeEmpty?: boolean } = {}) {
    draftNotesRef.current.forEach((draft) => {
      commitDraft(draft.id, { removeEmpty });
    });
    Object.keys(noteEditsRef.current).forEach((noteId) => {
      commitNoteEdit(noteId);
    });
    return saveQueue.current;
  }

  // Appends a new note editor without closing existing open drafts; autoFocus moves cursor to it
  function openNewNote(workoutExerciseId: string, exerciseId: string) {
    const draftId = `draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    updateDraftNotes((list) => [
      ...list,
      {
        id: draftId,
        workoutExerciseId,
        exerciseId,
        kind: 'workout',
        text: '',
        focusTick: 0,
      },
    ]);
  }

  function openDraftNoteSheet(draft: NewNoteDraft) {
    activeSheetDraftIdRef.current = draft.id;
    Keyboard.dismiss();
    setNoteSheet({
      isDraft: true,
      draftId: draft.id,
      workoutExerciseId: draft.workoutExerciseId,
      exerciseId: draft.exerciseId,
      kind: draft.kind,
    });
  }

  async function openNoteSheet(noteId: string, exerciseId: string) {
    Keyboard.dismiss();
    await flushDrafts({ removeEmpty: true });
    const found = findNote(noteId);
    if (!found) return;
    setNoteSheet({
      isDraft: false,
      workoutExerciseId: found.workoutExerciseId,
      exerciseId,
      note: found.note,
      kind: found.kind,
    });
  }

  function closeNoteSheet() {
    const target = noteSheet;
    activeSheetDraftIdRef.current = null;
    setNoteSheet(null);

    // Return cursor to the draft if the user closed the sheet without deleting it
    if (target?.isDraft) {
      updateDraftNotes((list) =>
        list.map((d) =>
          d.id === target.draftId ? { ...d, focusTick: d.focusTick + 1 } : d,
        ),
      );
    }
  }

  function changeNoteKind(newKind: NoteKind) {
    if (!noteSheet) return;

    const routineExerciseId = routineExerciseMapRef.current[noteSheet.exerciseId];
    if (newKind === 'routine' && !routineExerciseId) return;

    // Draft note: change type locally and return cursor immediately
    if (noteSheet.isDraft) {
      const targetDraftId = noteSheet.draftId;
      activeSheetDraftIdRef.current = null;
      setNoteSheet(null);

      updateDraftNotes((list) =>
        list.map((d) =>
          d.id === targetDraftId
            ? { ...d, kind: newKind, focusTick: d.focusTick + 1 }
            : d,
        ),
      );
      return;
    }

    const { workoutExerciseId, exerciseId, note, kind } = noteSheet;
    if (newKind === kind) {
      setNoteSheet(null);
      return;
    }

    setNoteSheet(null);

    enqueue(async () => {
      const content = findNote(note.id)?.note.content ?? note.content;
      let created: ExerciseNote | null = null;
      try {
        created = await createNoteByKind(newKind, workoutExerciseId, exerciseId, content);
        await deleteExerciseNote(note.id);

        replaceNotes(workoutExerciseId, kind, (list) => list.filter((n) => n.id !== note.id));
        replaceNotes(workoutExerciseId, newKind, (list) => [...list, created!]);
      } catch (error: any) {
        if (created) await deleteExerciseNote(created.id).catch(() => {});
        showNoteError('Could not change note type', error);
      }
    });
  }

  function deleteNoteFromSheet() {
    if (!noteSheet) return;

    if (noteSheet.isDraft) {
      const targetDraftId = noteSheet.draftId;
      activeSheetDraftIdRef.current = null;
      setNoteSheet(null);
      updateDraftNotes((list) => list.filter((d) => d.id !== targetDraftId));
      return;
    }

    const { workoutExerciseId, note, kind } = noteSheet;
    setNoteSheet(null);
    enqueue(() => removeNote(workoutExerciseId, kind, note.id));
  }

  // ---------------------------------------------------------------------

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
            await flushDrafts(); // save any note that is still being typed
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

  function handleDiscardWorkout() {
  if (!workout || workout.workout.status !== 'IN_PROGRESS') return;

  Alert.alert(
    'Discard workout?',
    'This will permanently delete this workout and all its exercises and sets. This action cannot be undone.',
    [
      { text: 'Keep workout', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: async () => {
          try {
            setBusy(true);
            await discardWorkout(id);
            router.replace('/(tabs)');
          } catch (error: any) {
            Alert.alert(
              'Unable to discard workout',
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

   const exerciseById = useMemo(
    () => new Map(exercises.map((exercise) => [exercise.id, exercise])),
    [exercises],
  );

  const workoutMuscles = useMemo(() => {
    if (!workout) return [];

    const muscleMap = new Map<
      string,
      { primarySets: number; secondarySets: number }
    >();

    workout.exercises.forEach((item) => {
      const completedCount = item.sets.filter((set) => set.completed).length;
      if (completedCount === 0) return;

      const exercise = exerciseById.get(item.exercise.exerciseId);
      if (!exercise) return;

      exercise.primaryMuscles?.forEach((muscle) => {
        const current = muscleMap.get(muscle) ?? {
          primarySets: 0,
          secondarySets: 0,
        };
        current.primarySets += completedCount;
        muscleMap.set(muscle, current);
      });

      exercise.secondaryMuscles?.forEach((muscle) => {
        const current = muscleMap.get(muscle) ?? {
          primarySets: 0,
          secondarySets: 0,
        };
        current.secondarySets += completedCount;
        muscleMap.set(muscle, current);
      });
    });

    return Array.from(muscleMap.entries()).map(([muscle, values]) => ({
      muscle,
      primarySets: values.primarySets,
      secondarySets: values.secondarySets,
      effectiveSets: values.primarySets + 0.5 * values.secondarySets,
    }));
  }, [workout, exerciseById]);

  if (loading || !workout) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={BRAND_GOLD} />
      </View>
    );
  }

  const allSets = workout.exercises.flatMap((item) => item.sets);
  const completedSets = allSets.filter((set) => set.completed);
  const totalVolume = completedSets.reduce(
    (sum, set) => sum + (set.weightKg ?? 0) * (set.reps ?? 0),
    0,
  );

  const restProgress =
    restTotalSeconds > 0
      ? Math.min(1, Math.max(0, restRemaining / restTotalSeconds))
      : 0;

  return (
    <KeyboardAvoidingView
      style={[styles.screen, { paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >

      <StatusBar barStyle="light-content" />
      {/* Hevy Sticky Top Bar */}
      <View style={styles.topBar}>
        <Pressable
          style={styles.topLeft}
          onPress={() => router.back()}
          hitSlop={10}
        >
          <Text style={styles.backChevron}>⌄</Text>
          <Text style={styles.topTitle}>
            {isCompleted ? 'Workout Details' : 'Log Workout'}
          </Text>
        </Pressable>

        <View style={styles.topRight}>
          {!isCompleted && (
            <Pressable
              style={[
                styles.clockIconButton,
                clockRunning && styles.clockIconButtonActive,
              ]}
              onPress={openClockModal}
              hitSlop={8}
            >
              <ClockIcon color={clockRunning ? BRAND_GOLD : '#D5DCE6'} size={28} />
              {clockRunning && <View style={styles.clockRunningDot} />}
            </Pressable>
          )}

          {!isCompleted ? (
            <Pressable
              style={styles.finishButton}
              onPress={handleFinishWorkout}
              disabled={busy}
            >
              <Text style={styles.finishText}>Finish</Text>
            </Pressable>
          ) : (
            <View style={styles.readOnlyBadge}>
              <Text style={styles.readOnlyText}>Completed</Text>
            </View>
          )}
        </View>
      </View>

      {/* Hevy Sticky Stats Strip */}
      <View style={styles.statsBar}>
        <View style={styles.statItem}>
          <Text style={styles.statLabel}>Duration</Text>
          <Text style={[styles.statValue, styles.statValueBlue]}>
            {formatDurationCompact(elapsedSeconds)}
          </Text>
        </View>

        <View style={styles.statItem}>
          <Text style={styles.statLabel}>Volume</Text>
          <Text style={styles.statValue}>
            {totalVolume.toLocaleString(undefined, { maximumFractionDigits: 0 })} kg
          </Text>
        </View>

        <View style={styles.statItem}>
          <Text style={styles.statLabel}>Sets</Text>
          <Text style={styles.statValue}>{completedSets.length}</Text>
        </View>
        <Pressable
          style={styles.muscleHeatmapButton}
          onPress={() => setShowMuscleDistribution(true)}
          hitSlop={8}
        >
          <View pointerEvents="none" style={{ width: 52, height: 44 }}>
  <MuscleHeatmap muscles={workoutMuscles} gender="male" compact />
</View>
        </Pressable>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: (restEndTime !== null ? 120 : 48) + insets.bottom },
        ]}
        keyboardShouldPersistTaps="handled"
        onScrollBeginDrag={Keyboard.dismiss}
      >
        {workout.exercises.length === 0 && (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Get started</Text>
            <Text style={styles.emptyText}>
              Add an exercise to start logging your workout.
            </Text>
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

          const allNotes = [
            ...noteGroups.exercise.map((note) => ({ note, kind: 'exercise' as const })),
            ...noteGroups.routine.map((note) => ({ note, kind: 'routine' as const })),
            ...noteGroups.workout.map((note) => ({ note, kind: 'workout' as const })),
          ];

          return (
            <View key={exercise.id} style={styles.exerciseBlock}>
              {/* Exercise Header */}
              <View style={styles.exerciseHeader}>
                <View style={styles.exerciseThumbWrap}>
                  <ExerciseImage
                    repdbId={exerciseById.get(exercise.exerciseId)?.repdbId}
                    size={42}
                  />
                </View>

                <Pressable
                  style={styles.exerciseTitleWrap}
                  onPress={() =>
                    router.push({
                      pathname: '/exercise/[id]',
                      params: { id: exercise.exerciseId },
                    })
                  }
                  hitSlop={6}
                >
                  <Text style={styles.exerciseName} numberOfLines={2}>
                    {exercise.exerciseName}
                  </Text>
                </Pressable>

                <Pressable
                  style={styles.moreButton}
                  onPress={() =>
                    setExerciseMenu({
                      workoutExerciseId: exercise.id,
                      exerciseId: exercise.exerciseId,
                      exerciseName: exercise.exerciseName,
                    })
                  }
                  hitSlop={10}
                >
                  <Text style={styles.moreDots}>⋮</Text>
                </Pressable>
              </View>

              {/* Rest + Note pills */}
              <View style={styles.pillRow}>
                <Pressable
                  style={styles.pill}
                  disabled={isCompleted}
                  onPress={() =>
                    setRestTimerEditor({
                      workoutExerciseId: exercise.id,
                      exerciseName: exercise.exerciseName,
                      seconds: String(exercise.restTimerSeconds),
                    })
                  }
                >
                  <TimerSmallIcon color="#D5DCE6" size={15} />
                  <Text style={styles.pillText}>
                    Rest: {formatRestDurationLabel(exercise.restTimerSeconds)}
                  </Text>
                </Pressable>

                {!isCompleted && (
                  <Pressable
                    style={styles.pill}
                    onPress={() => openNewNote(exercise.id, exercise.exerciseId)}
                  >
                    <NotePlusIcon color="#D5DCE6" size={15} />
                    <Text style={styles.pillText}>Note</Text>
                  </Pressable>
                )}
              </View>

              {/* Inline notes */}
              {allNotes.map(({ note, kind }) => (
                <View key={note.id} style={styles.noteLine}>
                  <Pressable
                    hitSlop={8}
                    disabled={isCompleted}
                    onPress={() => openNoteSheet(note.id, exercise.exerciseId)}
                  >
                    <NoteKindIcon kind={kind} />
                  </Pressable>

                  <TextInput
                    style={styles.noteLineInput}
                    value={noteEdits[note.id] ?? note.content}
                    editable={!isCompleted}
                    multiline
                    maxLength={1000}
                    onChangeText={(value) => setNoteEdit(note.id, value)}
                    onBlur={() => commitNoteEdit(note.id)}
                  />
                </View>
              ))}

              {/* Open new note drafts */}
              {draftNotes
                .filter((draft) => draft.workoutExerciseId === exercise.id)
                .map((draft) => (
                  <View key={draft.id} style={styles.noteLine}>
                    <Pressable
                      hitSlop={8}
                      disabled={isCompleted}
                      onPress={() => openDraftNoteSheet(draft)}
                    >
                      <NoteKindIcon kind={draft.kind} />
                    </Pressable>

                    <TextInput
                      key={`${draft.id}-${draft.focusTick}`}
                      style={styles.noteLineInput}
                      value={draft.text}
                      autoFocus
                      multiline
                      maxLength={1000}
                      placeholder="Add a note..."
                      placeholderTextColor="#5C6675"
                      onChangeText={(value) =>
                        updateDraftNotes((list) =>
                          list.map((d) =>
                            d.id === draft.id ? { ...d, text: value } : d,
                          ),
                        )
                      }
                      onBlur={() => commitDraft(draft.id, { removeEmpty: false })}
                    />
                  </View>
                ))}

              {/* Set Table Header */}
              <View style={styles.setHeader}>
                <Text style={[styles.column, styles.colSet]}>SET</Text>
                <Text style={[styles.column, styles.colPrev]}>PREVIOUS</Text>
                <Text style={[styles.column, styles.colInput]}>KG</Text>
                <Text style={[styles.column, styles.colInput]}>REPS</Text>
                <Text style={[styles.column, styles.colCheck]}>✓</Text>
              </View>

              {/* Set Rows */}
              {item.sets.map((set, index) => {
                const values = setValues[set.id] ?? { weight: '', reps: '' };
                const previousSet = previousSets[index];
                const locked = isCompleted || set.completed;
                const normalIndex = item.sets
                  .slice(0, index + 1)
                  .filter((s) => s.setType === 'NORMAL').length;

                const setBadgeLabel =
                  set.setType === 'WARM_UP'
                    ? 'W'
                    : set.setType === 'FAILURE'
                      ? 'F'
                      : set.setType === 'DROP'
                        ? 'D'
                        : String(normalIndex);

                return (
                  <View
                    key={set.id}
                    style={[
                      styles.setRow,
                      index % 2 === 1 && !set.completed && styles.setRowAlt,
                      set.completed && styles.completedRow,
                    ]}
                  >
                    <Pressable
                      style={[styles.colSet, styles.setNumber]}
                      onPress={() => openSetOptions(exercise.id, set)}
                      disabled={isCompleted || busy}
                    >
                      <Text
                        style={[
                          styles.setNumberText,
                          { color: getSetTypeColor(set.setType) },
                        ]}
                      >
                        {setBadgeLabel}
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
                      style={[
                        styles.setInput,
                        styles.colInput,
                        set.completed && styles.completedInput,
                      ]}
                      value={values.weight}
                      onChangeText={(value) => setInput(set.id, 'weight', value)}
                      keyboardType="decimal-pad"
                      placeholder={previousSet?.weightKg?.toString() ?? '0'}
                      placeholderTextColor="#5C6675"
                      editable={!locked}
                      selectTextOnFocus
                    />

                    <TextInput
                      style={[
                        styles.setInput,
                        styles.colInput,
                        set.completed && styles.completedInput,
                      ]}
                      value={values.reps}
                      onChangeText={(value) => setInput(set.id, 'reps', value)}
                      keyboardType="number-pad"
                      placeholder={previousSet?.reps?.toString() ?? '0'}
                      placeholderTextColor="#5C6675"
                      editable={!locked}
                      selectTextOnFocus
                    />

                    <View style={styles.colCheck}>
                      <Pressable
                        style={[
                          styles.checkButton,
                          set.completed && styles.checkedButton,
                        ]}
                        disabled={isCompleted || busy}
                        onPress={() => handleToggleSet(exercise.id, set, previousSet)}
                      >
                        <Text
                          style={[
                            styles.checkText,
                            set.completed && styles.checkedText,
                          ]}
                        >
                          ✓
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })}

              {!isCompleted && (
                <View style={styles.addSetContainer}>
                  <Pressable
                    style={styles.addSetButton}
                    onPress={() => handleAddSet(exercise.id)}
                    disabled={busy}
                  >
                    <Text style={styles.addSetText}>+ Add Set</Text>
                  </Pressable>
                </View>
              )}
            </View>
          );
        })}

        {!isCompleted && (
          <View style={styles.bottomActions}>
            <Pressable
              style={styles.addExerciseButton}
              onPress={() =>
                router.push({
                  pathname: '/exercises',
                  params: { mode: 'workout', workoutId: id },
                })
              }
            >
              <Text style={styles.addExerciseText}>+ Add Exercise</Text>
            </Pressable>
          </View>
        )}

        {!isCompleted && (
  <Pressable
    style={styles.discardWorkoutButton}
    onPress={handleDiscardWorkout}
    disabled={busy}
  >
    <Text style={styles.discardWorkoutText}>Discard Workout</Text>
  </Pressable>
)}
      </ScrollView>

      {/* Hevy Docked Floating Rest Timer Bar */}
      {restEndTime !== null && (
  <View style={[styles.restDock, { paddingBottom: Math.max(10, insets.bottom) }]}>
    <View style={styles.restProgressTrack}>
      <View style={[styles.restProgressFill, { width: `${restProgress * 100}%` }]} />
    </View>

    <View style={styles.restDockContent}>
      <Pressable style={styles.restAdjustPill} onPress={() => adjustRestTimer(-15)}>
        <Text style={styles.restAdjustText}>-15</Text>
      </Pressable>

      <View style={styles.restCenter}>
        <Text style={styles.restCountdown}>{formatTime(restRemaining)}</Text>
      </View>

      <Pressable style={styles.restAdjustPill} onPress={() => adjustRestTimer(15)}>
        <Text style={styles.restAdjustText}>+15</Text>
      </Pressable>

      <Pressable style={styles.restSkipButton} onPress={skipRestTimer}>
        <Text style={styles.restSkipText}>Skip</Text>
      </Pressable>
    </View>
  </View>
)}

      {/* Exercise Options Bottom Sheet (⋮) */}
      <Modal
        visible={exerciseMenu !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setExerciseMenu(null)}
      >
        <Pressable
          style={styles.sheetOverlay}
          onPress={() => setExerciseMenu(null)}
        >
          <Pressable
            style={[styles.sheetContainer, { paddingBottom: Math.max(28, insets.bottom + 16) }]}
            onPress={(event) => event.stopPropagation()}
          >
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle} numberOfLines={1}>
              {exerciseMenu?.exerciseName}
            </Text>

            <Pressable
              style={styles.sheetActionRow}
              onPress={() => {
                if (!exerciseMenu) return;
                const targetId = exerciseMenu.exerciseId;
                setExerciseMenu(null);
                router.push({
                  pathname: '/exercise/[id]',
                  params: { id: targetId },
                });
              }}
            >
              <Text style={styles.sheetActionText}>View Exercise Details</Text>
            </Pressable>

            {!isCompleted && (
              <Pressable
                style={styles.sheetActionRow}
                onPress={() => {
                  if (!exerciseMenu) return;
                  const targetWorkoutExId = exerciseMenu.workoutExerciseId;
                  setExerciseMenu(null);
                  handleDeleteExercise(targetWorkoutExId);
                }}
              >
                <Text style={[styles.sheetActionText, styles.sheetDangerText]}>
                  Remove Exercise
                </Text>
              </Pressable>
            )}

            <Pressable
              style={styles.sheetCancelButton}
              onPress={() => setExerciseMenu(null)}
            >
              <Text style={styles.sheetCancelText}>Cancel</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Set Options Bottom Sheet */}
      <Modal
        visible={selectedSet !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedSet(null)}
      >
        <Pressable
          style={styles.sheetOverlay}
          onPress={() => setSelectedSet(null)}
        >
          <Pressable
            style={styles.sheetContainer}
            onPress={(event) => event.stopPropagation()}
          >
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Select Set Type</Text>

            {([
              {
                type: 'WARM_UP',
                label: 'W',
                title: 'Warm Up Set',
                color: WARMUP_AMBER,
              },
              {
                type: 'NORMAL',
                label: '1',
                title: 'Normal Set',
                color: '#E5EAF2',
              },
              {
                type: 'FAILURE',
                label: 'F',
                title: 'Failure Set',
                color: FAILURE_RED,
              },
              {
                type: 'DROP',
                label: 'D',
                title: 'Drop Set',
                color: DROP_BLUE,
              },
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
                <Text style={[styles.setOptionLabel, { color: option.color }]}>
                  {option.label}
                </Text>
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
          </Pressable>
        </Pressable>
      </Modal>

      {/* Rest Timer Editor Sheet */}
      <Modal
        visible={restTimerEditor !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setRestTimerEditor(null)}
      >
        <Pressable
          style={styles.sheetOverlay}
          onPress={() => setRestTimerEditor(null)}
        >
          <Pressable
            style={styles.sheetContainer}
            onPress={(event) => event.stopPropagation()}
          >
            <View style={styles.sheetHandle} />

            <Text style={styles.sheetTitle}>Rest Timer</Text>
            <Text style={styles.restEditorSubtitle}>
              {restTimerEditor?.exerciseName}
            </Text>

            <TextInput
              value={restTimerEditor?.seconds ?? ''}
              onChangeText={(value) =>
                setRestTimerEditor((current) =>
                  current ? { ...current, seconds: value } : current,
                )
              }
              keyboardType="number-pad"
              placeholder="Seconds"
              placeholderTextColor="#687386"
              style={styles.restTimerInput}
              selectTextOnFocus
            />

            <Text style={styles.restEditorHint}>
              Enter seconds (0–3600). Set 0 to turn off.
            </Text>

            <Pressable
              style={styles.noteSaveButton}
              disabled={savingRestTimer}
              onPress={handleSaveRestTimer}
            >
              {savingRestTimer ? (
                <ActivityIndicator color={BRAND_ON_GOLD} size="small" />
              ) : (
                <Text style={styles.noteSaveText}>Save Rest Timer</Text>
              )}
            </Pressable>

            <Pressable
              style={styles.sheetCancelButton}
              onPress={() => setRestTimerEditor(null)}
            >
              <Text style={styles.sheetCancelText}>Cancel</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Notes type sheet */}
      {/* Notes type sheet */}
      <Modal
        visible={noteSheet !== null}
        transparent
        animationType="slide"
        onRequestClose={closeNoteSheet}
      >
        <Pressable style={styles.sheetOverlay} onPress={closeNoteSheet}>
          <Pressable
            style={[styles.sheetContainer, { paddingBottom: Math.max(28, insets.bottom + 16) }]}
            onPress={(event) => event.stopPropagation()}
          >
            <View style={styles.sheetHandle} />
            <Text style={styles.notesTypeTitle}>Notes type</Text>

            <View style={styles.notesTypeCard}>
              {NOTE_KIND_OPTIONS.map((option, index) => {
                const disabled =
                  option.kind === 'routine' &&
                  !(noteSheet && routineExerciseMap[noteSheet.exerciseId]);
                const selected = noteSheet?.kind === option.kind;

                return (
                  <Pressable
                    key={option.kind}
                    style={[
                      styles.notesTypeRow,
                      index > 0 && styles.notesTypeRowDivider,
                      disabled && { opacity: 0.35 },
                    ]}
                    disabled={disabled}
                    onPress={() => changeNoteKind(option.kind)}
                  >
                    <View style={styles.notesTypeIcon}>
                      <NoteKindIcon kind={option.kind} size={22} />
                    </View>

                    <View style={{ flex: 1 }}>
                      <Text style={styles.notesTypeRowTitle}>{option.title}</Text>
                      <Text style={styles.notesTypeRowDesc}>{option.description}</Text>
                    </View>

                    {selected && <Text style={styles.optionCheck}>✓</Text>}
                  </Pressable>
                );
              })}
            </View>

            <Pressable style={styles.deleteNoteRow} onPress={deleteNoteFromSheet}>
              <TrashIcon />
              <Text style={styles.deleteNoteText}>Delete Note</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Clock Bottom Sheet (Timer & Stopwatch) */}
      <Modal
        visible={clockModalVisible}
        transparent
        animationType="slide"
        onRequestClose={closeClockModal}
      >
        <View style={styles.sheetOverlay}>
          <View style={styles.clockModal}>
            <View style={styles.sheetHandle} />
            <View style={styles.clockHeader}>
              <Text style={styles.clockTitle}>Clock</Text>
              <Pressable onPress={closeClockModal} hitSlop={10}>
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
                    {mode === 'TIMER' ? 'Timer' : 'Stopwatch'}
                  </Text>
                </Pressable>
              ))}
            </View>

            {clockMode === 'TIMER' && (
              <View style={styles.timerRingContainer}>
                <Svg width={216} height={216} viewBox="0 0 216 216">
                  <Circle
                    cx="108"
                    cy="108"
                    r={timerRadius}
                    stroke={BRAND_GOLD}
                    strokeWidth="6"
                    fill="none"
                  />
                  <Circle
                    cx="108"
                    cy="108"
                    r={timerRadius}
                    stroke={BRAND_GOLD}
                    strokeWidth="6"
                    fill="none"
                    strokeDasharray={`${timerCircumference}`}
                    strokeDashoffset={timerCircumference * (1 - timerProgress)}
                    strokeLinecap="round"
                    rotation="-90"
                    origin="108, 108"
                  />
                </Svg>

                <View style={styles.timerRingContent}>
                  <Text style={styles.durationValue}>
                    {formatTime(clockTimerRemaining)}
                  </Text>
                </View>

                <View style={styles.timerAdjustControls}>
                  <Pressable
                    style={styles.clockAdjustPill}
                    onPress={() => adjustClockTimer(-15)}
                  >
                    <Text style={styles.durationAdjust}>-15s</Text>
                  </Pressable>

                  <Pressable
                    style={styles.clockAdjustPill}
                    onPress={() => adjustClockTimer(15)}
                  >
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
                  style={[
                    styles.clockStartButton,
                    clockRunning && styles.clockCancelButton,
                  ]}
                  onPress={clockRunning ? cancelClockTimer : startClock}
                >
                  {/* In TIMER mode */}
<Text style={[styles.clockStartText, clockRunning && styles.clockCancelText]}>
  {clockRunning ? 'Cancel' : 'Start'}
</Text>
                </Pressable>
              ) : (
                <>
                  {!clockRunning && clockStopwatchElapsed > 0 && (
                    <Pressable
                      style={styles.clockSecondaryButton}
                      onPress={resetClock}
                    >
                      <Text style={styles.clockSecondaryText}>Reset</Text>
                    </Pressable>
                  )}

                  <Pressable
                    style={[
                      styles.clockStartButton,
                      clockRunning && styles.clockCancelButton,
                    ]}
                    onPress={clockRunning ? stopClockStopwatch : startClock}
                  >
                    <Text style={[styles.clockStartText, clockRunning && styles.clockCancelText]}>
  {clockRunning ? 'Stop' : 'Start'}
</Text>
                  </Pressable>
                </>
              )}
            </View>
          </View>
        </View>
      </Modal>
      <Modal
  visible={showMuscleDistribution}
  transparent
  animationType="slide"
  onRequestClose={() => setShowMuscleDistribution(false)}
>
  <Pressable
    style={styles.sheetOverlay}
    onPress={() => setShowMuscleDistribution(false)}
  >
    <Pressable
      style={styles.muscleSheet}
      onPress={(event) => event.stopPropagation()}
    >
      <View style={styles.sheetHandle} />

      <View style={styles.muscleSheetHeader}>
        <Text style={styles.muscleSheetTitle}>
          Muscle Distribution
        </Text>

        <Pressable onPress={() => setShowMuscleDistribution(false)}>
          <Text style={styles.muscleSheetClose}>✕</Text>
        </Pressable>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.muscleSheetContent}
      >
        <MuscleHeatmap
          muscles={workoutMuscles}
          gender="male"
        />
      </ScrollView>
    </Pressable>
  </Pressable>
</Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  loading: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // Sticky Top Bar
  topBar: {
    minHeight: 56,
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: BORDER_SUBTLE,
    backgroundColor: '#121212',
  },
  topLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginRight: 12,
  },
  backChevron: {
    color: colors.text,
    fontSize: 22,
    lineHeight: 24,
    marginTop: -4,
  },
  topTitle: { color: colors.text, fontSize: 17, fontWeight: '400' },
  topRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  clockIconButton: {
  width: 36,
  height: 36,
  borderRadius: 9,
  backgroundColor: 'transparent', // removes the dark square behind the clock
  alignItems: 'center',
  justifyContent: 'center',
},
  clockIconButtonActive: {
    borderWidth: 1,
    borderColor: BRAND_GOLD,
    backgroundColor: BRAND_GOLD_SOFT,
  },
  clockRunningDot: {
    position: 'absolute',
    top: 5,
    right: 5,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: BRAND_GOLD,
  },
  finishButton: {
    backgroundColor: BRAND_GOLD,
    height: 36,
    paddingHorizontal: 16,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
  },
  finishText: {
    color: BRAND_ON_GOLD,
    fontSize: 15,
    fontWeight: '600',
  },
  readOnlyBadge: {
    backgroundColor: 'rgba(52, 199, 89, 0.16)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  readOnlyText: {
    color: DONE_GREEN,
    fontSize: 12,
    fontWeight: '700',
  },

  // Sticky 3-Column Metrics Strip

  statLabel:  { color: colors.textSecondary, fontSize: 12, fontWeight: '400', marginBottom: 2 },
statValue: { color: colors.text, fontSize: 16, fontWeight: '400', fontVariant: ['tabular-nums'] },

  statValueBlue: {
    color: BRAND_GOLD,
  },

  scroll: {
    flex: 1,
  },
  content: {
    paddingTop: 12,
    paddingBottom: 48,
  },
  contentWithRestBar: {
    paddingBottom: 120,
  },

  emptyCard: {
    marginHorizontal: 16,
    marginTop: 20,
    marginBottom: 16,
    paddingVertical: 32,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  emptyTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
  },
  emptyText: {
    color: colors.textSecondary,
    fontSize: 14,
    marginTop: 6,
    textAlign: 'center',
  },

  // Full-Bleed Hevy Exercise Section
  exerciseBlock: {
    marginBottom: 26,
  },
  exerciseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  exerciseThumbWrap: {
    width: 42,
    height: 42,
    borderRadius: 21,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  exerciseTitleWrap: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
  },
  exerciseName: { color: BRAND_GOLD, fontSize: 17, fontWeight: '500' },
  moreButton: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  moreDots: {
    color: colors.textSecondary,
    fontSize: 20,
    fontWeight: '700',
  },

  // Pills
  pillRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  pill: {
  flexDirection: 'row',
  alignItems: 'center',
  gap: 6,
  backgroundColor: SURFACE_CONTROL,
  borderRadius: 8,
  paddingHorizontal: 12,
  paddingVertical: 9,
},
  pillText: { color: '#FFFFFF', fontSize: 15, fontWeight: '400' },

  // Inline note rows
  noteLine: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  noteLineInput: {
    flex: 1,
    color: colors.text,
    fontSize: 15,
    lineHeight: 20,
    padding: 0,
    margin: 0,
    textAlignVertical: 'top',
  },

  // Notes type sheet
  notesTypeTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '500',
    textAlign: 'center',
    paddingBottom: 14,
    marginBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: BORDER_SUBTLE,
  },
  notesTypeCard: {
    backgroundColor: SURFACE_CONTROL,
    borderRadius: 14,
    overflow: 'hidden',
  },
  notesTypeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 14,
    gap: 12,
  },
  notesTypeRowDivider: {
    borderTopWidth: 1,
    borderTopColor: BORDER_SUBTLE,
  },
  notesTypeIcon: {
    width: 28,
    alignItems: 'center',
  },
  notesTypeRowTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 2,
  },
  notesTypeRowDesc: {
    color: colors.textSecondary,
    fontSize: 12,
    lineHeight: 16,
  },
  deleteNoteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 12,
    backgroundColor: SURFACE_CONTROL,
    borderRadius: 14,
    paddingVertical: 16,
    paddingHorizontal: 18,
  },
  deleteNoteText: {
    color: FAILURE_RED,
    fontSize: 15,
    fontWeight: '500',
  },

  // Rest timer editor
  restEditorSubtitle: {
    color: '#9BA5B4',
    fontSize: 14,
    marginTop: 8,
    marginBottom: 16,
  },
  restTimerInput: {
    backgroundColor: SURFACE_CONTROL,
    borderRadius: 10,
    padding: 14,
    color: '#FFFFFF',
    fontSize: 18,
    marginBottom: 8,
  },
  restEditorHint: {
    color: '#8D98A8',
    fontSize: 12,
    marginBottom: 20,
  },
  noteSaveButton: {
    backgroundColor: BRAND_GOLD,
    borderRadius: 8,
    minWidth: 76,
    paddingHorizontal: 14,
    paddingVertical: 8,
    alignItems: 'center',
  },
  noteSaveText: {
    color: BRAND_ON_GOLD,
    fontSize: 12,
    fontWeight: '700',
  },

  // Set Table
  colSet: { flex: 0.55 },
  colPrev: { flex: 1.55, alignItems: 'center', justifyContent: 'center' },
  colInput: { flex: 0.95 },
  colCheck: { flex: 0.65, alignItems: 'center', justifyContent: 'center' },

  setHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingBottom: 6,
    gap: 6,
  },
  column:       { color: colors.textSecondary, textAlign: 'center', fontSize: 12, fontWeight: '500', letterSpacing: 0.3 },
  setRow: {
  flexDirection: 'row',
  alignItems: 'center',
  paddingHorizontal: 14,
  paddingVertical: 5,
  gap: 6,
},
  setRowAlt: { backgroundColor: 'transparent' },
  completedRow: { backgroundColor: DONE_ROW },
  setNumber: { alignItems: 'center', justifyContent: 'center', height: 38 },
  setNumberText:{ fontWeight: '600', fontSize: 15 },
  previousText: { color: colors.textSecondary, fontSize: 14, fontWeight: '400', fontVariant: ['tabular-nums'] },
  setInput: {
  height: 38,
  backgroundColor: '#0A0A0A',
  borderWidth: 1,
  borderColor: '#2C2C2E',
  borderRadius: 7,
  color: colors.text,
  textAlign: 'center',
  textAlignVertical: 'center',
  includeFontPadding: false,
  fontSize: 15,
  fontWeight: '400',
  fontVariant: ['tabular-nums'],
  paddingVertical: 0,
  paddingHorizontal: 4,
},

clockCancelText: {
    color: '#FFFFFF',
  },
  completedInput: {
  backgroundColor: 'transparent',
  borderColor: 'transparent',
  color: colors.text,
},
  checkButton: {
  width: 32,
  height: 32,
  borderRadius: 7,
  backgroundColor: '#0A0A0A',
  borderWidth: 1,
  borderColor: '#2C2C2E',
  justifyContent: 'center',
  alignItems: 'center',
},
  checkedButton: {
  backgroundColor: DONE_GREEN,
  borderColor: DONE_GREEN,
},
  checkText: { color: '#8E8E93', fontWeight: '500', fontSize: 15 },
  checkedText: {
    color: '#FFFFFF',
  },

  addSetContainer: {
    paddingHorizontal: 16,
    marginTop: 10,
  },
  addSetButton: {
  backgroundColor: SURFACE_CONTROL,
  borderRadius: 8,
  paddingVertical: 12,
  alignItems: 'center',
},
  addSetText:   { color: colors.text, fontSize: 15, fontWeight: '500' },

  bottomActions: {
    paddingHorizontal: 16,
    marginTop: 4,
  },
  addExerciseButton: {
    backgroundColor: BRAND_GOLD,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
  },
  addExerciseText: { color: BRAND_ON_GOLD, fontSize: 16, fontWeight: '500' },

  // Floating Bottom Rest Timer Dock
  restDock: {
  position: 'absolute',
  left: 0,
  right: 0,
  bottom: 0,
  backgroundColor: '#161616',
  borderTopWidth: 1,
  borderTopColor: BORDER_SUBTLE,
},
restProgressTrack: { height: 2.5, backgroundColor: '#2A2A2C', width: '100%' },
restProgressFill: { height: 2.5, backgroundColor: BRAND_GOLD },
restDockContent: {
  flexDirection: 'row',
  alignItems: 'center',
  paddingHorizontal: 14,
  paddingTop: 12,
  paddingBottom: 6,
  gap: 10,
},
restAdjustPill: {
  backgroundColor: '#262628',
  paddingHorizontal: 16,
  paddingVertical: 10,
  borderRadius: 8,
},
restAdjustText: { color: '#FFFFFF', fontSize: 14, fontWeight: '400' },
restCountdown: {
  color: '#FFFFFF',
  fontSize: 22,
  fontWeight: '400',
  fontVariant: ['tabular-nums'],
},
restSkipButton: {
  backgroundColor: BRAND_GOLD,
  paddingHorizontal: 18,
  paddingVertical: 10,
  borderRadius: 8,
},
restSkipText: { color: BRAND_ON_GOLD, fontSize: 14, fontWeight: '400' },

  // Shared Bottom Sheet Styles
  sheetOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.68)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    backgroundColor: SURFACE_SHEET,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 32,
  },
  sheetHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#3A4352',
    alignSelf: 'center',
    marginBottom: 16,
  },
  sheetTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 14,
  },
  sheetActionRow: {
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: BORDER_SUBTLE,
  },
  sheetActionText: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  sheetDangerText: {
    color: FAILURE_RED,
  },
  sheetCancelButton: {
    marginTop: 14,
    backgroundColor: SURFACE_CONTROL,
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: 'center',
  },
  sheetCancelText: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },

  // Set Options Sheet
  setOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: SURFACE_CONTROL,
    marginBottom: 8,
  },
  selectedSetOption: {
    borderWidth: 1,
    borderColor: BRAND_GOLD,
    backgroundColor: BRAND_GOLD_SOFT,
  },
  setOptionLabel: {
    width: 30,
    fontSize: 16,
    fontWeight: '800',
  },
  setOptionTitle: {
    flex: 1,
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  optionCheck: {
    color: BRAND_GOLD,
    fontSize: 16,
    fontWeight: '800',
  },
  removeSetOption: {
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  removeSetOptionText: {
    color: FAILURE_RED,
    fontSize: 15,
    fontWeight: '700',
  },

  // Clock Modal
  clockModal: {
    backgroundColor: SURFACE_SHEET,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 22,
    paddingTop: 10,
    paddingBottom: 34,
  },
  clockHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  clockTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  clockClose: {
    color: '#9BA5B4',
    fontSize: 20,
    padding: 4,
  },
  clockTabs: {
    flexDirection: 'row',
    backgroundColor: SURFACE_CONTROL,
    borderRadius: 10,
    padding: 4,
    marginTop: 18,
  },
  clockTab: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 8,
  },
  clockTabActive: {
    backgroundColor: '#2B3442',
  },
  clockTabText: {
    color: '#8D98A8',
    fontSize: 14,
    fontWeight: '600',
  },
  clockTabTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  timerRingContainer: {
    alignItems: 'center',
    marginTop: 26,
    marginBottom: 24,
  },
  timerRingContent: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 216,
    alignItems: 'center',
    justifyContent: 'center',
  },
  durationValue: {
    color: '#FFFFFF',
    fontSize: 44,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  timerAdjustControls: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
    marginTop: 18,
  },
  clockAdjustPill: {
    backgroundColor: SURFACE_CONTROL,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
  },
  durationAdjust: {
    color: BRAND_GOLD,
    fontSize: 16,
    fontWeight: '700',
  },
  clockDisplay: {
    alignItems: 'center',
    marginVertical: 48,
  },
  stopwatchDigits: {
    color: '#FFFFFF',
    fontSize: 44,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  clockControls: {
    flexDirection: 'row',
    gap: 12,
  },
  clockSecondaryButton: {
    flex: 1,
    backgroundColor: SURFACE_CONTROL,
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: 'center',
  },
  clockSecondaryText: {
    color: '#D5DCE6',
    fontSize: 15,
    fontWeight: '700',
  },
  clockStartButton: {
    flex: 2,
    backgroundColor: BRAND_GOLD,
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: 'center',
  },
  clockCancelButton: {
    backgroundColor: '#2B3442',
  },
  clockStartText: {
    color: BRAND_ON_GOLD,
    fontSize: 15,
    fontWeight: '700',
  },

  muscleSheet: {
  backgroundColor: '#111318',
  borderTopLeftRadius: 22,
  borderTopRightRadius: 22,
  paddingHorizontal: 16,
  paddingTop: 12,
  paddingBottom: 24,
  height: '85%',
},

muscleSheetHeader: {
  flexDirection: 'row',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: 16,
},

muscleSheetTitle: {
  color: '#FFFFFF',
  fontSize: 17,
  fontWeight: '700',
},

muscleSheetClose: {
  color: '#A0A7B4',
  fontSize: 20,
  paddingHorizontal: 8,
},

muscleSheetContent: {
  paddingBottom: 20,
},
statsBar: {
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  paddingHorizontal: 16,
  paddingVertical: 10,
  borderBottomWidth: 1,
  borderBottomColor: BORDER_SUBTLE,
  backgroundColor: '#000000', // pure black like Hevy
},
statItem: {
  alignItems: 'flex-start',
},
muscleHeatmapButton: {
  width: 56,
  height: 44,
  alignItems: 'flex-end',   // pushes the figures to the right edge like Hevy
  justifyContent: 'center',
  overflow: 'hidden',
},

muscleHeatmapIcon: {
  color: '#579BFF',
  fontSize: 24,
},

muscleHeatmapLabel: {
  color: '#579BFF',
  fontSize: 9,
  fontWeight: '700',
  marginTop: 3,
},
discardWorkoutButton: {
  marginTop: 12,
  paddingVertical: 15,
  borderRadius: 12,
  borderWidth: 1,
  borderColor: '#7F3030',
  alignItems: 'center',
},

discardWorkoutText: {
  color: '#FF6B6B',
  fontSize: 14,
  fontWeight: '600',
},
});