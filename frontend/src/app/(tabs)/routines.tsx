import React, { useCallback, useMemo, useState, useEffect } from 'react';

import { Ionicons } from '@expo/vector-icons';

import { colors } from '@/theme/colors';

import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
  TouchableOpacity,
} from 'react-native';
import { Text, TextInput } from '@/components/app-text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';

import {
  createRoutineFolder,
  deleteRoutineFolder,
  getRoutineFolders,
  moveRoutineToFolder,
  removeRoutineFromFolder,
  renameRoutineFolder,
} from '@/api/routine-folder.api';
import {
  createRoutine,
  deleteRoutine,
  getMyRoutines,
  getRoutineDetails
} from '@/api/routine.api';
import {
  discardWorkout,
  getOngoingWorkouts,
  getWorkoutDetails,
  startBlankWorkout,
  startWorkoutFromRoutine,
} from '@/api/workout.api';

import { RoutineFolderResponse } from '@/types/routine-folder';
import { RoutineResponse } from '@/types/routine';
import { WorkoutResponse } from '@/types/workout';

const C = {
  background: '#101010',
  surface: '#1B1B1B',
  elevated: '#242424',
  primary: '#F8CB46',
  primaryMuted: 'rgba(108, 92, 231, 0.25)',
  text: '#FFFFFF',
  secondary: '#929292',
  muted: '#666666',
  border: '#303030',
  danger: '#E47777',
};

export default function RoutinesScreen() {
  const router = useRouter();

  // Data state
  const [routines, setRoutines] = useState<RoutineResponse[]>([]);
  const [ongoing, setOngoing] = useState<WorkoutResponse[]>([]);
  const [folders, setFolders] = useState<RoutineFolderResponse[]>([]);
  const [selectedFolderId, setSelectedFolderId] = useState<string>('MY_ROUTINES');
  const activeWorkout = ongoing[0] ?? null;
const [activeSubtitle, setActiveSubtitle] = useState<string>('');
const [elapsedText, setElapsedText] = useState<string>('');
const [discarding, setDiscarding] = useState(false);

const formatElapsed = (startedAt?: string | null) => {
  if (!startedAt) return '';
  const diffSec = Math.max(
    0,
    Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000)
  );
  const hrs = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
};

// Live ticking timer while a workout is in progress
useEffect(() => {
  if (!activeWorkout?.startedAt) {
    setElapsedText('');
    return;
  }

  const update = () => setElapsedText(formatElapsed(activeWorkout.startedAt));
  update();

  const timer = setInterval(update, 1000);
  return () => clearInterval(timer);
}, [activeWorkout?.id, activeWorkout?.startedAt]);

  // Loading & workout start state
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [starting, setStarting] = useState(false);
  const [startingId, setStartingId] = useState<string | null>(null);

  // Routine modal & search state
  const [exerciseMap, setExerciseMap] = useState<Record<string, string[]>>({});
  const [modalVisible, setModalVisible] = useState(false);
  const [creating, setCreating] = useState(false);
  const [routineName, setRoutineName] = useState('');
  const [description, setDescription] = useState('');
  const [search, setSearch] = useState('');

  // Folder modal state
  const [folderModalVisible, setFolderModalVisible] = useState(false);
  const [folderName, setFolderName] = useState('');
  const [editingFolder, setEditingFolder] = useState<RoutineFolderResponse | null>(null);
  const [savingFolder, setSavingFolder] = useState(false);

  // Data fetching
  const loadData = useCallback(async () => {
    try {
      const [routineData, ongoingData, folderData] = await Promise.all([
        getMyRoutines(),
        getOngoingWorkouts(),
        getRoutineFolders(),
      ]);

      setRoutines(routineData);
      setOngoing(ongoingData);
      if (ongoingData.length > 0) {
  getWorkoutDetails(ongoingData[0].id)
    .then((details) => {
      const firstExercise = [...details.exercises]
        .sort((a, b) => a.exercise.position - b.exercise.position)[0];
      setActiveSubtitle(firstExercise?.exercise.exerciseName ?? 'Tap to resume');
    })
    .catch(() => setActiveSubtitle('Tap to resume'));
} else {
  setActiveSubtitle('');
}
      setFolders(folderData);
      // Load exercise names for the cards in the background
Promise.all(
  routineData.map(async (routine) => {
    try {
      const details = await getRoutineDetails(routine.id);
      const names = [...details.exercises]
        .sort((a, b) => a.position - b.position)
        .map((e) => e.exerciseName);
      return [routine.id, names] as const;
    } catch {
      return null;
    }
  })
).then((entries) => {
  const valid = entries.filter(
    (e): e is readonly [string, string[]] => e !== null
  );
  setExerciseMap(Object.fromEntries(valid));
});
    } catch (error: any) {
      console.error(
        'Workout screen loading failed:',
        error?.response?.data ?? error?.message
      );

      Alert.alert(
        'Unable to load workouts',
        'Please check your connection and try again.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      loadData();
    }, [loadData])
  );

  const filteredRoutines = useMemo(() => {
    let result = routines;

    if (selectedFolderId !== 'MY_ROUTINES') {
      result = result.filter(
        (routine) => String(routine.folderId) === String(selectedFolderId)
      );
    }

    const query = search.trim().toLowerCase();

    if (query) {
      result = result.filter((routine) =>
        routine.name.toLowerCase().includes(query)
      );
    }

    return result;
  }, [routines, search, selectedFolderId]);

  const folderChips = useMemo(
    () => [
      {
        id: 'MY_ROUTINES',
        name: 'My Routines',
        routineCount: routines.length,
      },
      ...folders.map((folder) => ({
        id: folder.id,
        name: folder.name,
        routineCount: folder.routineCount,
      })),
    ],
    [folders, routines]
  );

  // Workout handlers
  
  // Workout handlers

  const startEmptyWorkout = async (replaceExisting = false) => {
    try {
      setStarting(true);

      const workout = await startBlankWorkout(replaceExisting);

      router.push({
        pathname: '/workout/[id]',
        params: { id: workout.id },
      });
    } catch (error: any) {
      Alert.alert(
        'Could not start workout',
        error?.response?.data?.error || 'Please try again.'
      );
    } finally {
      setStarting(false);
    }
  };

  const startRoutineWorkout = async (
    routine: RoutineResponse,
    replaceExisting = false
  ) => {
    try {
      setStartingId(routine.id);

      const workout = await startWorkoutFromRoutine(
        routine.id,
        replaceExisting
      );

      router.push({
        pathname: '/workout/[id]',
        params: { id: workout.id },
      });
    } catch (error: any) {
      Alert.alert(
        'Could not start routine',
        error?.response?.data?.error || 'Please try again.'
      );
    } finally {
      setStartingId(null);
    }
  };

  const confirmWorkoutReplacement = (
    existingWorkout: WorkoutResponse,
    onStartNew: () => void
  ) => {
    Alert.alert(
      'Workout already in progress',
      'You already have a workout in progress. What would you like to do?',
      [
        {
          text: 'Resume workout',
          onPress: () => handleResume(existingWorkout.id),
        },
        {
          text: 'Start new',
          style: 'destructive',
          onPress: onStartNew,
        },
        {
          text: 'Cancel',
          style: 'cancel',
        },
      ]
    );
  };

  const handleStartEmpty = async () => {
    try {
      setStarting(true);

      // Fetch fresh data instead of relying on potentially stale screen state.
      const activeWorkouts = await getOngoingWorkouts();
      setOngoing(activeWorkouts);

      if (activeWorkouts.length > 0) {
        confirmWorkoutReplacement(
          activeWorkouts[0],
          () => startEmptyWorkout(true)
        );
        return;
      }

      const workout = await startBlankWorkout();

      router.push({
        pathname: '/workout/[id]',
        params: { id: workout.id },
      });
    } catch (error: any) {
      Alert.alert(
        'Could not start workout',
        error?.response?.data?.error || 'Please try again.'
      );
    } finally {
      setStarting(false);
    }
  };

  const handleResume = (workoutId: string) => {
    router.push({
      pathname: '/workout/[id]',
      params: { id: workoutId },
    });
  };

  const handleDiscardOngoing = (workout: WorkoutResponse) => {
  if (discarding) return;

  Alert.alert(
    'Discard workout?',
    'This will permanently delete your in-progress workout and logged sets.',
    [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: async () => {
          try {
            setDiscarding(true);
            await discardWorkout(workout.id);
            setOngoing([]);
            setActiveSubtitle('');
          } catch {
            Alert.alert('Error', 'Could not discard workout. Please try again.');
          } finally {
            setDiscarding(false);
          }
        },
      },
    ]
  );
};

  const handleStartRoutine = async (routine: RoutineResponse) => {
    try {
      setStartingId(routine.id);

      const activeWorkouts = await getOngoingWorkouts();
      setOngoing(activeWorkouts);

      if (activeWorkouts.length > 0) {
        confirmWorkoutReplacement(
          activeWorkouts[0],
          () => startRoutineWorkout(routine, true)
        );
        return;
      }

      await startRoutineWorkout(routine);
    } catch (error: any) {
      Alert.alert(
        'Could not start routine',
        error?.response?.data?.error || 'Please try again.'
      );
    } finally {
      setStartingId(null);
    }
  };


  // Routine handlers
  const handleCreate = async () => {
    const name = routineName.trim();

    if (!name) {
      Alert.alert('Routine name required', 'Enter a name for your routine.');
      return;
    }

    try {
      setCreating(true);
      

      const created = await createRoutine({
  name,
  description: description.trim() || undefined,
});

// If a folder is selected, put the new routine in that folder too.
// It still shows under "My Routines", which lists everything.
if (selectedFolderId !== 'MY_ROUTINES') {
  try {
    await moveRoutineToFolder(created.id, { folderId: selectedFolderId });
  } catch {
    Alert.alert(
      'Routine created',
      'It was created, but could not be added to the folder. You can move it from the ••• menu.'
    );
  }
}

setModalVisible(false);

      setModalVisible(false);
      setRoutineName('');
      setDescription('');

      await loadData();

      router.push({
        pathname: '/routine/[id]',
        params: { id: created.id },
      });
    } catch (error: any) {
      Alert.alert(
        'Could not create routine',
        error?.response?.data?.error || 'Please try again.'
      );
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = (routine: RoutineResponse) => {
    Alert.alert(
      'Delete routine?',
      `Are you sure you want to delete "${routine.name}"? Completed workout history will not be deleted.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteRoutine(routine.id);
              setRoutines((current) =>
                current.filter((item) => item.id !== routine.id)
              );
            } catch {
              Alert.alert('Error', 'Could not delete this routine.');
            }
          },
        },
      ]
    );
  };

  const openRoutine = (routine: RoutineResponse) => {
    router.push({
      pathname: '/routine/[id]',
      params: { id: routine.id },
    });
  };

  const handleMoveRoutine = (routine: RoutineResponse) => {
    const options = folders.map((folder) => ({
      text: `${folder.name} (${folder.routineCount})`,
      onPress: async () => {
        try {
          await moveRoutineToFolder(routine.id, { folderId: folder.id });
          await loadData();
        } catch {
          Alert.alert('Error', 'Could not move this routine.');
        }
      },
    }));

    if (routine.folderId) {
      options.push({
        text: 'Remove from folder',
        onPress: async () => {
          try {
            await removeRoutineFromFolder(routine.id);
            await loadData();
          } catch {
            Alert.alert('Error', 'Could not remove this routine from its folder.');
          }
        },
      });
    }

    if (options.length === 0) {
      Alert.alert(
        'No folders',
        'Create a folder first to organize your routines.'
      );
      return;
    }

    Alert.alert('Organize routine', routine.name, [
      ...options,
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const showRoutineOptions = (routine: RoutineResponse) => {
    Alert.alert(routine.name, 'Manage this routine', [
      {
        text: 'Move to folder',
        onPress: () => handleMoveRoutine(routine),
      },
      {
        text: 'Delete routine',
        style: 'destructive',
        onPress: () => handleDelete(routine),
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  // Folder handlers
  const openCreateFolder = () => {
    setEditingFolder(null);
    setFolderName('');
    setFolderModalVisible(true);
  };

  const openRenameFolder = (folder: RoutineFolderResponse) => {
    setEditingFolder(folder);
    setFolderName(folder.name);
    setFolderModalVisible(true);
  };

  const handleSaveFolder = async () => {
    const name = folderName.trim();

    if (!name) {
      Alert.alert('Name required', 'Enter a folder name.');
      return;
    }

    try {
      setSavingFolder(true);

      if (editingFolder) {
        await renameRoutineFolder(editingFolder.id, { name });
      } else {
        await createRoutineFolder({ name });
      }

      setFolderModalVisible(false);
      setFolderName('');
      setEditingFolder(null);

      await loadData();
    } catch (error: any) {
      Alert.alert(
        'Could not save folder',
        error?.response?.data?.message ||
          error?.response?.data?.error ||
          'A folder with this name may already exist.'
      );
    } finally {
      setSavingFolder(false);
    }
  };

  const handleDeleteFolder = (folder: RoutineFolderResponse) => {
    Alert.alert(
      'Delete folder?',
      `Delete "${folder.name}"? Your routines will be preserved in My Routines.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteRoutineFolder(folder.id);

              if (selectedFolderId === folder.id) {
                setSelectedFolderId('MY_ROUTINES');
              }

              await loadData();
            } catch {
              Alert.alert('Error', 'Could not delete this folder.');
            }
          },
        },
      ]
    );
  };

  const showFolderOptions = (folder: RoutineFolderResponse) => {
    Alert.alert(folder.name, 'Manage this folder', [
      { text: 'Rename', onPress: () => openRenameFolder(folder) },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => handleDeleteFolder(folder),
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  // Renderers
  const renderRoutine = ({ item }: { item: RoutineResponse }) => {
  const names = exerciseMap[item.id];
  const exerciseText =
    names === undefined
      ? ' '
      : names.length > 0
        ? names.join(', ')
        : 'No exercises yet';

  return (
    <Pressable style={styles.routineCard} onPress={() => openRoutine(item)}>
      <View style={styles.routineHeader}>
        <Text style={styles.routineName} numberOfLines={1}>
          {item.name}
        </Text>

        <Pressable
          hitSlop={12}
          onPress={() => showRoutineOptions(item)}
          style={styles.moreButton}
        >
          <Text style={styles.moreText}>•••</Text>
        </Pressable>
      </View>
      {!!item.description && (
      <Text style={styles.routineDescription} numberOfLines={2}>
        {item.description}
      </Text>
    )}
      <Text style={styles.routineExercises} numberOfLines={3}>
        {exerciseText}
      </Text>

      <Pressable
        style={[
          styles.startRoutineButton,
          startingId !== null && styles.disabled,
        ]}
        disabled={startingId !== null || starting}
        onPress={() => handleStartRoutine(item)}
      >
        {startingId === item.id ? (
          <ActivityIndicator size="small" color={colors.onPrimary} />
        ) : (
          <Text style={styles.startRoutineText}>Start Routine</Text>
        )}
      </Pressable>
    </Pressable>
  );
};

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer} edges={['top']}>
        <ActivityIndicator color={colors.primary} size="large" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Workout</Text>
        <View style={styles.headerRight}>
        </View>
      </View>

      {/* Workout sections */}
      <View style={styles.sectionTabs}>
        <View style={styles.activeTab}>
          <Text style={styles.activeTabText}>Routines</Text>
        </View>

        <Pressable
          style={styles.inactiveTab}
          onPress={() =>
            Alert.alert(
              'Coming soon',
              'Trainer features are planned for a future update.'
            )
          }
        >
          <Text style={styles.inactiveTabText}>Trainer</Text>
        </Pressable>

        <Pressable
          style={styles.inactiveTab}
          onPress={() =>
            Alert.alert(
              'Coming soon',
              'Exercise discovery is planned for a future update.'
            )
          }
        >
          <Text style={styles.inactiveTabText}>Explore</Text>
        </Pressable>
      </View>

      <FlatList
        data={filteredRoutines}
        keyExtractor={(item) => item.id}
        renderItem={renderRoutine}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
  styles.listContent,
  activeWorkout && styles.listContentWithFloatingBar,
]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadData();
            }}
            tintColor={colors.primary}
          />
        }
        ListHeaderComponent={
          <View>
            {/* Start empty workout */}
            <Pressable
              style={[styles.emptyWorkoutButton, starting && styles.disabled]}
              onPress={handleStartEmpty}
              disabled={starting}
            >
              {starting ? (
                <ActivityIndicator color={colors.text} />
              ) : (
                <>
                  <Text style={styles.plusIcon}>＋</Text>
                  <Text style={styles.emptyWorkoutText}>
                    Start Empty Workout
                  </Text>
                </>
              )}
            </Pressable>

            {/* Ongoing workouts */}
            

            {/* Routine heading & actions */}
            <View style={styles.routineHeading}>
              <View>
                <Text style={styles.sectionHeading}>Routines</Text>
                <Text style={styles.routineCount}>
                  {routines.length}{' '}
                  {routines.length === 1 ? 'routine' : 'routines'}
                </Text>
              </View>

              <View style={styles.headingActions}>
                <Pressable
                  style={styles.folderButton}
                  onPress={openCreateFolder}
                >
                  <Text style={styles.folderButtonText}>＋ Folder</Text>
                </Pressable>

                <Pressable
                  style={styles.addButton}
                  onPress={() => setModalVisible(true)}
                >
                  <Text style={styles.addButtonText}>＋</Text>
                </Pressable>
              </View>
            </View>

            {/* Folder filter chips */}
<FlatList
  horizontal
  showsHorizontalScrollIndicator={false}
  data={folderChips}
  keyExtractor={(item) => String(item.id)}
  style={styles.folderSwitch}
  contentContainerStyle={styles.folderSwitchContent}
  renderItem={({ item }) => {
    const isSelected = String(selectedFolderId) === String(item.id);

    return (
      <TouchableOpacity
        style={[
          styles.folderSwitchButton,
          isSelected && styles.folderSwitchButtonActive,
        ]}
        onPress={() => setSelectedFolderId(item.id)}
        onLongPress={() => {
          const folder = folders.find((f) => f.id === item.id);
          if (folder) showFolderOptions(folder);
        }}
      >
        <Text
          style={[
            styles.folderSwitchText,
            isSelected && styles.folderSwitchTextActive,
          ]}
        >
          {item.name}
        </Text>

        <Text
          style={[
            styles.folderSwitchCount,
            isSelected && styles.folderSwitchTextActive,
          ]}
        >
          {item.routineCount}
        </Text>
      </TouchableOpacity>
    );
  }}
/>

            {/* Search */}
            {routines.length > 0 && (
              <View style={styles.searchBox}>
                <Text style={styles.searchIcon}>⌕</Text>
                <TextInput
                  value={search}
                  onChangeText={setSearch}
                  placeholder="Search routines"
                  placeholderTextColor={colors.textMuted}
                  style={styles.searchInput}
                  autoCapitalize="none"
                />
              </View>
            )}

            {/* Empty states */}
            {routines.length === 0 && (
              <View style={styles.emptyState}>
                <Text style={styles.emptyStateIcon}>▤</Text>
                <Text style={styles.emptyStateTitle}>No routines yet</Text>
                <Text style={styles.emptyStateDescription}>
                  Create workout templates for your training days and start your
                  next session in seconds.
                </Text>
                <Pressable
                  style={styles.createFirstButton}
                  onPress={() => setModalVisible(true)}
                >
                  <Text style={styles.createFirstText}>＋ CREATE ROUTINE</Text>
                </Pressable>
              </View>
            )}

            {routines.length > 0 && filteredRoutines.length === 0 && (
              <Text style={styles.noSearchResults}>
                No routines match your search or folder filter.
              </Text>
            )}
          </View>
        }
        ListFooterComponent={
          routines.length > 0 ? (
            <Text style={styles.footerText}>
              BUILD YOUR ROUTINE. SHOW UP. GET STRONGER.
            </Text>
          ) : undefined
        }
      />

      {activeWorkout && (
  <Pressable
    style={styles.floatingWorkoutBar}
    onPress={() => handleResume(activeWorkout.id)}
  >
    <View style={styles.floatingIconCircle}>
      <Ionicons name="chevron-up" size={20} color={colors.text} />
    </View>

    <View style={styles.floatingCenter}>
      <View style={styles.floatingTitleRow}>
        <View style={styles.liveDot} />
        <Text style={styles.floatingTitle} numberOfLines={1}>
          {activeWorkout.sourceRoutineId ? 'Routine workout' : 'Workout'}
        </Text>
        {!!elapsedText && (
          <Text style={styles.floatingTimer}>{elapsedText}</Text>
        )}
      </View>

      <Text style={styles.floatingSubtitle} numberOfLines={1}>
        {activeSubtitle || 'Tap to resume'}
      </Text>
    </View>

    <Pressable
      hitSlop={8}
      disabled={discarding}
      style={[styles.floatingDiscardCircle, discarding && styles.disabled]}
      onPress={(e) => {
        e.stopPropagation();
        handleDiscardOngoing(activeWorkout);
      }}
    >
      {discarding ? (
        <ActivityIndicator size="small" color={C.danger} />
      ) : (
        <Ionicons name="trash-outline" size={19} color={C.danger} />
      )}
    </Pressable>
  </Pressable>
)}

      {/* Create routine modal */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>New Routine</Text>
              <Pressable onPress={() => setModalVisible(false)}>
                <Text style={styles.closeButton}>✕</Text>
              </Pressable>
            </View>

            <Text style={styles.inputLabel}>ROUTINE NAME</Text>
            <TextInput
              value={routineName}
              onChangeText={setRoutineName}
              placeholder="e.g. Push Day"
              placeholderTextColor={colors.textMuted}
              style={styles.input}
              maxLength={100}
            />

            <Text style={styles.inputLabel}>DESCRIPTION (OPTIONAL)</Text>
            <TextInput
              value={description}
              onChangeText={setDescription}
              placeholder="Describe your training routine..."
              placeholderTextColor={colors.textMuted}
              style={[styles.input, styles.descriptionInput]}
              multiline
              maxLength={500}
            />

            <Pressable
              style={[styles.createButton, creating && styles.disabled]}
              disabled={creating}
              onPress={handleCreate}
            >
              {creating ? (
                <ActivityIndicator color={colors.onPrimary} />
              ) : (
                <Text style={styles.createButtonText}>CREATE ROUTINE</Text>
              )}
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Create / Rename folder modal */}
      <Modal
        visible={folderModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setFolderModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingFolder ? 'Rename Folder' : 'New Folder'}
              </Text>
              <Pressable onPress={() => setFolderModalVisible(false)}>
                <Text style={styles.closeButton}>✕</Text>
              </Pressable>
            </View>

            <Text style={styles.inputLabel}>FOLDER NAME</Text>
            <TextInput
              value={folderName}
              onChangeText={setFolderName}
              placeholder="e.g. Push Pull Legs"
              placeholderTextColor={colors.textMuted}
              style={styles.input}
              maxLength={100}
              autoFocus
            />

            <Pressable
              style={[styles.createButton, savingFolder && styles.disabled]}
              disabled={savingFolder}
              onPress={handleSaveFolder}
            >
              {savingFolder ? (
                <ActivityIndicator color={colors.onPrimary} />
              ) : (
                <Text style={styles.createButtonText}>
                  {editingFolder ? 'SAVE CHANGES' : 'CREATE FOLDER'}
                </Text>
              )}
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  // Layout
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 36,
  },
  disabled: {
    opacity: 0.55,
  },

  // Header & tabs
  header: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: {
    color: colors.text,
    fontSize: 24,
    fontWeight: '700',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sectionTabs: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
    paddingHorizontal: 18,
  },
  activeTab: {
    paddingHorizontal: 12,
    paddingBottom: 11,
    borderBottomWidth: 2,
    borderBottomColor: colors.primary,
    marginRight: 22,
  },
  activeTabText: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  inactiveTab: {
    paddingHorizontal: 8,
    paddingBottom: 11,
    marginRight: 20,
  },
  inactiveTabText: {
    color: colors.textSecondary,
    fontSize: 15,
    fontWeight: '500',
  },

  // Empty workout & ongoing
  emptyWorkoutButton: {
    height: 50,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 22,
  },
  plusIcon: {
    color: colors.primary,
    fontSize: 22,
    marginRight: 10,
  },
  emptyWorkoutText: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '500',
  },
  ongoingSection: {
    marginBottom: 22,
  },
  sectionHeading: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  ongoingCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.primaryMuted,
    borderRadius: 12,
    padding: 14,
    marginTop: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  ongoingLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.success,
    marginRight: 11,
  },
  ongoingTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  ongoingSubtitle: {
    color: colors.textSecondary,
    fontSize: 13,
    marginTop: 3,
  },
  resumeText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
    marginLeft: 8,
  },

  // Routines header & folder switch
  routineHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  routineCount: {
    color: colors.textSecondary,
    fontSize: 13,
    marginTop: 3,
  },
  headingActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  folderButton: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 9,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  folderButtonText: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  addButton: {
    width: 36,
    height: 36,
    backgroundColor: colors.primary,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addButtonText: {
    color: colors.onPrimary,
    fontSize: 21,
    fontWeight: '600',
  },
  folderSwitch: {
  marginBottom: 14,
},
folderSwitchContent: {
  gap: 8,
},
folderSwitchButton: {
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor: colors.surface,
  borderWidth: 1,
  borderColor: colors.borderSubtle,
  paddingVertical: 9,
  paddingHorizontal: 14,
  borderRadius: 9,
  gap: 6,
},
folderSwitchButtonActive: {
  backgroundColor: colors.primary,
  borderColor: colors.primary,
},
folderSwitchText: {
  color: colors.textSecondary,
  fontSize: 13,
  fontWeight: '600',
},
folderSwitchCount: {
  color: colors.textMuted,
  fontSize: 12,
  fontWeight: '600',
},
folderSwitchTextActive: {
  color: colors.onPrimary,
},

listContentWithFloatingBar: {
  paddingBottom: 110,
},
floatingWorkoutBar: {
  position: 'absolute',
  left: 12,
  right: 12,
  bottom: 10,
  backgroundColor: colors.surface,
  borderWidth: 1,
  borderColor: colors.borderSubtle,
  borderRadius: 34,
  paddingVertical: 10,
  paddingHorizontal: 12,
  flexDirection: 'row',
  alignItems: 'center',
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 6 },
  shadowOpacity: 0.45,
  shadowRadius: 10,
  elevation: 10,
},
floatingIconCircle: {
  width: 42,
  height: 42,
  borderRadius: 21,
  backgroundColor: colors.surfaceElevated,
  alignItems: 'center',
  justifyContent: 'center',
  marginRight: 12,
},
floatingCenter: {
  flex: 1,
  marginRight: 10,
},
floatingTitleRow: {
  flexDirection: 'row',
  alignItems: 'center',
},
floatingTitle: {
  color: colors.text,
  fontSize: 15,
  fontWeight: '700',
  marginRight: 6,
},
floatingTimer: {
  color: colors.textSecondary,
  fontSize: 14,
  fontWeight: '500',
},
floatingSubtitle: {
  color: colors.textSecondary,
  fontSize: 13,
  marginTop: 2,
},
floatingDiscardCircle: {
  width: 42,
  height: 42,
  borderRadius: 21,
  backgroundColor: 'rgba(228, 119, 119, 0.14)',
  alignItems: 'center',
  justifyContent: 'center',
},

  // Search
  searchBox: {
    height: 44,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    marginBottom: 14,
  },
  searchIcon: {
    color: colors.textSecondary,
    fontSize: 21,
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    color: colors.text,
    fontSize: 15,
    paddingVertical: 0,
  },

  // Routine cards
  routineCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  routineHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  routineName: {
    flex: 1,
    color: colors.text,
    fontSize: 17,
    fontWeight: '600',
    marginRight: 12,
  },
  moreButton: {
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  moreText: {
    color: colors.textSecondary,
    fontSize: 16,
    fontWeight: '600',
  },
  routineDescription: {
    color: colors.text,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 6,
  },
  routineExercises: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 6,
  },
  startRoutineButton: {
    backgroundColor: colors.primary,
    borderRadius: 9,
    paddingVertical: 10,
    paddingHorizontal: 18,
    alignSelf: 'flex-end', // use 'center' or 'flex-end' to align differently
    minWidth: 130,           // keeps width steady when the loading spinner shows
    alignItems: 'center',
    marginTop: 14,
  },
  startRoutineText: {
    color: colors.onPrimary,
    fontSize: 14,
    fontWeight: '600',
  },

  // Empty & footer states
  emptyState: {
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 50,
  },
  emptyStateIcon: {
    color: colors.primary,
    fontSize: 42,
    marginBottom: 14,
  },
  emptyStateTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '600',
  },
  emptyStateDescription: {
    color: colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginTop: 8,
  },
  createFirstButton: {
    backgroundColor: colors.primary,
    borderRadius: 9,
    paddingHorizontal: 20,
    paddingVertical: 12,
    marginTop: 20,
  },
  createFirstText: {
    color: colors.onPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  noSearchResults: {
    color: colors.textSecondary,
    textAlign: 'center',
    paddingVertical: 35,
    fontSize: 14,
  },
  footerText: {
    color: colors.textMuted,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1,
    marginTop: 20,
    marginBottom: 10,
  },

  // Modals
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 20,
    paddingBottom: 34,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  modalTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '600',
  },
  closeButton: {
    color: colors.textSecondary,
    fontSize: 20,
    padding: 4,
  },
  inputLabel: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.6,
    marginTop: 12,
    marginBottom: 8,
  },
  input: {
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    color: colors.text,
    fontSize: 15,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  descriptionInput: {
    minHeight: 85,
    textAlignVertical: 'top',
  },
  createButton: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 22,
  },
  createButtonText: {
    color: colors.onPrimary,
    fontSize: 15,
    fontWeight: '600',
  },
});