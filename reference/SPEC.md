# Daybreak | Claude Code build brief v2
24 December 2026 · Standalone Markdown · Daybreak is a working title, subject to name clearance.

## Start here

Build a working iPhone-first consumer sleep app with Expo, React Native, TypeScript and a browser preview. Start implementing after a short plan. Preserve existing project work. This file contains the full instructions, HTML visual reference, sample month and executable scoring examples. No ZIP required. If the prior Daybreak bundle is present, preserve it and use this version for scope and scoring. The prior binary scoring module is obsolete for ranked play.

Read through the release checklist first. Extract the four fenced appendix blocks to their labeled paths in a new reference folder if missing. The HTML is a sketch to inspect locally. Build native components. Avoid wrapping it in a WebView. Run node --test targets.test.mjs from the folder containing both MJS files. Use equivalent typed logic in the app and run parity tests against the examples. Keep a progress.md with completed work, run commands and the next task. Finish a usable slice before starting another. If time runs short, leave the last working slice runnable.

## The bet

A person should open the app on a morning when no friends are active. On Sunday, they should want to invite friends back for another week. Connect those two reasons to return through the same schedule and morning log. Start with adults in college friend groups, dorms, teams and classes. Keep sports optional.

An example journey: Sunday, a player locks five nights around two away games. Wednesday, a delayed bus makes the plan unrealistic. The app explains the conflict without rewriting the league. Thursday, they log what happened. On Sunday they see how their road nights compare, test one change for the next trip, and invite the group to a rematch. A roommate can do the same with late work shifts.

## Audit of the earlier handoff

| Capability | Evidence in the original ZIP | Required next |
|---|---|---|
| Today | Scripted morning, feeling and context controls | Real empty state, manual record, corrections, persistence |
| Patterns | Selectable week, fixed comparison and two example replays | Compute from dated entries, drill down, run one experiment |
| Tonight | Adjustable wake time and backwards planning | Save drafts, conflict detection, dated targets and immutable locks |
| League | Simulated check-in, pending screen and separate binary engine | Complete weekly contest, results, ties and voluntary rematch |
| Wearables | Written proposal only | Separate native proof on real hardware before claiming support |
| Communities | Sample group | Multi-user accounts, authorization, expiring invites, withdrawal and abuse handling before pilot |
| Rewards and billing | Business hypotheses | No live money, prizes, sponsors or analytics SDKs in first build |

The HTML resets on reload. Its layout was not visually verified. The revised examples below are separate from that HTML. Never use its static results as production calculations.

## Build order and acceptance tests

### 1. One complete personal loop

Create a fresh local profile or choose a visibly labeled demo with its own storage and reset. No signup or hardware wall. Four tabs in the order Today, Patterns, League, Tonight. Profile and privacy live in the header.

- **Tonight.** Enter wake time or tomorrow's first obligation, preparation buffer, desired time in bed and wind-down minutes. A 7:30 am lift minus 45 minutes means a 6:45 am wake, 10:45 pm lights out and 10:15 pm wind-down for eight hours in bed and 30 minutes of preparation for sleep. An 11:40 pm arrival conflicts with wind-down by 85 minutes. Show the conflict, allow a revision or cancellation, never silently move an obligation. State that no alarm is set.
- **Today.** Show last night's estimated sleep, source, window, awake time if available, change against the prior six recorded nights and one action. When a plan exists, ask what time they put things away and tried to sleep. Accept an exact time, an approximate time marked as such or unknown. Offer a separate energy rating and optional context. Never assume lights-out equals sleep onset. A person can skip the log and still plan. Save once and reflect the entry everywhere.
- **Patterns.** Plot seven nights with an accessible list and a selected-night detail. Add a 28-night view, weekday versus weekend timing, median bedtime shift, tagged comparisons, time in bed versus planned opportunity, naps separate from overnight sleep and morning energy. Use shortest clock distance for adjacent local bedtimes. Ignore gaps. Separate duration, regularity and schedule adherence. Show dates, denominators, sources and missing days.
- **Similar nights.** Compare home and travel, early lifts, study nights, shifts or user labels. For a comparison require four measured nights on each side, a product threshold only. Offer a narrower list with the same tag and wake time within 60 minutes. Tell the user why those nights matched. Let them copy previous wind-down and in-bed durations while preserving tomorrow’s wake time. Never impute missing fields.
- **Five-night experiment.** Starting from a pattern, choose one change such as packing before the return trip. Choose five future comparable nights. Record whether the change happened, energy and estimated sleep when available. Show the previous comparable nights beside them with counts and missingness. End with Keep, Adjust or Drop. Avoid claims that the change caused a result. With too little data, show records and a progress state.

Verify that saving a plan, restarting, logging a morning, editing a tag and replaying a prior routine all work offline. Deleting a record should recalculate every affected view. Sample arithmetic: the seven nights through Dec 24 average 446 minutes rounded. Dec 24 is 492 minutes, 54 above the prior six rounded. The preceding 28 nights have 18 home nights at 462 minutes on average, six away at 424, and four untagged. That is a 38-minute gap. No claim about real users follows from the fixtures.

### 2. A complete social season in demo mode

Simulate actual game states with synthetic people. Include create, join by demo code, nickname, choose shared or ranked mode, pick five nights, review and lock, play the week, close, reveal and rematch. Include a demo date control to advance a week without changing device time. Offer a completed league immediately to explore. Never pretend a message or invite was sent.

**Shared mode.** Members vote between two group challenges, agree to a quiet period, send a predefined cheer during daytime and independently unlock a recap. No public participation counts or failure lists. A voluntary achievement card can show a nickname and chosen badge. Preview before sharing. No hidden timestamps, tags, dates of travel or metrics. Someone can leave without losing their personal history.

**Fantasy mode.** The original premise is advance commitments and points for closeness. For the first test, the competitive target is attempted bedtime, recorded manually the following morning. Target duration is visible in the private planner. This choice keeps the game playable without a wearable. It does not verify actual sleep. Later test a distinct wearable-assisted format using comparable sources, separately labeled. Never mix sensor and self-reported leagues as if identical.

1. Pick five distinct upcoming local evenings within the same league week. Show five editable rows, individual lights-out goals, planned wake times, local zones and a confirmation summary. The league defines one shared deadline before the first target. Before deadline allow edits to a draft. Confirming locks the full slate. Compare against typical bedtimes when available to flag unusually easy goals privately. No bonus for less sleep.
2. Keep a frozen snapshot separate from editable personal plans. A change after lock updates the personal plan only. Record disruption notes privately. Missing data is unknown. No retrospective replacement nights or automatic loss. In a later connected version use trusted server time and enforce ownership, membership, week boundaries, close time and single submission. The pure functions below assume these checks upstream.
3. Full credit for early or up to 15 minutes late. Award 75 points through 30 minutes late, 50 through 45, 25 through 60 and zero later. Earlier earns nothing extra. This is one-sided tolerance by design so players never need to stay up to hit a target. These bands are game rules, not medical recommendations. REM, deep sleep, HRV, sleep efficiency and device brand never affect points.
4. Example: a target of 11:50 pm and a 12:08 am attempt earn 75. A five-night slate of 100, 100, 75, 50 and 100 totals 425/500. Two players at 425 tie for first. A 375 finishes third. Unknown entries stay pending. For a complete result, rank only consenting five-night finishers. With fewer than two, show personal progress. Never publish a missing-player list. No prizes. Avoid claiming that finishing is equivalent to better sleep.
5. At close, publish only aliases and ranks to participating members with explicit consent. Explain that peers can infer outcomes in small groups. Suppress already-published results on withdrawal instead of exposing a before-and-after comparison. Keep private results and reasons off peer devices. Let members opt in again for a rematch. Never automatically re-enroll them.

The earlier all-player rule would yield a complete six-person week only 4.2% of the time at independent 90% nightly response. Under this proposal each person's completion probability is about 59%. Nonfinishers may selectively withhold bad results. Measure completion and trust. Self-report cannot support fair cash prizes.

### 3. Design and infrastructure

Use the sunrise SVG and visual hierarchy from the embedded HTML for direction. Paper #F8F6EE, ink #142E32, spruce #123439, orange #DF5326 for illustration and dark rust #A33512 for text. Use tabular numerals, short serif headlines, compact date labels and 22-point outer gutters. A single bold observation should lead each screen. Prefer readable seven-night plots over rings and score mosaics. Let Tonight ease into dusk. Keep the League visually distinct with a simple matchup sheet and weekly totals. Avoid default purple gradients, glass panels, stock moon graphics and repetitive rounded cards. Support reduced motion, screen readers, large text, 44-point targets and safe areas.

Separate settings, plans, logs, tags, experiments, memberships, locked slates and outcomes in versioned local repositories. Use stable IDs, UTC instants and original IANA time zones. Keep local evening IDs distinct from wake dates. Validate gaps and repeated local times. In New York, midnight to 8 am lasts seven hours on March 8, 2026 and nine on Nov 1. Merge duplicate imports only once a source is selected. Never infer a denied permission from an empty result. Do not write health data to logs or advertising tools.

**Before live pilot.** Prove read-only HealthKit import on an iPhone with a native development build, then evaluate Health Connect. Show actual source, gaps, conflicting writes, permission revocation and manual fallback. Keep raw imports private. Separately implement authenticated private groups with expiring invites, access controls, server locks, blocking, reporting, consent withdrawal and deletion. Test cross-group access and deleted accounts. Review platform and privacy requirements before real data. No public feed, coaches monitoring individual sleep, minors, automated external contact, diagnosis, billing or sponsor targeting in this build.

## Commercial plan and validation

**Proposed primary buyer:** an individual who regularly adjusts their schedule. Keep the network free. Charge for repeated time savings and analysis. If users only check league standings, the subscription thesis is weak.

| Offer | Value | Price experiment |
|---|---|---|
| Free | Manual log, supported basic sync when available, plan, week and basic 28-day comparison, first experiment, joining and hosting basic groups, export and privacy | $0 |
| Plus | Multiple experiments, long-range trends, multi-factor comparisons, reusable travel templates and a week of automatically drafted plans around user-entered obligations | $4.99 monthly or $34.99 annually |
| Season pass | One organizer customizes a league theme, schedule, playoffs and recap artwork for everyone | Test $9.99 once per group season only after spontaneous rematches |
| Campus program | Department-wide challenge materials and onboarding without individual tracking | Ask for a paid pilot after organic reuse. Track support hours |
| Sponsorship | Flat event support or welcome kits independent of health outcomes | Later only. No health data advertising, selling records or sponsored ranking |

Build no checkout now. Show a labeled concept preview only after the user has seen a useful insight and asks to repeat or automate it. Track voluntary interest separately from purchase. Later use a real authorized purchase flow, restore access, explain renewal and support cancellation. Keep privacy, basic social participation and access to personal records free.

**Illustrative annual economics.** At 10,000 monthly active users, a steady 3% holding annual subscriptions would mean 300 × $34.99 = $10,497 annual gross. Assuming eligibility and enrollment for a 15% store fee gives $8,922.45 before refunds, hosting, taxes, development, acquisition and support. At 1% the same base yields $3,499 gross. At 5% it yields $17,495. This is sensitivity analysis. A $100,000 gross annual target needs 2,858 annual subscribers or roughly 95,267 active users at 3%. Test acquisition and renewal before hiring around these numbers.

**Four-week pilot proposal.** Recruit 24 consenting adults across four existing groups of six, at least two outside basketball. Week one solo. Week two randomly unlock social play for two groups with identical personal reminders. Week three open to everyone and remove founder prompting. Week four measure voluntary rematches, unprompted activated invites, continued solo use and dropouts. Count an activation as a plan plus three morning logs. Do not treat a completed check-in as a health improvement. Four groups give directional evidence only.

- Continue solo development if at least 12 of 24 activate and save a second plan. Ask which decision changed.
- Continue social investment if two groups independently rematch with at least three participants each. Ask nonfinishers privately about pressure and fairness. Pause on coercion or distress.
- Test payment among returning users once the paid feature works. Distinguish offer views, purchases, refunds and repeat use. Track founder minutes. If people want customization but ignore personal analysis, test organizer purchases instead. No revenue forecast from a friend cohort.

## Release checklist for Claude

Run typecheck, lint, unit tests and a web production build. Verify actual browser interactions at 320, 390 and 430 CSS pixels. Inspect date rollover, keyboard, clipping, large text, no data, offline restart, replay, deleted tags, ties, one missing player, every member missing, consent withdrawal and isolation between demo and real storage. Check simulator or hardware if available. Report verified behavior separately from assumptions. Leave local launch instructions and working preview. Do not deploy externally.

## Evidence and limits

- [Oura tags](https://support.ouraring.com/hc/en-us/articles/360038676993-Using-Tags), [Bevel journal](https://help.bevel.health/en/articles/13319041), [Strava matched activities](https://support.strava.com/en-us/articles/15401955-how-do-i-view-my-matched-activities) and [AutoSleep bedtime](https://autosleepapp.tantsissa.com/today/tonights-bedtime) informed the comparison and planning experience. Feature presence does not establish retention.
- [Bed by 10](https://play.google.com/store/apps/details?id=app.bedby10.android) and [Tadapop](https://www.tadapop.app/sleep-early-challenge) already cover parts of social play. [Randomized intern trial](https://pmc.ncbi.nlm.nih.gov/articles/PMC9834206/) found no statistically significant sleep-duration effect from competition. Test individual and social value separately.
- [Athlytic US listing](https://apps.apple.com/us/app/athlytic-fitness-recovery/id1543571755) lists $38.99 yearly and $6.99 monthly. [Bevel US listing](https://apps.apple.com/us/app/bevel-ai-health-coach/id6456176249) includes $99.99 annual and $14.99 monthly options. These broader products provide price context only.
- [Apple small business terms](https://developer.apple.com/app-store/small-business-program/), [review guidelines](https://developer.apple.com/app-store/review/guidelines/), [HealthKit privacy](https://developer.apple.com/documentation/healthkit/protecting-user-privacy), [Android permissions](https://support.google.com/googleplay/android-developer/answer/12991134?hl=en) and [Expo development builds](https://docs.expo.dev/develop/development-builds/introduction/).

## Appendix | Four files to extract

The HTML shows the earlier binary check-in and pending league. Follow the revised fantasy rules above for the actual build. Only the four blocks below are source assets.

### targets.mjs

```js
import assert from 'node:assert/strict';
export function lock(plans,now){
  assert.equal(plans.length,5);
  assert.ok(Number.isSafeInteger(now));
  const sorted=plans.map(({night,target,zone})=>{
    assert.match(night,/^\d{4}-\d{2}-\d{2}$/);
    assert.ok(Number.isSafeInteger(target)&&target>now);
    assert.ok(typeof zone==='string'&&zone.length>0);
    return Object.freeze({night,target,zone});
  }).sort((a,b)=>a.target-b.target);
  assert.equal(new Set(sorted.map(p=>p.night)).size,5);
  assert.equal(new Set(sorted.map(p=>p.target)).size,5);
  return Object.freeze(sorted);
}
export function points(target,actual){
  assert.ok(Number.isSafeInteger(target));
  if(actual==null)return null;
  assert.ok(Number.isSafeInteger(actual));
  const late=Math.ceil((actual-target)/60000);
  return late<=15?100:late<=30?75:late<=45?50:late<=60?25:0;
}
export function finish(players){
  assert.equal(new Set(players.map(p=>p.id)).size,players.length);
  const qualified=[];
  for(const p of players){
    if(!p.optedIn || p.withdrawn)continue;
    assert.equal(p.results.length,5);
    assert.ok(p.results.every(n=>n===null||[0,25,50,75,100].includes(n)));
    if(p.results.includes(null))continue;
    qualified.push({id:p.id,total:p.results.reduce((s,x)=>s+x,0)});
  }
  if(qualified.length<2)return [];
  qualified.sort((a,b)=>b.total-a.total);
  let rank=0;
  return qualified.map((p,i)=>{
    if(i===0||p.total!==qualified[i-1].total)rank=i+1;
    return {...p,rank};
  });
}
```

### targets.test.mjs

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import {lock,points,finish} from './targets.mjs';
const t=Date.parse('2026-12-21T23:50:00-05:00');
const plans=Array.from({length:5},(_,i)=>({night:'2026-12-'+(21+i),target:t+i*86400000,zone:'America/New_York'}));
test('future snapshot rejects edits',()=>{
 const frozen=lock(plans,t-1);
 assert.throws(()=>frozen[0].target=0);
 assert.throws(()=>lock(plans,t));
 assert.throws(()=>lock([...plans.slice(0,4),plans[0]],t-1));
});
test('midnight, grace boundaries and unknown',()=>{
 assert.deepEqual([-90,0,15,16,30,31,45,46,60,61].map(m=>points(t,t+m*60000)),[100,100,100,75,75,50,50,25,25,0]);
 assert.equal(points(t,null),null);
 assert.equal(points(t,Date.parse('2026-12-22T00:08:00-05:00')),75);
});
test('missing and withdrawal never block other finishers',()=>{
 const p=(id,x)=>({id,optedIn:true,results:[100,100,75,50,x]});
 const a=p('a',100), b=p('b',100), c=p('c',50);
 assert.deepEqual(finish([a,b,c,p('d',null),{...p('e',100),withdrawn:true},{...p('f',100),optedIn:false}]),[{id:'a',total:425,rank:1},{id:'b',total:425,rank:1},{id:'c',total:375,rank:3}]);
 assert.deepEqual(finish([a,p('d',null)]),[]);
});
```

### nights.json

```json
[
  {
    "wakeDate": "2026-11-26",
    "tag": "Home",
    "sleepMinutes": 461,
    "source": "demo"
  },
  {
    "wakeDate": "2026-11-27",
    "tag": "Home",
    "sleepMinutes": 464,
    "source": "demo"
  },
  {
    "wakeDate": "2026-11-28",
    "tag": "Away game",
    "sleepMinutes": 432,
    "source": "demo"
  },
  {
    "wakeDate": "2026-11-29",
    "tag": null,
    "sleepMinutes": 448,
    "source": "demo"
  },
  {
    "wakeDate": "2026-11-30",
    "tag": "Home",
    "sleepMinutes": 464,
    "source": "demo"
  },
  {
    "wakeDate": "2026-12-01",
    "tag": "Home",
    "sleepMinutes": 464,
    "source": "demo"
  },
  {
    "wakeDate": "2026-12-02",
    "tag": "Home",
    "sleepMinutes": 464,
    "source": "demo"
  },
  {
    "wakeDate": "2026-12-03",
    "tag": "Home",
    "sleepMinutes": 464,
    "source": "demo"
  },
  {
    "wakeDate": "2026-12-04",
    "tag": "Away game",
    "sleepMinutes": 443,
    "source": "demo"
  },
  {
    "wakeDate": "2026-12-05",
    "tag": "Home",
    "sleepMinutes": 464,
    "source": "demo"
  },
  {
    "wakeDate": "2026-12-06",
    "tag": "Home",
    "sleepMinutes": 464,
    "source": "demo"
  },
  {
    "wakeDate": "2026-12-07",
    "tag": null,
    "sleepMinutes": 387,
    "source": "demo"
  },
  {
    "wakeDate": "2026-12-08",
    "tag": "Home",
    "sleepMinutes": 464,
    "source": "demo"
  },
  {
    "wakeDate": "2026-12-09",
    "tag": "Away game",
    "sleepMinutes": 427,
    "source": "demo"
  },
  {
    "wakeDate": "2026-12-10",
    "tag": "Home",
    "sleepMinutes": 464,
    "source": "demo"
  },
  {
    "wakeDate": "2026-12-11",
    "tag": "Home",
    "sleepMinutes": 464,
    "source": "demo"
  },
  {
    "wakeDate": "2026-12-12",
    "tag": null,
    "sleepMinutes": 447,
    "source": "demo"
  },
  {
    "wakeDate": "2026-12-13",
    "tag": "Home",
    "sleepMinutes": 464,
    "source": "demo"
  },
  {
    "wakeDate": "2026-12-14",
    "tag": "Home",
    "sleepMinutes": 464,
    "source": "demo"
  },
  {
    "wakeDate": "2026-12-15",
    "tag": "Away game",
    "sleepMinutes": 436,
    "source": "demo"
  },
  {
    "wakeDate": "2026-12-16",
    "tag": null,
    "sleepMinutes": 438,
    "source": "demo"
  },
  {
    "wakeDate": "2026-12-17",
    "tag": "Home",
    "sleepMinutes": 464,
    "source": "demo"
  },
  {
    "wakeDate": "2026-12-18",
    "tag": "Home",
    "sleepMinutes": 439,
    "source": "demo"
  },
  {
    "wakeDate": "2026-12-19",
    "tag": "Away game",
    "sleepMinutes": 411,
    "source": "demo",
    "plan": {
      "wake": "07:15",
      "inBedMinutes": 480,
      "windDownMinutes": 20
    },
    "feeling": "Okay"
  },
  {
    "wakeDate": "2026-12-20",
    "tag": "Home",
    "sleepMinutes": 486,
    "source": "demo"
  },
  {
    "wakeDate": "2026-12-21",
    "tag": "Home",
    "sleepMinutes": 458,
    "source": "demo"
  },
  {
    "wakeDate": "2026-12-22",
    "tag": "Away game",
    "sleepMinutes": 395,
    "source": "demo",
    "plan": {
      "wake": "07:40",
      "inBedMinutes": 480,
      "windDownMinutes": 40
    },
    "feeling": "Drained"
  },
  {
    "wakeDate": "2026-12-23",
    "tag": "Home",
    "sleepMinutes": 440,
    "source": "demo"
  },
  {
    "wakeDate": "2026-12-24",
    "tag": "Home",
    "sleepMinutes": 492,
    "source": "demo"
  }
]
```

### Daybreak.html

```html
<!doctype html><html lang=en><meta charset=utf-8><meta name=viewport content="width=device-width, initial-scale=1"><title>Daybreak · Interactive concept</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#dcdcd4;color:#142e32;font:15px/1.4 -apple-system,BlinkMacSystemFont,Arial,sans-serif}main{position:relative;max-width:440px;margin:auto;background:#f8f6ee;min-height:100dvh;padding:0 0 104px}header,nav,.row{display:flex;align-items:center;justify-content:space-between;gap:10px}header{padding:19px 21px 16px;font-size:21px;font-weight:700;letter-spacing:-1px}header span{display:flex;align-items:center;gap:7px}small,.cap{font:600 10px/1.4 ui-monospace,monospace;letter-spacing:1.15px;text-transform:uppercase}.cap{color:#566963}button,input{font:inherit;color:inherit;border:0}button{background:none;padding:0;cursor:pointer;min-height:44px;font-weight:600}button:focus-visible,input:focus-visible{outline:3px solid #b74d28;outline-offset:2px}nav{position:fixed;bottom:0;width:min(100%,440px);z-index:2;padding:10px 16px max(10px,env(safe-area-inset-bottom));background:#f8f6ee;border-top:1px solid #cecfc7}nav button{font-size:12px;flex:1;color:#5e716d}nav svg{display:block;margin:0 auto 4px}nav .on{color:#a93817}section{padding:0 22px}.hero{position:relative;height:302px;overflow:hidden;background:#ffe3bf}.art{position:absolute;inset:0;width:100%;height:100%}.hero .info{position:absolute;inset:20px 22px}.time{font-size:clamp(58px,17vw,74px);font-weight:520;letter-spacing:-5px;line-height:1.15;font-variant-numeric:tabular-nums}.time i{font-size:.44em;letter-spacing:-2px;font-style:normal;margin:0 7px 0 2px}.foot{position:absolute;bottom:18px;left:22px;right:22px;color:white;font-size:14px}.foot div:last-child{text-align:right}.foot small{display:block;color:#e9e5d8;margin-bottom:4px}h1,h2,p{margin:0}h1,h2{font-family:Georgia,serif;font-weight:400;letter-spacing:-1.2px;line-height:1.07}h1{font-size:39px;margin:10px 0 16px}h2{font-size:29px;margin:8px 0 10px}p{color:#4e6463;line-height:1.48;margin:6px 0 14px}article{padding:20px 0;border-bottom:1px solid #cdd2c8}b{font-weight:600}.action{background:#123439;color:white;border-radius:12px;padding:14px 17px;width:100%;text-align:left;display:flex;justify-content:space-between;margin:12px 0 0}.link{color:#a33512;font-size:14px}.bars{height:148px;display:flex;margin:15px 0;position:relative;gap:5px}.bars button{flex:1;font-size:12px;display:flex;flex-direction:column;align-items:center;justify-content:end;gap:6px}.bars i{background:#91aaa1;width:62%;border-radius:4px 4px 0 0}.bars .sel i{background:#dc5128}.bars .sel{color:#a33512}.box{margin:18px 0;padding:20px;background:#153a3e;color:#f8f6ee;border-radius:15px}.box p,.box .cap{color:#cbdcd5}.box h2{font-size:34px}.box button{color:#ffbc89}input{background:#eae8df;border-radius:8px;padding:10px;max-width:57%;min-height:44px}.choice{border:1px solid #afb9ae;flex:1;border-radius:10px;padding:7px;font-size:14px}.choice.on{background:#154147;color:white}.dots{display:flex;gap:8px;margin:23px 0 15px}.dots i{background:#416366;height:12px;flex:1;border-radius:4px}.dots .hit{background:#ffae7a}.dots .miss{background:repeating-linear-gradient(45deg,#678182 0 3px,#345356 3px 6px)}.note{font-size:12px;line-height:1.5;color:#526763}.big{font-size:45px;letter-spacing:-2px;line-height:1.3}.rule{border-bottom:1px solid #cdd2c8;padding:12px 0}.logo{width:27px;height:22px}.pin{font-size:11px;letter-spacing:.6px;color:#526662}summary{cursor:pointer;font-weight:bold;padding:14px 0}#status{font-size:14px;color:#a33512}
</style>
<main><header><span><svg class=logo viewBox="0 0 32 24" fill="#df5326"><path d="M1 15a15 15 0 0 1 30 0ZM1 17h30v3H1zm5 5h20v2H6z"/></svg>daybreak</span><small class=pin>DEMO · DEC 24</small></header><div id=page></div><nav></nav></main>
<script>
const $=id=>document.getElementById(id), labels=['Today','Patterns','League','Tonight'], icons=['M3 17H21M6 20H18M5 14A7 7 0 0 1 19 14M12 2V4M3 6L5 8M21 6L19 8','M4 19V12M10 19V4M16 19V9M22 19V6','M3 5H21V8Q21 13 16 13M8 13Q3 13 3 8M7 5V10Q7 16 12 16Q17 16 17 10V5M12 16V20M8 21H16','M19 16A9 9 0 0 1 8 4A9 9 0 1 0 19 16Z'];
let tab=0,day=6,check='',league=false,alarm='07:30',goal=480,prep=30,tag='Home',mood='',msg='';
const data=[439,411,486,458,395,440,492], days=['Fri','Sat','Sun','Mon','Tue','Wed','Thu'], tags=['Home','Away game','Home','Home','Away game','Home','Home'];
const dur=m=>Math.floor(m/60)+'h '+String(m%60).padStart(2,'0')+'m',clock=m=>{m=(m+2880)%1440;return (Math.floor(m/60)%12||12)+':'+String(m%60).padStart(2,'0')+(m<720?' am':' pm')};
const row=(a,b)=>'<div class="row rule"><span>'+a+'</span><b>'+b+'</b></div>',act=(a,f)=>'<button class="action" onclick="'+f+'">'+a+'<span>↗</span></button>';
function art(){return '<svg class="art" aria-hidden="true" viewBox="0 0 400 302" preserveAspectRatio="none"><defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#f9e8ce"/><stop offset=".72" stop-color="#ffae76"/></linearGradient><filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".67" numOctaves="3" seed="12"/></filter></defs><path fill="url(#sky)" d="M0 0H400V302H0Z"/><circle cx="311" cy="147" r="59" fill="#fa582a"/><path fill="#ce7753" d="M0 153Q42 143 101 169T209 177T328 156T400 149V302H0Z"/><path fill="#99614e" d="M0 169Q56 135 154 185T292 191T400 168V302H0Z"/><path fill="#4f6861" d="M0 180Q39 197 87 191T203 211Q255 203 303 192T400 180V302H0Z"/><path fill="#24494a" d="M0 230Q71 188 168 217T311 220T400 198V302H0Z"/><path fill="#103338" d="M0 213Q103 240 173 236T301 234T400 219V302H0Z"/><rect width="100%" height="100%" filter="url(#grain)" opacity=".14" style="mix-blend-mode:multiply"/></svg>'}
function choices(list,field,val){return '<div class=row>'+list.map((s,i)=>'<button class="choice '+(s===val?'on':'')+'" aria-pressed="'+(s===val)+'" onclick="'+field+'=this.textContent;render()">'+s+'</button>').join('')+'</div>'}
function today(){return '<div class=hero>'+art()+'<div class=info><small>Last night · Estimated sleep</small><div class=time>8<i>h</i>12<i>m</i></div><b>+54 min</b> vs. prior 6 nights</div><div class="foot row"><div><small>Fell asleep</small>11:08 pm</div><div><small>Awake overnight</small>10 min</div><div><small>Woke up</small>7:30 am</div></div></div><section><article><small class=cap>Morning check-in</small><h2>How do you feel?</h2>'+choices(['Drained','Okay','Rested'],'mood',mood)+(mood?'<p>Where were you last night?</p>'+choices(['Home','Away game','Other'],'tag',tag)+'<p class=note>Private demo entry · '+mood+' · '+tag+'</p>':'')+'</article><article><small class=cap>On the road / prior 28 nights</small><h2>38 minutes less on away nights.</h2><p>You averaged 7h 04m after away games and 7h 42m at home.</p>'+act('See the comparison','go(1)')+'</article><article>'+plan()+act('Adjust tonight','go(3)')+'</article><p class=note>Illustrative data. Changes last until reload.</p></section>'}
function patterns(){return '<section><article><small class=cap>Dec 18 – 24 · 7 nights</small><h1>Your week</h1><div class=big>'+dur(Math.round(data.reduce((a,b)=>a+b)/7))+'</div>Average estimated sleep<div class=bars>'+data.map((m,i)=>'<button aria-label="'+days[i]+' '+dur(m)+'" class="'+(i===day?'sel':'')+'" onclick="day='+i+';render()"><i style="height:'+Math.round(m/5)+'px"></i>'+days[i]+'</button>').join('')+'</div>'+row(days[day]+' '+(18+day)+' · '+(day===6?tag:tags[day]),dur(data[day]))+'</article><article><small class=cap>Prior 28 nights · Through Dec 23</small><h2>Home & away</h2>'+[['Home',462,18],['Away game',424,6]].map(([l,m,c])=>'<div class="row"><b>'+l+' · '+c+' nights</b>'+dur(m)+'</div><div style="height:10px;margin:7px 0 17px;background:#dedfd4"><div style="height:100%;background:'+(c==6?'#d75125':'#265358')+';width:'+m/6+'%"></div></div>').join('')+'<p>Four nights had no tag. Later games, travel and early classes could all play a role.</p><details><summary>How this was calculated</summary>Mean estimated sleep for each tag, excluding untagged nights. Both bars start at zero and end at ten hours. These are sample averages, not a causal finding.</details>'+'<h2>Two away plans</h2><p>Reuse the timing and keep your own wake-up time.</p>'+row('Dec 19 · Felt okay','20 min wind-down')+act('Reuse Dec 19 plan','replay(20)')+row('Dec 22 · Felt drained','40 min wind-down')+act('Reuse Dec 22 plan','replay(40)')+'</article></section>'}
function replay(m){goal=480;prep=m;msg='Copied a previous routine. Wake time unchanged.';go(3)}
function times(){let [h,m]=alarm.split(':').map(Number),w=h*60+m;return [w-goal-prep,w-goal,w]}
function plan(){return '<small class=cap>Tonight · Wind down</small><h2>'+clock(times()[0])+'</h2>'}
function tonight(){let [start,bed,wake]=times();return '<section><article><small class=cap>Tomorrow · Fri, Dec 25</small><h1>Work back from your alarm.</h1><label class="row rule">Wake up<input type=time value="'+alarm+'" onchange="if(this.value){alarm=this.value;msg=String();render()}"></label>'+adjust('Time in bed','goal',goal,360,600)+adjust('Wind down','prep',prep,15,90)+'</article><div class=box>'+plan()+row('Lights out',clock(bed))+row('Wake up',clock(wake))+'<p>Time in bed includes time spent awake. No alarm will be set.</p></div>'+act('Use this plan','msg=\'Plan applied for this demo.\';render()')+'<p id=status role=status>'+msg+'</p></section>'}
function adjust(l,f,v,min,max){return '<div class="row rule">'+l+'<div class=row><button class=choice aria-label="Reduce '+l+'" '+(v-15<min?'disabled':'')+' onclick="'+f+'-=15;msg=\'\';render()">−</button><b>'+dur(v)+'</b><button class=choice aria-label="Increase '+l+'" '+(v+15>max?'disabled':'')+' onclick="'+f+'+=15;msg=\'\';render()">+</button></div></div>'}
function social(){return '<section><article><small class=cap>Private group · 6 members</small><h1>The Night Shift</h1><p>After 10:30 pm, replies can wait until morning. Urgent travel changes go through a call.</p>'+choices(['Shared goal','League preview'],'mode',league?'League preview':'Shared goal').replaceAll('mode=this.textContent','league=this.textContent===\'League preview\'')+'</article><div class=box><small class=cap>Your five nights · Private</small><h2>'+(2+(check==='On time'))+' on time</h2><div class=dots>'+['hit','hit','miss',check==='On time'?'hit':check==='Late'?'miss':'',''].map(s=>'<i class="'+s+'"></i>').join('')+'</div><p>Mon & Tue on time · Wed late<br>Thu '+(check||'open')+' · Fri upcoming</p></div><b>Did you start winding down on time?</b><p class=note>Thursday morning check-in for the night ending Dec 24.</p>'+choices(['On time','Late','Unsure'],'check',check)+'<article>'+(league?'<h2>Standings pending</h2><p>Only consenting players with complete, comparable weeks can be ranked. No time, sleep stage or wearable data is shared.</p>':'<h2>One rule for tonight</h2><p>Make the last message one that doesn’t need an answer. Everyone keeps their own schedule private.</p>')+'</article><p class=note>Simulated group. No messages or results are sent.</p></section>'}
function go(i){tab=i;render();scrollTo(0,0)}
function render(){let focus=document.activeElement?.getAttribute('aria-label')||document.activeElement?.textContent;$('page').innerHTML=[today,patterns,social,tonight][tab]();document.querySelector('nav').innerHTML=labels.map((l,i)=>'<button class="'+(i===tab?'on':'')+'" onclick="go('+i+')"><svg width=22 height=22 viewBox="0 0 24 24" fill=none stroke=currentColor stroke-width=1.85 stroke-linecap=round><path d="'+icons[i]+'"/></svg>'+l+'</button>').join('');let b=[...document.querySelectorAll('button')].find(x=>(x.getAttribute('aria-label')||x.textContent)===focus);if(b)b.focus({preventScroll:true})}render()
</script></html>
```
