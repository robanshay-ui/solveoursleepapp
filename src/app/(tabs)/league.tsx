import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { closeOf, deadlineOf, phaseOf, slateResults } from '@/domain/league.ts';
import type { League as LeagueType } from '@/domain/types.ts';
import { addDays, fmtClock, fmtDate, fmtRange } from '@/domain/time.ts';
import { ScoreSheet } from '@/features/score-sheet.tsx';
import { useClock, useData, useStore } from '@/store/store';
import { Button, Note, Row, Section } from '@/ui/kit';
import { TabScreen } from '@/ui/screen';
import { T } from '@/ui/text';
import { sheet } from '@/ui/theme';

const MODE = { ranked: 'Five-night ranking', shared: 'Shared challenge', solo: 'Just you' } as const;

export default function League() {
  const data = useData();
  const router = useRouter();
  const { kind } = useStore();
  const { now } = useClock();
  const mine = Object.values(data.leagues)
    .filter((l) => !data.memberships[l.id]?.leftAt)
    .sort((a, b) => b.weekStart.localeCompare(a.weekStart) || b.createdAt - a.createdAt);
  const open = mine.filter((l) => now < closeOf(l));
  const past = mine.filter((l) => now >= closeOf(l));
  const showcase = open.find((l) => l.mode !== 'shared' && data.slates[l.id]?.locked) ?? past.find((l) => data.slates[l.id]?.locked);

  // The featured week already has its own section above the list.
  const others = open.filter((l) => l !== showcase);

  const line = (l: LeagueType) => {
    const phase = phaseOf(l, data.slates[l.id], now);
    const o = data.outcomes[l.id];
    if (l.mode === 'shared') return phase === 'closed' ? 'Week over. Recap is yours to open' : phase === 'draft' ? `Starts ${fmtDate(l.weekStart)}` : 'This week, quiet from 10:30 pm';
    if (phase === 'draft') return `Lock five nights by ${fmtDate(l.weekStart)}, ${fmtClock(deadlineOf(l), l.zone)}`;
    if (phase === 'missed') return 'No slate locked for this week';
    if (phase === 'locked') return `Locked. First night is ${fmtDate(data.slates[l.id]!.locked!.nights[0]!.night)}`;
    if (phase === 'playing') return `In play. Results open ${fmtDate(addDays(l.weekStart, 7))}`;
    return o?.status === 'published' ? 'Ranks published' : o?.total != null ? `Finished with ${o.total} of 500. Private` : 'Finished with a night unknown';
  };

  return (
    <TabScreen palette={sheet}>
      <T v="title" heading style={{ marginTop: 10 }}>{open.length || past.length ? 'Say it Sunday. Live it all week.' : 'Call your shots for the week.'}</T>
      <T c="muted" style={{ marginTop: 8 }}>
        Pick five nights, set your own lights-out for each, and score points for getting close. {kind === 'demo' ? 'Everyone here is made up.' : ''}
      </T>

      {showcase ? (
        <Section first style={{ paddingBottom: 14 }}>
          <View>
            <T v="head" heading>{showcase.name}</T>
            <T v="small" c="muted" num>{fmtRange(showcase.weekStart, addDays(showcase.weekStart, 6))}</T>
          </View>
          <ScoreSheet results={slateResults(data, data.slates[showcase.id]!, now)} total={data.outcomes[showcase.id]?.total ?? null} />
          <Button label={now < closeOf(showcase) ? 'Open this week' : data.outcomes[showcase.id]?.status === 'private' && showcase.mode === 'ranked' && data.outcomes[showcase.id]?.total !== null ? 'See how the group finished' : 'Open the result'} icon="next" style={{ justifyContent: 'space-between' }} onPress={() => router.push(`/league/${showcase.id}`)} />
        </Section>
      ) : null}

      {others.length ? (
        <Section style={{ gap: 0 }}>
          <T v="head" heading style={{ marginBottom: 6 }}>{showcase && open.includes(showcase) ? 'Also on' : 'On now'}</T>
          {others.map((l, i) => <Row last={i === others.length - 1} key={l.id} left={l.name} detail={`${MODE[l.mode]}. ${line(l)}`} onPress={() => router.push(`/league/${l.id}`)} />)}
        </Section>
      ) : null}

      <Section>
        <T v="head" heading>{kind === 'demo' ? 'Start another week' : 'Play a week on your own'}</T>
        <T c="muted">
          {kind === 'demo'
            ? 'Set up a group or join one with a demo code. Choose a shared challenge with no scores, or a private ranking.'
            : 'Lock five nights and score yourself by the same rules. Playing with friends needs accounts, which this build doesn’t have. The demo shows a full group season with made-up people.'}
        </T>
        <Button kind={showcase ? 'outline' : 'primary'} label={kind === 'demo' ? 'Create or join' : 'Set up my week'} onPress={() => router.push('/league/new')} />
      </Section>

      {past.length ? (
        <Section style={{ gap: 0 }}>
          <T v="head" heading style={{ marginBottom: 6 }}>Past weeks</T>
          {past.map((l, i) => <Row last={i === past.length - 1} key={l.id} left={l.name} detail={`${fmtRange(l.weekStart, addDays(l.weekStart, 6))}. ${line(l)}`} onPress={() => router.push(`/league/${l.id}`)} />)}
        </Section>
      ) : null}

      <Section style={{ gap: 0 }}>
        <T v="head" heading style={{ marginBottom: 6 }}>How points work</T>
        {[['Early, or up to 15 minutes late', '100'], ['Up to 30 minutes late', '75'], ['Up to 45', '50'], ['Up to 60', '25'], ['Later than that', '0']].map(([a, b], i) => <Row last={i === 4} key={a} left={a!} right={b!} />)}
        <View style={{ marginTop: 14 }}>
          <Note>Going to bed earlier never earns extra, and you never need to stay up to hit a target. Scores use the bedtime you report the next morning. They don’t verify sleep, and nothing here is a health recommendation.</Note>
        </View>
      </Section>
    </TabScreen>
  );
}
