import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { answerExperiment, finishExperiment } from '@/domain/actions.ts';
import { experimentView } from '@/domain/experiment.ts';
import { fmtDate, fmtDuration } from '@/domain/time.ts';
import { energyWord, plural } from '@/features/words.ts';
import { update, useClock, useData } from '@/store/store';
import { Button, Choices, Note, Row, Section } from '@/ui/kit';
import { SubScreen } from '@/ui/screen';
import { T } from '@/ui/text';
import { usePalette } from '@/ui/theme';

const VERDICTS = { keep: 'Keep it', adjust: 'Adjust it', drop: 'Drop it' } as const;

export default function ExperimentScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const data = useData();
  const router = useRouter();
  const { today } = useClock();
  const p = usePalette();
  const [stopping, setStopping] = useState(false);
  const e = data.experiments[id];
  if (!e) return <SubScreen title="Experiment not found"><T c="muted">It may have been removed with a demo reset.</T></SubScreen>;
  const v = experimentView(data, e, today);
  const label = data.tagDefs[e.tagId]?.label;
  const finished = e.status === 'finished';
  const decide = v.readyToDecide || stopping;

  return (
    <SubScreen title={e.change}>
      <T c="muted">
        Five {e.tagLabel} nights. {finished ? `Finished. You chose to ${e.verdict}.` : v.readyToDecide ? 'All five have passed.' : `${v.answered} of 5 answered so far.`}
      </T>
      <View style={{ flexDirection: 'row', gap: 6, marginTop: 16 }} accessible accessibilityLabel={`${v.answered} of 5 nights answered`}>
        {v.after.map((n) => (
          <View key={n.eveningId} style={{ flex: 1, height: 10, borderRadius: 3, borderWidth: 1.5, borderColor: n.did === 'yes' ? p.mark : p.control, backgroundColor: n.did === 'yes' ? p.mark : n.did === 'no' ? p.line : 'transparent' }} />
        ))}
      </View>
      {!label ? <View style={{ marginTop: 16 }}><Note tone="alert">{`The “${e.tagLabel}” label was deleted, so earlier nights can no longer be matched. The nights below are still yours.`}</Note></View> : null}

      {decide || finished ? (
        <Section>
          <T v="head" heading>
            {v.enough ? `${fmtDuration(v.changedMean!)} with the change, ${fmtDuration(v.beforeMean!)} before` : 'Too few nights to put side by side'}
          </T>
          <T c="muted">
            {v.enough
              ? `Average estimated sleep over ${plural(v.changedMeasured, 'night')} when it happened and ${plural(v.beforeMeasured, 'earlier night')}. Other things changed too, so treat it as a clue.`
              : `${plural(v.changedMeasured, 'measured night')} with the change and ${plural(v.beforeMeasured, 'before it', 'before it')}. The records are below. Go by how it felt.`}
          </T>
          {finished ? null : (
            <View style={{ gap: 10 }}>
              {(Object.keys(VERDICTS) as (keyof typeof VERDICTS)[]).map((k) => (
                <Button
                  key={k}
                  kind={k === 'keep' ? 'primary' : 'outline'}
                  label={VERDICTS[k]}
                  onPress={() => {
                    void update((d) => finishExperiment(d, e.id, k));
                    if (k === 'adjust') router.replace({ pathname: '/experiment/new', params: { tag: e.tagId } });
                  }}
                />
              ))}
            </View>
          )}
        </Section>
      ) : null}

      <Section>
        <T v="head" heading>The five nights</T>
        {v.after.map((n) => (
          <View key={n.eveningId} style={{ borderBottomWidth: 1, borderColor: p.line, paddingBottom: 12, gap: 4 }}>
            <Row
              last
              left={fmtDate(n.eveningId)}
              detail={!n.past ? 'Coming up' : !n.log ? 'No record yet' : `${energyWord(n.log.energy)}${n.comparable ? '' : `. Not labeled ${e.tagLabel}, so left out`}`}
              right={n.log?.sleepMinutes != null ? fmtDuration(n.log.sleepMinutes) : n.past ? 'Missing' : ''}
              onPress={() => router.push(`/night/${n.eveningId}`)}
            />
            {n.past && !finished ? (
              <Choices label={`Did it happen on ${fmtDate(n.eveningId)}`} options={[{ value: 'yes', label: 'I did it' }, { value: 'no', label: 'I didn’t' }]} value={n.did} onChange={(did) => update((d) => answerExperiment(d, e.id, n.eveningId, did))} />
            ) : finished ? (
              <T v="small" c="muted">{n.did === 'yes' ? 'Change happened' : n.did === 'no' ? 'Change didn’t happen' : 'Not answered'}</T>
            ) : null}
          </View>
        ))}
      </Section>

      <Section style={{ gap: 0 }}>
        <T v="head" heading style={{ marginBottom: 6 }}>Before the change</T>
        {v.before.map((n) => (
          <Row key={n.eveningId} left={fmtDate(n.eveningId)} detail={energyWord(n.log!.energy)} right={n.log!.sleepMinutes === null ? 'Missing' : fmtDuration(n.log!.sleepMinutes)} onPress={() => router.push(`/night/${n.eveningId}`)} />
        ))}
        {v.before.length === 0 ? <T c="muted">No earlier nights carry this label.</T> : null}
        <T v="small" c="muted" style={{ marginTop: 8 }}>{v.beforeMeasured} of {v.before.length} earlier nights have a sleep time.</T>
      </Section>
      {!finished && !decide ? <Button kind="danger" label="Finish early" onPress={() => setStopping(true)} /> : null}
    </SubScreen>
  );
}
