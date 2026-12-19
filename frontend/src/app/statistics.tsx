import React, { useCallback, useMemo, useState } from 'react';

import { colors } from '@/theme/colors';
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
        <ActivityIndicator size="large" color={colors.primary} />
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
      loadMuscleAnalytics();
    }}
    tintColor={colors.primary}
    colors={[colors.primary]}
    progressBackgroundColor={colors.surface}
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
    <ActivityIndicator color={colors.primary} />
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
        color={colors.primary}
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
  {item.muscle.replace(/_/g, ' ')}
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
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  center: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    height: 54,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  backButton: {
    width: 36,
    justifyContent: 'center',
  },
  backText: {
    color: colors.text,
    fontSize: 30,
    lineHeight: 34,
  },
  headerTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: 0.4,
  },
  headerSpacer: {
    width: 36,
  },

  // Intro
  intro: {
    paddingHorizontal: 18,
    paddingTop: 22,
    paddingBottom: 16,
  },
  eyebrow: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.1,
  },
  title: {
    color: colors.text,
    fontSize: 24,
    fontWeight: '700',
    marginTop: 6,
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 13,
    marginTop: 5,
  },

  // Period selector
  periodRow: {
    flexDirection: 'row',
    marginHorizontal: 16,
    gap: 8,
    marginBottom: 16,
  },
  periodButton: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 9,
    borderRadius: 18,
    backgroundColor: colors.surfaceElevated,
  },
  periodButtonActive: {
    backgroundColor: colors.primary,
  },
  periodText: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '500',
  },
  periodTextActive: {
    color: colors.onPrimary,
    fontWeight: '600',
  },

  // Main chart card
  chartCard: {
    marginHorizontal: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: 14,
    padding: 16,
  },
  chartTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  cardEyebrow: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.7,
  },
  chartTotal: {
    color: colors.text,
    fontSize: 24,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    marginTop: 5,
  },
  periodCaption: {
    color: colors.textMuted,
    fontSize: 12,
  },
  metricSwitch: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 16,
  },
  metricButton: {
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 18,
    backgroundColor: colors.surfaceElevated,
  },
  metricButtonActive: {
    backgroundColor: colors.primary,
  },
  metricUnavailable: {
    opacity: 0.45,
  },
  metricText: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '500',
  },
  metricTextActive: {
    color: colors.onPrimary,
    fontWeight: '600',
  },
  chart: {
    height: 175,
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginTop: 20,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingHorizontal: 2,
  },
  chartColumn: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  barArea: {
    width: '54%',
    height: 140,
    justifyContent: 'flex-end',
    backgroundColor: colors.surfaceElevated,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
    overflow: 'hidden',
  },
  bar: {
    width: '100%',
    backgroundColor: colors.primary,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  barLabel: {
    color: colors.textSecondary,
    fontSize: 11,
    marginTop: 8,
    marginBottom: 6,
  },
  chartNote: {
    color: colors.textMuted,
    fontSize: 11,
    marginTop: 10,
  },

  // Sections & Overview
  section: {
    marginHorizontal: 16,
    marginTop: 24,
  },
  sectionTitle: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.7,
    marginBottom: 12,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  statCard: {
    width: '48.4%',
    minHeight: 84,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: 12,
    padding: 14,
    justifyContent: 'center',
  },
  statValue: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  statLabel: {
    color: colors.textSecondary,
    fontSize: 12,
    marginTop: 4,
  },
  volumeCard: {
    backgroundColor: colors.surfacePrimary,
    borderWidth: 1,
    borderColor: colors.primaryMuted,
    borderRadius: 12,
    padding: 16,
    marginTop: 10,
  },
  volumeLabel: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.7,
  },
  volumeValue: {
    color: colors.text,
    fontSize: 24,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    marginTop: 6,
  },
  volumeHint: {
    color: colors.textSecondary,
    fontSize: 12,
    marginTop: 4,
  },

  // Muscle Distribution
  muscleCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: 14,
    padding: 16,
  },
  muscleTotal: {
    color: colors.text,
    fontSize: 28,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  muscleSubtitle: {
    color: colors.textSecondary,
    fontSize: 13,
    marginTop: 2,
  },
  muscleExplanation: {
    color: colors.textMuted,
    fontSize: 11,
    marginTop: 6,
    marginBottom: 18,
  },
  muscleEmpty: {
    color: colors.textSecondary,
    fontSize: 13,
    paddingVertical: 18,
  },
  muscleList: {
    gap: 16,
  },
  muscleItem: {
    gap: 6,
  },
  muscleHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  muscleName: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '500',
    textTransform: 'capitalize',
  },
  muscleValue: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  muscleBarBackground: {
    height: 7,
    backgroundColor: colors.surfaceElevated,
    borderRadius: 5,
    overflow: 'hidden',
  },
  muscleBar: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 5,
  },
  muscleMeta: {
    color: colors.textMuted,
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },

  // Empty & footer
  emptyState: {
    marginHorizontal: 16,
    marginTop: 20,
    padding: 18,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  emptyTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  emptyText: {
    color: colors.textSecondary,
    fontSize: 13,
    marginTop: 6,
  },
  footerSpace: {
    height: 40,
  },
});