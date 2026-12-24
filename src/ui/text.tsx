import { Text, type TextProps, type TextStyle } from 'react-native';

import { font, usePalette, useTextScale, type Palette } from './theme';

const variants = {
  hero: { fontFamily: font.serifLight, fontSize: 80, lineHeight: 84, letterSpacing: -4 },
  figure: { fontFamily: font.serifLight, fontSize: 46, lineHeight: 52, letterSpacing: -1.6 },
  title: { fontFamily: font.serif, fontSize: 34, lineHeight: 38, letterSpacing: -0.9 },
  head: { fontFamily: font.serif, fontSize: 25, lineHeight: 30, letterSpacing: -0.5 },
  body: { fontFamily: font.sans, fontSize: 16, lineHeight: 23, letterSpacing: 0 },
  strong: { fontFamily: font.sansMedium, fontSize: 16, lineHeight: 23, letterSpacing: 0 },
  small: { fontFamily: font.sans, fontSize: 14, lineHeight: 20, letterSpacing: 0 },
  label: { fontFamily: font.sansMedium, fontSize: 14, lineHeight: 19, letterSpacing: 0 },
  tiny: { fontFamily: font.sansMedium, fontSize: 12.5, lineHeight: 16, letterSpacing: 0 },
} satisfies Record<string, TextStyle>;

export type Variant = keyof typeof variants;
type Props = TextProps & { v?: Variant; c?: keyof Palette | (string & {}); center?: boolean; heading?: boolean; num?: boolean; /** Ignore the in-app text size. Only for labels repeated at full size elsewhere. */ fixed?: boolean };

/** Big display type grows less than reading text so large-text layouts still fit. */
const growth: Partial<Record<Variant, number>> = { hero: 0.15, figure: 0.35, title: 0.5, head: 0.7, tiny: 0.2 };

export function T({ v = 'body', c = 'ink', center, heading, num, fixed, style, ...rest }: Props) {
  const p = usePalette();
  const chosen = useTextScale();
  const scale = fixed ? 1 : 1 + (chosen - 1) * (growth[v] ?? 1);
  const base = variants[v];
  const color = c in p ? p[c as keyof Palette] : c;
  return (
    <Text
      accessibilityRole={heading ? 'header' : undefined}
      maxFontSizeMultiplier={v === 'hero' ? 1.15 : v === 'figure' || v === 'title' ? 1.5 : 2.2}
      {...rest}
      style={[
        base,
        { color, fontSize: base.fontSize * scale, lineHeight: base.lineHeight * scale },
        num && { fontVariant: ['tabular-nums', 'lining-nums'] },
        center && { textAlign: 'center' },
        style,
      ]}
    />
  );
}
