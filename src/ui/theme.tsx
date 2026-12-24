import { createContext, useContext, type ReactNode } from 'react';

import { useStore } from '@/store/store';

/** Tonal sets. Contrast on each background is at least 4.5:1 for text roles. */
export const day = {
  bg: '#F8F6EE',
  raised: '#EFEBDD',
  ink: '#142E32',
  muted: '#4E6463',
  line: '#CDD2C8',
  strong: '#123439',
  onStrong: '#F8F6EE',
  accent: '#A33512',
  control: '#8A9A90',
  mark: '#DF5326',
};
export type Palette = typeof day;
export const dusk: Palette = {
  bg: '#123439',
  raised: '#1C4448',
  ink: '#F8F6EE',
  muted: '#BFD2CB',
  line: '#3A5C5E',
  strong: '#FFBC89',
  onStrong: '#142E32',
  accent: '#FFBC89',
  control: '#7F9F9C',
  mark: '#FF8A5C',
};
/** League paper: a printed score sheet, not another app card. */
export const sheet: Palette = {
  bg: '#E3EAD9',
  raised: '#D5DFC9',
  ink: '#142E32',
  muted: '#43595A',
  line: '#A9BBA3',
  strong: '#142E32',
  onStrong: '#F8F6EE',
  accent: '#8F2D0E',
  control: '#6E867B',
  mark: '#DF5326',
};
/** Two chart identities, checked for color-vision separation (deutan/protan ΔE 13+). */
export const series = { a: '#007F8C', b: '#DF5326', quiet: '#8FAFA9' };

export const GUTTER = 22;
export const MAX_WIDTH = 460;

const ToneContext = createContext<Palette>(day);
export const Tone = ({ palette, children }: { palette: Palette; children: ReactNode }) => (
  <ToneContext.Provider value={palette}>{children}</ToneContext.Provider>
);
export const usePalette = () => useContext(ToneContext);

export const font = {
  serif: 'Newsreader-Regular',
  serifLight: 'Newsreader-Light',
  sans: 'Instrument-Regular',
  sansMedium: 'Instrument-Medium',
};

export function useTextScale(): number {
  return useStore().data?.settings.textScale ?? 1;
}
