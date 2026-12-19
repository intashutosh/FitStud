import { Slug } from 'react-native-body-highlighter';

export type MuscleSlug = Exclude<
  Slug,
  'head' | 'hair' | 'hands' | 'feet' | 'knees' | 'ankles'
>;

export const NON_MUSCLE_PARTS: Slug[] = [
  'head',
  'hair',
  'hands',
  'feet',
  'knees',
  'ankles',
];

import { colors } from '@/theme/colors';

/**
 * 5-step intensity scale anchored on FitStud Blinkit Gold (#F8CB46):
 * Neutral sculpted silver -> pale gold -> Blinkit Gold -> deep gold -> burnished amber
 */
export const HEVY_SCALE = [
  '#B8B8BE', // 0: Untrained (neutral sculpted silver — no blue tint)
  '#FDE8A6', // 1: Low (1% - 25% of max)
  '#F8CB46', // 2: Moderate (26% - 50% of max — FitStud Blinkit Gold)
  '#E5A00D', // 3: High (51% - 75% of max)
  '#C67600', // 4: Peak (76% - 100% of max)
] as const;

export const HEATMAP_THEME = {
  cardBg: colors.background,       // '#000000'
  cardBorder: colors.borderSubtle, // '#1C1C1E'
  bodyBorder: colors.border,       // '#2C2C2E'
  muscleSeamStroke: '#141416',
  selectedStroke: colors.white,    // '#FFFFFF'
  extremityFill: '#6E6E73',
  hairFill: '#3A3A3C',
  accent: colors.primary,          // '#F8CB46'
} as const;

export const MUSCLE_LABELS: Record<MuscleSlug, string> = {
  chest: 'Chest',
  deltoids: 'Shoulders',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearm: 'Forearms',
  abs: 'Abs',
  obliques: 'Obliques',
  trapezius: 'Traps',
  'upper-back': 'Upper Back & Lats',
  'lower-back': 'Lower Back',
  gluteal: 'Glutes & Abductors',
  adductors: 'Adductors',
  quadriceps: 'Quadriceps',
  hamstring: 'Hamstrings',
  calves: 'Calves',
  tibialis: 'Tibialis Anterior',
  neck: 'Neck',
};

/**
 * Maps every RepDB muscle name from exercises.json + legacy FitStud aliases
 * to react-native-body-highlighter v3.2.0 slugs.
 */
export const MUSCLE_ALIASES: Record<MuscleSlug, string[]> = {
  chest: ['pectoralis major', 'pectoralis minor', 'pectorals', 'chest'],
  deltoids: [
    'anterior deltoid',
    'lateral deltoid',
    'posterior deltoid',
    'infraspinatus teres minor',
    'rotator cuff',
    'shoulders',
    'delts',
    'deltoids',
    'deltoid',
  ],
  biceps: ['biceps brachii', 'brachialis', 'biceps'],
  triceps: ['triceps brachii', 'triceps'],
  forearm: [
    'forearm flexors',
    'forearm extensors',
    'brachioradialis',
    'forearms',
    'forearm',
  ],
  abs: [
    'rectus abdominis',
    'transverse abdominis',
    'abs',
    'abdominals',
    'abdominal',
  ],
  obliques: ['obliques', 'oblique', 'serratus anterior'],
  trapezius: ['trapezius', 'traps'],
  'upper-back': [
    'latissimus dorsi',
    'rhomboids',
    'teres major',
    'lats',
    'upper back',
    'middle back',
  ],
  'lower-back': [
    'erector spinae',
    'quadratus lumborum',
    'lower back',
    'spinal erectors',
  ],
  gluteal: [
    'gluteus maximus',
    'gluteus medius',
    'gluteus minimus',
    'abductors',
    'glutes',
  ],
  adductors: ['adductors', 'adductor'],
  quadriceps: ['quadriceps', 'quads', 'hip flexors'],
  hamstring: ['hamstrings', 'hamstring'],
  calves: ['gastrocnemius', 'soleus', 'calves', 'calf'],
  tibialis: ['tibialis anterior', 'tibialis'],
  neck: ['neck', 'sternocleidomastoid'],
};

export function normalizeMuscleName(value: string): string {
  return value.toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
}

export function getIntensityStep(value: number, maxValue: number): 0 | 1 | 2 | 3 | 4 {
  if (value <= 0 || maxValue <= 0) return 0;
  const ratio = Math.min(value / maxValue, 1);
  if (ratio <= 0.25) return 1;
  if (ratio <= 0.5) return 2;
  if (ratio <= 0.75) return 3;
  return 4;
}

export function formatSets(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}` : rounded.toFixed(1);
}