import { useRouter } from 'expo-router';
import { useState } from 'react';

import { closeOf, deadlineOf, phaseOf } from '@/domain/league.ts';
import { addDays, DAY, fmtClock, fmtDate, MIN, resolveLocal } from '@/domain/time.ts';
import { moveDemoClock, openProfile, resetDemo, useClock, useData, useStore } from '@/store/store';
import { Button, Note, Section, SwitchRow } from '@/ui/kit';
import { SubScreen } from '@/ui/screen';
import { T } from '@/ui/text';

export default function DemoControls() {
  const data = useData();
  const router = useRouter();
  const { kind } = useStore();
  const { now, today, zone } = useClock();
  const [fill, setFill] = useState(true);
  const [ask, setAsk] = useState(false);
  const [moved, setMoved] = useState(false);
  if (kind !== 'demo')
    return <SubScreen title="Demo controls"><T c="muted">These only work in the demo. Switch profiles from Profile and privacy.</T></SubScreen>;

  const morning = resolveLocal(addDays(today, 1), '08:10', zone);
  const nextMorning = morning.kind === 'ok' ? morning.at : now + DAY;
  const open = Object.values(data.leagues).filter((l) => !data.memberships[l.id]?.leftAt && now < closeOf(l)).sort((a, b) => closeOf(a) - closeOf(b));
  const drafting = open.find((l) => l.mode !== 'shared' && phaseOf(l, data.slates[l.id], now) === 'draft');
  const go = async (to: number) => {
    await moveDemoClock(to, fill);
    setMoved(true);
  };
  return (
    <SubScreen title={`${fmtDate(today)}, ${fmtClock(now, zone)}`}>
      <T c="muted">The demo runs on its own clock. Moving it never touches your device time.</T>
      <Section first>
        <Button label="Go to the next morning" onPress={() => go(nextMorning)} />
        <Button kind="outline" label="Go to 9 pm tonight" disabled={now >= evening(today, zone)} onPress={() => go(evening(today, zone))} />
        {drafting ? <Button kind="outline" label={`Go to an hour before ${drafting.name} locks`} disabled={now >= deadlineOf(drafting) - 60 * MIN} onPress={() => go(deadlineOf(drafting) - 60 * MIN)} /> : null}
        {open.map((l) => <Button key={l.id} kind="outline" label={`Go to the close of ${l.name}`} onPress={() => go(closeOf(l))} />)}
        <SwitchRow label="Fill in mornings along the way" detail="Adds made-up records for nights you skip past" value={fill} onChange={setFill} />
        {moved ? <T v="small" c="muted" role="status" accessibilityLiveRegion="polite">It’s now {fmtDate(today)}, {fmtClock(now, zone)}.</T> : null}
      </Section>
      <Section>
        {ask ? (
          <Note tone="alert">
            <T v="small">Reset the demo to Dec 24? Everything you changed in the demo goes away. Your own profile isn’t affected.</T>
            <Button kind="danger" label="Reset the demo" onPress={async () => { await resetDemo(); router.dismissAll(); }} />
            <Button kind="quiet" label="Never mind" onPress={() => setAsk(false)} />
          </Note>
        ) : (
          <Button kind="danger" label="Reset the demo" onPress={() => setAsk(true)} />
        )}
        <Button kind="quiet" label="Leave the demo and use my own profile" onPress={async () => { await openProfile('local'); router.dismissAll(); }} />
      </Section>
    </SubScreen>
  );
}

function evening(date: string, zone: string): number {
  const r = resolveLocal(date, '21:00', zone);
  return r.kind === 'ok' ? r.at : 0;
}
