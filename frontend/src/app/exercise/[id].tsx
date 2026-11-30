import ExerciseImage from '@/components/ExerciseImage';
import { getExerciseDetails } from '@/api/exercise-details.api';
import { ExerciseDetailsResponse } from '../../types/exercise-details';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Text } from '@/components/app-text';

const COLORS = {
  background: '#101010',
  surface: '#1B1B1B',
  elevated: '#242424',
  primary: '#579BFF',
  text: '#FFFFFF',
  secondary: '#929292',
  muted: '#666666',
  border: '#303030',
};

type Tab = 'SUMMARY' | 'HISTORY';

function formatNumber(value: number | null | undefined, digits = 1) {
  if (value === null || value === undefined) return '—';
  return value.toLocaleString(undefined, { maximumFractionDigits: digits });
}

function formatWeight(value: number | null | undefined) {
  return value === null || value === undefined ? '—' : `${formatNumber(value, 2)} kg`;
}

function formatDuration(seconds: number | null) {
  if (seconds === null || seconds <= 0) return '—';
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return hours > 0 ? `${hours}h ${minutes}m` : `${minutes} min`;
}

function formatMuscle(value: string) {
  return value.replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function ExerciseDetailsScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const exerciseId = Array.isArray(id) ? id[0] : id;

  const [details, setDetails] = useState<ExerciseDetailsResponse | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>('SUMMARY');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDetails = useCallback(async () => {
    if (!exerciseId) return;
    try {
      setError('');
      const result = await getExerciseDetails(exerciseId);
      setDetails(result);
    } catch (e: any) {
      setError(e?.response?.data?.message ?? e?.response?.data?.error ?? 'Could not load exercise details.');
    } finally {
      setLoading(false);
    }
  }, [exerciseId]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={COLORS.primary} size="large" />
      </View>
    );
  }

  if (!details) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>{error || 'Exercise not found.'}</Text>
        <Pressable onPress={loadDetails} style={styles.retryButton}>
          <Text style={styles.retryText}>TRY AGAIN</Text>
        </Pressable>
        <Pressable onPress={() => router.back()} style={styles.backFallback}>
          <Text style={styles.backText}>Go back</Text>
        </Pressable>
      </View>
    );
  }

  const { exercise, summary, history } = details;
  const primaryMuscles = exercise.primaryMuscles ?? [];
  const secondaryMuscles = exercise.secondaryMuscles ?? [];

  return (
    <View style={styles.screen}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.backText}>‹ Back</Text>
        </Pressable>
        <Text style={styles.topTitle}>EXERCISE</Text>
        <View style={styles.topSpacer} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <ExerciseImage repdbId={exercise.repdbId} size={116} />
          <View style={styles.heroInfo}>
            <Text style={styles.name}>{exercise.name}</Text>
            <Text style={styles.meta}>
              {[exercise.bodyPart || exercise.muscleGroup, exercise.equipment, exercise.difficulty]
                .filter(Boolean)
                .join(' · ') || 'Custom exercise'}
            </Text>
          </View>
        </View>

        <View style={styles.tabs}>
          {(['SUMMARY', 'HISTORY'] as Tab[]).map((tab) => (
            <Pressable
              key={tab}
              onPress={() => setActiveTab(tab)}
              style={[styles.tab, activeTab === tab && styles.activeTab]}
            >
              <Text style={[styles.tabText, activeTab === tab && styles.activeTabText]}>
                {tab}
              </Text>
            </Pressable>
          ))}
        </View>

        {activeTab === 'SUMMARY' ? (
          <View>
            <Text style={styles.sectionTitle}>YOUR PERFORMANCE</Text>
            <View style={styles.statsGrid}>
              <StatCard label="SESSIONS" value={formatNumber(summary.sessionsPerformed, 0)} />
              <StatCard label="TOTAL SETS" value={formatNumber(summary.totalSets, 0)} />
              <StatCard label="TOTAL VOLUME" value={`${formatNumber(summary.totalVolumeKg)} kg`} />
              <StatCard label="MAX WEIGHT" value={formatWeight(summary.maxWeightKg)} />
              <StatCard label="MAX REPS" value={formatNumber(summary.maxReps, 0)} />
              <StatCard label="BEST SET VOLUME" value={`${formatNumber(summary.bestSetVolumeKg)} kg`} />
            </View>

            {exercise.description ? (
              <View style={styles.infoCard}>
                <Text style={styles.sectionTitle}>ABOUT THIS EXERCISE</Text>
                <Text style={styles.description}>{exercise.description}</Text>
              </View>
            ) : null}

            {primaryMuscles.length > 0 && (
              <View style={styles.infoCard}>
                <Text style={styles.sectionTitle}>PRIMARY MUSCLES</Text>
                <View style={styles.chips}>
                  {primaryMuscles.map((muscle) => <MuscleChip key={muscle} label={formatMuscle(muscle)} />)}
                </View>
              </View>
            )}

            {secondaryMuscles.length > 0 && (
              <View style={styles.infoCard}>
                <Text style={styles.sectionTitle}>SECONDARY MUSCLES</Text>
                <View style={styles.chips}>
                  {secondaryMuscles.map((muscle) => <MuscleChip key={muscle} label={formatMuscle(muscle)} />)}
                </View>
              </View>
            )}
          </View>
        ) : (
          <View>
            <Text style={styles.sectionTitle}>WORKOUT HISTORY</Text>
            {history.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>No history yet</Text>
                <Text style={styles.emptyText}>Completed sessions containing this exercise will appear here.</Text>
              </View>
            ) : history.map((session) => (
              <View key={session.workoutId} style={styles.sessionCard}>
                <View style={styles.sessionHeader}>
                  <View>
                    <Text style={styles.sessionDate}>
                      {new Date(session.finishedAt).toLocaleDateString(undefined, {
                        day: 'numeric', month: 'short', year: 'numeric',
                      })}
                    </Text>
                    <Text style={styles.sessionMeta}>
                      {session.sets.length} sets · {formatDuration(session.durationSeconds)}
                    </Text>
                  </View>
                  <View style={styles.sessionVolumeWrap}>
                    <Text style={styles.sessionVolume}>{formatWeight(session.totalVolumeKg)}</Text>
                    <Text style={styles.sessionMeta}>VOLUME</Text>
                  </View>
                </View>
                {session.sets.map((set) => (
                  <View key={set.setNumber} style={styles.setRow}>
                    <Text style={styles.setNumber}>SET {set.setNumber}</Text>
                    <Text style={styles.setValue}>
                      {set.weightKg === null ? 'Bodyweight' : formatWeight(set.weightKg)} × {set.reps}
                    </Text>
                    <Text style={styles.setVolume}>{formatWeight(set.volumeKg)}</Text>
                  </View>
                ))}
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.statCard}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function MuscleChip({ label }: { label: string }) {
  return <View style={styles.muscleChip}><Text style={styles.muscleChipText}>{label}</Text></View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  center: { flex: 1, backgroundColor: COLORS.background, alignItems: 'center', justifyContent: 'center', padding: 24 },
  topBar: { height: 54, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  backText: { color: COLORS.primary, fontSize: 15, fontWeight: '600' },
  topTitle: { color: COLORS.secondary, fontSize: 11, fontWeight: '800', letterSpacing: 1.5 },
  topSpacer: { width: 42 },
  content: { padding: 18, paddingBottom: 40 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 22 },
  heroInfo: { flex: 1 },
  name: { color: COLORS.text, fontSize: 22, fontWeight: '800', marginBottom: 7 },
  meta: { color: COLORS.secondary, fontSize: 12, lineHeight: 18 },
  tabs: { flexDirection: 'row', backgroundColor: COLORS.surface, borderRadius: 12, padding: 4, marginBottom: 24 },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 11, borderRadius: 9 },
  activeTab: { backgroundColor: COLORS.elevated },
  tabText: { color: COLORS.muted, fontSize: 12, fontWeight: '800', letterSpacing: 0.8 },
  activeTabText: { color: COLORS.primary },
  sectionTitle: { color: COLORS.secondary, fontSize: 11, fontWeight: '800', letterSpacing: 1.2, marginBottom: 12 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 22 },
  statCard: { width: '48%', flexGrow: 1, minHeight: 84, backgroundColor: COLORS.surface, borderRadius: 13, padding: 14, justifyContent: 'center' },
  statValue: { color: COLORS.text, fontSize: 20, fontWeight: '800', marginBottom: 6 },
  statLabel: { color: COLORS.secondary, fontSize: 10, fontWeight: '700', letterSpacing: 0.7 },
  infoCard: { backgroundColor: COLORS.surface, borderRadius: 13, padding: 15, marginBottom: 12 },
  description: { color: COLORS.text, fontSize: 13, lineHeight: 20 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  muscleChip: { backgroundColor: COLORS.elevated, borderRadius: 20, paddingHorizontal: 11, paddingVertical: 7 },
  muscleChipText: { color: COLORS.text, fontSize: 11, fontWeight: '600' },
  emptyCard: { backgroundColor: COLORS.surface, borderRadius: 13, padding: 22, alignItems: 'center' },
  emptyTitle: { color: COLORS.text, fontSize: 16, fontWeight: '700', marginBottom: 7 },
  emptyText: { color: COLORS.secondary, fontSize: 12, textAlign: 'center', lineHeight: 18 },
  sessionCard: { backgroundColor: COLORS.surface, borderRadius: 13, padding: 15, marginBottom: 12 },
  sessionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 13, marginBottom: 5, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  sessionDate: { color: COLORS.text, fontSize: 15, fontWeight: '800', marginBottom: 4 },
  sessionMeta: { color: COLORS.secondary, fontSize: 10 },
  sessionVolumeWrap: { alignItems: 'flex-end' },
  sessionVolume: { color: COLORS.primary, fontSize: 14, fontWeight: '800', marginBottom: 3 },
  setRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#262626' },
  setNumber: { width: 62, color: COLORS.secondary, fontSize: 10, fontWeight: '700' },
  setValue: { flex: 1, color: COLORS.text, fontSize: 13, fontWeight: '600' },
  setVolume: { color: COLORS.secondary, fontSize: 11 },
  error: { color: '#E47777', textAlign: 'center', marginBottom: 16 },
  retryButton: { backgroundColor: COLORS.primary, paddingHorizontal: 20, paddingVertical: 11, borderRadius: 9 },
  retryText: { color: '#101010', fontSize: 12, fontWeight: '800' },
  backFallback: { marginTop: 16, padding: 10 },
});
