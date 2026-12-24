import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, Share, useWindowDimensions, View } from 'react-native';

import { newId } from '@/domain/actions.ts';
import {
  BADGES, cardText, CHALLENGES, cheerStatus, CHEERS, closeOf, deadlineOf, earnedBadges, newMembership, phaseOf, publish, RECAP_AFTER, rematchOf, slateResults, weekEvenings, withdraw,
  type BadgeId,
} from '@/domain/league.ts';
import type { CheckIn, League, Membership } from '@/domain/types.ts';
import { addDays, dateAt, fmtClock, fmtDate, fmtRange, fmtWeekday } from '@/domain/time.ts';
import { ScoreSheet } from '@/features/score-sheet.tsx';
import { plural } from '@/features/words.ts';
import { update, useClock, useData } from '@/store/store';
import { Button, Choices, Input, Note, Row, Section } from '@/ui/kit';
import { Logo } from '@/ui/icons';
import { SubScreen, useGoBack } from '@/ui/screen';
import { T } from '@/ui/text';
import { sheet, usePalette } from '@/ui/theme';

const patchMember = (id: string, patch: Partial<Membership>) => update((d) => ({ ...d, memberships: { ...d.memberships, [id]: { ...d.memberships[id]!, ...patch } } }));

export default function LeagueScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const data = useData();
  const league = data.leagues[id];
  const member = data.memberships[id];
  if (!league || !member) return <SubScreen palette={sheet} title="Week not found"><T c="muted">It may have been removed with a demo reset.</T></SubScreen>;
  return (
    <SubScreen palette={sheet} title={league.name}>
      <T c="muted" num>{fmtRange(league.weekStart, addDays(league.weekStart, 6))}{league.mode === 'solo' ? '. Only you' : `. You’re ${member.alias}. Everyone else is made up`}.</T>
      {member.leftAt !== null ? (
        <View style={{ marginTop: 18 }}><Note>You left this group. Your nights and plans are still yours, under Patterns.</Note></View>
      ) : league.mode === 'shared' ? (
        <Shared key={league.id} league={league} member={member} />
      ) : (
        <Ranked key={league.id} league={league} member={member} />
      )}
      {member.leftAt === null ? <Leave league={league} /> : null}
    </SubScreen>
  );
}

function Leave({ league }: { league: League }) {
  const { now } = useClock();
  const data = useData();
  const back = useGoBack('/league');
  const [ask, setAsk] = useState(false);
  const solo = league.mode === 'solo';
  const published = data.outcomes[league.id]?.status === 'published';
  if (!ask) return <Button kind="danger" label={solo ? 'Remove this week' : 'Leave this group'} onPress={() => setAsk(true)} />;
  return (
    <Note tone="alert">
      <T v="small">
        {solo ? 'The week disappears from League.' : 'The group disappears from League.'} Your nights, plans and patterns stay.
        {published ? ' The published ranks are withdrawn too.' : ''}
      </T>
      <View style={{ flexDirection: 'row', gap: 18, flexWrap: 'wrap' }}>
        <Button
          kind="danger"
          label={solo ? 'Remove it' : 'Leave'}
          onPress={() => {
            void update((d) => {
              const m = d.memberships[league.id]!;
              const w = published ? withdraw(m, d.outcomes[league.id], now) : { membership: m, outcome: d.outcomes[league.id] };
              return {
                ...d,
                memberships: { ...d.memberships, [league.id]: { ...w.membership, leftAt: now } },
                outcomes: w.outcome ? { ...d.outcomes, [league.id]: w.outcome } : d.outcomes,
              };
            });
            back();
          }}
        />
        <Button kind="quiet" label="Stay" onPress={() => setAsk(false)} />
      </View>
    </Note>
  );
}

function useRematch(league: League, member: Membership) {
  const router = useRouter();
  const data = useData();
  const { now } = useClock();
  const next = rematchOf(league, 'preview', now);
  const existing = Object.values(data.leagues).find((l) => l.previousId === league.id && !data.memberships[l.id]?.leftAt);
  const start = async () => {
    if (existing) return router.push(`/league/${existing.id}`);
    const id = newId('lg', now);
    await update((d) => ({ ...d, leagues: { ...d.leagues, [id]: { ...next, id } }, memberships: { ...d.memberships, [id]: newMembership(id, member.alias, now) } }));
    router.push(league.mode === 'shared' ? `/league/${id}` : { pathname: '/league/slate', params: { id } });
  };
  return { next, existing, start };
}

/* ---------- Ranked and solo ---------- */

function Ranked({ league, member }: { league: League; member: Membership }) {
  const data = useData();
  const router = useRouter();
  const { now, tonight } = useClock();
  const slate = data.slates[league.id];
  const phase = phaseOf(league, slate, now);
  const outcome = data.outcomes[league.id];
  const [noteFor, setNoteFor] = useState<string | null>(null);

  if (phase === 'draft')
    return (
      <Section first>
        <T v="head" heading>{slate ? 'Your draft is saved.' : 'Five nights, your call.'}</T>
        <T c="muted">Lock all five by {fmtDate(league.weekStart)} at {fmtClock(deadlineOf(league), league.zone)}. Until then nothing counts.</T>
        <Button label={slate ? 'Finish my slate' : 'Pick five nights'} icon="next" style={{ justifyContent: 'space-between' }} onPress={() => router.push({ pathname: '/league/slate', params: { id: league.id } })} />
      </Section>
    );
  if (phase === 'missed') return <><Section first><T v="head" heading>No slate this time.</T><T c="muted">The deadline passed before five nights were locked. It costs nothing.</T></Section><Rematch league={league} member={member} /></>;

  const results = slateResults(data, slate!, now);
  // After close the frozen result stands, even if a record is edited later.
  const shown = outcome ? results.map((r, i) => ({ ...r, points: outcome.results[i] ?? null, state: outcome.results[i] === null ? ('unknown' as const) : ('scored' as const) })) : results;
  const toLog = results.find((r) => r.state === 'log');
  return (
    <>
      <Section first>
        <ScoreSheet results={shown} total={outcome?.total ?? null} />
        {phase === 'locked' ? <T c="muted">Locked in. The first night is {fmtDate(results[0]!.night.night)}.</T> : null}
        {phase === 'playing' ? (
          <>
            {toLog ? <Button label={`Log ${fmtDate(toLog.night.night)}`} onPress={() => router.push({ pathname: '/log', params: { evening: toLog.night.night } })} /> : null}
            <T v="small" c="muted">
              You can log or correct a night until {fmtDate(addDays(league.weekStart, 7))} at {fmtClock(closeOf(league), league.zone)}. A night you can’t remember stays unknown. It never turns into a zero.{league.mode === 'ranked' ? ' Nobody’s week is visible while it’s going.' : ''}
            </T>
          </>
        ) : null}
      </Section>

      {phase === 'closed' && outcome ? <Result league={league} member={member} /> : null}

      <Section style={{ gap: 0 }}>
        <T v="head" heading>Your private notes</T>
        <T v="small" c="muted" style={{ marginBottom: 6 }}>Delayed bus, sick roommate, extra shift. It won’t change the score, but you’ll remember why.</T>
        {results.filter((r) => r.night.night <= tonight).map((r, i, all) => {
          const note = slate!.notes[r.night.night];
          const e = r.night.night;
          return noteFor === e ? (
            <View key={e} style={{ paddingVertical: 10, gap: 6 }}>
              <T v="strong">{fmtDate(e)}</T>
              <NoteEditor initial={note ?? ''} onSave={(text) => { void update((d) => { const s = d.slates[league.id]!; const { [e]: _old, ...rest } = s.notes; return { ...d, slates: { ...d.slates, [league.id]: { ...s, notes: text ? { ...rest, [e]: text } : rest } } }; }); setNoteFor(null); }} />
            </View>
          ) : (
            <Row key={e} left={fmtDate(e)} detail={note ?? 'Add a note'} onPress={() => setNoteFor(e)} last={i === all.length - 1} />
          );
        })}
        {results.every((r) => r.night.night > tonight) ? <T c="muted">Notes open once the first night arrives.</T> : null}
      </Section>
      {phase === 'closed' ? <Rematch league={league} member={member} /> : null}
    </>
  );
}

function NoteEditor({ initial, onSave }: { initial: string; onSave: (t: string) => void }) {
  const [text, setText] = useState(initial);
  return (
    <>
      <Input label="Private note" value={text} onChange={setText} maxLength={120} placeholder="What got in the way?" />
      <Button kind="quiet" label="Keep note" onPress={() => onSave(text.trim())} />
    </>
  );
}

function Result({ league, member }: { league: League; member: Membership }) {
  const data = useData();
  const { now } = useClock();
  const p = usePalette();
  const [asking, setAsking] = useState(false);
  const outcome = data.outcomes[league.id]!;
  const missing = outcome.results.filter((r) => r === null).length;

  if (outcome.total === null)
    return (
      <Section>
        <T v="head" heading>{plural(5 - missing, 'night')} in, {missing} unknown.</T>
        <T c="muted">Only complete weeks can be ranked, so this one stays with you. Nobody is told who did or didn’t finish.</T>
      </Section>
    );
  if (league.mode === 'solo') return <Section><T v="head" heading>{outcome.total} of 500.</T><T c="muted">This measures how close you came to your own targets. It says nothing about how well you slept.</T></Section>;

  if (outcome.status === 'published')
    return (
      <Section>
        <T v="head" heading>{headline(outcome.board!)}</T>
        <View style={{ borderTopWidth: 1.5, borderColor: p.ink }}>
          {outcome.board!.map((b, _, all) => {
            const tied = all.filter((x) => x.rank === b.rank).length > 1;
            return (
              <View key={b.alias} accessible accessibilityLabel={`${b.me ? 'You' : b.alias}, ${tied ? 'tied for ' : ''}rank ${b.rank}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 58, borderBottomWidth: 1, borderColor: p.line, backgroundColor: b.me ? p.raised : 'transparent', paddingHorizontal: 12 }}>
                <T v="figure" num style={{ width: 66, fontSize: 36 }}>{tied ? <T v="strong" c="muted">T</T> : null}{b.rank}</T>
                <T v="strong" style={{ flex: 1 }}>{b.alias}{b.me ? ' (you)' : ''}</T>
              </View>
            );
          })}
        </View>
        <T v="small" c="muted">Nicknames and ranks only. Totals and nights stay with each person. Being here means finishing five nights, not sleeping better.</T>
        <Button kind="danger" label="Withdraw my result" onPress={() => update((d) => { const w = withdraw(d.memberships[league.id]!, d.outcomes[league.id], now); return { ...d, memberships: { ...d.memberships, [league.id]: w.membership }, outcomes: { ...d.outcomes, [league.id]: w.outcome! } }; })} />
      </Section>
    );
  if (outcome.status === 'suppressed') return <Section><T v="head" heading>This result was withdrawn.</T><T c="muted">The whole ranking is hidden for everyone, so nobody can work out what changed. Your own score sheet is above.</T></Section>;
  if (outcome.status === 'too-few') return <Section><T v="head" heading>{outcome.total} of 500, and no ranking.</T><T c="muted">A ranking needs at least two complete weeks from people who agreed to publish. Your total stays private.</T></Section>;
  if (member.consent === false && !asking) return <Section><T v="head" heading>{outcome.total} of 500, kept private.</T><T c="muted">You chose not to publish, so the group ranking stays closed to you too.</T><Button kind="quiet" label="Change my mind" onPress={() => setAsking(true)} /></Section>;

  return (
    <Section>
      <T v="head" heading>{outcome.total} of 500. Put it on the board?</T>
      <T c="muted">
        If you say yes, members who also agreed will see “{member.alias}” and your rank. They won’t see your total, your nights or your notes. In a small group, people can sometimes guess more than that.
      </T>
      <Button
        label="Publish my nickname and rank"
        onPress={() => {
          setAsking(false);
          void update((d) => {
            const m = { ...d.memberships[league.id]!, consent: true };
            return { ...d, memberships: { ...d.memberships, [league.id]: m }, outcomes: { ...d.outcomes, [league.id]: publish(league, m, d.outcomes[league.id]!) } };
          });
        }}
      />
      <Button kind="outline" label="Keep it private" onPress={() => { setAsking(false); void patchMember(league.id, { consent: false }); }} />
    </Section>
  );
}

function headline(board: { rank: number; me: boolean }[]): string {
  const me = board.find((b) => b.me)!;
  const tied = board.filter((b) => b.rank === me.rank).length > 1;
  const place = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth'][me.rank - 1] ?? `Number ${me.rank}`;
  return tied ? `Tied for ${place.toLowerCase()}.` : `${place} this week.`;
}

function Rematch({ league, member }: { league: League; member: Membership }) {
  const { next, existing, start } = useRematch(league, member);
  const { now } = useClock();
  const solo = league.mode === 'solo';
  return (
    <Section>
      <T v="head" heading>{existing ? 'The next week is set up.' : solo ? 'Go again?' : 'Run it back?'}</T>
      <T c="muted">
        {existing ? `${fmtRange(existing.weekStart, addDays(existing.weekStart, 6))}.` : `${fmtRange(next.weekStart, addDays(next.weekStart, 6))}, slates due ${fmtDate(next.weekStart)}${now < deadlineOf(next) ? ` at ${fmtClock(deadlineOf(next), next.zone)}` : ''}.`} You start fresh: new nights and a new choice about publishing.{solo ? '' : ' In the demo, the made-up players come back too. Nobody is contacted.'}
      </T>
      <Button label={existing ? 'Open it' : solo ? 'Set up next week' : 'Start a rematch'} onPress={start} />
    </Section>
  );
}

/* ---------- Shared challenge ---------- */

function Shared({ league, member }: { league: League; member: Membership }) {
  const { now, zone } = useClock();
  const p = usePalette();
  const narrow = useWindowDimensions().width < 354;
  const phase = phaseOf(league, undefined, now);
  const lastEvening = addDays(dateAt(now, zone), -1);
  const passed = weekEvenings(league).filter((e) => e <= lastEvening);
  const [day, setDay] = useState<string | null>(null);
  const checking = day ?? passed.at(-1) ?? null;
  const chosen = CHALLENGES.find((c) => c.id === (member.vote ?? ''));
  const cheer = cheerStatus(member, now, zone);
  const count = Object.keys(member.checkIns).length;
  const unlocked = count >= RECAP_AFTER;

  return (
    <>
      {!member.vote ? (
        <Section first>
          <T v="head" heading>Vote for this week’s rule</T>
          {CHALLENGES.map((c) => (
            <View key={c.id} style={{ borderWidth: 1.5, borderColor: p.control, borderRadius: 8, padding: 16, gap: 8 }}>
              <T v="strong">{c.title}</T>
              <T v="small" c="muted">{c.detail}</T>
              <Button kind="outline" label="Vote for this one" onPress={() => patchMember(league.id, { vote: c.id })} />
            </View>
          ))}
          <T v="small" c="muted">In the demo your vote settles it. Vote counts are never shown.</T>
        </Section>
      ) : (
        <Section first>
          <T v="small" c="muted">The group’s rule this week</T>
          <T v="title" heading>{chosen?.title}.</T>
          <T c="muted">{chosen?.detail}</T>
          {member.agreedQuiet ? (
            <Note>From 10:30 pm, replies can wait until morning. Anything urgent is a phone call.</Note>
          ) : (
            <>
              <T c="muted">The group also keeps a quiet period from 10:30 pm. Replies can wait until morning, and anything urgent is a phone call.</T>
              <Button label="I’m in for quiet time" onPress={() => patchMember(league.id, { agreedQuiet: true })} />
            </>
          )}
        </Section>
      )}

      {member.vote && checking && phase !== 'draft' ? (
        <Section>
          <T v="head" heading>Did it hold on {fmtDate(checking)}?</T>
          <Choices<CheckIn> label="Quiet period check-in" options={[{ value: 'yes', label: 'It held' }, { value: 'no', label: 'Not this time' }, { value: 'unsure', label: 'Unsure' }]} value={member.checkIns[checking] ?? null} onChange={(v) => patchMember(league.id, { checkIns: { ...member.checkIns, [checking]: v } })} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {weekEvenings(league).map((e) => {
              const c = member.checkIns[e];
              const can = passed.includes(e);
              return (
                <Pressable key={e} disabled={!can} accessibilityRole="button" accessibilityState={{ selected: e === checking, disabled: !can }} accessibilityLabel={`${fmtDate(e)}, ${!can ? 'not yet' : c === 'yes' ? 'held' : c === 'no' ? 'not this time' : c ? 'unsure' : 'open'}`} onPress={() => setDay(e)} style={{ width: narrow ? '25%' : `${100 / 7}%`, minHeight: 52, alignItems: 'center', justifyContent: 'center', gap: 6, borderBottomWidth: 3, borderColor: e === checking ? p.ink : 'transparent' }}>
                  <View style={{ width: 16, height: 16, borderRadius: 8, borderWidth: 1.8, borderColor: can ? p.ink : p.control, backgroundColor: c === 'yes' ? p.ink : c ? p.line : 'transparent' }} />
                  <T v="tiny" c="muted" maxFontSizeMultiplier={1.1}>{fmtWeekday(e)}</T>
                </Pressable>
              );
            })}
          </View>
          <T v="small" c="muted">Only you see these.</T>
        </Section>
      ) : member.vote && phase === 'draft' ? (
        <Section><T c="muted">Check-ins open the morning after {fmtDate(league.weekStart)}.</T></Section>
      ) : null}

      {member.vote ? (
        <Section>
          <T v="head" heading>Send the room a cheer</T>
          {phase === 'closed' ? (
            <T c="muted">This week is over. Cheers open again with the next one.</T>
          ) : cheer === 'ok' ? (
            <View style={{ gap: 8 }}>
              {CHEERS.map((c) => <Button key={c.id} kind="outline" label={c.text} onPress={() => patchMember(league.id, { cheers: [...member.cheers, { date: dateAt(now, zone), cheerId: c.id }] })} />)}
            </View>
          ) : (
            <T c="muted">{cheer === 'sent' ? `Today’s cheer is in this demo: “${CHEERS.find((c) => c.id === member.cheers.at(-1)?.cheerId)?.text}.” Nobody real received it. One a day keeps it light.` : 'Cheers open at 9 am and close at 8 pm, so they never land at night.'}</T>
          )}
          {phase === 'playing' ? <T v="small" c="muted">{league.peers[0]} (made up): “{CHEERS[(passed.length + 1) % CHEERS.length]!.text}.”</T> : null}
        </Section>
      ) : null}

      <Section>
        <T v="head" heading>{unlocked ? 'Your recap is ready.' : 'Your recap'}</T>
        {!unlocked ? (
          <T c="muted">Opens after {RECAP_AFTER} check-ins of any kind. You have {count}.</T>
        ) : member.recapOpenedAt === null ? (
          <Button label="Open my recap" onPress={() => patchMember(league.id, { recapOpenedAt: now })} />
        ) : (
          <Recap league={league} member={member} />
        )}
      </Section>
      {phase === 'closed' ? <Rematch league={league} member={member} /> : null}
    </>
  );
}

function Recap({ league, member }: { league: League; member: Membership }) {
  const p = usePalette();
  const earned = earnedBadges(member);
  const [badge, setBadge] = useState<BadgeId | null>(null);
  const [status, setStatus] = useState('');
  const held = Object.values(member.checkIns).filter((c) => c === 'yes').length;
  const share = async () => {
    const text = cardText(member.alias, badge!);
    try {
      if (Platform.OS === 'web') {
        await navigator.clipboard.writeText(text);
        setStatus('Copied. Paste it wherever you like. Nothing was sent.');
      } else {
        const r = await Share.share({ message: text });
        setStatus(r.action === Share.dismissedAction ? 'Not shared.' : 'Handed to your share sheet.');
      }
      void patchMember(league.id, { cardShared: badge });
    } catch {
      setStatus('That didn’t work. Nothing was shared.');
    }
  };
  return (
    <>
      <T>You checked in on {plural(Object.keys(member.checkIns).length, 'morning')}. The quiet period held on {held} of them.</T>
      <T v="strong" style={{ marginTop: 8 }}>Make a card to share, if you want</T>
      <Choices label="Badge" options={BADGES.filter((b) => earned.includes(b.id)).map((b) => ({ value: b.id, label: b.label }))} value={badge} onChange={(b) => { setBadge(b); setStatus(''); }} />
      {BADGES.filter((b) => !earned.includes(b.id)).map((b) => <T key={b.id} v="small" c="muted">{b.label}: {b.need.toLowerCase()}.</T>)}
      {badge ? (
        <>
          <View accessible accessibilityLabel={`Preview: ${cardText(member.alias, badge)}`} style={{ backgroundColor: '#123439', padding: 24, borderRadius: 4, gap: 34, marginTop: 6 }}>
            <Logo size={44} />
            <View>
              <T v="title" c="#F8F6EE">{BADGES.find((b) => b.id === badge)!.label}</T>
              <T v="strong" c="#FFBC89">{member.alias}</T>
            </View>
          </View>
          <T v="small" c="muted">This is everything the card says: “{cardText(member.alias, badge)}”. No dates, times or scores.</T>
          <Button label={Platform.OS === 'web' ? 'Copy the card text' : 'Share this card'} onPress={share} />
        </>
      ) : null}
      {status ? <T v="small" role="status" accessibilityLiveRegion="polite" c={p.accent}>{status}</T> : null}
    </>
  );
}
