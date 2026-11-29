import { forwardRef } from 'react';
import {
  StyleSheet,
  Text as RNText,
  TextInput as RNTextInput,
  type TextProps,
  type TextInputProps,
} from 'react-native';

import { fonts } from '@/theme/fonts';

// Custom fonts don't respond to fontWeight on React Native, so each weight
// has to be mapped to its own font family.
function familyFor(weight: unknown): string {
  switch (String(weight ?? '400')) {
    case '500':
      return fonts.medium;
    case '600':
      return fonts.semibold;
    case '700':
    case 'bold':
      return fonts.bold;
    case '800':
    case '900':
      return fonts.extrabold;
    default:
      return fonts.regular;
  }
}

function withFont(style: TextProps['style']) {
  const { fontWeight, fontFamily, ...rest } = StyleSheet.flatten(style) ?? {};
  // Respect an explicit fontFamily (e.g. the monospace code style).
  if (fontFamily) return style;
  return [rest, { fontFamily: familyFor(fontWeight) }];
}

export function Text(props: TextProps) {
  return <RNText {...props} style={withFont(props.style)} />;
}

export const TextInput = forwardRef<RNTextInput, TextInputProps>((props, ref) => (
  <RNTextInput ref={ref} {...props} style={withFont(props.style)} />
));
TextInput.displayName = 'TextInput';