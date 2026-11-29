import React, { useMemo, useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from '@/components/app-text';
import { WorkoutResponse } from '@/types/workout';

interface WorkoutCalendarProps {
  workouts: WorkoutResponse[];
  onWorkoutPress: (workoutId: string) => void;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const WEEKDAY_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

const getDateKey = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getMonthStart = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), 1);

export default function WorkoutCalendar({
  workouts,
  onWorkoutPress,
}: WorkoutCalendarProps) {
  const [visibleMonth, setVisibleMonth] = useState(() => getMonthStart(new Date()));
  const [selectedDate, setSelectedDate] = useState(() => getDateKey(new Date()));

  const workoutsByDate = useMemo(() => {
    const grouped = new Map<string, WorkoutResponse[]>();

    workouts.forEach((workout) => {
      const key = getDateKey(new Date(workout.startedAt));
      const existing = grouped.get(key) ?? [];
      existing.push(workout);
      grouped.set(key, existing);
    });

    grouped.forEach((items) =>
      items.sort(
        (a, b) =>
          new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime()
      )
    );

    return grouped;
  }, [workouts]);

  const calendarDays = useMemo(() => {
    const year = visibleMonth.getFullYear();
    const month = visibleMonth.getMonth();
    const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const totalCells = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;

    return Array.from({ length: totalCells }, (_, index) => {
      const dayNumber = index - firstWeekday + 1;
      if (dayNumber < 1 || dayNumber > daysInMonth) return null;

      const date = new Date(year, month, dayNumber);
      return {
        date,
        key: getDateKey(date),
        dayNumber,
      };
    });
  }, [visibleMonth]);

  const monthWorkouts = useMemo(
    () =>
      workouts.filter((workout) => {
        const date = new Date(workout.startedAt);
        return (
          date.getFullYear() === visibleMonth.getFullYear() &&
          date.getMonth() === visibleMonth.getMonth()
        );
      }),
    [workouts, visibleMonth]
  );

  const monthActiveDays = useMemo(() => {
    const dates = new Set(monthWorkouts.map((workout) =>
      getDateKey(new Date(workout.startedAt))
    ));
    return dates.size;
  }, [monthWorkouts]);

  const selectedWorkouts = workoutsByDate.get(selectedDate) ?? [];
  const todayKey = getDateKey(new Date());

  const changeMonth = (amount: number) => {
    setVisibleMonth((current) =>
      new Date(current.getFullYear(), current.getMonth() + amount, 1)
    );
  };

  const formatTime = (value: string) =>
    new Date(value).toLocaleTimeString('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
    });

  const formatSelectedDate = () => {
    const [year, month, day] = selectedDate.split('-').map(Number);
    return new Date(year, month - 1, day).toLocaleDateString('en-IN', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
  };

  return (
    <View style={styles.container}>
      <View style={styles.headingRow}>
        <Text style={styles.sectionTitle}>WORKOUT CALENDAR</Text>
      </View>

      <View style={styles.calendarCard}>
        <View style={styles.monthHeader}>
          <TouchableOpacity
            style={styles.monthButton}
            onPress={() => changeMonth(-1)}
            accessibilityLabel="Previous month"
          >
            <Text style={styles.monthArrow}>‹</Text>
          </TouchableOpacity>

          <Text style={styles.monthTitle}>
            {MONTH_NAMES[visibleMonth.getMonth()]} {visibleMonth.getFullYear()}
          </Text>

          <TouchableOpacity
            style={styles.monthButton}
            onPress={() => changeMonth(1)}
            accessibilityLabel="Next month"
          >
            <Text style={styles.monthArrow}>›</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.calendarGrid}>
          {WEEKDAY_LABELS.map((label, index) => (
            <View key={`${label}-${index}`} style={styles.calendarCell}>
              <Text style={styles.weekdayLabel}>{label}</Text>
            </View>
          ))}

          {calendarDays.map((day, index) => {
            if (!day) {
              return <View key={`empty-${index}`} style={styles.calendarCell} />;
            }

            const hasWorkout = workoutsByDate.has(day.key);
            const isSelected = selectedDate === day.key;
            const isToday = todayKey === day.key;

            return (
              <TouchableOpacity
                key={day.key}
                style={styles.calendarCell}
                onPress={() => setSelectedDate(day.key)}
                activeOpacity={0.75}
                accessibilityLabel={`${day.dayNumber}${hasWorkout ? ', workout completed' : ''}`}
              >
                <View
                  style={[
                    styles.dayCircle,
                    hasWorkout && styles.activeDayCircle,
                    isSelected && styles.selectedDayCircle,
                    isToday && !isSelected && styles.todayCircle,
                  ]}
                >
                  <Text
                    style={[
                      styles.dayNumber,
                      hasWorkout && styles.activeDayText,
                      isSelected && styles.selectedDayText,
                    ]}
                  >
                    {day.dayNumber}
                  </Text>
                </View>
                <View
                  style={[
                    styles.workoutIndicator,
                    hasWorkout && styles.workoutIndicatorActive,
                  ]}
                />
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.legendRow}>
          <View style={styles.legendDot} />
          <Text style={styles.legendText}>Workout completed</Text>
          <View style={styles.todayLegend} />
          <Text style={styles.legendText}>Today</Text>
        </View>
      </View>

      <View style={styles.monthStats}>
        <View style={styles.monthStat}>
          <Text style={styles.monthStatValue}>{monthWorkouts.length}</Text>
          <Text style={styles.monthStatLabel}>WORKOUTS THIS MONTH</Text>
        </View>
        <View style={styles.monthStatDivider} />
        <View style={styles.monthStat}>
          <Text style={styles.monthStatValue}>{monthActiveDays}</Text>
          <Text style={styles.monthStatLabel}>ACTIVE DAYS</Text>
        </View>
      </View>

      <View style={styles.selectedDaySection}>
        <Text style={styles.selectedDateTitle}>{formatSelectedDate()}</Text>

        {selectedWorkouts.length === 0 ? (
          <View style={styles.emptyDay}>
            <Text style={styles.emptyDayText}>
              No completed workouts on this day.
            </Text>
          </View>
        ) : (
          selectedWorkouts.map((workout) => (
            <TouchableOpacity
              key={workout.id}
              style={styles.workoutRow}
              onPress={() => onWorkoutPress(workout.id)}
              activeOpacity={0.8}
            >
              <View style={styles.workoutIcon}>
                <Text style={styles.workoutIconText}>✓</Text>
              </View>
              <View style={styles.workoutInfo}>
                <Text style={styles.workoutTitle}>
                  {workout.sourceRoutineId ? 'Routine Workout' : 'Empty Workout'}
                </Text>
                <Text style={styles.workoutMeta}>
                  {formatTime(workout.startedAt)} · {workout.totalSets} sets ·{' '}
                  {Math.round(workout.totalVolumeKg).toLocaleString()} kg
                </Text>
              </View>
              <Text style={styles.workoutChevron}>›</Text>
            </TouchableOpacity>
          ))
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 14,
  },
  headingRow: {
    marginBottom: 0,
  },
  sectionTitle: {
    color: '#929292',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  calendarCard: {
    backgroundColor: '#1B1B1B',
    borderRadius: 14,
    padding: 14,
  },
  monthHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  monthButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#242424',
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthArrow: {
    color: '#FFFFFF',
    fontSize: 26,
    lineHeight: 29,
  },
  monthTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  calendarCell: {
    width: `${100 / 7}%`,
    height: 43,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekdayLabel: {
    color: '#777777',
    fontSize: 11,
    fontWeight: '800',
  },
  dayCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeDayCircle: {
    backgroundColor: '#315F9C',
  },
  selectedDayCircle: {
    backgroundColor: '#579BFF',
  },
  todayCircle: {
    borderWidth: 1,
    borderColor: '#579BFF',
  },
  dayNumber: {
    color: '#D5D5D5',
    fontSize: 12,
    fontWeight: '600',
  },
  activeDayText: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  selectedDayText: {
    color: '#FFFFFF',
    fontWeight: '900',
  },
  workoutIndicator: {
    width: 4,
    height: 4,
    borderRadius: 2,
    marginTop: 1,
    backgroundColor: 'transparent',
  },
  workoutIndicatorActive: {
    backgroundColor: '#579BFF',
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 10,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#579BFF',
  },
  legendText: {
    color: '#777777',
    fontSize: 10,
    marginRight: 8,
  },
  todayLegend: {
    width: 9,
    height: 9,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#579BFF',
  },
  monthStats: {
    flexDirection: 'row',
    backgroundColor: '#1B1B1B',
    borderRadius: 12,
    paddingVertical: 15,
  },
  monthStat: {
    flex: 1,
    alignItems: 'center',
    gap: 5,
  },
  monthStatValue: {
    color: '#579BFF',
    fontSize: 22,
    fontWeight: '900',
  },
  monthStatLabel: {
    color: '#929292',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  monthStatDivider: {
    width: 1,
    backgroundColor: '#303030',
  },
  selectedDaySection: {
    gap: 9,
  },
  selectedDateTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  emptyDay: {
    backgroundColor: '#1B1B1B',
    borderRadius: 10,
    padding: 14,
  },
  emptyDayText: {
    color: '#777777',
    fontSize: 12,
  },
  workoutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1B1B1B',
    borderRadius: 10,
    padding: 12,
    gap: 11,
  },
  workoutIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#18283F',
    alignItems: 'center',
    justifyContent: 'center',
  },
  workoutIconText: {
    color: '#579BFF',
    fontSize: 15,
    fontWeight: '900',
  },
  workoutInfo: {
    flex: 1,
    gap: 4,
  },
  workoutTitle: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  workoutMeta: {
    color: '#929292',
    fontSize: 10,
  },
  workoutChevron: {
    color: '#777777',
    fontSize: 22,
  },
});
