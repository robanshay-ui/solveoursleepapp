import Svg, { Path } from 'react-native-svg';

const paths = {
  today: 'M3 17H21M6 20.5H18M5 14A7 7 0 0 1 19 14M12 2.5V4.5M3 6L5 8M21 6L19 8',
  patterns: 'M4 13V20M10 6V15M16 9V18M22 4V13',
  league: 'M4 3H20V21H4ZM4 9H20M12 9V21M8 6H10M14 6H16',
  tonight: 'M3 19H21M7 19A5 5 0 0 1 17 19M12 5V10M9 7.5L12 10.5L15 7.5',
  person: 'M12 11.5A4 4 0 1 0 12 3.5A4 4 0 0 0 12 11.5ZM4.5 20.5C5 16.5 8 14.5 12 14.5S19 16.5 19.5 20.5',
  back: 'M15 4.5L7.5 12L15 19.5',
  next: 'M9 4.5L16.5 12L9 19.5',
  close: 'M5.5 5.5L18.5 18.5M18.5 5.5L5.5 18.5',
  plus: 'M12 5V19M5 12H19',
  minus: 'M5 12H19',
  check: 'M4.5 12.5L10 18L19.5 7',
  lock: 'M6 11H18V20H6ZM8.5 11V8A3.5 3.5 0 0 1 15.5 8V11',
};
export type IconName = keyof typeof paths;

export function Icon({ name, size = 22, color, weight = 1.8 }: { name: IconName; size?: number; color: string; weight?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={weight} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <Path d={paths[name]} />
    </Svg>
  );
}

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <Svg width={size} height={size * 0.75} viewBox="0 0 32 24" fill="#DF5326" aria-hidden>
      <Path d="M1 15a15 15 0 0 1 30 0ZM1 17h30v3H1zm5 5h20v2H6z" />
    </Svg>
  );
}
