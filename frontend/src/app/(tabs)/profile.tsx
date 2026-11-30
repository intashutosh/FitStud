import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
  KeyboardAvoidingView,
} from 'react-native';
import { Text, TextInput } from '@/components/app-text';
import { SafeAreaView } from 'react-native-safe-area-context';
import api from '@/api/client';
import { getWorkoutHistory } from '@/api/workout.api';
import { useAuth } from '@/context/AuthContext';
import { WorkoutResponse } from '@/types/workout';

interface UserProfile {
  id: string;
  email: string;
  username: string;
  displayName: string;
  bio: string | null;
  profilePhotoUrl: string | null;
  createdAt: string;
}

type Metric = 'DURATION' | 'VOLUME';

const BLUE = '#579BFF';
const MUTED = '#929292';

export default function ProfileScreen() {
  const { signOut } = useAuth();
  const router = useRouter();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [workouts, setWorkouts] = useState<WorkoutResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [metric, setMetric] = useState<Metric>('DURATION');
  const [editVisible, setEditVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editName, setEditName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editBio, setEditBio] = useState('');

  const loadProfile = useCallback(async () => {
    try {
      const [profileResponse, workoutResponse] = await Promise.all([
        api.get<UserProfile>('/users/me'),
        getWorkoutHistory(),
      ]);
      setProfile(profileResponse.data);
      setWorkouts(workoutResponse.filter((w) => w.status === 'COMPLETED'));
    } catch (error: any) {
      Alert.alert('Unable to load profile', error?.response?.data?.message || 'Please try again.');
    }
  }, []);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      await loadProfile();
      setLoading(false);
    };
    load();
  }, [loadProfile]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadProfile();
    setRefreshing(false);
  };

  const openEditModal = () => {
    if (!profile) return;
    setEditName(profile.displayName);
    setEditUsername(profile.username);
    setEditBio(profile.bio || '');
    setEditVisible(true);
  };

  const saveProfile = async () => {
    const displayName = editName.trim();
    const username = editUsername.trim();
    const bio = editBio.trim();

    if (!displayName || !username) {
      Alert.alert('Invalid details', 'Name and username are required.');
      return;
    }
    if (!/^[A-Za-z0-9_]{3,30}$/.test(username)) {
      Alert.alert('Invalid username', 'Use 3–30 letters, numbers, or underscores.');
      return;
    }
    if (bio.length > 300) {
      Alert.alert('Bio too long', 'Your bio cannot exceed 300 characters.');
      return;
    }

    try {
      setSaving(true);
      const response = await api.put<UserProfile>('/users/me', {
        displayName, username, bio: bio || null,
      });
      setProfile(response.data);
      setEditVisible(false);
      Alert.alert('Success', 'Your profile has been updated.');
    } catch (error: any) {
      Alert.alert('Update failed', error?.response?.data?.message || 'Could not update your profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Log out', 'Are you sure you want to log out of FitStud?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log out', style: 'destructive', onPress: () => signOut() },
    ]);
  };

  const initials = profile?.displayName?.trim().charAt(0).toUpperCase() || '?';
  const recentWorkouts = useMemo(
    () => [...workouts].sort((a, b) =>
      new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()
    ).slice(0, 5),
    [workouts]
  );

  const thisWeekDuration = workouts
    .filter((w) => {
      const d = new Date(w.startedAt);
      const now = new Date();
      const start = new Date(now);
      start.setDate(now.getDate() - 6);
      start.setHours(0, 0, 0, 0);
      return d >= start && d <= now;
    })
    .reduce((sum, w) => sum + (w.durationSeconds || 0), 0);

  const chartData = useMemo(() => {
    const now = new Date();
    return Array.from({ length: 6 }, (_, index) => {
      const month = new Date(now.getFullYear(), now.getMonth() - 5 + index, 1);
      const value = workouts
        .filter((w) => {
          const d = new Date(w.startedAt);
          return d.getFullYear() === month.getFullYear() && d.getMonth() === month.getMonth();
        })
        .reduce((sum, w) => sum + (
          metric === 'DURATION' ? (w.durationSeconds || 0) / 3600 : (w.totalVolumeKg || 0) / 1000
        ), 0);
      return {
        label: month.toLocaleDateString('en-IN', { month: 'short' }),
        value,
      };
    });
  }, [workouts, metric]);

  const maxChartValue = Math.max(...chartData.map((d) => d.value), 1);
  const totalVolume = workouts.reduce((sum, w) => sum + (w.totalVolumeKg || 0), 0);
  const totalSets = workouts.reduce((sum, w) => sum + (w.totalSets || 0), 0);

  const formatDuration = (seconds: number | null) => {
    if (seconds == null) return '--';
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return hours > 0 ? `${hours}h ${minutes}m` : `${minutes} min`;
  };

  const formatDate = (value: string) => new Date(value).toLocaleDateString('en-IN', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
  });

  const comingSoon = (name: string) => {
    Alert.alert(name, 'This section is next on our FitStud roadmap. We will connect it to real data before enabling it.');
  };

  if (loading) {
    return <SafeAreaView style={styles.loading}><ActivityIndicator size="large" color={BLUE} /></SafeAreaView>;
  }

  if (!profile) {
    return (
      <SafeAreaView style={styles.loading}>
        <Text style={styles.errorText}>Unable to load your profile.</Text>
        <TouchableOpacity style={styles.retryButton} onPress={loadProfile}>
          <Text style={styles.retryText}>Try again</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={BLUE} />}
      >
        <View style={styles.topBar}>
          <Text style={styles.usernameTitle}>{profile.username}</Text>
          <View style={styles.topActions}>
            <TouchableOpacity onPress={openEditModal} style={styles.iconButton}>
              <Text style={styles.iconText}>✎</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => comingSoon('Share profile')} style={styles.iconButton}>
              <Text style={styles.iconText}>↗</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleLogout} style={styles.iconButton}>
              <Text style={styles.iconText}>⚙</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.identityRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <View style={styles.identityDetails}>
            <Text style={styles.displayName}>{profile.displayName}</Text>
            <Text style={styles.bio} numberOfLines={2}>{profile.bio || 'Building consistency, one workout at a time.'}</Text>
            <Text style={styles.memberSince}>Member since {new Date(profile.createdAt).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}</Text>
          </View>
        </View>

        <View style={styles.socialStats}>
          <View style={styles.socialStat}>
            <Text style={styles.socialValue}>{workouts.length}</Text>
            <Text style={styles.socialLabel}>Workouts</Text>
          </View>
          <View style={styles.socialStat}>
            <Text style={styles.socialValue}>—</Text>
            <Text style={styles.socialLabel}>Followers</Text>
          </View>
          <View style={styles.socialStat}>
            <Text style={styles.socialValue}>—</Text>
            <Text style={styles.socialLabel}>Following</Text>
          </View>
        </View>

        <View style={styles.performanceCard}>
          <View style={styles.performanceHeader}>
            <View>
              <Text style={styles.weekDuration}>{formatDuration(thisWeekDuration)}</Text>
              <Text style={styles.weekCaption}>training time this week</Text>
            </View>
            <TouchableOpacity  onPress={() => router.push('/statistics')}>
              <Text style={styles.periodText}>Last 6 months⌄</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.chart}>
            {chartData.map((item, index) => (
              <View key={`${item.label}-${index}`} style={styles.chartColumn}>
                <Text style={styles.chartValue}>
                  {item.value === 0 ? '' : metric === 'DURATION' ? `${item.value.toFixed(1)}h` : `${item.value.toFixed(1)}t`}
                </Text>
                <View style={styles.barTrack}>
                  <View style={[styles.bar, { height: `${Math.max((item.value / maxChartValue) * 100, item.value > 0 ? 5 : 0)}%` }]} />
                </View>
                <Text style={styles.chartLabel}>{item.label}</Text>
              </View>
            ))}
          </View>

          <View style={styles.metricToggle}>
            <TouchableOpacity onPress={() => setMetric('DURATION')} style={[styles.metricButton, metric === 'DURATION' && styles.metricButtonActive]}>
              <Text style={[styles.metricText, metric === 'DURATION' && styles.metricTextActive]}>Duration</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setMetric('VOLUME')} style={[styles.metricButton, metric === 'VOLUME' && styles.metricButtonActive]}>
              <Text style={[styles.metricText, metric === 'VOLUME' && styles.metricTextActive]}>Volume</Text>
            </TouchableOpacity>
            <View style={[styles.metricButton, styles.metricDisabled]}>
              <Text style={styles.metricText}>Reps</Text>
            </View>
          </View>
          <Text style={styles.chartFootnote}>Monthly totals · completed workouts only</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionHeading}>DASHBOARD</Text>
          <View style={styles.shortcutGrid}>
            <Shortcut icon="▥" label="Statistics"  onPress={() => router.push('/statistics')} />
            <Shortcut icon="♧" label="Exercises" onPress={() => comingSoon('Exercises')} />
            <Shortcut icon="♙" label="Measures" onPress={() => comingSoon('Measures')} />
            <Shortcut icon="▦" label="Calendar" onPress={() => comingSoon('Calendar')} />
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionHeading}>WORKOUTS</Text>
            <TouchableOpacity onPress={() => router.push('/(tabs)/history')}>
              <Text style={styles.viewAll}>VIEW ALL →</Text>
            </TouchableOpacity>
          </View>

          {recentWorkouts.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>Your training journey starts here</Text>
              <Text style={styles.emptyText}>Complete your first workout to see it on your profile.</Text>
            </View>
          ) : recentWorkouts.map((workout) => (
            <TouchableOpacity
              key={workout.id}
              style={styles.workoutCard}
              activeOpacity={0.8}
              onPress={() => router.push({ pathname: '/workout/[id]', params: { id: workout.id } })}
            >
              <View style={styles.workoutAvatar}><Text style={styles.workoutAvatarText}>{initials}</Text></View>
              <View style={styles.workoutInfo}>
                <Text style={styles.workoutName}>{workout.sourceRoutineId ? 'Routine workout' : 'Afternoon workout'}</Text>
                <Text style={styles.workoutMeta}>{formatDate(workout.startedAt)}</Text>
                <Text style={styles.workoutMeta}>{workout.totalSets} sets · {Math.round(workout.totalVolumeKg).toLocaleString()} kg · {formatDuration(workout.durationSeconds)}</Text>
              </View>
              <Text style={styles.workoutMenu}>···</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.footerSpace} />
      </ScrollView>

      <Modal visible={editVisible} transparent animationType="slide" onRequestClose={() => setEditVisible(false)}>
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>EDIT PROFILE</Text>
              <TouchableOpacity onPress={() => setEditVisible(false)}><Text style={styles.closeText}>CLOSE</Text></TouchableOpacity>
            </View>
            <Text style={styles.inputLabel}>DISPLAY NAME</Text>
            <TextInput style={styles.input} value={editName} onChangeText={setEditName} placeholder="Your name" placeholderTextColor="#666" maxLength={80} />
            <Text style={styles.inputLabel}>USERNAME</Text>
            <TextInput style={styles.input} value={editUsername} onChangeText={setEditUsername} placeholder="username" placeholderTextColor="#666" autoCapitalize="none" maxLength={30} />
            <Text style={styles.inputLabel}>BIO</Text>
            <TextInput style={[styles.input, styles.bioInput]} value={editBio} onChangeText={setEditBio} placeholder="Tell people a little about yourself..." placeholderTextColor="#666" multiline maxLength={300} textAlignVertical="top" />
            <TouchableOpacity style={[styles.saveButton, saving && styles.disabledButton]} onPress={saveProfile} disabled={saving}>
              {saving ? <ActivityIndicator color="#FFF" /> : <Text style={styles.saveButtonText}>SAVE CHANGES</Text>}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

function Shortcut({ icon, label, onPress }: { icon: string; label: string; onPress: () => void }) {
  return (
    <TouchableOpacity style={styles.shortcut} onPress={onPress} activeOpacity={0.75}>
      <Text style={styles.shortcutIcon}>{icon}</Text>
      <Text style={styles.shortcutLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000000' },
  loading: { flex: 1, backgroundColor: '#101010', alignItems: 'center', justifyContent: 'center' },
  errorText: { color: '#FFF' },
  retryButton: { marginTop: 14, backgroundColor: BLUE, padding: 12, borderRadius: 8 },
  retryText: { color: '#FFF', fontWeight: '800' },
  topBar: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  usernameTitle: { color: '#FFF', fontSize: 20, fontWeight: '800' },
  topActions: { flexDirection: 'row', gap: 15 },
  iconButton: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
  iconText: { color: '#FFF', fontSize: 23 },
  identityRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, gap: 16, marginTop: 4 },
  avatar: { width: 76, height: 76, borderRadius: 38, backgroundColor: '#009EAD', alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#FFF', fontSize: 34, fontWeight: '500' },
  identityDetails: { flex: 1 },
  displayName: { color: '#FFF', fontSize: 16, fontWeight: '800' },
  bio: { color: '#AAA', fontSize: 12, marginTop: 5, lineHeight: 17 },
  memberSince: { color: '#777', fontSize: 10, marginTop: 5 },
  socialStats: { flexDirection: 'row', justifyContent: 'space-around', marginTop: 18, marginBottom: 18, paddingHorizontal: 18 },
  socialStat: { alignItems: 'center', minWidth: 75 },
  socialValue: { color: '#FFF', fontSize: 16, fontWeight: '800' },
  socialLabel: { color: MUTED, fontSize: 11, marginTop: 3 },
  performanceCard: { marginHorizontal: 16, backgroundColor: '#080808', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#202020' },
  performanceHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  weekDuration: { color: '#FFF', fontSize: 20, fontWeight: '800' },
  weekCaption: { color: MUTED, fontSize: 11, marginTop: 3 },
  periodText: { color: BLUE, fontSize: 11, fontWeight: '700' },
  chart: { height: 150, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-around', marginTop: 20, borderBottomWidth: 1, borderBottomColor: '#292929', paddingHorizontal: 5 },
  chartColumn: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'flex-end' },
  chartValue: { color: MUTED, fontSize: 8, height: 13 },
  barTrack: { height: 112, width: '55%', justifyContent: 'flex-end', backgroundColor: '#101010', borderTopLeftRadius: 3, borderTopRightRadius: 3, overflow: 'hidden' },
  bar: { width: '100%', backgroundColor: '#078DF0', borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  chartLabel: { color: '#888', fontSize: 9, marginTop: 7, marginBottom: 5 },
  metricToggle: { flexDirection: 'row', gap: 8, marginTop: 14 },
  metricButton: { backgroundColor: '#242424', paddingHorizontal: 15, paddingVertical: 8, borderRadius: 18 },
  metricButtonActive: { backgroundColor: '#078DF0' },
  metricDisabled: { opacity: 0.55 },
  metricText: { color: '#CCC', fontSize: 11, fontWeight: '700' },
  metricTextActive: { color: '#FFF' },
  chartFootnote: { color: '#666', fontSize: 9, marginTop: 10 },
  section: { paddingHorizontal: 18, marginTop: 25 },
  sectionHeading: { color: '#FFF', fontSize: 13, fontWeight: '800', marginBottom: 13 },
  shortcutGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  shortcut: { width: '48%', minHeight: 54, backgroundColor: '#202020', borderRadius: 10, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 13, gap: 11 },
  shortcutIcon: { color: '#DADADA', fontSize: 20, width: 22, textAlign: 'center' },
  shortcutLabel: { color: '#FFF', fontSize: 12, fontWeight: '700' },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  viewAll: { color: BLUE, fontSize: 10, fontWeight: '800', marginBottom: 13 },
  workoutCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#090909', paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: '#222', gap: 11 },
  workoutAvatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#009EAD', alignItems: 'center', justifyContent: 'center' },
  workoutAvatarText: { color: '#FFF', fontSize: 17 },
  workoutInfo: { flex: 1 },
  workoutName: { color: '#FFF', fontSize: 13, fontWeight: '700' },
  workoutMeta: { color: MUTED, fontSize: 10, marginTop: 4 },
  workoutMenu: { color: '#AAA', fontSize: 18, paddingHorizontal: 5 },
  emptyCard: { backgroundColor: '#1B1B1B', borderRadius: 12, padding: 18 },
  emptyTitle: { color: '#FFF', fontSize: 13, fontWeight: '700' },
  emptyText: { color: MUTED, fontSize: 11, marginTop: 6 },
  footerSpace: { height: 35 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#1B1B1B', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 22, paddingBottom: 35 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 25 },
  modalTitle: { color: '#FFF', fontSize: 15, fontWeight: '900', letterSpacing: 1.5 },
  closeText: { color: MUTED, fontSize: 11, fontWeight: '800' },
  inputLabel: { color: MUTED, fontSize: 10, fontWeight: '900', letterSpacing: 1, marginBottom: 9, marginTop: 12 },
  input: { backgroundColor: '#242424', borderWidth: 1, borderColor: '#303030', borderRadius: 9, color: '#FFF', fontSize: 14, paddingHorizontal: 14, paddingVertical: 13 },
  bioInput: { height: 90 },
  saveButton: { backgroundColor: BLUE, borderRadius: 10, paddingVertical: 16, alignItems: 'center', marginTop: 25 },
  disabledButton: { opacity: 0.6 },
  saveButtonText: { color: '#FFF', fontSize: 12, fontWeight: '900', letterSpacing: 1 },
});
