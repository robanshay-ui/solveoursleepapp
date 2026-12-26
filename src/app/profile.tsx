import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, Share } from 'react-native';

import { deleteTag } from '@/domain/actions.ts';
import { healthAvailable } from '@/features/health';
import { inArtifact } from '@/features/host.ts';
import { nightsByWake } from '@/domain/stats.ts';
import { ZonePicker } from '@/features/zone-picker.tsx';
import { plural } from '@/features/words.ts';
import { deleteProfile, openProfile, patchSettings, update, useData, useStore } from '@/store/store';
import { Button, Choices, Field, Input, Note, Row, Section, SwitchRow, TimeField } from '@/ui/kit';
import { SubScreen, useGoHome } from '@/ui/screen';
import { T } from '@/ui/text';

export default function Profile() {
  const data = useData();
  const router = useRouter();
  const home = useGoHome();
  const { kind } = useStore();
  const demo = kind === 'demo';
  const s = data.settings;
  const [name, setName] = useState(s.nickname);
  const [status, setStatus] = useState('');
  const [erasing, setErasing] = useState(false);
  const [tag, setTag] = useState<string | null>(null);
  const tagged = (id: string) => Object.values(data.tagLinks).filter((t) => t.includes(id)).length;
  const dates = Object.values(data.logs).map((l) => l.wakeDate).sort();
  const nightCount = dates.length ? nightsByWake(data, dates[0]!, dates.at(-1)!).filter((n) => n.log).length : 0;

  const exportAll = async () => {
    const json = JSON.stringify({ app: 'daybreak', profile: kind, exportedAt: new Date().toISOString(), data }, null, 2);
    try {
      if (inArtifact) {
        // Downloads are blocked there.
        await navigator.clipboard.writeText(json);
        setStatus('Copied as text. Paste it into a file to keep it.');
      } else if (Platform.OS === 'web') {
        const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = `daybreak-${kind}.json`;
        a.click();
        URL.revokeObjectURL(url);
        setStatus('Your file is downloading.');
      } else {
        await Share.share({ message: json });
        setStatus('Handed to your share sheet.');
      }
    } catch {
      setStatus('The export didn’t work. Your records are unchanged.');
    }
  };

  return (
    <SubScreen title="Profile and privacy">
      <Section first>
        <T v="strong">Nickname</T>
        <Input label="Nickname" value={name} onChange={(v) => { setName(v); void patchSettings({ nickname: v.trim() }); }} placeholder="Optional" maxLength={20} />
        <T v="small" c="muted">{demo ? 'You’re in the demo. Its people and nights are made up.' : `${plural(nightCount, 'night')} recorded on this device.`}</T>
        <Button kind="outline" label={demo ? 'Switch to my own profile' : 'Switch to the demo'} onPress={async () => { await openProfile(demo ? 'local' : 'demo'); home(); }} />
        {demo ? <Button kind="quiet" label="Demo clock and reset" onPress={() => router.push('/demo')} /> : null}
      </Section>

      <Section style={{ gap: 0 }}>
        <T v="head" heading style={{ marginBottom: 6 }}>Defaults</T>
        <Field label="Usual wake-up"><TimeField label="Usual wake-up" value={s.defaultWake} onChange={(defaultWake) => patchSettings({ defaultWake })} /></Field>
        {demo ? <Row left="Time zone" right="New York time" /> : <ZonePicker label="Home time zone" value={s.zone} onChange={(zone) => patchSettings({ zone })} />}
        <T v="small" c="muted" style={{ marginTop: 8 }}>Nights you already logged keep the zone they were recorded in.</T>
      </Section>

      <Section>
        <T v="head" heading>Reading and motion</T>
        <Choices label="Text size" options={[{ value: '1', label: 'Standard text' }, { value: '1.2', label: 'Larger' }, { value: '1.45', label: 'Largest' }]} value={String(s.textScale) as '1' | '1.2' | '1.45'} onChange={(v) => patchSettings({ textScale: Number(v) as 1 | 1.2 | 1.45 })} />
        <SwitchRow label="Reduce motion" detail="Also follows your device setting" value={s.reduceMotion} onChange={(reduceMotion) => patchSettings({ reduceMotion })} />
      </Section>

      <Section style={{ gap: 0 }}>
        <T v="head" heading style={{ marginBottom: 6 }}>Labels</T>
        {Object.values(data.tagDefs).map((t) =>
          tag === t.id ? (
            <Note key={t.id} tone="alert">
              <T v="small">Remove “{t.label}”? It comes off {plural(tagged(t.id), 'night')} and comparisons recalculate. The nights stay.</T>
              <Button kind="danger" label="Remove label" onPress={() => { void update((d) => deleteTag(d, t.id)); setTag(null); }} />
              <Button kind="quiet" label="Keep it" onPress={() => setTag(null)} />
            </Note>
          ) : (
            <Row key={t.id} left={t.label} detail={plural(tagged(t.id), 'night')} right={<Button kind="danger" label="Remove" onPress={() => setTag(t.id)} />} />
          ),
        )}
      </Section>

      <Section style={{ gap: 0 }}>
        <T v="head" heading style={{ marginBottom: 6 }}>Where your data comes from</T>
        <Row left="Entered by hand" right="On" />
        <Row left="Apple Health" detail={demo ? 'Try importing with made-up nights' : healthAvailable() ? 'Nights from your watch or another sleep app' : 'Only on iPhone'} onPress={() => router.push('/health')} last />
      </Section>

      <Section>
        <T v="head" heading>Privacy</T>
        <T>Records, plans, labels and notes are stored on this device. There’s no account, no server and no analytics, so nobody else can read them and we can’t restore them.</T>
        <T c="muted">They aren’t encrypted by Daybreak. Anyone who can unlock this device{Platform.OS === 'web' ? ' and open this browser' : ''} could find them.</T>
        <Button kind="outline" label="Export everything" onPress={exportAll} />
        <T v="small" c="muted" role="status" accessibilityLiveRegion="polite">{status || 'A readable JSON file with every record, including private notes.'}</T>
        {erasing ? (
          <Note tone="alert">
            <T v="small">Delete this {demo ? 'demo ' : ''}profile? Every night, plan, label and league week in it goes away for good. {demo ? 'Your own profile' : 'The demo'} isn’t affected.</T>
            <Button kind="danger" label="Delete it all" onPress={() => deleteProfile(kind!)} />
            <Button kind="quiet" label="Keep my records" onPress={() => setErasing(false)} />
          </Note>
        ) : (
          <Button kind="danger" label="Delete everything" onPress={() => setErasing(true)} />
        )}
      </Section>
      <T v="small" c="muted">Daybreak is a working title. It helps you plan and notice patterns. It doesn’t diagnose anything.</T>
    </SubScreen>
  );
}
