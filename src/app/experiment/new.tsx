import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { startExperiment } from '@/domain/actions.ts';
import { EXPERIMENT_NIGHTS } from '@/domain/experiment.ts';
import { nightsByWake } from '@/domain/stats.ts';
import { addDays, fmtDate } from '@/domain/time.ts';
import { plural } from '@/features/words.ts';
import { update, useClock, useData } from '@/store/store';
import { Button, Choices, Input, Note, Section, Toggles } from '@/ui/kit';
import { SubScreen } from '@/ui/screen';
import { T } from '@/ui/text';

const IDEAS = ['Pack before the trip back', 'Phone across the room', 'Same wind-down start as home', 'No screens after lights out', 'Eat before the bus'];

export default function NewExperiment() {
  const data = useData();
  const router = useRouter();
  const { tag } = useLocalSearchParams<{ tag?: string }>();
  const { now, today, tonight } = useClock();
  const [change, setChange] = useState('');
  const [tagId, setTagId] = useState<string | null>(tag && data.tagDefs[tag] ? tag : null);
  const [evenings, setEvenings] = useState<string[]>([]);
  const [weeks, setWeeks] = useState(2);
  const [error, setError] = useState('');

  const running = Object.values(data.experiments).find((e) => e.status === 'running');
  if (running)
    return (
      <SubScreen title="One at a time">
        <T c="muted">“{running.change}” is still running. Two changes at once would make either one impossible to read.</T>
        <Button label="Open it" style={{ marginTop: 18 }} onPress={() => router.replace(`/experiment/${running.id}`)} />
      </SubScreen>
    );

  const prior = tagId ? nightsByWake(data, addDays(today, -59), today).filter((n) => n.log && n.tags.includes(tagId)).slice(-5) : [];
  const start = async () => {
    const r = startExperiment(data, { change, tagId: tagId!, evenings, tonight }, now);
    if (!r) return setError('Pick a change, a kind of night and five upcoming dates.');
    await update(() => r.data);
    router.replace(`/experiment/${r.id}`);
  };
  return (
    <SubScreen
      title="Change one thing for five nights"
      footer={
        <>
          {error ? <T v="small" c="accent" role="alert">{error}</T> : null}
          <Button label={evenings.length === EXPERIMENT_NIGHTS ? 'Start the experiment' : `Pick ${plural(EXPERIMENT_NIGHTS - evenings.length, 'more night')}`} disabled={!change.trim() || !tagId || evenings.length !== EXPERIMENT_NIGHTS} onPress={start} />
        </>
      }>
      <Section first>
        <T v="head" heading>What will you change?</T>
        <Input label="The one change" value={change} onChange={setChange} placeholder="One small, doable thing" maxLength={80} />
        <Choices label="Ideas" options={IDEAS.map((i) => ({ value: i, label: i }))} value={IDEAS.includes(change) ? change : null} onChange={setChange} />
      </Section>
      <Section>
        <T v="head" heading>On which kind of night?</T>
        <Choices label="Kind of night" options={Object.values(data.tagDefs).map((t) => ({ value: t.id, label: t.label }))} value={tagId} onChange={setTagId} />
        {tagId ? (
          <T v="small" c="muted">
            {prior.length ? `Your ${prior.length === 5 ? 'last five' : `last ${prior.length}`} ${data.tagDefs[tagId]!.label} nights become the “before” group: ${prior.map((n) => fmtDate(n.wakeDate)).join('; ')}.` : 'No earlier nights carry this label, so there will be nothing to put beside it. You can still run it.'}
          </T>
        ) : null}
      </Section>
      <Section>
        <T v="head" heading>Which five nights?</T>
        <T v="small" c="muted">Choose dates you expect to be the same kind of night. They don’t have to be in a row.</T>
        <Toggles
          label="Upcoming nights"
          options={Array.from({ length: weeks * 7 }, (_, i) => addDays(tonight, i)).map((e) => ({ value: e, label: fmtDate(e) }))}
          values={evenings}
          onToggle={(e) => setEvenings((x) => (x.includes(e) ? x.filter((y) => y !== e) : x.length < EXPERIMENT_NIGHTS ? [...x, e] : x))}
        />
        {weeks < 8 ? <Button kind="quiet" label="Show two more weeks" onPress={() => setWeeks(weeks + 2)} /> : null}
      </Section>
      <Note>Five nights can hint, not prove. You’ll see the records side by side and decide for yourself.</Note>
    </SubScreen>
  );
}
