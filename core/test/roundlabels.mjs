/* ONE NUMBER A ROUND, AND 15 S BETWEEN ROUNDS (owner's P-B and R-A, 16 Dec 2026).

   P-B  Pull-Ups, Single-Leg Calf Raise (slow) and 90/90 Hip Switch say the
        round's whole number and the day's total in the lists ("6 a round, one
        group or two · 18 today"); the ring shows the round's number.
        Pull-Ups are one count (no forced 10 s between groups); the calf
        raise waits up to 10 s before the other leg (Done starts it sooner);
        90/90 is one count of 12, side to side.
   R-A  Every round rests a round-rest setting, never the 10 s station change.
        Since 17 Dec 2026 one setting per block: warm-up 10 s, main set 25 s,
        morning stretch 15 s (R-A's setting). A saved 25 s stretch rest moved
        to 15 once; a value a grown-up chose stays. */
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

/* ---- R-A and the round breaks per block (17 Dec 2026) ----------------
   Owner: "warm up round 10s rest time and main group 25s rest time". The
   warm-up rests 10 s between rounds, the main set 25 s, the morning stretch
   keeps R-A's 15 s. One setting each; no migration for the two new ones. */
{
  localStorage.clear(); store.migrate();
  same(store.configuredRoundRestFor("warmup"), 10, "a new device rests 10 s between warm-up rounds");
  same(store.configuredRoundRestFor("main"), 25, "a new device rests 25 s between main rounds");
  same(store.configuredRoundRestFor("morning"), 15, "R-A: a new device rests 15 s between morning-stretch rounds");
  same(store.configuredRoundRest(), 15, "R-A: the old call is the stretch's setting");
  same([store.DEFAULT_SETTINGS.warmupRoundRestSeconds, store.DEFAULT_SETTINGS.mainRoundRestSeconds, store.DEFAULT_SETTINGS.roundRestSeconds].join(),
       "10,25,15", "the defaults are 10 / 25 / 15");
  // The clamp is the old one (10–180); a broken value reads its own default.
  store.updateSettings({ warmupRoundRestSeconds: 2, mainRoundRestSeconds: 999 });
  same(store.configuredRoundRestFor("warmup") + "," + store.configuredRoundRestFor("main"), "10,180", "the clamp is 10–180");
  store.updateSettings({ warmupRoundRestSeconds: "x", mainRoundRestSeconds: null, roundRestSeconds: "" });
  same(store.configuredRoundRestFor("warmup"), 10, "a broken warm-up value reads 10");
  same(store.configuredRoundRestFor("main"), 25, "an empty (null) main value reads 25, not the 10 s floor");
  same(store.configuredRoundRestFor("morning"), 15, "an empty stretch value reads 15");
  store.updateSettings({ mainRoundRestSeconds: "x", roundRestSeconds: 15 });
  same(store.configuredRoundRestFor("main"), 25, "a broken main value reads 25");
  same(["prep", "recovery", "morning", undefined, null, "constructor", "toString"].map(b => store.configuredRoundRestFor(b)).join(),
       "15,15,15,15,15,15,15", "every other block name reads the stretch's setting");
  store.updateSettings({ warmupRoundRestSeconds: 10, mainRoundRestSeconds: 25 });

  // R-A's one-time move: a saved 25 s (the old default) moves to 15; a chosen value stays.
  store.updateSettings({ roundRestSeconds: 25, roundRest15Done: false });
  store.migrateRoundRest();
  same(store.configuredRoundRest(), 15, "R-A: a saved 25 s moves to 15");
  store.updateSettings({ roundRestSeconds: 25 });
  store.migrateRoundRest();
  same(store.configuredRoundRest(), 25, "R-A: once — a grown-up who sets 25 again keeps it");
  store.updateSettings({ roundRestSeconds: 40, roundRest15Done: false });
  store.migrateRoundRest();
  same(store.configuredRoundRest(), 40, "R-A: a value a grown-up chose stays");
  same(store.configuredRoundRestFor("warmup") + "," + store.configuredRoundRestFor("main"), "10,25",
       "a saved round rest of 40 s stays the stretch's: warm-up and main are 10 / 25");

  // A saved settings object from before the new keys: 10 / 25, its own round rest kept.
  localStorage.clear();
  localStorage.setItem(store.SETTINGS_KEY, JSON.stringify({ athleteName: "Old", roundRestSeconds: 40, roundRest15Done: true, exerciseRestSeconds: 5 }));
  store.migrate();
  same([store.configuredRoundRestFor("warmup"), store.configuredRoundRestFor("main"), store.configuredRoundRestFor("morning")].join(),
       "10,25,40", "a saved settings object without the new keys gets 10 / 25 and keeps its 40 s");
  same(store.loadSettings().warmupRoundRestSeconds + "," + store.loadSettings().mainRoundRestSeconds, "10,25", "and the keys are saved with it");

  // A restored backup without the new keys: 10 / 25, its round rest kept.
  localStorage.clear(); store.migrate();
  store.updateSettings({ roundRestSeconds: 30 });
  const backup = store.exportProfileData();
  delete backup.data[store.SETTINGS_KEY].warmupRoundRestSeconds;
  delete backup.data[store.SETTINGS_KEY].mainRoundRestSeconds;
  localStorage.clear(); store.migrate();
  const res = store.importProfileData(backup, { force: true });
  ok(res.filled.includes(store.SETTINGS_KEY), "the old backup's settings fill a fresh device");
  store.migrate();   // the reload after a restore
  same([store.configuredRoundRestFor("warmup"), store.configuredRoundRestFor("main"), store.configuredRoundRestFor("morning")].join(),
       "10,25,30", "a restored backup without the new keys gets 10 / 25 and keeps its 30 s");
  // A device where a grown-up changed a new key is not "untouched": a restore leaves it.
  localStorage.clear(); store.migrate();
  store.updateSettings({ mainRoundRestSeconds: 40 });
  ok(!store.importProfileData(backup, { force: true }).filled.includes(store.SETTINGS_KEY), "a changed main round rest is not overwritten by a restore");
  same(store.loadSettings().mainRoundRestSeconds, 40, "it stays 40 s");
  // A backup made now carries the new keys.
  const fresh = store.exportProfileData();
  same(fresh.data[store.SETTINGS_KEY].mainRoundRestSeconds, 40, "a new backup carries the main round rest");
  localStorage.clear(); store.migrate();
  store.importProfileData(fresh, { force: true }); store.migrate();
  same(store.configuredRoundRestFor("main"), 40, "and a restore brings it back");
  localStorage.clear(); store.migrate();

  // The estimate: each setting moves only its own block's round gaps.
  const SHIPPED = { exerciseRestSeconds: 5, roundRestSeconds: 15, warmupRoundRestSeconds: 10, mainRoundRestSeconds: 25, sectionRestSeconds: 30 };
  const gapsOf = (cs, bk) => cs.filter(ci => ci.block === bk).reduce((n, ci) => n + Math.max(0, ci.rounds - 1), 0);
  const est = (cs, patch) => { store.updateSettings({ ...SHIPPED, ...patch }); const v = engine.estimateSessionSecs(cs); store.updateSettings(SHIPPED); return v; };
  const planSum = (cs, patch) => { store.updateSettings({ ...SHIPPED, ...patch }); const v = engine.stepPlanSecs(cs).reduce((a, b) => a + b, 0); store.updateSettings(SHIPPED); return v; };
  const morning = engine.morningCircuits();
  for (const light of ["green", "yellow", "red"]) {
    const c = engine.assembleCircuits(dayOf(PULL), light);
    const w = gapsOf(c, "warmup"), m = gapsOf(c, "main");
    same(w + "," + m, "1," + ({ green: 2, yellow: 1, red: 0 })[light], light + ": one warm-up break and the main breaks of its rounds");
    const base = est(c, {});
    same(est(c, { mainRoundRestSeconds: 30 }) - base, 5 * m, light + ": the main setting moves only the main breaks (" + m + ")");
    same(est(c, { warmupRoundRestSeconds: 15 }) - base, 5 * w, light + ": the warm-up setting moves only the warm-up break");
    same(est(c, { roundRestSeconds: 60 }) - base, 0, light + ": the stretch's setting moves nothing in a training day");
    // Against the build before (every round 15 s): green +15 s, yellow +5 s, red −5 s.
    // (The same differences against the real old numbers: the frozen day seconds in the
    // app's test/smoke.mjs, re-frozen on 17 Dec 2026.)
    const before = est(c, { warmupRoundRestSeconds: 15, mainRoundRestSeconds: 15 });
    same(base - before, ({ green: 15, yellow: 5, red: -5 })[light], light + ": the day's time against 15 s everywhere");
    // The per-move plan adds up to the estimate, at every setting.
    for (const patch of [{}, { mainRoundRestSeconds: 40 }, { warmupRoundRestSeconds: 20 }, { roundRestSeconds: 45 }]) {
      same(Math.round(planSum(c, patch)), est(c, patch), light + ": the per-move plan adds up to the estimate " + JSON.stringify(patch));
    }
    same(planSum(c, { mainRoundRestSeconds: 30 }) - planSum(c, {}), 5 * m, light + ": the per-move plan moves with the main setting");
    same(planSum(c, { warmupRoundRestSeconds: 15 }) - planSum(c, {}), 5 * w, light + ": the per-move plan moves with the warm-up setting");
  }
  same(est(morning, { roundRestSeconds: 25 }) - est(morning, {}), 10 * (engine.morningRounds() - 1), "R-A: the morning stretch's round gap is its own setting");
  same(est(morning, { warmupRoundRestSeconds: 60, mainRoundRestSeconds: 60 }) - est(morning, {}), 0, "the warm-up and main settings do not move the stretch");
  same(Math.round(planSum(morning, {})), est(morning, {}), "stretch: the per-move plan adds up to the estimate");
  same(planSum(morning, { roundRestSeconds: 25 }) - planSum(morning, {}), 10 * (engine.morningRounds() - 1), "stretch: the per-move plan moves with its setting");

  // The runner: each block's round break lasts its own setting.
  const runRests = async (opts, patch) => {
    const by = {}; let cur = null, curBlock = null;
    const flush = () => { if (cur != null) { (by[curBlock] = by[curBlock] || []).push(cur); cur = null; } };
    await runSession({ ...opts, seed: () => store.updateSettings({ ...SHIPPED, ...patch }) }, { onTick: (ms, s) => {
      answer(s);
      if (s.phase === "roundRest") { cur = (cur || 0) + 1; curBlock = (s.circuits[s.ci] || {}).block; }
      else flush();
    } });
    flush();
    return by;
  };
  // A rest is its setting, plus the 5 s bar setup when the next round starts on
  // the pull-up bar (setupSecs, unchanged), plus a second or two of the coach's line.
  const near = (n, secs) => n >= secs && n <= secs + 2;
  const nearOrBar = (n, secs) => near(n, secs) || near(n, secs + 5);
  const green = await runRests({ dayKey: dayOf(PULL), light: "green" }, {});
  ok((green.warmup || []).length === 1 && near(green.warmup[0], 10), "a green day's one warm-up round break runs 10 s (" + (green.warmup || []).join(", ") + " s)");
  ok((green.main || []).length === 2 && green.main.every(n => nearOrBar(n, 25)),
     "a green day's two main round breaks run 25 s, plus the bar setup before Pull-Ups (" + (green.main || []).join(", ") + " s)");
  same(Object.keys(green).sort().join(), "main,warmup", "no other block has a round break on a green day");
  const stretch = await runRests({ dayKey: dayOf(PULL), mode: "morning" }, {});
  ok((stretch.morning || []).length === engine.morningRounds() - 1 && stretch.morning.every(n => near(n, 15)),
     "R-A: the morning stretch's round break runs 15 s (" + (stretch.morning || []).join(", ") + " s)");
  // Changing one setting changes only its own breaks in the run.
  const mainUp = await runRests({ dayKey: dayOf(PULL), light: "green" }, { mainRoundRestSeconds: 40 });
  ok(near(mainUp.warmup[0], 10) && mainUp.main.length === 2 && mainUp.main.every(n => nearOrBar(n, 40)),
     "main setting 40 s: main breaks 40 s, the warm-up break still 10 s (" + mainUp.warmup.join() + " / " + mainUp.main.join(", ") + " s)");
  const warmUp = await runRests({ dayKey: dayOf(PULL), light: "green" }, { warmupRoundRestSeconds: 20 });
  ok(near(warmUp.warmup[0], 20) && warmUp.main.every(n => nearOrBar(n, 25)),
     "warm-up setting 20 s: the warm-up break 20 s, main breaks still 25 s (" + warmUp.warmup.join() + " / " + warmUp.main.join(", ") + " s)");
  // The estimate and the runner agree: what one round break is worth in the
  // estimate (taken from the estimate itself, not from the setting) is what the
  // runner's measured break lasted, the bar setup aside (it is in the move's own
  // plan seconds). The whole run against the whole estimate: core/test/daytime.mjs.
  const cG = engine.assembleCircuits(dayOf(PULL), "green");
  const worth = (bk, key) => (est(cG, {}) - est(cG, { [key]: 10 })) / gapsOf(cG, bk) + 10;
  const wWorth = worth("warmup", "warmupRoundRestSeconds"), mWorth = (est(cG, {}) - est(cG, { mainRoundRestSeconds: 10 })) / gapsOf(cG, "main") + 10;
  same(wWorth + "," + mWorth, "10,25", "one round break is worth 10 s (warm-up) and 25 s (main) in the estimate");
  ok(green.warmup.every(n => near(n, wWorth)) && green.main.every(n => nearOrBar(n, mWorth)),
     "and the runner's measured breaks are those: warm-up " + green.warmup.join() + " s, main " + green.main.join(", ") + " s");
}

console.log("✓ one number a round and round breaks per block passed (" + passed + " assertions)");
