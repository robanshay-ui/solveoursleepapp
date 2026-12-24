import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { deleteLog, saveNap } from '@/domain/actions.ts';
import { savedPlan } from '@/domain/plan.ts';
import { naps, overnight } from '@/domain/stats.ts';
import { addDays, fmtClock, fmtDate, fmtDuration, isDate, MIN, zoneCity } from '@/domain/time.ts';
import { energyWord, reportWord, sourceWord } from '@/features/words.ts';
import { update, useClock, useData } from '@/store/store';
import { Button, Field, Note, Row, Section, Stepper } from '@/ui/kit';
import { SubScreen, useGoBack } from '@/ui/screen';
import { T } from '@/ui/text';

export default function NightDetail() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const data = useData();
  const router = useRouter();
  const back = useGoBack('/patterns');
  const { now, today, zone: home } = useClock();
  const [confirm, setConfirm] = useState(false);
  const [nap, setNap] = useState<number | null>(null);

  if (!isDate(id)) return <SubScreen title="Night not found"><T c="muted">This link doesn’t point to a night.</T></SubScreen>;

  const log = overnight(data, id);
  const wakeDate = addDays(id, 1);
  const plan = savedPlan(data, id);
  const dayNaps = naps(data, wakeDate, wakeDate);
  const zone = log?.zone ?? home;
  const past = wakeDate <= today;
  const late = log?.attempt && log.attempt.kind !== 'unknown' && plan ? Math.round((log.attempt.at - plan.lightsOutAt) / MIN) : null;

  return (
    <SubScreen title={`${fmtDate(id)} into ${fmtDate(wakeDate)}`}>
      {log ? (
        <>
          <T v="figure" num>{log.sleepMinutes === null ? 'No sleep time' : fmtDuration(log.sleepMinutes)}</T>
          <T c="muted">{log.sleepMinutes === null ? 'You logged this night without a duration.' : 'Estimated sleep.'} {sourceWord(log.source)}.</T>
          <Section first style={{ gap: 0 }}>
            <Row left="Put things away" right={reportWord(log.putAway, zone)} />
            <Row left="Tried to sleep" right={reportWord(log.attempt, zone)} />
            <Row left="Fell asleep" right={log.asleepAt === null ? 'Not recorded' : fmtClock(log.asleepAt, zone)} />
            <Row left="Awake overnight" right={log.awakeMinutes === null ? 'Not recorded' : `${log.awakeMinutes} min`} />
            <Row left="Woke up" right={log.wokeAt === null ? 'Not recorded' : fmtClock(log.wokeAt, zone)} />
            <Row left="Energy" right={energyWord(log.energy)} />
            <Row left="Labels" right={(data.tagLinks[id] ?? []).map((t) => data.tagDefs[t]?.label).filter(Boolean).join(', ') || 'None'} />
            <Row left="Time zone" right={zoneCity(zone)} last />
          </Section>
        </>
      ) : (
        <Note>{past ? 'Nothing is recorded for this night. It counts as missing everywhere, never as zero.' : 'This night hasn’t happened yet.'}</Note>
      )}

      {plan ? (
        <Section style={{ gap: 0 }}>
          <T v="head" heading style={{ marginBottom: 6 }}>What you planned</T>
          <Row left="Lights out" right={fmtClock(plan.lightsOutAt, plan.input.zone)} detail={late === null ? 'No bedtime to compare with' : late <= 0 ? 'You were on time' : `You were ${fmtDuration(late)} later`} />
          <Row left="Wind-down" right={fmtDuration(plan.input.windDownMin)} />
          <Row left="Time in bed" right={fmtDuration(plan.input.inBedMin)} last />
        </Section>
      ) : null}

      {past ? (
        <Section>
          <Button label={log ? 'Correct this record' : 'Log this night'} onPress={() => router.push({ pathname: '/log', params: { evening: id } })} />
          {log ? (
            confirm ? (
              <Note tone="alert">
                <T v="small">Delete this night? Averages, comparisons and experiments will recalculate without it. This can’t be undone.</T>
                <View style={{ flexDirection: 'row', gap: 18, flexWrap: 'wrap' }}>
                  <Button
                    kind="danger"
                    label="Delete record"
                    onPress={() => {
                      void update((d) => deleteLog(d, log.id));
                      back();
                    }}
                  />
                  <Button kind="quiet" label="Keep it" onPress={() => setConfirm(false)} />
                </View>
              </Note>
            ) : (
              <Button kind="danger" label="Delete this record" onPress={() => setConfirm(true)} />
            )
          ) : null}
        </Section>
      ) : null}

      {past ? (
        <Section>
          <T v="head" heading>Naps on {fmtDate(wakeDate)}</T>
          <T v="small" c="muted">Listed on their own. They never change overnight averages.</T>
          {dayNaps.map((n) => (
            <Row key={n.id} left={fmtDuration(n.sleepMinutes ?? 0)} detail={sourceWord(n.source)} right={<Button kind="danger" label="Remove" onPress={() => update((d) => deleteLog(d, n.id))} />} />
          ))}
          {nap === null ? (
            <Button kind="outline" label="Add a nap" onPress={() => setNap(20)} />
          ) : (
            <>
              <Field label="Nap length" last>
                <Stepper label="Nap length" value={nap} step={5} min={5} max={240} onChange={setNap} />
              </Field>
              <Button
                label="Save nap"
                onPress={() => {
                  void update((d) => saveNap(d, wakeDate, nap, home, now));
                  setNap(null);
                }}
              />
            </>
          )}
        </Section>
      ) : null}
    </SubScreen>
  );
}
