import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '@/components/app-text';
import { getWorkoutHistory } from '@/api/workout.api';
import { WorkoutResponse } from '@/types/workout';

import MuscleHeatmap from '@/components/analytics/MuscleHeatmap';

import { getMuscleAnalytics } from '@/api/analytics.api';
import { MuscleAnalyticsResponse } from '@/types/analytics';

type Metric = 'DURATION' | 'VOLUME';
type Period = '1M' | '3M' | '6M' | '1Y' | 'ALL';

type Bucket = {
  key: string;
  label: string;
  value: number;
  workouts: number;
};

const BLUE = '#579BFF';

export default function StatisticsScreen() {
  const router = useRouter();
  const [workouts, setWorkouts] = useState<WorkoutResponse[]>([]);
  const [metric, setMetric] = useState<Metric>('DURATION');
  const [period, setPeriod] = useState<Period>('3M');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [muscleAnalytics, setMuscleAnalytics] =
  useState<MuscleAnalyticsResponse | null>(null);

const [muscleLoading, setMuscleLoading] = useState(true);

  const loadStatistics = useCallback(async () => {
    try {
      const data = await getWorkoutHistory();
      setWorkouts(data.filter((workout) => workout.status === 'COMPLETED'));
    } catch (error: any) {
      Alert.alert(
        'Unable to load statistics',
        error?.response?.data?.message || 'Please check your connection and try again.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadStatistics();
    }, [loadStatistics])
  );

  const loadMuscleAnalytics = useCallback(async () => {
  try {
    setMuscleLoading(true);

    const data = await getMuscleAnalytics(period);
    setMuscleAnalytics(data);
  } catch (error: any) {
    Alert.alert(
      'Unable to load muscle analytics',
      error?.response?.data?.message ||
        'Please try again later.'
    );
  } finally {
    setMuscleLoading(false);
  }
}, [period]);

  const filteredWorkouts = useMemo(() => {
    if (period === 'ALL') return workouts;

    const now = new Date();
    const start = new Date(now);
    const months = period === '1M' ? 1 : period === '3M' ? 3 : period === '6M' ? 6 : 12;
    start.setMonth(start.getMonth() - months);
    start.setHours(0, 0, 0, 0);

    return workouts.filter((workout) => new Date(workout.startedAt) >= start);
  }, [workouts, period]);

  const totals = useMemo(() => {
    const durationSeconds = filteredWorkouts.reduce(
      (sum, workout) => sum + (workout.durationSeconds ?? 0), 0
    );
    const volumeKg = filteredWorkouts.reduce(
      (sum, workout) => sum + (workout.totalVolumeKg || 0), 0
    );
    const sets = filteredWorkouts.reduce(
      (sum, workout) => sum + (workout.totalSets || 0), 0
    );
    const durations = filteredWorkouts
      .map((workout) => workout.durationSeconds)
      .filter((value): value is number => value !== null && value > 0);
    const averageDuration = durations.length
      ? durations.reduce((sum, value) => sum + value, 0) / durations.length
      : 0;

    return {
      count: filteredWorkouts.length,
      durationSeconds,
      volumeKg,
      sets,
      averageDuration,
    };
  }, [filteredWorkouts]);

  const buckets = useMemo<Bucket[]>(() => {
    const now = new Date();
    const count = period === '1M' ? 4 : period === '3M' ? 3 : period === '6M' ? 6 : 12;
    const weekly = period === '1M';
    const result: Bucket[] = [];

    if (weekly) {
      for (let index = count - 1; index >= 0; index--) {
        const end = new Date(now);
        end.setHours(23, 59, 59, 999);
        end.setDate(end.getDate() - index * 7);
        const start = new Date(end);
        start.setDate(start.getDate() - 6);
        start.setHours(0, 0, 0, 0);
        const matches = filteredWorkouts.filter((workout) => {
          const date = new Date(workout.startedAt);
          return date >= start && date <= end;
        });
        result.push({
          key: `week-${index}`,
          label: `${start.getDate()} ${start.toLocaleDateString('en-IN', { month: 'short' })}`,
          value: matches.reduce((sum, workout) => sum + (
            metric === 'DURATION'
              ? (workout.durationSeconds || 0) / 3600
              : (workout.totalVolumeKg || 0) / 1000
          ), 0),
          workouts: matches.length,
        });
      }
    } else {
      for (let index = count - 1; index >= 0; index--) {
        const month = new Date(now.getFullYear(), now.getMonth() - index, 1);
        const matches = filteredWorkouts.filter((workout) => {
          const date = new Date(workout.startedAt);
          return date.getFullYear() === month.getFullYear() &&
            date.getMonth() === month.getMonth();
        });
        result.push({
          key: `${month.getFullYear()}-${month.getMonth()}`,
          label: month.toLocaleDateString('en-IN', { month: 'short' }),
          value: matches.reduce((sum, workout) => sum + (
            metric === 'DURATION'
              ? (workout.durationSeconds || 0) / 3600
              : (workout.totalVolumeKg || 0) / 1000
          ), 0),
          workouts: matches.length,
        });
      }
    }
    return result;
  }, [filteredWorkouts, metric, period]);

  const muscleBreakdown = useMemo(() => {
  const muscles = muscleAnalytics?.muscles ?? [];

  return [...muscles].sort(
    (a, b) => b.effectiveSets - a.effectiveSets
  );
}, [muscleAnalytics]);

const maxMuscleSets = Math.max(
  ...muscleBreakdown.map((item) => item.effectiveSets),
  1
);

  useFocusEffect(
  useCallback(() => {
    loadMuscleAnalytics();
  }, [loadMuscleAnalytics])
);

  const maxValue = Math.max(...buckets.map((bucket) => bucket.value), 0.1);

  const formatDuration = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    if (hours === 0) return `${minutes}m`;
    return `${hours}h ${minutes}m`;
  };

  const formatNumber = (value: number) =>
    Math.round(value).toLocaleString('en-IN');

  if (loading) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color={BLUE} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backText}>‹</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>STATISTICS</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadStatistics();
            }}
            tintColor={BLUE}
          />
        }
      >
        <View style={styles.intro}>
          <Text style={styles.eyebrow}>YOUR PERFORMANCE</Text>
          <Text style={styles.title}>Training statistics</Text>
          <Text style={styles.subtitle}>
            Track your consistency and progress over time.
          </Text>
        </View>

        <View style={styles.periodRow}>
          {(['1M', '3M', '6M', '1Y', 'ALL'] as Period[]).map((item) => (
            <TouchableOpacity
              key={item}
              onPress={() => setPeriod(item)}
              style={[styles.periodButton, period === item && styles.periodButtonActive]}
            >
              <Text style={[styles.periodText, period === item && styles.periodTextActive]}>
                {item === 'ALL' ? 'All' : item}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.chartCard}>
          <View style={styles.chartTitleRow}>
            <View>
              <Text style={styles.cardEyebrow}>
                {metric === 'DURATION' ? 'TOTAL TRAINING TIME' : 'TOTAL VOLUME'}
              </Text>
              <Text style={styles.chartTotal}>
                {metric === 'DURATION'
                  ? formatDuration(totals.durationSeconds)
                  : `${formatNumber(totals.volumeKg)} kg`}
              </Text>
            </View>
            <Text style={styles.periodCaption}>
              {period === 'ALL' ? 'All time' : `Last ${period.toLowerCase()}`}
            </Text>
          </View>

          <View style={styles.metricSwitch}>
            <TouchableOpacity
              style={[styles.metricButton, metric === 'DURATION' && styles.metricButtonActive]}
              onPress={() => setMetric('DURATION')}
            >
              <Text style={[styles.metricText, metric === 'DURATION' && styles.metricTextActive]}>
                Duration
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.metricButton, metric === 'VOLUME' && styles.metricButtonActive]}
              onPress={() => setMetric('VOLUME')}
            >
              <Text style={[styles.metricText, metric === 'VOLUME' && styles.metricTextActive]}>
                Volume
              </Text>
            </TouchableOpacity>
            <View style={[styles.metricButton, styles.metricUnavailable]}>
              <Text style={styles.metricText}>Reps</Text>
            </View>
          </View>

          <View style={styles.chart}>
            {buckets.map((bucket) => (
              <View key={bucket.key} style={styles.chartColumn}>
                <View style={styles.barArea}>
                  <View
                    style={[
                      styles.bar,
                      {
                        height: `${bucket.value > 0 ? Math.max((bucket.value / maxValue) * 100, 4) : 0}%`,
                      },
                    ]}
                  />
                </View>
                <Text style={styles.barLabel}>{bucket.label}</Text>
              </View>
            ))}
          </View>
          <Text style={styles.chartNote}>
            {metric === 'DURATION'
              ? 'Hours of training per time interval'
              : 'Metric tonnes lifted per time interval'}
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>OVERVIEW</Text>
          <View style={styles.statsGrid}>
            <StatCard label="Workouts" value={formatNumber(totals.count)} />
            <StatCard label="Total sets" value={formatNumber(totals.sets)} />
            <StatCard label="Training time" value={formatDuration(totals.durationSeconds)} />
            <StatCard label="Average session" value={totals.averageDuration ? formatDuration(Math.round(totals.averageDuration)) : '--'} />
          </View>
          <View style={styles.volumeCard}>
            <Text style={styles.volumeLabel}>TOTAL TRAINING VOLUME</Text>
            <Text style={styles.volumeValue}>{formatNumber(totals.volumeKg)} kg</Text>
            <Text style={styles.volumeHint}>Sum of completed set weight × reps</Text>
          </View>
        </View>

        <View style={styles.section}>
  <Text style={styles.sectionTitle}>MUSCLE HEATMAP</Text>

  {muscleLoading ? (
    <ActivityIndicator color={BLUE} />
  ) : (
    <MuscleHeatmap muscles={muscleAnalytics?.muscles ?? []} />
  )}
</View>

        <View style={styles.section}>
  <Text style={styles.sectionTitle}>MUSCLE DISTRIBUTION</Text>

  <View style={styles.muscleCard}>
    <Text style={styles.muscleTotal}>
      {muscleAnalytics?.totalEffectiveSets.toFixed(1) ?? '0.0'}
    </Text>

    <Text style={styles.muscleSubtitle}>
      Total effective sets
    </Text>

    <Text style={styles.muscleExplanation}>
      Primary muscle = 1 set · Secondary muscle = 0.5 set
    </Text>

    {muscleLoading ? (
      <ActivityIndicator
        color={BLUE}
        style={{ marginVertical: 25 }}
      />
    ) : muscleBreakdown.length === 0 ? (
      <Text style={styles.muscleEmpty}>
        No completed sets recorded for this period.
      </Text>
    ) : (
      <View style={styles.muscleList}>
        {muscleBreakdown.map((item) => (
          <View key={item.muscle} style={styles.muscleItem}>
            <View style={styles.muscleHeader}>
              <Text style={styles.muscleName}>
                {item.muscle}
              </Text>

              <Text style={styles.muscleValue}>
                {item.effectiveSets.toFixed(1)}
              </Text>
            </View>

            <View style={styles.muscleBarBackground}>
              <View
                style={[
                  styles.muscleBar,
                  {
                    width: `${
                      (item.effectiveSets / maxMuscleSets) * 100
                    }%`,
                  },
                ]}
              />
            </View>

            <Text style={styles.muscleMeta}>
              {item.primarySets} primary · {item.secondarySets} secondary
            </Text>
          </View>
        ))}
      </View>
    )}
  </View>
</View>

        {filteredWorkouts.length === 0 && (
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>No workouts in this period</Text>
            <Text style={styles.emptyText}>
              Complete a workout and your statistics will appear here.
            </Text>
          </View>
        )}

        <View style={styles.footerSpace} />
      </ScrollView>
    </SafeAreaView>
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

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000' },
  center: { flex: 1, backgroundColor: '#101010', alignItems: 'center', justifyContent: 'center' },
  header: { height: 52, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: '#1E1E1E' },
  backButton: { width: 35 },
  backText: { color: '#FFF', fontSize: 32, lineHeight: 36 },
  headerTitle: { color: '#FFF', fontSize: 13, fontWeight: '800', letterSpacing: 1.2 },
  headerSpacer: { width: 35 },
  intro: { paddingHorizontal: 20, paddingTop: 25, paddingBottom: 18 },
  eyebrow: { color: BLUE, fontSize: 10, fontWeight: '900', letterSpacing: 1.4 },
  title: { color: '#FFF', fontSize: 25, fontWeight: '900', marginTop: 7 },
  subtitle: { color: '#929292', fontSize: 12, marginTop: 6 },
  periodRow: { flexDirection: 'row', marginHorizontal: 18, gap: 7, marginBottom: 16 },
  periodButton: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: 18, backgroundColor: '#202020' },
  periodButtonActive: { backgroundColor: BLUE },
  periodText: { color: '#AAA', fontSize: 10, fontWeight: '800' },
  periodTextActive: { color: '#FFF' },
  chartCard: { marginHorizontal: 16, backgroundColor: '#111', borderWidth: 1, borderColor: '#242424', borderRadius: 14, padding: 16 },
  chartTitleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  cardEyebrow: { color: '#929292', fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  chartTotal: { color: '#FFF', fontSize: 25, fontWeight: '900', marginTop: 6 },
  periodCaption: { color: '#777', fontSize: 10 },
  metricSwitch: { flexDirection: 'row', gap: 8, marginTop: 18 },
  metricButton: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, backgroundColor: '#252525' },
  metricButtonActive: { backgroundColor: BLUE },
  metricUnavailable: { opacity: 0.45 },
  metricText: { color: '#CCC', fontSize: 10, fontWeight: '800' },
  metricTextActive: { color: '#FFF' },
  chart: { height: 175, flexDirection: 'row', alignItems: 'flex-end', marginTop: 20, borderBottomWidth: 1, borderBottomColor: '#303030', paddingHorizontal: 2 },
  chartColumn: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'flex-end' },
  barArea: { width: '54%', height: 140, justifyContent: 'flex-end', backgroundColor: '#191919', borderTopLeftRadius: 4, borderTopRightRadius: 4, overflow: 'hidden' },
  bar: { width: '100%', backgroundColor: '#078DF0', borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  barLabel: { color: '#888', fontSize: 9, marginTop: 8, marginBottom: 6 },
  chartNote: { color: '#666', fontSize: 9, marginTop: 10 },
  section: { marginHorizontal: 18, marginTop: 26 },
  sectionTitle: { color: '#FFF', fontSize: 12, fontWeight: '900', letterSpacing: 1, marginBottom: 12 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statCard: { width: '48%', minHeight: 86, backgroundColor: '#1B1B1B', borderRadius: 11, padding: 14, justifyContent: 'center' },
  statValue: { color: '#FFF', fontSize: 20, fontWeight: '900' },
  statLabel: { color: '#929292', fontSize: 10, marginTop: 5 },
  volumeCard: { backgroundColor: '#18283F', borderRadius: 12, padding: 16, marginTop: 12 },
  volumeLabel: { color: '#A9C8F3', fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  volumeValue: { color: '#FFF', fontSize: 25, fontWeight: '900', marginTop: 6 },
  volumeHint: { color: '#A9C8F3', fontSize: 10, marginTop: 5 },
  emptyState: { marginHorizontal: 18, marginTop: 20, padding: 18, borderRadius: 12, backgroundColor: '#1B1B1B' },
  emptyTitle: { color: '#FFF', fontSize: 13, fontWeight: '800' },
  emptyText: { color: '#929292', fontSize: 11, marginTop: 6 },
  footerSpace: { height: 40 },
  muscleCard: {
  backgroundColor: '#111',
  borderWidth: 1,
  borderColor: '#242424',
  borderRadius: 14,
  padding: 16,
},
muscleTotal: {
  color: '#FFF',
  fontSize: 30,
  fontWeight: '900',
},
muscleSubtitle: {
  color: '#AAA',
  fontSize: 11,
  marginTop: 2,
},
muscleExplanation: {
  color: '#666',
  fontSize: 9,
  marginTop: 8,
  marginBottom: 20,
},
muscleEmpty: {
  color: '#929292',
  fontSize: 11,
  paddingVertical: 20,
},
muscleList: {
  gap: 19,
},
muscleItem: {
  gap: 7,
},
muscleHeader: {
  flexDirection: 'row',
  justifyContent: 'space-between',
  alignItems: 'center',
},
muscleName: {
  color: '#EEE',
  fontSize: 12,
  fontWeight: '700',
  textTransform: 'capitalize',
},
muscleValue: {
  color: BLUE,
  fontSize: 12,
  fontWeight: '800',
},
muscleBarBackground: {
  height: 7,
  backgroundColor: '#292929',
  borderRadius: 5,
  overflow: 'hidden',
},
muscleBar: {
  height: '100%',
  backgroundColor: BLUE,
  borderRadius: 5,
},
muscleMeta: {
  color: '#777',
  fontSize: 9,
},
});
