import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import Body, { ExtendedBodyPart, Slug } from 'react-native-body-highlighter';
import { Text } from '@/components/app-text';
import { MuscleVolume } from '@/types/analytics';

import { colors } from '@/theme/colors';
import {
  formatSets,
  getIntensityStep,
  HEATMAP_THEME,
  HEVY_SCALE,
  MUSCLE_ALIASES,
  MUSCLE_LABELS,
  MuscleSlug,
  NON_MUSCLE_PARTS,
  normalizeMuscleName,
} from './muscleMapping';

interface Props {
  muscles: MuscleVolume[];
  isLoading?: boolean;
  error?: string | null;
  gender?: 'male' | 'female';
  compact?: boolean;
}

const ALL_MUSCLE_SLUGS = Object.keys(MUSCLE_LABELS) as MuscleSlug[];
const NON_MUSCLE_SET = new Set<Slug>(NON_MUSCLE_PARTS);

const ALIAS_TO_SLUG: Record<string, MuscleSlug> = (() => {
  const map: Record<string, MuscleSlug> = {};
  (Object.entries(MUSCLE_ALIASES) as [MuscleSlug, string[]][]).forEach(
    ([slug, aliases]) => {
      aliases.forEach((alias) => {
        map[normalizeMuscleName(alias)] = slug;
      });
    }
  );
  return map;
})();

interface RankedRowProps {
  slug: MuscleSlug;
  sets: number;
  maxValue: number;
  totalSets: number;
  isSelected: boolean;
  onPress: (slug: MuscleSlug) => void;
}


const RankedMuscleRow = React.memo(function RankedMuscleRow({
  slug,
  sets,
  maxValue,
  totalSets,
  isSelected,
  onPress,
}: RankedRowProps) {
  const step = getIntensityStep(sets, maxValue);
  const label = MUSCLE_LABELS[slug];
  const percent = totalSets > 0 ? Math.round((sets / totalSets) * 100) : 0;
  const barWidth = `${Math.max(5, Math.round((sets / maxValue) * 100))}%` as const;

  const handlePress = useCallback(() => onPress(slug), [onPress, slug]);

  return (
    <TouchableOpacity
      activeOpacity={0.75}
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${formatSets(sets)} sets, ${percent}%`}
      accessibilityState={{ selected: isSelected }}
      style={[styles.rankedRow, isSelected && styles.rankedRowSelected]}
    >
      <View style={styles.rankedHeader}>
        <Text
          style={[styles.rankedName, isSelected && styles.rankedNameSelected]}
        >
          {label}
        </Text>
        <Text style={styles.rankedSets}>
          {formatSets(sets)} {sets === 1 ? 'set' : 'sets'}{' '}
          <Text style={styles.rankedPercent}>({percent}%)</Text>
        </Text>
      </View>

      <View style={styles.barTrack}>
        <View
          style={[
            styles.barFill,
            { width: barWidth, backgroundColor: HEVY_SCALE[step] },
          ]}
        />
      </View>
    </TouchableOpacity>
  );
});

export default function MuscleHeatmap({
  muscles,
  isLoading,
  error,
  gender = 'male',
  compact = false,
}: Props) {
  const { width } = useWindowDimensions();
  const [selectedSlug, setSelectedSlug] = useState<MuscleSlug | null>(null);

  // Subtle fade-in pulse when live workout sets update
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const prevTotalRef = useRef<number>(0);

  // Compute exact scale so Front & Back sit cleanly side-by-side like Hevy
  // Native SVG width at scale=1 is 200px
  const bodyScale = useMemo(() => {
    const usableWidth = Math.max(260, width - 56);
    const perBodyWidth = usableWidth / 2;
    return Number(Math.min(1.08, Math.max(0.62, perBodyWidth / 205)).toFixed(2));
  }, [width]);

  const { muscleValues, totalSets, maxValue, unmatchedNames } = useMemo(() => {
    const values = {} as Record<MuscleSlug, number>;
    ALL_MUSCLE_SLUGS.forEach((slug) => {
      values[slug] = 0;
    });

    const unmatched = new Set<string>();

    (muscles ?? []).forEach((item) => {
      if (!item?.muscle) return;
      const normalized = normalizeMuscleName(item.muscle);
      const slug = ALIAS_TO_SLUG[normalized];
      const sets = Math.max(0, Number(item.effectiveSets) || 0);

      if (slug) {
        values[slug] += sets;
      } else {
        unmatched.add(item.muscle);
      }
    });

    let total = 0;
    let max = 0;
    ALL_MUSCLE_SLUGS.forEach((slug) => {
      const val = Math.round(values[slug] * 10) / 10;
      values[slug] = val;
      total += val;
      if (val > max) max = val;
    });

    return {
      muscleValues: values,
      totalSets: Math.round(total * 10) / 10,
      maxValue: max,
      unmatchedNames: Array.from(unmatched),
    };
  }, [muscles]);

  useEffect(() => {
    if (__DEV__ && unmatchedNames.length > 0) {
      console.warn(
        `[MuscleHeatmap] Unmatched muscle name(s) from API: ${unmatchedNames.join(', ')}`
      );
    }
  }, [unmatchedNames]);

  useEffect(() => {
    if (prevTotalRef.current !== totalSets) {
      prevTotalRef.current = totalSets;
      pulseAnim.setValue(0.82);
      Animated.timing(pulseAnim, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true,
      }).start();
    }
  }, [totalSets, pulseAnim]);

  // Build ExtendedBodyPart[] with Hevy-style silver/blue palette + selection outline
  const bodyData = useMemo<ExtendedBodyPart[]>(() => {
    const parts: ExtendedBodyPart[] = [];

    // Shade non-muscle extremities slightly darker than silver musculature
    NON_MUSCLE_PARTS.forEach((slug) => {
      parts.push({
        slug,
        styles: {
          fill:
            slug === 'hair'
              ? HEATMAP_THEME.hairFill
              : HEATMAP_THEME.extremityFill,
          stroke: HEATMAP_THEME.muscleSeamStroke,
          strokeWidth: 0.8,
        },
      });
    });

    ALL_MUSCLE_SLUGS.forEach((slug) => {
      const value = muscleValues[slug] ?? 0;
      const step = getIntensityStep(value, maxValue);
      const isSelected = selectedSlug === slug;

      if (step > 0 || isSelected) {
        parts.push({
          slug,
          styles: {
            fill: HEVY_SCALE[step],
            stroke: isSelected
              ? HEATMAP_THEME.selectedStroke
              : HEATMAP_THEME.muscleSeamStroke,
            strokeWidth: isSelected ? 2.4 : 0.9,
          },
        });
      }
    });

    return parts;
  }, [muscleValues, maxValue, selectedSlug]);

  const rankedMuscles = useMemo(() => {
    return ALL_MUSCLE_SLUGS.filter((slug) => muscleValues[slug] > 0)
      .map((slug) => ({ slug, sets: muscleValues[slug] }))
      .sort((a, b) => b.sets - a.sets);
  }, [muscleValues]);

  const handleBodyPartPress = useCallback((bodyPart: ExtendedBodyPart) => {
    const slug = bodyPart.slug;
    if (!slug || NON_MUSCLE_SET.has(slug)) return;
    const muscleSlug = slug as MuscleSlug;
    setSelectedSlug((prev) => (prev === muscleSlug ? null : muscleSlug));
  }, []);

  const handleRowPress = useCallback((slug: MuscleSlug) => {
    setSelectedSlug((prev) => (prev === slug ? null : slug));
  }, []);

  const handleClear = useCallback(() => {
    setSelectedSlug(null);
  }, []);

  if (isLoading) {
    return (
      <View style={[styles.container, styles.stateBox]}>
        <ActivityIndicator size="small" color={HEATMAP_THEME.accent} />
        <Text style={styles.stateText}>Loading muscle distribution...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={[styles.container, styles.stateBox]}>
        <Text style={styles.errorText}>{error}</Text>
      </View>
    );
  }

  const selectedSets = selectedSlug ? muscleValues[selectedSlug] ?? 0 : 0;
  const selectedStep = getIntensityStep(selectedSets, maxValue);
  const selectedPercent =
    selectedSlug && totalSets > 0
      ? Math.round((selectedSets / totalSets) * 100)
      : 0;

  
  if (compact) {
    return (
      <View style={styles.compactContainer}>
        <Animated.View style={[styles.compactStage, { opacity: pulseAnim }]}>
          <Body
            data={bodyData}
            side="front"
            gender={gender}
            scale={1}
            border="none"
            defaultFill={HEVY_SCALE[0]}
            defaultStroke={HEATMAP_THEME.muscleSeamStroke}
            defaultStrokeWidth={1}
            disabledParts={NON_MUSCLE_PARTS}
          />
          <Body
            data={bodyData}
            side="back"
            gender={gender}
            scale={1}
            border="none"
            defaultFill={HEVY_SCALE[0]}
            defaultStroke={HEATMAP_THEME.muscleSeamStroke}
            defaultStrokeWidth={1}
            disabledParts={NON_MUSCLE_PARTS}
          />
        </Animated.View>
      </View>
    );
  }
  

  return (
    <View style={styles.container}>
      <View style={styles.stageWrapper}>
        {/* Tapping empty black space behind the bodies clears selection */}
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={handleClear}
          accessible={false}
        />

        <Animated.View style={[styles.bodiesRow, { opacity: pulseAnim }]}>
          <View style={styles.bodyColumn}>
            <Body
              data={bodyData}
              side="front"
              gender={gender}
              scale={bodyScale}
              border={HEATMAP_THEME.bodyBorder}
              defaultFill={HEVY_SCALE[0]}
              defaultStroke={HEATMAP_THEME.muscleSeamStroke}
              defaultStrokeWidth={0.9}
              disabledParts={NON_MUSCLE_PARTS}
              onBodyPartPress={handleBodyPartPress}
            />
          </View>

          <View style={styles.bodyColumn}>
            <Body
              data={bodyData}
              side="back"
              gender={gender}
              scale={bodyScale}
              border={HEATMAP_THEME.bodyBorder}
              defaultFill={HEVY_SCALE[0]}
              defaultStroke={HEATMAP_THEME.muscleSeamStroke}
              defaultStrokeWidth={0.9}
              disabledParts={NON_MUSCLE_PARTS}
              onBodyPartPress={handleBodyPartPress}
            />
          </View>
        </Animated.View>
      </View>

      {selectedSlug ? (
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={handleClear}
          accessibilityRole="button"
          accessibilityLabel={`Selected ${MUSCLE_LABELS[selectedSlug]}, ${formatSets(
            selectedSets
          )} sets, ${selectedPercent} percent. Tap to clear`}
          style={styles.infoCard}
        >
          <View style={styles.infoCardLeft}>
            <View
              style={[
                styles.infoSwatch,
                { backgroundColor: HEVY_SCALE[selectedStep] },
              ]}
            />
            <Text style={styles.infoName}>{MUSCLE_LABELS[selectedSlug]}</Text>
          </View>
          <Text style={styles.infoStats}>
            {formatSets(selectedSets)} {selectedSets === 1 ? 'set' : 'sets'} ·{' '}
            {selectedPercent}%
          </Text>
        </TouchableOpacity>
      ) : null}

      <View style={styles.legend}>
        <Text style={styles.legendText}>Less trained</Text>
        <View style={styles.legendGradient}>
          {HEVY_SCALE.map((color, idx) => (
            <View
              key={color}
              accessibilityLabel={`Intensity level ${idx}`}
              style={[styles.legendBlock, { backgroundColor: color }]}
            />
          ))}
        </View>
        <Text style={styles.legendText}>More trained</Text>
      </View>

      {totalSets <= 0 ? (
        <Text style={styles.emptyState}>
          Log a set to see which muscles you&apos;re training
        </Text>
      ) : (
        <View style={styles.rankedSection}>
          {rankedMuscles.map((item) => (
            <RankedMuscleRow
              key={item.slug}
              slug={item.slug}
              sets={item.sets}
              maxValue={maxValue}
              totalSets={totalSets}
              isSelected={selectedSlug === item.slug}
              onPress={handleRowPress}
            />
          ))}
        </View>
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  container: {
    backgroundColor: HEATMAP_THEME.cardBg,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: HEATMAP_THEME.cardBorder,
    paddingVertical: 16,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  stateBox: {
    minHeight: 220,
    justifyContent: 'center',
    gap: 10,
  },
  stateText: {
    color: colors.textSecondary,
    fontSize: 13,
  },
  errorText: {
    color: colors.danger,
    fontSize: 13,
    textAlign: 'center',
  },
  stageWrapper: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bodiesRow: {
    flexDirection: 'row',
    width: '100%',
    justifyContent: 'space-evenly',
    alignItems: 'center',
  },
  bodyColumn: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoCard: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surfacePrimary,
    borderWidth: 1,
    borderColor: colors.primaryMuted,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 8,
  },
  infoCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  infoSwatch: {
    width: 10,
    height: 10,
    borderRadius: 3,
  },
  infoName: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  infoStats: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 10,
  },
  legendGradient: {
    flexDirection: 'row',
    gap: 3,
  },
  legendBlock: {
    width: 17,
    height: 7,
    borderRadius: 2,
  },
  legendText: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '500',
  },
  emptyState: {
    color: colors.textSecondary,
    fontSize: 13,
    marginTop: 14,
    textAlign: 'center',
  },
  rankedSection: {
    width: '100%',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    gap: 8,
  },
  rankedRow: {
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  rankedRowSelected: {
    backgroundColor: colors.surfacePrimary,
    borderColor: colors.primaryMuted,
  },
  rankedHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 5,
  },
  rankedName: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '500',
  },
  rankedNameSelected: {
    color: colors.primary,
    fontWeight: '600',
  },
  rankedSets: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  rankedPercent: {
    color: colors.textSecondary,
    fontWeight: '500',
  },
  barTrack: {
    width: '100%',
    height: 5,
    backgroundColor: colors.surfaceElevated,
    borderRadius: 3,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 3,
  },
  compactContainer: {
    width: 52,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  compactStage: {
    width: 420,
    height: 400,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    transform: [{ scale: 0.11 }],
  },
});