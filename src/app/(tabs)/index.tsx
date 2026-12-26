import { useIsFocused, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { setEnergy } from '@/domain/actions.ts';
import { savedPlan } from '@/domain/plan.ts';
import { slateResults } from '@/domain/league.ts';
import { changeVsPrior, nightsByWake, overnight } from '@/domain/stats.ts';
import { addDays, fmtClock, fmtDate, fmtDay, fmtDuration, fmtWeekdayLong, sayDuration } from '@/domain/time.ts';
import { healthAvailable } from '@/features/health';
import { nextStep } from '@/features/next.ts';
import { ENERGY, reportWord, sourceWord } from '@/features/words.ts';
import { update, useClock, useData } from '@/store/store';
import { Button, Choices, Row, Section } from '@/ui/kit';
import { Landscape } from '@/ui/landscape';
import { TabScreen } from '@/ui/screen';
import { T } from '@/ui/text';
import { dusk, GUTTER, Tone, useTextScale } from '@/ui/theme';

export default function Today() {
  const data = useData();
  const router = useRouter();
  const { now, today, tonight, zone } = useClock();
  const evening = addDays(today, -1);
  const log = overnight(data, evening);
  const change = changeVsPrior(data, evening);
  const step = nextStep(data, now, today, tonight);
  const plan = savedPlan(data, tonight);
  const ridge = nightsByWake(data, addDays(today, -13), today).map((n) => n.log?.sleepMinutes ?? null);
  const slateTonight = Object.values(data.slates)
    .flatMap((s) => (data.memberships[s.leagueId]?.leftAt ? [] : slateResults(data, s, now).map((r) => ({ ...r, leagueId: s.leagueId }))))
    .find((r) => r.night.night === tonight);

  const scale = useTextScale();
  const big = scale > 1.2;

  // The sun rises once you are back on this screen, so logging has something to show for it.
  const focused = useIsFocused();
  const [sun, setSun] = useState(log ? 1 : 0);
  const target = log ? 1 : 0;
  if (focused && sun !== target) setSun(target);

  const minutes = log?.sleepMinutes ?? null;
  const height = (log ? 344 : 372) + (big ? 90 : scale > 1 ? 34 : 0);

  const hero = (
    <Landscape height={height} mood={log ? 'day' : 'waiting'} sun={sun} ridge={ridge}>
      <View style={{ flex: 1, paddingHorizontal: GUTTER, paddingTop: 18, paddingBottom: 16, justifyContent: 'space-between' }}>
        {log ? (
          <>
            <View>
              <T v="label">Last night, estimated sleep</T>
              {minutes === null ? (
                <T v="title" heading style={{ marginTop: 8, maxWidth: 230 }}>
                  Logged, without a sleep time.
                </T>
              ) : (
                <View accessible accessibilityRole="header" accessibilityLabel={`${sayDuration(minutes)} estimated sleep`} style={{ flexDirection: 'row', alignItems: 'baseline' }}>
                  <T v="hero" num>{Math.floor(minutes / 60)}</T>
                  <T v="title" style={{ marginRight: 8 }}>h</T>
                  <T v="hero" num>{String(minutes % 60).padStart(2, '0')}</T>
                  <T v="title">m</T>
                </View>
              )}
              {change ? (
                <T v="strong" num style={{ maxWidth: 260 }}>
                  {Math.round(change.delta) === 0 ? 'Even with' : `${change.delta > 0 ? '+' : '−'}${fmtDuration(change.delta)} against`} your prior six recorded nights
                </T>
              ) : minutes !== null ? (
                <T v="small" style={{ maxWidth: 240 }}>A comparison appears after six earlier nights.</T>
              ) : null}
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
              <Foot label="Fell asleep" value={log.asleepAt === null ? 'Not recorded' : fmtClock(log.asleepAt, log.zone)} />
              <Foot label="Awake overnight" value={log.awakeMinutes === null ? 'Not recorded' : `${log.awakeMinutes} min`} />
              <Foot label="Woke up" value={log.wokeAt === null ? 'Not recorded' : fmtClock(log.wokeAt, log.zone)} right />
            </View>
          </>
        ) : (
          <>
            <View>
              <T v="label">{fmtDate(today)}</T>
              <T v="title" heading style={{ marginTop: 6, maxWidth: 280 }}>
                How did {fmtWeekdayLong(evening)} night go?
              </T>
              <T v="small" style={{ marginTop: 8, maxWidth: 230 }}>
                Three times and a feeling. Skip anything you don’t remember.
              </T>
            </View>
            {/* The dusk accent, because the default button is the same colour as the hill behind it. */}
            <Tone palette={dusk}>
              <Button label="Log last night" onPress={() => router.push('/log')} />
            </Tone>
          </>
        )}
      </View>
    </Landscape>
  );

  return (
    <TabScreen hero={hero}>
      {log && log.energy === null ? (
        <Section first>
          <T v="head" heading>How do you feel?</T>
          <Choices label="Morning energy" options={ENERGY} value={log.energy} onChange={(e) => update((d) => setEnergy(d, log.id, e, now))} stretch />
          <T v="small" c="muted">Kept apart from your sleep time. Private to this device.</T>
        </Section>
      ) : null}

      {!log ? (
        <Section first>
          {healthAvailable() ? <Button kind="outline" label="Bring in from Apple Health" onPress={() => router.push('/health')} /> : null}
          <Button kind="quiet" label="Skip it and plan tonight" onPress={() => router.push('/tonight')} />
          {Object.values(data.logs).length === 0 ? (
            <T c="muted">
              Nothing is recorded yet. One log gives you a morning view. Six more and each night gets compared with the ones before it.
            </T>
          ) : null}
        </Section>
      ) : step ? (
        <Section first={log.energy !== null}>
          <T v="title" heading style={{ fontSize: 30 * (scale > 1 ? 1.12 : 1), lineHeight: 34 * (scale > 1 ? 1.12 : 1) }}>
            {step.headline}
          </T>
          <T c="muted">{step.body}</T>
          <Button label={step.action} icon="next" onPress={() => router.push(step.href)} style={{ justifyContent: 'space-between', marginTop: 4 }} />
        </Section>
      ) : null}

      <Section style={{ gap: 0 }}>
        <T v="head" heading style={{ marginBottom: 6 }}>Tonight</T>
        {plan ? (
          <Row
            left={`Wind down ${fmtClock(plan.windDownAt, plan.input.zone)}`}
            detail={`Lights out ${fmtClock(plan.lightsOutAt, plan.input.zone)}, up at ${fmtClock(plan.wakeAt, plan.input.zone)}`}
            onPress={() => router.push('/tonight')}
            last={!slateTonight}
          />
        ) : (
          <Row left="No plan yet" detail="Set a wake time and work backwards" onPress={() => router.push('/tonight')} last={!slateTonight} />
        )}
        {slateTonight ? (
          <Row
            left={`League target ${fmtClock(slateTonight.night.target, slateTonight.night.zone)}`}
            detail={`${data.leagues[slateTonight.leagueId]?.name}. Locked, separate from your plan`}
            onPress={() => router.push(`/league/${slateTonight.leagueId}`)}
            last
          />
        ) : null}
      </Section>

      {log ? (
        <Section style={{ gap: 0 }}>
          <T v="head" heading style={{ marginBottom: 6 }}>Last night’s record</T>
          {big ? (
            <>
              <Row left="Fell asleep" right={log.asleepAt === null ? 'Not recorded' : fmtClock(log.asleepAt, log.zone)} />
              <Row left="Woke up" right={log.wokeAt === null ? 'Not recorded' : fmtClock(log.wokeAt, log.zone)} />
            </>
          ) : null}
          <Row left="Tried to sleep" right={reportWord(log.attempt, log.zone)} />
          <Row left="Put things away" right={reportWord(log.putAway, log.zone)} />
          {log.energy ? <Row left="Energy" right={ENERGY.find((e) => e.value === log.energy)!.label} /> : null}
          <Row left="Labels" right={(data.tagLinks[evening] ?? []).map((t) => data.tagDefs[t]?.label).filter(Boolean).join(', ') || 'None'} />
          <Row left="See or correct it" detail={`${sourceWord(log)} for the night into ${fmtDay(log.wakeDate)}`} onPress={() => router.push(`/night/${evening}`)} last />
        </Section>
      ) : null}
      <T v="small" c="muted" style={{ paddingTop: 4 }}>
        {ridge.filter((m) => m !== null).length >= 4 ? 'The brown ridge up top is your last 14 nights. Longer sleep, higher hill. ' : ''}
        Times shown for {zone.replace(/_/g, ' ')}.
      </T>
    </TabScreen>
  );
}

function Foot({ label, value, right }: { label: string; value: string; right?: boolean }) {
  return (
    <View>
      <T fixed v="tiny" c="#DDE6DA" style={right ? { textAlign: 'right' } : undefined} maxFontSizeMultiplier={1.4}>{label}</T>
      <T fixed v="strong" c="#FFFFFF" num style={right ? { textAlign: 'right' } : undefined} maxFontSizeMultiplier={1.4}>{value}</T>
    </View>
  );
}
