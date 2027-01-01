
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';

import { Text } from '@/components/app-text';
import { usePersonalRecords } from '@/hooks/usePersonalRecords';
import { PersonalRecordResponse, PersonalRecordType } from '@/types/personal-record';

const COLORS = {
  background: '#101010',
  surface: '#1B1B1B',
  elevated: '#242424',
  primary: '#F8CB46',
  text: '#FFFFFF',
  secondary: '#929292',
  muted: '#666666',
  border: '#303030',
  error: '#E47777',
};

const RECORD_LABELS: Record<PersonalRecordType, string> = {
  HEAVIEST_WEIGHT: 'Heaviest Weight',
  ESTIMATED_1RM: 'Estimated 1RM',
  BEST_SET_VOLUME: 'Best Set Volume',
  BEST_SESSION_VOLUME: 'Best Session Volume',
  MOST_REPS: 'Most Reps',
  MOST_SESSION_REPS: 'Most Session Reps',
  LONGEST_DURATION: 'Longest Duration',
  LONGEST_DISTANCE: 'Longest Distance',
  BEST_PACE: 'Best Pace',
};

function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = Math.floor(seconds % 60);

  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }

  if (minutes > 0) {
    return `${minutes}m ${remainingSeconds}s`;
  }

  return `${remainingSeconds}s`;
}

function formatDistance(meters: number): string {
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(2)} km`;
  }

  return `${meters.toFixed(0)} m`;
}

function formatPace(secondsPerKm: number): string {
  const totalSeconds = Math.round(secondsPerKm);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  return `${minutes}:${String(seconds).padStart(2, '0')} /km`;
}

function formatRecordValue(record: PersonalRecordResponse): string {
  const value = record.recordValue;

  switch (record.recordType) {
    case 'HEAVIEST_WEIGHT':
      return `${value.toFixed(2)} kg`;

    case 'ESTIMATED_1RM':
      return `${value.toFixed(2)} kg`;

    case 'BEST_SET_VOLUME':
    case 'BEST_SESSION_VOLUME':
      return `${value.toFixed(2)} kg`;

    case 'MOST_REPS':
    case 'MOST_SESSION_REPS':
      return `${Math.round(value)} reps`;

    case 'LONGEST_DURATION':
      return formatDuration(value);

    case 'LONGEST_DISTANCE':
      return formatDistance(value);

    case 'BEST_PACE':
      return formatPace(value);

    default:
      return String(value);
  }
}

function RecordCard({
  record,
}: {
  record: PersonalRecordResponse;
}) {
  return (
    <View style={styles.recordCard}>
      <View style={styles.recordHeader}>
        <Text style={styles.recordLabel}>
          {RECORD_LABELS[record.recordType]}
        </Text>

        <View style={styles.prBadge}>
          <Text style={styles.prBadgeText}>PR</Text>
        </View>
      </View>

      <Text style={styles.recordValue}>
        {formatRecordValue(record)}
      </Text>

      <Text style={styles.recordDate}>
        Achieved {new Date(record.achievedAt).toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        })}
      </Text>
    </View>
  );
}

interface Props {
  exerciseId: string;
}

export default function PersonalRecordsSection({
  exerciseId,
}: Props) {
  const { records, loading, error, refetch } =
    usePersonalRecords(exerciseId);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>PERSONAL RECORDS</Text>
          <Text style={styles.subtitle}>
            Your best performances for this exercise
          </Text>
        </View>

        {!loading && records.length > 0 && (
          <View style={styles.countBadge}>
            <Text style={styles.countText}>
              {records.length}
            </Text>
          </View>
        )}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={COLORS.primary} />
          <Text style={styles.helperText}>
            Loading personal records...
          </Text>
        </View>
      ) : error ? (
        <View style={styles.messageCard}>
          <Text style={styles.errorText}>{error}</Text>

          <Pressable onPress={refetch} style={styles.retryButton}>
            <Text style={styles.retryText}>TRY AGAIN</Text>
          </Pressable>
        </View>
      ) : records.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>
            No personal records yet
          </Text>
          <Text style={styles.helperText}>
            Complete a workout and beat a record to see it here.
          </Text>
        </View>
      ) : (
        <View style={styles.recordsGrid}>
          {records.map((record) => (
            <RecordCard key={record.id} record={record} />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 22,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 13,
  },
  title: {
    color: COLORS.secondary,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  subtitle: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 5,
  },
  countBadge: {
    backgroundColor: COLORS.elevated,
    borderRadius: 20,
    minWidth: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: '800',
  },
  recordsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  recordCard: {
    width: '48%',
    flexGrow: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  recordHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 5,
  },
  recordLabel: {
    color: COLORS.secondary,
    fontSize: 10,
    fontWeight: '700',
    flex: 1,
  },
  prBadge: {
    backgroundColor: '#3A321A',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 5,
  },
  prBadgeText: {
    color: COLORS.primary,
    fontSize: 9,
    fontWeight: '900',
  },
  recordValue: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '800',
    marginTop: 12,
  },
  recordDate: {
    color: COLORS.muted,
    fontSize: 10,
    marginTop: 6,
  },
  center: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 22,
    alignItems: 'center',
    gap: 9,
  },
  helperText: {
    color: COLORS.secondary,
    fontSize: 11,
    textAlign: 'center',
    lineHeight: 17,
  },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
  },
  emptyTitle: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 6,
  },
  messageCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    gap: 12,
  },
  errorText: {
    color: COLORS.error,
    fontSize: 12,
    textAlign: 'center',
  },
  retryButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 7,
  },
  retryText: {
    color: COLORS.background,
    fontSize: 10,
    fontWeight: '800',
  },
});
