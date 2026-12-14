/* ============================================================
   HER ANSWERS TUNE THE CLOCK, NEVER THE REPS (owner, 9 Dec 2026, evening).

   A moving step's reps are set for the training effect and its clock fits
   them. On the finish screen she says how the clock went: ran out of time,
   just right, or finished early and waited. Two same answers in a row move
   the clock 5 s (5 s a side on a two-sided move); "just right" clears the run.
   The clock never drops below the fewest seconds a clean rep can take, and
   never rises above 1.5 × the plan's clock. A grown-up sees each change and
   can put the clock back. Hold steps are never asked.
   ============================================================ */
import { engine, store, data, svm, gvm, gscreen, sscreen, runSession, answerChecks } from "./harness.mjs";
import { stationMove, tunedWork, tuneBounds, retimeMove } from "../plan.js";

let passed = 0;
const ok = (cond, msg) => { if (!cond) throw new Error("FAIL: " + msg); passed++; };
const STEPS = data.STEPS;
const base = { driver: "time", work: 40, dose: "40 s" };
const sm = (k, i) => stationMove(STEPS, k, i, k === "twist" || k === "sideplank" ? { ...base, eachSide: true, dose: "20 s each side" } : base);
const votes = (...v) => v.map((vote, i) => ({ day: "2026-12-" + String(10 + i).padStart(2, "0"), vote }));

/* ---- 1. Which steps can be tuned: moving steps with a rep target only ------- */
let tunable = 0;
Object.entries(STEPS).forEach(([k, def]) => def.levels.forEach((l, i) => {
  const m = sm(k, i + 1);
  if (!l.tune) { ok(!m.tune, k + " step " + (i + 1) + " (" + l.name + ") has no tunable clock"); return; }
  tunable++;
  ok(m.tune && m.tune.start === m.work, l.name + ": the plan's clock is where tuning starts (" + m.work + " s)");
  ok(/· \d+ /.test(m.dose), l.name + ": a tunable step names its rep target: " + m.dose);
  ok(!/HOLD STILL/.test(m.cue), l.name + ": a hold is never tuned");
}));
ok(tunable === 9, "nine moving steps can be tuned: " + tunable);
["front", "hip", "twist"].forEach(k => ok(!sm(k, 1).tune, k + " step 1 is a hold: no clock question"));

/* ---- 2. The rule, on one-sided and two-sided moves ------------------------- */
const reach = sm("front", 2);       // 50 s, 16 reps at 2.5 s → floor 40, cap 75
const b1 = tuneBounds(reach);
ok(b1.start === 50 && b1.floor === 40 && b1.cap === 75 && b1.sides === 1, "Dead Bug reach: 50 s, floor 40, cap 75: " + JSON.stringify(b1));
ok(tunedWork(reach, votes("short")).work === 50, "one 'ran out of time' changes nothing");
ok(tunedWork(reach, votes("short", "short")).work === 55, "two in a row: +5 s");
ok(tunedWork(reach, votes("short", "right", "short")).work === 50, "'just right' between them clears the run");
ok(tunedWork(reach, votes("short", "early", "short")).work === 50, "two different answers change nothing");
ok(tunedWork(reach, votes("early", "early")).work === 45, "two 'finished early': −5 s");
ok(tunedWork(reach, votes("early", "early", "early", "early", "early", "early")).work === 40, "never below the floor (16 reps × 2.5 s = 40 s)");
ok(tunedWork(reach, votes(...Array(20).fill("short"))).work === 75, "never above 1.5 × the plan's clock");
const t4 = tunedWork(reach, votes("short", "short", "short", "short"));
ok(t4.work === 60 && t4.changes.length === 2 && t4.changes[1].from === 55 && t4.changes[1].to === 60 && t4.changes[1].vote === "short",
   "each change is kept with its day and reason: " + JSON.stringify(t4.changes));

const thrust = sm("hip", 5);        // 30 s a side, 12 reps at 4 s → floor 25 a side, cap 45
const b2 = tuneBounds(thrust);
ok(b2.start === 30 && b2.floor === 25 && b2.cap === 45 && b2.sides === 2, "Hip Thrust: 30 s a side, floor 25, cap 45: " + JSON.stringify(b2));
ok(tunedWork(thrust, votes("short", "short")).work === 70, "two-sided: +5 s a side (60 → 70 s in all)");
ok(tunedWork(thrust, votes("early", "early", "early", "early")).work === 50, "two-sided floor: 25 s a side");
const march = sm("hip", 2);         // 40 s, 16 marches at 2.5 s → floor 40
ok(tunedWork(march, votes("early", "early")).work === 40, "a clock already at its floor cannot go lower");

/* ---- 3. Same reps, other seconds ------------------------------------------- */
const r55 = retimeMove(reach, 55);
ok(r55.work === 55 && r55.dose === "55 s · 8 slow reps each side", "the dose follows the clock: " + r55.dose);
ok(/in 55 s/.test(r55.cue) && !/in 50 s/.test(r55.cue) && r55.cue.startsWith("8 slow reps"), "the tip says the new seconds and the same reps: " + r55.cue);
ok(r55.reset === reach.reset && r55.name === reach.name, "the spoken line and the name do not change");
const t70 = retimeMove(thrust, 70);
ok(t70.dose === "35 s each side · 6 reps, 2-s hold" && /\(35 s a side\)/.test(t70.cue) && t70.cue.startsWith("6 reps"),
   "two-sided: per-side seconds change, 6 reps stay: " + t70.dose);
ok(retimeMove(reach, 50) === reach, "the same clock is the same move");

/* ---- 4. Stored answers: one a day, on the plan's clock, kept with the steps -- */
localStorage.clear(); store.migrate();
store.voteStepClock("front", 2, 50, "short", "2026-12-10");
store.voteStepClock("front", 2, 50, "early", "2026-12-10");
ok(store.stepClockVotes("front", 2, 50).length === 1 && store.stepClockVotes("front", 2, 50)[0].vote === "early",
   "a second tap that day replaces the first");
store.voteStepClock("front", 2, 50, "short", "2026-12-10");
store.voteStepClock("front", 2, 50, "short", "2026-12-11");
ok(store.stepClockVotes("front", 2, 60).length === 0, "answers given against another plan clock do not count");
store.setStationStep("front", 2);
ok(store.stepClockVotes("front", 2, 50).length === 2, "setting a step keeps her clock answers");
const st = store.stepClockState("front", 2);
ok(st && st.start === 50 && st.work === 55 && st.changes.length === 1, "the Grown-up Zone reads 50 → 55 s: " + JSON.stringify(st));
ok(store.stepClockState("front", 1) === null, "a hold step has no clock row");

/* ---- 5. The next session runs the tuned clock; the reps are the same --------- */
const day = Object.keys(data.DAYS).find(k => !data.DAYS[k].spa
  && (data.DAYS[k].blocks.main || []).some(e => e && e.station === "front"));
ok(day, "the week has a day with the Front station");
const frontOf = () => engine.assembleCircuits(day, "green").flatMap(c => c.exercises).find(e => e && e.station === "front");
let f = frontOf();
ok(f.work === 55 && f.dose === "55 s · 8 slow reps each side" && f.cue.startsWith("8 slow reps"), "the session runs 55 s, 8 reps a side: " + f.dose);
ok(frontOf() === f, "the tuned move is the same object each time it is built");

/* ---- 6. Grown-up Zone: the row, and "Back to 50 s" -------------------------- */
const gu = () => gvm.buildGrownupVM({ gsScope: "week", grownupTab: "coaching", isWide: false });
let row = gu().coaching.stepRows.find(r => r.key === "front");
ok(row.clock && /Clock 55 s/.test(row.clock) && /plan 50 s/.test(row.clock) && /ran out of time twice/.test(row.clock),
   "the row says the clock now, the plan's, and why: " + row.clock);
ok(row.clockReset && row.clockReset.label === "Back to 50 s", "a changed clock can go back: " + JSON.stringify(row.clockReset));
const html = gscreen.grownupScreen({ ...gu(), grownupUnlocked: true });
ok(html.includes('data-step-clock="front"') && html.includes('data-action="resetStepClock"'), "the Coaching tab shows the clock row and its button");
store.resetStepClock("front", 2);
row = gu().coaching.stepRows.find(r => r.key === "front");
ok(/Clock 50 s/.test(row.clock) && !row.clockReset, "after the reset the plan's clock is back: " + row.clock);
ok(frontOf().work === 50, "and the session runs 50 s again");
store.setStationStep("front", 1);
ok(!gu().coaching.stepRows.find(r => r.key === "front").clock, "a hold step shows no clock row");

/* ---- 7. The finish screen asks about the moving steps she did, not the holds -- */
const finishVM = () => svm.buildSessionVM({ isWide: false, expanded: {}, detailEx: {} });
await runSession({ dayKey: day, light: "green", gateUnlocked: true,
  seed: () => store.setStationStep("front", 2) }, answerChecks());
let fv = finishVM();
const ask = fv.clockAsk && fv.clockAsk.moves.find(m => m.key === "front");
ok(ask && ask.step === 2 && ask.dose === "50 s · 8 slow reps each side" && ask.opts.length === 3,
   "after a day on Front step 2 she is asked about its clock: " + JSON.stringify(fv.clockAsk && fv.clockAsk.moves.map(m => m.key)));
ok(ask.opts.map(o => o.label).join("|") === "Ran out of time|Just right|Finished early, waited", "the three answers, in plain words");
ok(fv.clockAsk.moves.every(m => !/HOLD STILL/.test(m.name)) && new Set(fv.clockAsk.moves.map(m => m.key)).size === fv.clockAsk.moves.length,
   "one row per station, and no hold");
const finishHtml = sscreen.sessionScreen(fv);
ok(finishHtml.includes('data-finish-clock-ask="1"') && finishHtml.includes("Was the clock right?")
   && (finishHtml.match(/data-action="voteClock"/g) || []).length === 3 * fv.clockAsk.moves.length,
   "the finish screen shows the card with three buttons a move");
// The card only: the finish summary (R4) lists move names, and a move may be named "… Press".
const cardOnly = sscreen.sessionScreen({ ...fv, sittingSummary: null });
ok(!/\bpress\b/i.test(cardOnly.replace(/<[^>]+>/g, " ").replace(/Pallof Press/g, "")) , "no 'press' wording on the card");
engine.voteStepClock("front", 2, "short");
fv = finishVM();
ok(fv.clockAsk.moves.find(m => m.key === "front").opts.find(o => o.vote === "short").picked, "her answer shows as picked");
ok(store.stepClockVotes("front", 2, 50).length === 1, "and is kept for next time");
engine.voteStepClock("front", 2, "bogus");
ok(store.stepClockVotes("front", 2, 50)[0].vote === "short", "an unknown answer is ignored");

await runSession({ dayKey: day, light: "green", gateUnlocked: true,
  seed: () => store.setStationStep("front", 1) }, answerChecks());
fv = finishVM();
ok(!(fv.clockAsk && fv.clockAsk.moves.some(m => m.key === "front")), "after a day on the Dead Bug HOLD there is no Front clock question");

console.log("✓ clock-tune check passed (" + passed + " assertions)");
