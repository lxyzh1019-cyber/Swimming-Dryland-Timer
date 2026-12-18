/* THE DAY'S TIME AND THE STRETCH ON THE DAY CARD (11 Dec 2026: D1 A, D2 A,
   D3 A, D4 A).

   1. The estimate matches a real run: every training day at green, Sunday's
      recovery and the morning stretch, run on the fake clock at the app's
      default rest settings with every question answered at once, end within
      60 s of the minutes the card promises. The runner used to count every
      rep at the 3 s setting, ignoring a move's own pace (band rotation 2 s,
      band walk 1.5 s, pogo 1 s), so a Monday ran 2.6 min past its estimate.
   2. The morning stretch runs the whole list MORNING_ROUNDS (2) times.
   3. The right pane: the peek list starts with the stretch (its moves, doses
      and tips); the chips name the stretch and the training apart; the part
      rows and the block rows add up to the training chip exactly; the main
      block reads "Main set"; "Stretch rules" shows its open marker. */
import { engine, store, data, tvm, tscreen, runSession } from "./harness.mjs";

let passed = 0;
const ok = (cond, msg) => { if (!cond) throw new Error("FAIL: " + msg); passed++; };
const same = (a, b, msg) => ok(a === b, msg + " (got " + JSON.stringify(a) + ", wanted " + JSON.stringify(b) + ")");

/* The app's own defaults, not the harness's short test rests. */
const DEFAULTS = { exerciseRestSeconds: 5, roundRestSeconds: 15, warmupRoundRestSeconds: 10, mainRoundRestSeconds: 25, sectionRestSeconds: 30 };   // round breaks: stretch 15 s, warm-up 10 s, main 25 s
const useDefaults = () => store.updateSettings({ ...DEFAULTS, coachVoiceOn: false, cloudMirror: false });

/* Every question answered at once, the way a quick kid does. */
const answerAll = (onReps) => ({
  onTick: (ms, s) => {
    if (s.phase === "formcheck") engine.pickClean();
    if (s.intentResolver) s.intentResolver(null);
    if (s.microResolver) s.microResolver(null);
    if (s.tightResolver) engine.answerTight("loose");
    if (onReps) onReps(s);
  }
});

/* 20 s since item 7 (11 Dec 2026): the estimate counts about 1 s a move and
   ½ s a side or set break between the clocks, and the card adds the 8 s every
   sitting starts with (SESSION_START_SECS). It was 60 s. */
const TOLERANCE = 20;
const START = engine.SESSION_START_SECS;
const training = Object.keys(data.DAYS).filter(k => !data.DAYS[k].spa);

/* R4 (13 Dec 2026): a saved run's moves add up to the sitting. Each move's
   real time runs from the end of the one before (the first from the saved
   start), so the moves' real times add up to start → save within 5 s; and
   the per-move plan (planSecs) adds up to the card's estimate. */
const REPORT = await import(new URL("../vm/report.js", import.meta.url).href);
function splitAddsUp(label, estSecs) {
  const h = store.loadSessions(), rec = h[h.length - 1];
  ok(rec && rec.startedAt && Date.parse(rec.startedAt) <= Date.parse(rec.isoDate), label + ": the record keeps its start time");
  const times = REPORT.moveTimes(rec), real = REPORT.sittingRealSecs(rec);
  const sum = times.reduce((a, t) => a + t.real, 0);
  ok(times.length === rec.ledger.length && times.every(t => t.real != null && Math.abs(t.hold + t.extra + t.gap - t.real) < 0.01),
     label + ": every move splits into hold + extra rounds + gaps");
  ok(Math.abs(real - sum) <= 5, label + ": the per-move times add up to the sitting within 5 s (moves " + Math.round(sum) + " s, sitting " + Math.round(real) + " s)");
  const plan = rec.ledger.reduce((a, r) => a + (Number(r.planSecs) || 0), 0);
  ok(Math.abs(plan - estSecs) <= 15, label + ": the per-move plan adds up to the estimate (" + plan + " s of " + estSecs + " s)");
}

/* ---- 1. estimate vs run ---- */
for (const d of Object.keys(data.DAYS)) {
  const light = data.DAYS[d].spa ? "recovery" : "green";
  useDefaults();
  const est = engine.estimateSessionSecs(engine.assembleCircuits(d, light)) + START;
  let secs = 0;
  await runSession({ dayKey: d, light, gateUnlocked: true, seed: useDefaults },
    { onTick: (ms, s) => { secs = ms / 1000; answerAll().onTick(ms, s); } });
  ok(Math.abs(secs - est) <= TOLERANCE,
    d + ": the run ends within " + TOLERANCE + " s of the estimate (estimate " + est + " s, run " + secs + " s)");
  splitAddsUp(d, est - START);
}
{
  useDefaults();
  const est = engine.estimateSessionSecs(engine.morningCircuits()) + START;
  let secs = 0;
  await runSession({ dayKey: training[0], mode: "morning", seed: useDefaults },
    { onTick: (ms, s) => { secs = ms / 1000; answerAll().onTick(ms, s); } });
  ok(Math.abs(secs - est) <= TOLERANCE,
    "stretch: the run ends within " + TOLERANCE + " s of the estimate (estimate " + est + " s, run " + secs + " s)");
  splitAddsUp("stretch", est - START);
}

/* A rep move with its own pace counts at that pace, not at the setting's 3 s. */
{
  const paced = [];
  for (const d of training) {
    engine.assembleCircuits(d, "green").forEach(c => c.exercises.forEach(st => {
      const ex = st && (st.byReps ? st : null);
      if (!ex) return;
      const p = data.exPrescription(ex);
      if (p && p.secondsPerRep && !p.tempo && (p.segments || 1) === 1 && !p.repsHigh && !p.keepGoingSeconds) paced.push({ d, ex, p });
    }));
  }
  ok(paced.length > 0, "the plan has rep moves with their own pace (" + paced.length + ")");
  const { d, ex, p } = paced[0];
  let repsSecs = 0, seen = false;
  await runSession({ dayKey: d, light: "green", gateUnlocked: true, seed: useDefaults },
    answerAll(s => {
      if (s.phase === "reps" && s.currentEx && s.currentEx.name === ex.name && !seen) repsSecs += 1;
      if (repsSecs && s.currentEx && s.currentEx.name !== ex.name) seen = true;
    }));
  const want = p.totalReps * p.secondsPerRep;
  ok(Math.abs(repsSecs - want) <= 2,
    ex.name + " counts at its own " + p.secondsPerRep + " s a rep: " + repsSecs + " s for " + p.totalReps + " reps (want about " + want + " s)");
}

/* ---- 2. two stretch rounds ---- */
same(data.MORNING_ROUNDS, 2, "the stretch is set to two rounds");
same(engine.morningCircuits()[0].rounds, 2, "and the stretch circuit runs two rounds");

/* ---- 2b. item S (13 Dec 2026): two rounds at the SAME total time ----
   Each hold halved, the warm-up in round 1 only: 650 s of holds, about 13 min
   on the card (the estimate is 785 s with the start), the splits one 45 s hold
   a round with no timed sets, and the band in every Mon–Sat gear list. */
{
  useDefaults();
  const c = engine.morningCircuits()[0];
  const perRound = r => c.exercises.map(ex => data.exAtRound(ex, r)).filter(Boolean);
  const warm = data.MORNING[0];
  ok(/Warm Up/.test(warm.name) && warm.rounds === 1, "the warm-up is capped at round 1");
  ok(perRound(1).includes(warm) && !perRound(2).includes(warm), "the warm-up runs in round 1 only");
  same(perRound(1).length, data.MORNING.length, "round 1 runs every move");
  same(perRound(2).length, data.MORNING.length - 1, "round 2 runs every move but the warm-up");
  /* F2 (14 Dec 2026): Band Shoulder Dislocates is counted — 8 slow reps a
     round at 3.75 s a rep, the 30 s the clock gave it. The other moves' holds
     are unchanged: 650 − 2 × 30 = 590 s; with the counted move, 650 s still. */
  const band = data.MORNING.find(m => m.name === "Band Shoulder Dislocates");
  ok(band && band.byReps && band.prescription.totalReps === 8 && band.prescription.secondsPerRep === 3.75 && band.dose === "8 slow reps",
     "Band Shoulder Dislocates: 8 counted reps at a slow pace, not a clock");
  ok([1, 2].every(r => perRound(r).includes(band)), "it is counted in both rounds");
  ok(data.MORNING.filter(m => m.byReps).length === 1, "it is the stretch's only counted move");
  const holds = [1, 2].reduce((a, r) => a + perRound(r).filter(ex => !ex.byReps).reduce((b, ex) => b + ex.work, 0), 0);
  same(holds, 590, "the other moves' holds still add up to 590 s (650 − 2 × 30)");
  same(holds + 2 * engine.workPlanSecs(band), 650, "with 8 reps × 3.75 s a round, the work is still 650 s");
  same(tvm.stretchMins(), 13, "the stretch card says 13 min");
  const est = engine.estimateSessionSecs(engine.morningCircuits()) + START;
  ok(est >= 760 && est <= 810, "the estimate is about 790 s (" + est + " s)");
  data.MORNING.filter(m => /Split/.test(m.name)).forEach(m =>
    ok(m.work === 45 && !m.timedSets && !m.setRest, m.name + ": one 45 s hold a round, no sets"));
  ok(data.MORNING.every(m => !m.timedSets), "no stretch move is done in timed sets");
  ok(!data.MORNING.some(m => /Doorway Chest|Thoracic Extension/.test(m.name)), "the doorway and roller moves are off the stretch");
  ["Band Shoulder Dislocates", "Seated Shoulder Extension Stretch"].forEach(n => {
    const m = data.MORNING.find(x => x.name === n);
    ok(m && m.cue && m.parentWatch && m.redFlag && m.transfer && m.searchableName, n + ": every field the Library and the quiz read");
    ok(m && /tutorial/.test(data.videoSearchQuery(m)), n + ": a demo search");
  });
  ok(data.MORNING_RULES.includes("Splits: 45 s a round, 2 rounds (90 s a day)")
     && !data.MORNING_RULES.some(r => /3 × 30 s/.test(r)), "the card rule names the new split dose");
  training.forEach(d => ok((data.DAYS[d].equipment || []).includes("Resistance band"), d + ": the band is in the day's gear (the stretch's band move)"));
  const row = tvm.buildTodayVM({ selectedDay: training[0], expanded: {}, isWide: true }).blocks[0];
  same(row.countLabel, (data.MORNING.length - 1) + " moves × 2 rounds + warm-up once", "the stretch row counts the warm-up once");
}

/* ---- 3. the right pane ---- */
useDefaults();
for (const d of training) {
  const vm = tvm.buildTodayVM({ selectedDay: d, expanded: {}, isWide: true });
  const dv = vm.dayView;
  const first = vm.blocks[0];
  ok(first && first.key === "morning" && first.name === "Stretch", d + ": the peek list starts with Stretch");
  ok(data.MORNING.every(m => first.moves.some(x => x.text.startsWith(m.name + " · " + m.dose))),
    d + ": with every stretch move and its dose");
  ok(/× 2 rounds/.test(first.countLabel), d + ": and says it runs twice: " + first.countLabel);
  same(first.mins, tvm.stretchMins(), d + ": the stretch row shows the stretch minutes");
  same(dv.stretchLabel, tvm.stretchMins() + " min stretch", d + ": the stretch has its own chip");
  same(dv.trainingWord, "training", d + ": and the time chip says training");
  const main = vm.blocks.find(b => b.key === "main");
  const warm = vm.blocks.find(b => b.key === "warmup");
  same(main && main.name, "Main set", d + ": the main block reads Main set");
  same((warm ? warm.mins : 0) + (main ? main.mins : 0), dv.mins, d + ": the block rows add up to the training chip");
  const html = tscreen.todayWide(vm);
  ok(/data-chip="stretch"/.test(html) && html.includes(dv.stretchLabel), d + ": the stretch chip is drawn");
  ok(html.includes(dv.mins + " min training"), d + ": the training chip is drawn with its word");
  ok(/data-action="toggleBlock" data-arg="morning"/.test(html), d + ": the stretch row opens");
  /* Item 4: Saturday names its split check before the day, in the stretch row
     (on the day the Stretch part row says it). */
  if (data.DAYS[d].splitCheck && !dv.parts) {
    ok(/Split check/.test(dv.splitAheadNote || "") && /data-split-check-line="1"/.test(html)
       && /data-split-check-line="1"/.test(tscreen.todayNarrow(vm)), d + ": the split check is named ahead, on iPad and phone");
  }
}
{
  // Today's part rows add up to the training chip, and the stretch row matches.
  const vm = tvm.buildTodayVM({ selectedDay: undefined, expanded: {}, isWide: true });
  const dv = vm.dayView;
  if (dv.parts) {
    const part = k => dv.parts.items.find(i => i.key === k);
    same(part("warmup").mins + part("main").mins, dv.mins, "today: Warm-up + Main set rows = the training chip");
    same(part("stretch").mins, tvm.stretchMins(), "today: the Stretch row = the stretch chip");
    const html = tscreen.todayWide(vm);
    ok(/<summary[^>]*display:list-item[^>]*>Stretch rules<\/summary>/.test(html),
      "\"Stretch rules\" is a list item, so its open marker shows");
    /* Item 2: today's part rows ARE the peek list — each opens to its moves,
       Start beside it, and no second list of the same blocks. */
    for (const [part, block] of [["stretch", "morning"], ["warmup", "warmup"], ["main", "main"]]) {
      const row = (html.split('data-part="' + part + '"')[1] || "").split('data-part="')[0];
      ok(row.includes('data-action="toggleBlock" data-arg="' + block + '"'), "today: the " + part + " row opens its moves");
    }
    same((html.match(/data-action="toggleBlock"/g) || []).length, 3, "today: three rows open, not six");
    const opened = tscreen.todayWide(tvm.buildTodayVM({ selectedDay: undefined, expanded: { morning: true }, isWide: true }));
    ok(data.MORNING.every(m => opened.includes(m.name)), "today: the opened Stretch row lists every stretch move");
    ok(!/See the \d+ blocks/.test(tscreen.todayNarrow(vm)), "phone: today has no block fold (the part rows are always there)");
  }
}
for (const d of Object.keys(data.DAYS).filter(k => data.DAYS[k].spa)) {
  const vm = tvm.buildTodayVM({ selectedDay: d, expanded: {}, isWide: true });
  // S1 (15 Dec 2026): Sunday has the morning stretch too (was: none on the recovery day).
  ok(vm.blocks[0] && vm.blocks[0].key === "morning" && /min stretch$/.test(vm.dayView.stretchLabel || ""), d + ": the stretch row and chip on the recovery day too");
  /* Item 8: what a "still tight" round costs, named before the day. */
  const t = engine.tightExtraPlan(engine.assembleCircuits(d, "recovery"));
  ok(t.asks > 0 && t.maxRounds === t.asks * engine.TIGHT_MAX_EXTRA, d + ": every asking move can add " + engine.TIGHT_MAX_EXTRA + " rounds");
  same(vm.dayView.tightNote, "Each “still tight” round adds about " + Math.max(1, Math.round(t.perRound / 60)) + " min (up to " + t.maxRounds + " rounds).",
    d + ": the card names what a still-tight round adds");
  ok(tscreen.todayWide(vm).includes('data-tight-note="1"'), d + ": and draws it");
}

console.log("✓ day time and stretch pane passed (" + passed + " assertions)");
