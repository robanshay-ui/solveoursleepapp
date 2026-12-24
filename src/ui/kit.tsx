import { useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Switch, TextInput, View, type StyleProp, type ViewStyle } from 'react-native';

import { clockToMinutes, fmtMinutesClock, minutesToClock, fmtDuration, sayDuration } from '@/domain/time.ts';
import { Icon, type IconName } from './icons';
import { T } from './text';
import { font, usePalette, useTextScale } from './theme';

/* ---------- Buttons ---------- */

type ButtonProps = { label: string; onPress: () => void; kind?: 'primary' | 'outline' | 'quiet' | 'danger'; disabled?: boolean; icon?: IconName; hint?: string; style?: StyleProp<ViewStyle> };

export function Button({ label, onPress, kind = 'primary', disabled, icon, hint, style }: ButtonProps) {
  const p = usePalette();
  const solid = kind === 'primary';
  const color = solid ? p.onStrong : kind === 'outline' ? p.ink : p.accent;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      accessibilityHint={hint}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        solid && { backgroundColor: p.strong, paddingHorizontal: 20, minHeight: 52 },
        kind === 'outline' && { borderWidth: 1.5, borderColor: p.control, paddingHorizontal: 18, minHeight: 50 },
        (kind === 'quiet' || kind === 'danger') && { alignSelf: 'flex-start' },
        { opacity: disabled ? 0.45 : pressed ? 0.72 : 1 },
        style,
      ]}>
      <T v="strong" c={color} style={{ flexShrink: 1, textAlign: solid || kind === 'outline' ? 'center' : 'left' }}>
        {label}
      </T>
      {icon ? <Icon name={icon} size={18} color={color} /> : null}
    </Pressable>
  );
}

export function IconButton({ icon, label, onPress, disabled, color }: { icon: IconName; label: string; onPress: () => void; disabled?: boolean; color?: string }) {
  const p = usePalette();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.icon, { opacity: disabled ? 0.35 : pressed ? 0.6 : 1 }]}>
      <Icon name={icon} color={color ?? p.ink} />
    </Pressable>
  );
}

/* ---------- Choices ---------- */

/** On web, Space only works on role=button by default. Radios, checkboxes and tabs need it too. */
const spaceKey = (press: () => void) =>
  Platform.OS === 'web'
    ? ({
        onKeyDown: (e: { key: string; preventDefault: () => void }) => {
          if (e.key !== ' ') return;
          e.preventDefault();
          press();
        },
      } as object)
    : null;

type Option<V extends string> = { value: V; label: string };

export function Choices<V extends string>({ label, options, value, onChange, stretch }: { label: string; options: Option<V>[]; value: V | null; onChange: (v: V) => void; stretch?: boolean }) {
  const p = usePalette();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.wrap}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            aria-checked={on}
            onPress={() => onChange(o.value)}
            {...spaceKey(() => onChange(o.value))}
            style={({ pressed }) => [styles.choice, stretch && { flexGrow: 1 }, { borderColor: on ? p.strong : p.control, backgroundColor: on ? p.strong : 'transparent', opacity: pressed ? 0.7 : 1 }]}>
            <T v="label" c={on ? p.onStrong : p.ink} center>
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Toggles({ label, options, values, onToggle }: { label: string; options: Option<string>[]; values: string[]; onToggle: (v: string) => void }) {
  const p = usePalette();
  return (
    <View role="group" accessibilityLabel={label} style={styles.wrap}>
      {options.map((o) => {
        const on = values.includes(o.value);
        return (
          <Pressable
            key={o.value}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            aria-checked={on}
            onPress={() => onToggle(o.value)}
            {...spaceKey(() => onToggle(o.value))}
            style={({ pressed }) => [styles.choice, { flexDirection: 'row', gap: 6, borderColor: on ? p.strong : p.control, backgroundColor: on ? p.strong : 'transparent', opacity: pressed ? 0.7 : 1 }]}>
            {on ? <Icon name="check" size={14} color={p.onStrong} weight={2.4} /> : null}
            <T v="label" c={on ? p.onStrong : p.ink}>
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Underlined view switch, used where the choice changes what you are looking at. */
export function Segments<V extends string>({ label, options, value, onChange }: { label: string; options: Option<V>[]; value: V; onChange: (v: V) => void }) {
  const p = usePalette();
  return (
    <View accessibilityRole="tablist" accessibilityLabel={label} style={{ flexDirection: 'row', gap: 22, flexWrap: 'wrap' }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} accessibilityRole="tab" accessibilityState={{ selected: on }} aria-selected={on} onPress={() => onChange(o.value)} {...spaceKey(() => onChange(o.value))} style={{ minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 2.5, borderColor: on ? p.mark : 'transparent' }}>
            <T v="strong" c={on ? 'ink' : 'muted'}>
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

export function SwitchRow({ label, detail, value, onChange }: { label: string; detail?: string; value: boolean; onChange: (v: boolean) => void }) {
  const p = usePalette();
  return (
    <View style={[styles.row, { minHeight: 56 }]}>
      <View style={{ flex: 1, paddingVertical: 10 }}>
        <T v="strong">{label}</T>
        {detail ? <T v="small" c="muted">{detail}</T> : null}
      </View>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        trackColor={{ true: p.accent, false: p.control }}
        thumbColor="#FFFFFF"
        {...(Platform.OS === 'web' ? { activeThumbColor: '#FFFFFF' } : null)}
      />
    </View>
  );
}

/* ---------- Fields ---------- */

/** Accepts 10:45, 1045, 10.45 pm, 22:45. Returns "HH:MM" or null. */
export function parseClock(text: string, pm: boolean): string | null {
  const m = /^\s*(\d{1,2})(?:[:.\s]?(\d{2}))?\s*(a|p)?m?\s*$/i.exec(text);
  if (!m) return null;
  let h = Number(m[1]);
  const mi = Number(m[2] ?? 0);
  if (h > 23 || mi > 59) return null;
  if (h >= 1 && h <= 12) {
    const isPm = m[3] ? m[3].toLowerCase() === 'p' : pm;
    h = (h % 12) + (isPm ? 12 : 0);
  }
  return `${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}`;
}

export function TimeField({ label, value, onChange, step = 5 }: { label: string; value: string; onChange: (v: string) => void; step?: number }) {
  const p = usePalette();
  const scale = useTextScale();
  const minutes = clockToMinutes(value) ?? 0;
  const pm = minutes >= 720;
  const shown = fmtMinutesClock(minutes).slice(0, -3);
  const [draft, setDraft] = useState<string | null>(null);
  const [bad, setBad] = useState(false);
  const commit = () => {
    if (draft === null) return;
    const next = parseClock(draft, pm);
    setDraft(null);
    setBad(next === null);
    if (next) onChange(next);
  };
  const shift = (by: number) => {
    setBad(false);
    setDraft(null);
    onChange(minutesToClock(minutes + by));
  };
  return (
    <View>
      <View role="group" accessibilityLabel={label} style={{ flexDirection: 'row', alignItems: 'center' }}>
        <IconButton icon="minus" label={`${label}: ${step} minutes earlier`} onPress={() => shift(-step)} />
        <TextInput
          accessibilityLabel={`${label}, ${pm ? 'pm' : 'am'}`}
          value={draft ?? shown}
          onChangeText={setDraft}
          onBlur={commit}
          onSubmitEditing={commit}
          selectTextOnFocus
          keyboardType="numbers-and-punctuation"
          returnKeyType="done"
          maxLength={8}
          style={[styles.input, { width: 66 * Math.min(scale, 1.3), fontSize: 19 * Math.min(scale, 1.3), color: p.ink, borderColor: p.control }]}
        />
        <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${pm ? 'pm, change to am' : 'am, change to pm'}`} onPress={() => shift(720)} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
          <T v="strong" style={{ textDecorationLine: 'underline', textDecorationColor: p.control }}>
            {pm ? 'pm' : 'am'}
          </T>
        </Pressable>
        <IconButton icon="plus" label={`${label}: ${step} minutes later`} onPress={() => shift(step)} />
      </View>
      {bad ? (
        <T v="small" c="accent" accessibilityLiveRegion="polite">
          Use a time like 10:45. The last value was kept.
        </T>
      ) : null}
    </View>
  );
}

export function Stepper({ label, value, step, min, max, onChange, format = fmtDuration, say = sayDuration }: { label: string; value: number; step: number; min: number; max: number; onChange: (v: number) => void; format?: (v: number) => string; say?: (v: number) => string }) {
  // Values copied from a routine may sit between steps, so move to the next multiple.
  const down = Math.max(min, Math.ceil(value / step) * step - step);
  const up = Math.min(max, Math.floor(value / step) * step + step);
  return (
    <View role="group" accessibilityLabel={`${label}, ${say(value)}`} style={{ flexDirection: 'row', alignItems: 'center' }}>
      <IconButton icon="minus" label={`Less ${label.toLowerCase()}`} disabled={value <= min} onPress={() => onChange(down)} />
      <T v="strong" num center style={{ minWidth: 68 }} accessibilityLiveRegion="polite">
        {format(value)}
      </T>
      <IconButton icon="plus" label={`More ${label.toLowerCase()}`} disabled={value >= max} onPress={() => onChange(up)} />
    </View>
  );
}

export function Input({ label, value, onChange, placeholder, onSubmit, maxLength = 40, caps }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; onSubmit?: () => void; maxLength?: number; caps?: boolean }) {
  const p = usePalette();
  const scale = useTextScale();
  return (
    <TextInput
      accessibilityLabel={label}
      value={value}
      onChangeText={onChange}
      onSubmitEditing={onSubmit}
      placeholder={placeholder}
      placeholderTextColor={p.muted}
      maxLength={maxLength}
      autoCapitalize={caps ? 'characters' : 'sentences'}
      autoCorrect={!caps}
      returnKeyType="done"
      style={[styles.input, { textAlign: 'left', width: '100%', fontSize: 16 * scale, color: p.ink, borderColor: p.control, paddingHorizontal: 14 }]}
    />
  );
}

/** Label on the left, control on the right, wrapping when there is no room. */
export function Field({ label, detail, children, last }: { label: string; detail?: string; children: ReactNode; last?: boolean }) {
  const p = usePalette();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 8, paddingVertical: 8, borderColor: p.line, borderBottomWidth: last ? 0 : 1 }}>
      <View style={{ paddingVertical: 4, flexShrink: 1 }}>
        <T v="strong">{label}</T>
        {detail ? <T v="small" c="muted">{detail}</T> : null}
      </View>
      {children}
    </View>
  );
}

/* ---------- Structure ---------- */

export function Row({ left, right, detail, onPress, last, label }: { left: ReactNode; right?: ReactNode; detail?: ReactNode; onPress?: () => void; last?: boolean; label?: string }) {
  const p = usePalette();
  const body = (
    <>
      <View style={{ flex: 1 }}>
        {typeof left === 'string' ? <T v="strong">{left}</T> : left}
        {typeof detail === 'string' ? <T v="small" c="muted">{detail}</T> : detail}
      </View>
      {typeof right === 'string' ? <T v="strong" num style={{ textAlign: 'right', flexShrink: 1 }}>{right}</T> : right}
      {onPress ? <Icon name="next" size={16} color={p.muted} /> : null}
    </>
  );
  const style = [styles.row, { minHeight: 52, paddingVertical: 11, borderColor: p.line, borderBottomWidth: last ? 0 : 1 }];
  if (!onPress) return <View style={style}>{body}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [style, { opacity: pressed ? 0.6 : 1 }]}>
      {body}
    </Pressable>
  );
}

export function Section({ children, style, first }: { children: ReactNode; style?: StyleProp<ViewStyle>; first?: boolean }) {
  const p = usePalette();
  return <View style={[{ paddingVertical: 26, gap: 12, borderColor: p.line, borderTopWidth: first ? 0 : 1 }, style]}>{children}</View>;
}

export function Note({ children, tone = 'plain' }: { children: ReactNode; tone?: 'plain' | 'alert' }) {
  const p = usePalette();
  return (
    <View accessibilityLiveRegion="polite" style={{ backgroundColor: p.raised, borderRadius: 6, padding: 14, gap: 8, borderLeftWidth: tone === 'alert' ? 4 : 0, borderColor: p.mark }}>
      {typeof children === 'string' ? <T v="small">{children}</T> : children}
    </View>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 44, borderRadius: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 10 },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { maxWidth: '100%', minHeight: 44, borderWidth: 1.5, borderRadius: 8, paddingHorizontal: 14, paddingVertical: 8, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  input: { minHeight: 44, borderWidth: 1.5, borderRadius: 8, textAlign: 'center', fontFamily: font.sansMedium, fontVariant: ['tabular-nums'], paddingVertical: 8 },
});
