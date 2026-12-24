import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { newId } from '@/domain/actions.ts';
import { deadlineOf, JOIN_CODES, newMembership, nextWeekStart } from '@/domain/league.ts';
import type { DemoScenario, League } from '@/domain/types.ts';
import { addDays, fmtClock, fmtDate, fmtRange } from '@/domain/time.ts';
import { update, useClock, useData, useStore } from '@/store/store';
import { Button, Choices, Input, Note, Row, Section, Segments } from '@/ui/kit';
import { SubScreen } from '@/ui/screen';
import { T } from '@/ui/text';
import { sheet } from '@/ui/theme';

const SCENARIOS: { value: DemoScenario; label: string }[] = [
  { value: 'typical', label: 'Typical week' },
  { value: 'tie', label: 'A tie with you' },
  { value: 'one-missing', label: 'One player missing' },
  { value: 'none-finish', label: 'Nobody else finishes' },
];

export default function NewLeague() {
  const data = useData();
  const router = useRouter();
  const { kind } = useStore();
  const demo = kind === 'demo';
  const { now, zone } = useClock();
  const [how, setHow] = useState<'create' | 'join'>('create');
  const [name, setName] = useState('');
  const [alias, setAlias] = useState(data.settings.nickname);
  const [mode, setMode] = useState<'ranked' | 'shared'>('ranked');
  const [scenario, setScenario] = useState<DemoScenario>('typical');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');

  const clean = code.trim().toUpperCase().replace(/\s+/g, '-');
  const found = JOIN_CODES[clean];
  const weekStart = nextWeekStart(now, zone);
  const group = how === 'join' && demo ? found : null;
  const finalMode = !demo ? 'solo' : (group?.mode ?? mode);

  const go = async () => {
    if (demo && how === 'join' && !found) return setError('That code isn’t one of the demo codes. Try DAWN-24 or QUIET-7.');
    const nick = alias.trim();
    if (demo && !nick) return setError('Choose a nickname. It’s the only name the group sees.');
    const peers = !demo ? [] : (group?.peers ?? ['Juniper', 'Moth', 'Ferris', 'Lowkey', 'Tandem']);
    if (peers.some((p) => p.toLowerCase() === nick.toLowerCase())) return setError('Someone in this group already uses that nickname.');
    const title = group?.name ?? (name.trim() || (demo ? 'New group' : 'My week'));
    if (Object.values(data.leagues).some((l) => l.name === title && l.weekStart === weekStart && !data.memberships[l.id]?.leftAt)) return setError(`You’re already in “${title}” for that week.`);
    const league: League = { id: newId('lg', now), name: title, code: group ? clean : null, mode: finalMode, zone, weekStart, peers, scenario, previousId: null, createdAt: now };
    await update((d) => ({ ...d, leagues: { ...d.leagues, [league.id]: league }, memberships: { ...d.memberships, [league.id]: newMembership(league.id, nick || 'You', now) } }));
    router.replace(finalMode === 'shared' ? `/league/${league.id}` : { pathname: '/league/slate', params: { id: league.id } });
  };

  return (
    <SubScreen
      palette={sheet}
      title={demo ? 'Start a week together' : 'A week on your own'}
      footer={
        <>
          {error ? <T v="small" c="accent" role="alert">{error}</T> : null}
          <Button label={!demo ? 'Pick my five nights' : how === 'join' ? 'Join this group' : 'Create the group'} onPress={go} />
        </>
      }>
      {demo ? <Segments label="Create or join" options={[{ value: 'create', label: 'Create' }, { value: 'join', label: 'Join with a code' }]} value={how} onChange={(v) => { setHow(v); setError(''); }} /> : null}

      {demo && how === 'join' ? (
        <Section first>
          <T v="strong">Demo code</T>
          <Input label="Demo code" value={code} onChange={(v) => { setCode(v); setError(''); }} placeholder="DAWN-24" maxLength={12} caps />
          {found ? <Note>{`${found.name}. ${found.mode === 'ranked' ? 'Private five-night ranking' : 'Shared challenge, no scores'}, with ${found.peers.length} made-up members.`}</Note> : <T v="small" c="muted">DAWN-24 opens a ranked group. QUIET-7 opens a shared one.</T>}
        </Section>
      ) : (
        <Section first>
          <T v="strong">{demo ? 'Group name' : 'Name this week, if you like'}</T>
          <Input label="Name" value={name} onChange={setName} placeholder={demo ? 'Third floor, film crew, 6 am lifters' : 'My week'} maxLength={28} />
        </Section>
      )}

      {demo ? (
        <Section>
          <T v="strong">Your nickname here</T>
          <Input label="Nickname" value={alias} onChange={setAlias} maxLength={20} />
          <T v="small" c="muted">The group sees this and nothing else about you unless you choose to publish a rank.</T>
        </Section>
      ) : null}

      {demo && how === 'create' ? (
        <Section>
          <T v="strong">What are you doing together?</T>
          <Choices label="Group type" options={[{ value: 'ranked', label: 'Five-night ranking' }, { value: 'shared', label: 'Shared challenge' }]} value={mode} onChange={setMode} />
          <T v="small" c="muted">
            {mode === 'ranked' ? 'Everyone sets their own targets in advance. Ranks appear at the end, only for people who agree to publish.' : 'One small rule and a quiet period. No scores and no list of who did what.'}
          </T>
        </Section>
      ) : null}

      <Section style={{ gap: 0 }}>
        <Row left="Week" right={fmtRange(weekStart, addDays(weekStart, 6))} />
        {finalMode === 'shared' ? <Row left="Quiet period" right="From 10:30 pm" last /> : <Row left="Lock your slate by" right={`${fmtDate(weekStart)}, ${fmtClock(deadlineOf({ weekStart, zone }), zone)}`} last />}
      </Section>

      {demo ? (
        <View style={{ gap: 14 }}>
          {finalMode === 'ranked' ? (
            <View style={{ gap: 8 }}>
              <T v="strong">How should the demo week turn out?</T>
              <Choices label="Demo outcome" options={SCENARIOS} value={scenario} onChange={setScenario} />
            </View>
          ) : null}
          <Note>Made-up members fill the group. No invite is sent to anyone.</Note>
        </View>
      ) : (
        <Note>Only you can see this week. Nothing leaves the device.</Note>
      )}
    </SubScreen>
  );
}
