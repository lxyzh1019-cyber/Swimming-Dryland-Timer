/* ONE NUMBER A ROUND, AND 15 S BETWEEN ROUNDS (owner's P-B and R-A, 16 Dec 2026).

   P-B  Pull-Ups, Single-Leg Calf Raise (slow) and 90/90 Hip Switch say the
        round's whole number and the day's total in the lists ("6 a round, one
        group or two · 18 today"); the ring shows the round's number.
        Pull-Ups are one count (no forced 10 s between groups); the calf
        raise waits up to 10 s before the other leg (Done starts it sooner);
        90/90 is one count of 12, side to side.
   R-A  Every round rests the round-rest setting, 15 s: the main set (was its
        10 s station change), the warm-up and the morning stretch (were 25 s).
        A saved 25 s moves to 15 once; a value a grown-up chose stays. */
import { engine, store, data, tvm, runSession, pinClock } from "./harness.mjs";
import { roundsRun } from "../vm/today.js";

let passed = 0;
const ok = (cond, msg) => { if (!cond) throw new Error("FAIL: " + msg); passed++; };
const same = (a, b, msg) => ok(a === b, msg + " (got " + JSON.stringify(a) + ", wanted " + JSON.stringify(b) + ")");
const answer = (s) => {
  if (s.phase === "formcheck") engine.pickClean();
  if (s.phase === "repcheck") engine.answerRepCheck("all");
  if (s.phase === "tightcheck" && s.tightResolver) engine.answerTight("loose");
  if (s.intentResolver) s.intentResolver(null);
  if (s.microResolver) s.microResolver(null);
};
const find = (day, re) => {
  for (const c of engine.assembleCircuits(day, "green")) {
    const e = c.exercises.find(x => re.test(x.name));
    if (e) return { c, e };
  }
  return {};
};
const dayOf = re => data.WEEK_ORDER.find(d => find(d, re).e);

/* ---- P-B: the three moves ------------------------------------------- */
const PULL = /^Pull-Ups$/, CALF = /^Single-Leg Calf Raise/, NINETY = /^90\/90 Hip Switch/;
{
  const { c, e } = find(dayOf(PULL), PULL);
  const p = data.exPrescription(e);
  ok(!p.setReps && p.sets === 1 && p.sides === 1, "P-B: Pull-Ups are one count, no forced sets");
  ok(!e.setRest, "P-B: no 10 s between the groups — her choice");
  same(e.roundDose, p.totalReps + " a round, one group or two", "P-B: Pull-Ups' round line");
  same(data.doseLines(e).big, String(p.totalReps), "P-B: the ring says the round's number");
  same(data.doseLines(e).sub, p.totalReps + " reps a round", "P-B: the line under the ring says it is a round");
  same(data.spokenDose(e), p.totalReps + " reps", "P-B: the coach says the round's number");
  ok(/in one go, or \d, rest 10 s, then \d\. Tap Done at \d\./.test(e.cue), "P-B: the tip says one group or two: " + e.cue);
  const rounds = c.rounds;
  same(data.roundDoseLine(e, rounds), e.roundDose + " · " + p.totalReps * rounds + " today", "P-B: the list line names today's total");
}
{
  const { c, e } = find(dayOf(CALF), CALF);
  const p = data.exPrescription(e);
  ok(p.sides === 2 && e.sideRest === 10, "P-B: the calf raise keeps its two legs, with up to 10 s before the other leg");
  same(e.roundDose, p.totalReps + " a round (" + p.reps + " each leg)", "P-B: calf round line");
  same(data.doseLines(e).big, p.totalReps + " (" + p.reps + " each leg)", "P-B: the ring says the round's number");
  ok(/rest up to 10 s between legs/.test(e.cue), "P-B: the calf tip says so");
  same(engine.segmentGapsSecs(e, p), 10, "P-B: the estimate counts the 10 s before the other leg");
  ok(/3-3-1 tempo/.test(data.doseLines(e).full), "P-B: the calf's long line keeps its tempo: " + data.doseLines(e).full);
}
{
  const day = dayOf(NINETY);
  const { c, e } = find(day, NINETY);
  const p = data.exPrescription(e);
  ok(p.sides === 1 && p.totalReps === 12, "P-B: 90/90 is one count of 12, side to side");
  same(e.roundDose, "12 a round (6 each way)", "P-B: 90/90 round line");
  ok(/Switch side to side, 12 in all/.test(e.cue), "P-B: the 90/90 tip says so");
  // Every step of the station carries it: set each step and re-assemble.
  const S = data.STEPS && data.STEPS.ninety;
  ok(S && S.levels.length === 5, "P-B: the 90/90 station has its 5 steps");
  S.levels.forEach((lv, i) => {
    store.setStationStep("ninety", i + 1);
    const m = find(day, NINETY).e;
    ok(m && m.name === lv.name && m.roundDose === "12 a round (6 each way)" && data.exPrescription(m).totalReps === 12,
       "P-B: 90/90 step " + (i + 1) + " (" + (m && m.name) + ") is one count of 12 with the round line");
  });
  store.setStationStep("ninety", 1);
}
{
  // The Today list says the round and the day's total, for these moves only.
  const unpin = pinClock("2026-12-21T23:00:00Z");   // a Monday evening
  const vm = tvm.buildTodayVM({ selectedDay: "monday", expanded: {}, isWide: true });
  const texts = vm.blocks.flatMap(b => b.moves.map(m => m.text));
  const pull = texts.find(t => /^Pull-Ups · /.test(t));
  const pullEx = find("monday", PULL).e, pullN = data.exPrescription(pullEx).totalReps;
  same(pull, "Pull-Ups · " + pullN + " a round, one group or two · " + pullN * 3 + " today", "P-B: Today's Pull-Ups line (green day, 3 rounds)");
  const ninety = texts.find(t => /^90\/90 /.test(t));
  ok(ninety && /12 a round \(6 each way\) · 24 today$/.test(ninety), "P-B: Today says " + ninety);
  ok(texts.filter(t => / today$/.test(t)).length === 2, "P-B: only these moves say 'today' on Monday");
  unpin();
  // Tuesday: the calf raise.
  const unpin2 = pinClock("2026-12-22T23:00:00Z");
  const tv = tvm.buildTodayVM({ selectedDay: "tuesday", expanded: {}, isWide: true });
  const calfLine = tv.blocks.flatMap(b => b.moves.map(m => m.text)).find(t => CALF.test(t));
  const calfP = data.exPrescription(find("tuesday", CALF).e);
  same(calfLine, find("tuesday", CALF).e.name + " · " + calfP.totalReps + " a round (" + calfP.reps + " each leg) · " + calfP.totalReps * 3 + " today",
       "P-B: Today's calf line (green day, 3 rounds)");
  unpin2();
}
{
  // A yellow or red day counts only the rounds it runs (red: one main round).
  for (const [light, want] of [["green", 3], ["yellow", 2], ["red", 1]]) {
    const c = engine.assembleCircuits("monday", light).find(x => x.block === "main");
    const e = c.exercises.find(x => PULL.test(x.name)); const n = data.exPrescription(e).totalReps;
    same(roundsRun(c, e), want, "P-B: a " + light + " Monday runs Pull-Ups in " + want + " round(s)");
    same(data.roundDoseLine(e, roundsRun(c, e)), e.roundDose + " · " + n * want + " today", "P-B: a " + light + " day says " + n * want + " today");
  }
}

/* ---- P-B in the runner ----------------------------------------------- */
{
  // Pull-Ups: one count, no set break. Calf: the other leg waits up to 10 s;
  // Done starts it at once.
  let pullBreaks = 0, calfSwitch = [], tapAt = null, curSwitch = null;
  await runSession({ dayKey: dayOf(PULL), light: "green" }, { onTick: (ms, s) => {
    answer(s);
    if (s.phase === "sideswitch" && s.currentEx && PULL.test(s.currentEx.name)) pullBreaks++;
  } });
  same(pullBreaks, 0, "P-B: Pull-Ups run with no set break");
  const runCalf = async (tapAfter) => {
    calfSwitch = []; curSwitch = null;
    await runSession({ dayKey: dayOf(CALF), light: "green" }, { onTick: (ms, s) => {
      answer(s);
      const onCalf = s.currentEx && CALF.test(s.currentEx.name);
      if (onCalf && s.phase === "sideswitch") {
        if (curSwitch == null) curSwitch = 0;
        curSwitch++;
        if (tapAfter != null && curSwitch === tapAfter) engine.advance();
      } else if (curSwitch != null) { calfSwitch.push(curSwitch); curSwitch = null; }
    } });
    return calfSwitch;
  };
  const full = await runCalf(null);
  ok(full.length >= 1 && full.every(n => n >= 10 && n <= 12), "P-B: the calf's other leg waits about 10 s (" + full.join(", ") + " s)");
  const quick = await runCalf(2);
  ok(quick.length >= 1 && quick.every(n => n <= 4), "P-B: Done starts the other leg at once (" + quick.join(", ") + " s)");
}

/* ---- R-A: 15 s between rounds --------------------------------------- */
{
  localStorage.clear(); store.migrate();
  same(store.configuredRoundRest(), 15, "R-A: a new device rests 15 s between rounds");
  same(store.DEFAULT_SETTINGS ? store.DEFAULT_SETTINGS.roundRestSeconds : store.settings.roundRestSeconds, 15, "R-A: the default is 15 s");
  // A saved 25 s (the old default) moves to 15 once; a chosen value stays.
  store.updateSettings({ roundRestSeconds: 25, roundRest15Done: false });
  store.migrateRoundRest();
  same(store.configuredRoundRest(), 15, "R-A: a saved 25 s moves to 15");
  store.updateSettings({ roundRestSeconds: 25 });
  store.migrateRoundRest();
  same(store.configuredRoundRest(), 25, "R-A: once — a grown-up who sets 25 again keeps it");
  store.updateSettings({ roundRestSeconds: 40, roundRest15Done: false });
  store.migrateRoundRest();
  same(store.configuredRoundRest(), 40, "R-A: a value a grown-up chose stays");
  store.updateSettings({ roundRestSeconds: 15 });

  // The estimate: every round gap is the setting, main set included.
  const c = engine.assembleCircuits(dayOf(PULL), "green");
  const gaps = c.reduce((n, ci) => n + Math.max(0, ci.rounds - 1), 0);
  store.updateSettings({ roundRestSeconds: 15 }); const a = engine.estimateSessionSecs(c);
  store.updateSettings({ roundRestSeconds: 20 }); const b = engine.estimateSessionSecs(c);
  same(b - a, gaps * 5, "R-A: every round gap in the estimate is the setting (" + gaps + " gaps)");
  store.updateSettings({ roundRestSeconds: 15 }); const m1 = engine.estimateSessionSecs(engine.morningCircuits());
  store.updateSettings({ roundRestSeconds: 25 }); const m2 = engine.estimateSessionSecs(engine.morningCircuits());
  same(m2 - m1, 10 * (engine.morningRounds() - 1), "R-A: the morning stretch's round gap is the setting too");
  store.updateSettings({ roundRestSeconds: 15 });

  // The runner: the main set's round rest lasts the setting, not the 10 s change.
  let rests = [], cur = null;
  await runSession({ dayKey: dayOf(PULL), light: "green", seed: () => store.updateSettings({ roundRestSeconds: 15 }) }, { onTick: (ms, s) => {
    answer(s);
    if (s.phase === "roundRest") { cur = (cur || 0) + 1; }
    else if (cur != null) { rests.push(cur); cur = null; }
  } });
  // 15 s, plus the 5 s bar setup when the next round starts on the pull-up bar
  // (setupSecs, unchanged), plus a second of the coach's line.
  ok(rests.length >= 2 && rests.every(n => n >= 15 && n <= 22) && rests.some(n => n <= 17),
     "R-A: every round rest runs 15 s, plus the bar setup before Pull-Ups (" + rests.join(", ") + " s)");
}

console.log("✓ one number a round and 15 s between rounds passed (" + passed + " assertions)");
