import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { REPDB_EXERCISE_IMAGES } from '@/lib/repdb-images';

type Props = {
  repdbId?: string | null;
  size?: number;
};

/** Displays a locally bundled RepDB illustration. Custom exercises get a safe fallback. */
export default function ExerciseImage({ repdbId, size = 58 }: Props) {
  const images = repdbId ? REPDB_EXERCISE_IMAGES[repdbId] : undefined;
  const source = images?.peak ?? images?.main ?? images?.start;

  if (!source) {
    return (
      <View style={[styles.fallback, { width: size, height: size, borderRadius: 10 }]}>
        <View style={styles.fallbackMark} />
      </View>
    );
  }

  return (
    <Image
      source={source}
      contentFit="contain"
      transition={120}
      style={{ width: size, height: size, borderRadius: 10, backgroundColor: '#242424' }}
    />
  );
}

const styles = StyleSheet.create({
  fallback: {
    backgroundColor: '#242424',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackMark: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#579BFF',
  },
});
