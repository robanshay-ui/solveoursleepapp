import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { savePlan } from '@/domain/actions.ts';
import { deadlineOf, draftRow, draftRows, lockSlate, phaseOf, rowState, weekEvenings, type RowState } from '@/domain/league.ts';
import { savedPlan } from '@/domain/plan.ts';
import { RuleError } from '@/domain/score.ts';
import { typicalBedtime } from '@/domain/stats.ts';
import type { Data, Slate, SlateRow } from '@/domain/types.ts';
import { addDays, fmtClock, fmtDate, fmtDuration, fmtMinutesClock, zoneCity } from '@/domain/time.ts';
import { plural } from '@/features/words.ts';
import { ZonePicker } from '@/features/zone-picker.tsx';
import { nowOf, update, useClock, useData } from '@/store/store';
import { Button, Field, Note, Row, Section, SwitchRow, TimeField, Toggles } from '@/ui/kit';
import { SubScreen } from '@/ui/screen';
import { T } from '@/ui/text';
import { sheet, usePalette } from '@/ui/theme';

const PROBLEM = {
  gap: 'Clocks jump ahead then, so this time doesn’t exist.',
  invalid: 'This time isn’t valid.',
  'before-deadline': 'Targets have to come after the shared deadline, Sunday at 6 pm.',
  'wake-order': 'Waking up has to come after lights out. Check am and pm.',
};

export default function SlateScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const data = useData();
  const router = useRouter();
  const { now } = useClock();
  const league = data.leagues[id];
  const slate = data.slates[id];
  const [open, setOpen] = useState<string | null>(null);
  const [review, setReview] = useState(false);
  const [alsoPlan, setAlsoPlan] = useState(true);
  const [error, setError] = useState('');
  const [initial] = useState<SlateRow[]>(() => (league ? draftRows(data, league) : []));

  if (!league || league.mode === 'shared') return <SubScreen palette={sheet} title="Week not found"><T c="muted">It may have been removed with a demo reset.</T></SubScreen>;
  const phase = phaseOf(league, slate, now);
  if (phase !== 'draft')
    return (
      <SubScreen palette={sheet} title={slate?.locked ? 'This slate is locked' : 'Entries are closed'}>
        <T c="muted">{slate?.locked ? 'Targets can’t change once they’re in. Your personal plans still can.' : 'The deadline has passed for this week. There’s always the next one.'}</T>
        <Button label="Back to the week" style={{ marginTop: 18 }} onPress={() => router.replace(`/league/${id}`)} />
      </SubScreen>
    );

  const rows = slate?.rows ?? initial;
  const typical = typicalBedtime(data, addDays(league.weekStart, -1));
  const states = rows.map((r) => rowState(r, league, typical));
  const save = (next: SlateRow[]) => {
    setError('');
    void update((d) => ({ ...d, slates: { ...d.slates, [id]: { leagueId: id, rows: next, locked: null, notes: d.slates[id]?.notes ?? {} } } }));
  };
  const toggle = (e: string) => {
    if (rows.some((r) => r.eveningId === e)) return save(rows.filter((r) => r.eveningId !== e));
    if (rows.length >= 5) return setError('That’s five already. Remove a night first.');
    save([...rows, draftRow(data, e, typical)].sort((a, b) => a.eveningId.localeCompare(b.eveningId)));
  };
  const edit = (e: string, patch: Partial<SlateRow>) => save(rows.map((r) => (r.eveningId === e ? { ...r, ...patch } : r)));
  const broken = states.some((s) => s.problem);
  const ready = rows.length === 5 && !broken;

  const lockIn = async () => {
    try {
      const at = nowOf(data.settings);
      const draft: Slate = { leagueId: id, rows, locked: null, notes: slate?.notes ?? {} };
      const locked = lockSlate(draft, league, at);
      await update((d) => {
        let next: Data = { ...d, slates: { ...d.slates, [id]: locked } };
        if (alsoPlan)
          for (const s of states)
            if (!savedPlan(next, s.row.eveningId))
              next = savePlan(next, { eveningId: s.row.eveningId, zone: s.row.zone, wakeClock: s.row.wakeClock, obligation: null, inBedMin: s.inBedMin!, windDownMin: d.settings.windDownMin, lateEvent: null }, 'saved', at);
        return next;
      });
      router.replace(`/league/${id}`);
    } catch (e) {
      setReview(false);
      setError(e instanceof RuleError ? e.message : 'This slate could not be locked.');
    }
  };

  if (review && ready)
    return (
      <SubScreen
        palette={sheet}
        title="Lock these five?"
        footer={
          <>
            <Button label="Lock all five nights" icon="lock" onPress={lockIn} />
            <Button kind="outline" label="Keep editing" onPress={() => setReview(false)} />
          </>
        }>
        <T c="muted">After this, targets can’t be changed or swapped, even if the week changes. Your own plans stay editable.</T>
        <Section first style={{ gap: 0 }}>
          {states.map((s) => (
            <Row key={s.row.eveningId} left={fmtDate(s.row.eveningId)} detail={`Up at ${fmtClock(s.wakeAt!, s.row.zone)}, ${zoneCity(s.row.zone)} time. ${fmtDuration(s.inBedMin!)} in bed`} right={<T v="head" num>{fmtClock(s.target!, s.row.zone)}</T>} />
          ))}
        </Section>
        <SwitchRow label="Add these to my own plans" detail="Only for nights without a saved plan" value={alsoPlan} onChange={setAlsoPlan} />
        <T v="small" c="muted" style={{ marginTop: 14 }}>
          Shared deadline {fmtDate(league.weekStart)}, {fmtClock(deadlineOf(league), league.zone)}. In this build the lock uses this device’s clock.
        </T>
      </SubScreen>
    );

  return (
    <SubScreen
      palette={sheet}
      title="Pick five nights"
      footer={
        <>
          {error ? <T v="small" c="accent" role="alert">{error}</T> : null}
          <Button label={rows.length < 5 ? `Pick ${plural(5 - rows.length, 'more night')}` : broken ? 'Fix the marked night' : 'Review all five'} disabled={!ready} onPress={() => setReview(true)} />
        </>
      }>
      <T c="muted">
        Aim for what the week will allow, road nights included. Drafts stay editable until {fmtDate(league.weekStart)} at {fmtClock(deadlineOf(league), league.zone)}.
      </T>
      <Section first>
        <Toggles label="Nights this week" options={weekEvenings(league).map((e) => ({ value: e, label: fmtDate(e) }))} values={rows.map((r) => r.eveningId)} onToggle={toggle} />
        {typical !== null ? <T v="small" c="muted">Your typical attempt lately is {fmtMinutesClock(typical)}. Rows start from your saved plans, or from that.</T> : null}
      </Section>
      <View>
        {states.map((s) => (
          <NightRow key={s.row.eveningId} s={s} open={open === s.row.eveningId || !!s.problem} onOpen={() => setOpen(open === s.row.eveningId ? null : s.row.eveningId)} onEdit={(x) => edit(s.row.eveningId, x)} />
        ))}
      </View>
      <View style={{ marginTop: 18 }}>
        <Note>Your bedtimes and time in bed stay on this device. The group never sees them.</Note>
      </View>
    </SubScreen>
  );
}

function NightRow({ s, open, onOpen, onEdit }: { s: RowState; open: boolean; onOpen: () => void; onEdit: (p: Partial<SlateRow>) => void }) {
  const p = usePalette();
  const { row } = s;
  return (
    <View style={{ borderTopWidth: 1.5, borderColor: p.ink, paddingBottom: open ? 12 : 0 }}>
      <Row
        last
        label={`${fmtDate(row.eveningId)}, ${open ? 'close' : 'edit'}`}
        left={fmtDate(row.eveningId)}
        detail={s.wakeAt !== null && s.inBedMin !== null && s.inBedMin > 0 ? `Up at ${fmtClock(s.wakeAt, row.zone)}, ${fmtDuration(s.inBedMin)} in bed` : 'Needs a fix'}
        right={<T v="head" num>{s.target === null ? '–' : fmtClock(s.target, row.zone)}</T>}
        onPress={onOpen}
      />
      {s.problem ? <T v="small" c="accent">{PROBLEM[s.problem]}</T> : null}
      {s.easyBy ? <T v="small" c="muted" style={{ paddingBottom: 10 }}>{fmtDuration(s.easyBy)} later than your usual. Fine if the night calls for it. It won’t score any better, and only you see this.</T> : null}
      {s.repeated ? <T v="small" c="muted">This time happens twice that night. The target is the first one.</T> : null}
      {open ? (
        <View>
          <Field label="Lights out"><TimeField label="Lights out" value={row.lightsOutClock} onChange={(lightsOutClock) => onEdit({ lightsOutClock })} /></Field>
          <Field label="Wake up"><TimeField label="Wake up" value={row.wakeClock} onChange={(wakeClock) => onEdit({ wakeClock })} /></Field>
          <ZonePicker value={row.zone} onChange={(zone) => onEdit({ zone })} />
        </View>
      ) : null}
    </View>
  );
}
