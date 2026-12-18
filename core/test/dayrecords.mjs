/* THE DAY RECORD — one authority, asked the questions every screen used to
   answer for itself.

   Each scenario drives the REAL engine on a movable wall clock (the calendar
   moves too, which a midnight crossing and a catch-up day need), then asks
   `dayRecords()` what the day was. Nothing here names a move, so it holds for
   both apps: every expected count is read off the plan the record was scored
   against. Screen-level assertions belong to the view-model suites.

   S1–S10 are the ten scenarios the prototype matched (scratchpad proof,
   2026-09-18); S11–S14 cover the three items it left unsettled and "start
   over". Run by `npm test`. */
import { engine, store, outcome, util, data, svm, sscreen, tvm, tscreen, pvm, gvm } from "./harness.mjs";

let passed = 0;
const ok = (cond, msg) => { if (!cond) throw new Error("FAIL: " + msg); passed++; };
const same = (a, b, msg) => ok(a === b, msg + " (got " + JSON.stringify(a) + ", wanted " + JSON.stringify(b) + ")");

/* ---- a wall clock the engine AND the calendar read ---------------------- */
const RealDate = Date;
const RT = { si: setInterval, ci: clearInterval, st: setTimeout, ct: clearTimeout };
let clock = null;
function clockAt(iso) {
  let now = new RealDate(iso).getTime(), id = 1;
  const timers = new Map();
  class FakeDate extends RealDate {
    constructor(...a) { super(...(a.length ? a : [now])); }
    static now() { return now; }
  }
  globalThis.Date = FakeDate;
  globalThis.setInterval = (fn, ms) => { const k = id++; timers.set(k, { fn, ms, next: now + ms, repeat: true }); return k; };
  globalThis.setTimeout  = (fn, ms) => { const k = id++; timers.set(k, { fn, ms: ms || 0, next: now + (ms || 0), repeat: false }); return k; };
  globalThis.clearInterval = k => timers.delete(k);
  globalThis.clearTimeout = k => timers.delete(k);
  clock = {
    async advance(ms, step = 50) {
      for (let d = 0; d < ms; d += step) {
        now += step;
        [...timers.entries()].forEach(([k, t]) => {
          if (t.next > now) return;
          if (t.repeat) t.next = now + t.ms; else timers.delete(k);
          t.fn();
        });
        await new Promise(r => process.nextTick(r));
      }
    },
    set(iso) { now = new RealDate(iso).getTime(); },
    // The device died: nothing parked on it ever fires again.
    drop() { timers.clear(); },
    restore() {
      globalThis.Date = RealDate;
      Object.assign(globalThis, { setInterval: RT.si, clearInterval: RT.ci, setTimeout: RT.st, clearTimeout: RT.ct });
    }
  };
  return clock;
}
function fresh() {
  localStorage.clear(); store.migrate();
  store.updateSettings({ coachVoiceOn: false, exerciseRestSeconds: 3, roundRestSeconds: 10, warmupRoundRestSeconds: 10, mainRoundRestSeconds: 10, sectionRestSeconds: 5, cloudMirror: false });
  store.saveGate({ unlocked: true, cleanWeeks: [] });
  engine.exitSession();
}
/* runSession's loop, on the movable clock. onTick may return "kill": the
   timers are dropped and the runner is left parked, exactly as an evicted app
   leaves it — no finalize, no row. */
async function drive(opts, onTick) {
  engine.exitSession();
  const run = engine.startSession(opts);
  let ms = 0;
  while (engine.sess.running && ms < 7200000) {
    await clock.advance(1000); ms += 1000;
    if (onTick && onTick(ms, engine.sess) === "kill") { clock.drop(); engine.exitSession(); return { killed: true }; }
  }
  await run;
  return { snap: { ...engine.sess } };
}
const clean = s => { if (s.phase === "formcheck") { engine.pickClean(); return true; } return false; };
const honest = (ms, s) => { clean(s); };
/* Every timed move cut at ~85 % of its clock, every rep move tapped Done one
   rep short — and the coach's question answered "some", which keeps the count. */
const beatShort = (ms, s) => {
  if (clean(s)) return;
  if (s.phase === "repcheck") { engine.answerRepCheck("some"); return; }
  if (s.phase === "work" && s.timerMax > 0 && !s.announceResolver && s.timerSecs > 0 && s.timerSecs <= Math.ceil(s.timerMax * 0.15)) engine.advance();
  else if (s.phase === "reps" && s.byRepsResolver && s.repsTarget > 1 && s.repsCounted === s.repsTarget - 1) engine.advance();
};
const stopAt = (rounds, reason) => { let done = false; return (ms, s) => {
  if (clean(s)) return;
  if (!done && s.roundsCompleted >= rounds && ["work", "reps"].includes(s.phase) && s.running) {
    done = true;
    if (reason) { engine.openStopOverlay(); engine.endFromStop(reason); } else engine.endEarly();
  }
}; };
const parked = s => ["rest", "sectionRest", "roundRest"].includes(s.phase)
  && !s.announceResolver && !s.byRepsResolver && !s.formResolver && !s.repCheckResolver;

/* ---- what the plan asks, read off the plan ------------------------------- */
const DAY = "monday";
const MON = "2026-09-14";
const T = { start: "2026-09-14T21:00:00Z", read: "2026-09-14T22:30:00Z" };   // Monday 15:00 → read 16:30 Edmonton
const greenPlan = () => engine.dayPlanState(DAY, { rows: [], light: "green" });
const FULL_ROUNDS = engine.roundsForLight("green");
const XP_FULL = store.XP_SHOWED_UP + store.XP_PER_ROUND * FULL_ROUNDS;
const loggedMinutes = () => Math.round(store.loadSessions().reduce((a, s) => a + (Number(s.durationSecs) || 0), 0) / 60);
const recordFor = (dayKey = DAY) => outcome.dayRecords().find(r => r.dayKey === dayKey && !r.care) || null;
const warmupSize = () => greenPlan().blocks.find(b => b.block === "warmup").planned;
ok(warmupSize() >= 3, "the plan has a warm-up block of at least three moves to bank");

/* One record, and the whole green day in it: rounds, both movement units,
   the streak, and XP settled by rounds. */
function expectFullDay(rec, label) {
  const plan = greenPlan();
  ok(rec, label + ": the day has a record");
  same(rec.weekday, DAY, label + ": filed under the weekday it was for");
  same(rec.dayComplete, true, label + ": reads complete");
  same(rec.mainRoundsDone, FULL_ROUNDS, label + ": every main round counted");
  same(rec.roundsPlanned, FULL_ROUNDS, label + ": against the day's own ask");
  same(rec.performances.performed + "/" + rec.performances.planned, plan.planned + "/" + plan.planned, label + ": every performance");
  same(rec.movements.performed + "/" + rec.movements.planned, plan.movements + "/" + plan.movements, label + ": every movement");
  same(rec.countsForStreak, true, label + ": a streak day");
  same(rec.xpByRounds, XP_FULL, label + ": priced as one full day");
  same(rec.settledXp, XP_FULL, label + ": and settled as one");
}

async function scenario(title, startIso, readIso, run, check) {
  fresh(); clockAt(startIso);
  const r = await run();
  clock.set(readIso);
  await check(r);
  clock.restore();
}

/* ============================================================
   S1 · honest full green day — the baseline every screen agrees on
   ============================================================ */
await scenario("S1", T.start, T.read, () => drive({ dayKey: DAY, light: "green" }, honest), (r) => {
  const rec = recordFor();
  expectFullDay(rec, "S1");
  same(rec.date, MON, "S1: dated the day it was trained");
  same(rec.minutes, loggedMinutes(), "S1: minutes are the logged seconds, rounded once");
  same(rec.hadPainStop, false, "S1: no pain stop");
  same(rec.overridden, false, "S1: no override");
  same(outcome.scheduleStreak(outcome.dayRecords(), util.todayISODate()), 1, "S1: the streak is one day");
  same(store.currentStreakOf(), 1, "S1: and the store's streak reads the same record");
  same(r.snap.xpEarned, XP_FULL, "S1: the finish screen was paid the whole day");
});

/* ============================================================
   S2 · every move a beat short — she finished the plan, so it is COMPLETE
   ============================================================ */
await scenario("S2", T.start, T.read, () => drive({ dayKey: DAY, light: "green" }, beatShort), () => {
  const rec = recordFor();
  ok(rec.rows.some(l => l.status === "partial"), "S2: the ledger really holds partial rows");
  ok(!rec.rows.some(l => l.status === "skipped"), "S2: and no skipped ones");
  expectFullDay(rec, "S2");
  same(rec.outcome.wholePlanAttempted, true, "S2: the day came in through the whole-plan door");
  same(rec.minutes, loggedMinutes(), "S2: minutes are the logged seconds");
  /* The per-move review rides on the record's plan: one row per planned
     performance, its verdict and the reason in her own units. */
  const moves = rec.plan.moves;
  same(moves.length, rec.performances.planned, "S2: one review row per planned performance");
  ok(moves.every(m => ["done", "partial", "skipped", "banked", "missing"].includes(m.status)), "S2: every row has one of the five verdicts");
  same(moves.filter(m => m.status === "partial").length, rec.rows.filter(l => l.status === "partial").length, "S2: the ½ rows are the ledger's partial rows");
  ok(moves.filter(m => m.status === "partial" && m.driver === "time").every(m =>
      m.got !== null && m.planned !== null && m.reason === m.got + "s of " + m.planned + "s — needs " + Math.ceil(m.planned * engine.DONE_WORK_FRACTION) + "s (80%) to count"),
    "S2: a timed ½ row quotes the 80% floor: " + JSON.stringify((moves.find(m => m.status === "partial" && m.driver === "time") || {}).reason));
  ok(moves.filter(m => m.status === "partial" && m.driver === "reps").every(m =>
      m.reason === m.got + " of " + m.planned + " reps — all " + m.planned + " to count"),
    "S2: a rep ½ row asks for all the reps: " + JSON.stringify((moves.find(m => m.status === "partial" && m.driver === "reps") || {}).reason));
  ok(moves.filter(m => m.status === "done").every(m => m.reason === ""), "S2: a finished move needs no reason");
});

/* ============================================================
   S3 · one skipped main move — the round does not count, the day is partial,
   and the round is paid the fraction she did
   ============================================================ */
await scenario("S3", T.start, T.read, async () => {
  let skipped = false;
  return drive({ dayKey: DAY, light: "green" }, (ms, s) => {
    if (clean(s)) return;
    if (!skipped && ["work", "reps"].includes(s.phase) && s.circuits[s.ci] && s.circuits[s.ci].block === "main" && s.round === 2) {
      skipped = true; engine.skipCurrentExercise();
    }
  });
}, () => {
  const rec = recordFor(), plan = greenPlan();
  same(rec.dayComplete, false, "S3: a skipped main move is not a complete day");
  same(rec.mainRoundsDone, FULL_ROUNDS - 1, "S3: round two does not count");
  const skippedRow = rec.plan.moves.find(m => m.status === "skipped");
  ok(skippedRow && skippedRow.round === 2 && skippedRow.block === "main", "S3: the review names the skipped main move in round two");
  ok(skippedRow.reason === "skipped" || skippedRow.reason === "under " + engine.MIN_EXERCISE_SECS + "s — counted as skipped",
    "S3: with a plain reason — Skip, or a tap under the floor (" + JSON.stringify(skippedRow.reason) + ")");
  same(rec.roundsPlanned, FULL_ROUNDS, "S3: of the three asked");
  same(rec.performances.performed, plan.planned - 1, "S3: one performance short");
  same(rec.movements.planned, plan.movements, "S3: the movement denominator is the plan's");
  same(rec.countsForStreak, true, "S3: still a streak day — 75% of the plan was done");
  const round2 = rec.mainRounds.find(x => x.round === 2);
  const priced = store.XP_SHOWED_UP + Math.round(store.XP_PER_ROUND * (FULL_ROUNDS - 1 + outcome.roundPayCredit(round2)));
  same(rec.xpByRounds, priced, "S3: the short round is paid the fraction she did");
  ok(rec.xpByRounds < XP_FULL && rec.xpByRounds > store.XP_SHOWED_UP + store.XP_PER_ROUND * (FULL_ROUNDS - 1),
     "S3: less than a full day, more than two rounds");
  same(rec.settledXp, rec.xpByRounds, "S3: and that is what settles");
});

/* ============================================================
   S4 · warm-up done, iPad dies, relaunch and finish — the warm-up is proof,
   by name, before and after the record is cleared
   ============================================================ */
await scenario("S4", T.start, T.read, async () => {
  const r1 = await drive({ dayKey: DAY, light: "green" }, (ms, s) => {
    clean(s);
    const p = store.loadDayProgress(DAY);
    if (p && (p.done || []).includes("warmup") && parked(s)) return "kill";
  });
  ok(r1.killed, "S4: the device died after the warm-up");
  same(store.loadSessions().length, 0, "S4: nothing was saved");
  const prog = store.loadDayProgress(DAY);
  same((prog.rows || []).filter(l => l.block === "warmup").length, warmupSize(), "S4: the record keeps every warm-up row by name");
  /* Names, not performances: round 16's warm-up runs two rounds, and at step 1
     a move has the same name in both, so the name list holds each move once. */
  const warmupNames = new Set(greenPlan().moves.filter(m => m.block === "warmup").map(m => m.name)).size;
  ok(Array.isArray(prog.moves.warmup) && prog.moves.warmup.length === warmupNames, "S4: and the names beside the done list ("
    + (prog.moves.warmup || []).length + " of " + warmupNames + ")");
  ok(Number(prog.activeSecs) > 60, "S4: and the seconds the sitting ran (" + prog.activeSecs + ")");
  /* Before the relaunch, the day already reads off the record alone. (The
     block is marked done at the bottom of the runner's loop, after its last
     rest, so the parked moment may be one move into the next block.) */
  const bankedCount = prog.rows.length;
  const before = recordFor();
  ok(before && before.unsaved, "S4: a day with only a live record still has one");
  same(before.performances.performed, bankedCount, "S4: showing the moves she did");
  ok(before.performances.performed >= warmupSize(), "S4: the whole warm-up among them");
  ok(before.rows.every(l => l.banked && l.source === "record"), "S4: marked as banked from the record");
  const bankedReview = before.plan.moves.filter(m => m.status === "banked");
  same(bankedReview.length, bankedCount, "S4: the review shows the banked rows as ✓ (banked)");
  ok(bankedReview.every(m => m.reason === "done earlier today"), "S4: each saying it was done earlier today");
  ok(before.plan.moves.filter(m => m.status === "missing").every(m => m.reason === "not reached"), "S4: and the rest as not reached");
  same(before.xpByRounds, 0, "S4: and priced at nothing — a record is not a row");
  clock.set("2026-09-14T21:30:00Z");                 // she comes back 30 min later
  const r2 = await drive({ dayKey: DAY, light: "green" }, honest);
  return { ...r2, bankedCount };
}, (r) => {
  const rec = recordFor();
  expectFullDay(rec, "S4");
  const banked = rec.rows.filter(l => l.banked);
  same(banked.length, r.bankedCount, "S4: the crashed sitting's rows are banked proof");
  same(banked.filter(l => l.block === "warmup").length, warmupSize(), "S4: the whole warm-up among them");
  ok(banked.every(l => l.source === "row"), "S4: carried on the saved row now that the record is gone");
  same(store.loadDayProgress(DAY), null, "S4: the record was cleared by the complete save");
  const row = store.loadSessions()[0];
  same((row.bankedRows || []).length, r.bankedCount, "S4: the row stamps the banked rows by name");
  ok(row.bankedSecs > 60, "S4: and the crashed sitting's seconds (" + row.bankedSecs + ")");
  ok(rec.minutes >= loggedMinutes() + 1, "S4: which the day's minutes include (" + rec.minutes + " vs " + loggedMinutes() + " logged)");
  same(rec.minutes, Math.round((row.durationSecs + row.bankedSecs) / 60), "S4: rounded once");
  ok(!rec.plan.pace.graded || rec.plan.pace.graded <= rec.rows.length - banked.length, "S4: banked rows are not pace-graded");
  same(r.snap.xpEarned, XP_FULL, "S4: the finishing sitting was paid the day");
});

/* ============================================================
   S5 · two devices: one day, one record, however the ids fell
   ============================================================ */
await scenario("S5", T.start, T.read, async () => {
  await drive({ dayKey: DAY, light: "green" }, stopAt(1, null));
  store.clearDayProgress(DAY);                       // device two never had the record
  clock.set("2026-09-14T23:00:00Z");
  return drive({ dayKey: DAY, light: "green" }, honest);
}, () => {
  same(outcome.workoutInstances(store.loadSessions()).length, 2, "S5: the ids say two workouts");
  same(outcome.dayRecords().length, 1, "S5: the day record says one day");
  const rec = recordFor();
  expectFullDay(rec, "S5");
  same(rec.minutes, loggedMinutes(), "S5: minutes add across the devices");
  same(store.currentStreakOf(), 1, "S5: and the streak is earned");
});

/* ============================================================
   S6 · midnight crossing — the day is the one it BEGAN on
   ============================================================ */
await scenario("S6", "2026-09-15T05:40:00Z", "2026-09-15T06:25:00Z", async () => {
  let pausedAt = null;
  return drive({ dayKey: DAY, light: "green" }, (ms, s) => {
    clean(s);
    if (pausedAt === null && ms === 600000) { pausedAt = ms; engine.openStopOverlay(); }   // a 10-minute break
    if (pausedAt !== null && ms === pausedAt + 600000) engine.resumeFromStop();
  });
}, () => {
  same(util.edmontonDayKey(), "tuesday", "S6: it is Tuesday when the day is read");
  const rec = recordFor();
  expectFullDay(rec, "S6");
  same(rec.date, MON, "S6: dated Monday, the day it began");
  same(store.currentStreakOf(), 1, "S6: the streak counts Monday, and Tuesday is not over");
});

/* ============================================================
   S7 · Monday catch-up trained on Wednesday
   ============================================================ */
await scenario("S7", "2026-09-16T21:00:00Z", "2026-09-16T22:30:00Z",
  () => drive({ dayKey: DAY, light: "green" }, honest), () => {
  const rec = recordFor();
  expectFullDay(rec, "S7");
  same(rec.date, "2026-09-16", "S7: trained on Wednesday's date");
  same(rec.weekday, DAY, "S7: for Monday's card");
  same(store.currentStreakOf(), 1, "S7: the streak covers the date it was trained");
});

/* ============================================================
   S8 / S11 · pain stop after round one, come back and finish — a pain stop is
   one sitting's fact, and the finished day pays the whole day
   ============================================================ */
await scenario("S8", T.start, T.read, async () => {
  const r1 = await drive({ dayKey: DAY, light: "green" }, stopAt(1, "pain"));
  same(r1.snap.savedEntry && r1.snap.savedEntry.safetyStop, true, "S8: the first sitting is a safety stop");
  same(r1.snap.xpEarned, 0, "S8: and was paid nothing");
  const stopped = recordFor();
  same(stopped.safetyStop, true, "S8: the day, so far, ended in a pain stop");
  same(stopped.countsForStreak, false, "S8: and buys no streak day");
  same(stopped.xpByRounds, 0, "S8: nor any XP — a session stopped for pain pays nothing");
  clock.set("2026-09-14T22:00:00Z");
  return drive({ dayKey: DAY, light: "green" }, honest);
}, (r) => {
  const rec = recordFor();
  expectFullDay(rec, "S8");
  same(rec.hadPainStop, true, "S8: the pain stop is still on the record");
  same(rec.safetyStop, false, "S8: but the day did not end there");
  same(rec.minutes, loggedMinutes(), "S8: both sittings' minutes count");
  same(r.snap.xpEarned, XP_FULL, "S11: the finishing sitting is paid the whole day it made");
  same(store.settledTrainingXp(store.loadSessions()), XP_FULL, "S11: and the journey settles the day at " + XP_FULL);
  same(store.currentStreakOf(), 1, "S8: the streak is earned");
});

/* ============================================================
   S9 / S12 · green morning banks two rounds, red evening resume — the ask
   stays the day's, and two rounds pay two rounds
   ============================================================ */
await scenario("S9", T.start, T.read, async () => {
  const r1 = await drive({ dayKey: DAY, light: "green" }, stopAt(2, null));
  same(r1.snap.xpEarned, store.XP_SHOWED_UP + 2 * store.XP_PER_ROUND, "S9: the morning was paid its two rounds");
  clock.set("2026-09-15T01:00:00Z");                 // 19:00 Edmonton, body check now red
  /* Round 16: red is the warm-up and one main round, and both are already
     behind her, so a red evening has nothing to run and saves nothing. Under
     the old plan red still held blocks she had not done. */
  const redOwed = engine.planResume(DAY, "red").circuits.length;
  const r2 = await drive({ dayKey: DAY, light: "red", suggestedLight: "red" }, honest);
  return { ...r2, redOwed, rows: store.loadSessions().length };
}, (r) => {
  const rec = recordFor(), plan = greenPlan();
  same(rec.light, "green", "S9: the day is the green day it was started as");
  if (r.redOwed > 0) same(rec.lowestLight, "red", "S9: with the red evening beside it");
  else {
    same(r.rows, 1, "S9: the red evening had nothing to run, so it saved nothing");
    same(rec.lowestLight, "green", "S9: and the day's lowest light is still the morning's");
  }
  same(rec.roundsPlanned, FULL_ROUNDS, "S9: the ask is still three rounds — a lower light is not a tier drop");
  same(rec.mainRoundsDone, 2, "S9: two were done");
  same(rec.dayComplete, false, "S9: so the day is not complete");
  same(rec.performances.planned, plan.planned, "S9: the performance denominator is the green plan's");
  same(rec.movements.planned, plan.movements, "S9: and the movement denominator too");
  ok(rec.performances.performed < plan.planned, "S9: with the third round missing from the numerator");
  same(rec.overridden, false, "S9: nobody overrode anything");
  const two = store.XP_SHOWED_UP + 2 * store.XP_PER_ROUND;
  same(rec.xpByRounds, two, "S12: two rounds price at " + two);
  same(rec.settledXp, two, "S12: and the day settles there — the evening does not re-earn the show-up");
  same(r.snap.xpEarned, 0, "S12: the evening sitting, which added no round, was paid nothing more");
  /* Whether two rounds plus the evening's blocks clear the streak bar depends
     on the plan's block sizes — the swim plan clears it, the skate plan may
     not — so the assertion is the RULE, not a number: the chip says what the
     record says, and the record says what the dose bar says. */
  const ratio = rec.outcome.workRatio;
  same(rec.countsForStreak, ratio >= outcome.STREAK_WORK_FRACTION || rec.outcome.countsForStreak,
    "S9: the record's streak verdict follows the work bar (ratio " + (ratio == null ? "n/a" : ratio.toFixed(2)) + ")");
  same(store.currentStreakOf(), rec.countsForStreak ? 1 : 0, "S9: the streak chip agrees with the record");
});

/* ============================================================
   S10 · the schedule-aware streak
   ============================================================ */
function dayRow(date, dayKey, kind) {
  const care = kind === "freeze";
  const circuits = care ? engine.assembleRecoveryCircuit(dayKey) : engine.assembleCircuits(dayKey, "green");
  const ledger = [];
  circuits.forEach(c => { for (let r = 1; r <= c.rounds; r++) c.exercises.forEach(e => { if (e.rounds && r > e.rounds) return;
    ledger.push({ name: e.name, block: c.block, round: (c.roundBase || 1) + r - 1, status: "done", driver: "time", actualSecs: 30, plannedSecs: 30 }); }); });
  return { app: "x", dayKey, isoDate: date + "T20:00:00.000Z", dayIso: date, workoutInstanceId: "w-" + date,
    xpVersion: store.XP_VERSION, outcomeVersion: outcome.OUTCOME_VERSION, sessionType: care ? "recovery" : "main",
    lightResult: care ? "recovery" : "green", roundsDone: care ? 0 : 3, roundsPlanned: care ? 0 : 3, dayRoundsPlanned: care ? 0 : 3,
    expectedWork: engine.countExpectedWork(circuits), expectedByRound: engine.countExpectedByRound(circuits),
    completedFully: true, endedEarly: false, durationSecs: 1800, ledger };
}
const WD = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const wdOf = iso => WD[new Date(iso + "T12:00:00Z").getUTCDay()];
ok(outcome.STREAK_SCHEDULE_FROM === "2026-09-18", "the schedule rule applies forward from release day");
ok(data.DAYS.sunday && data.DAYS.sunday.spa, "Sunday is the spa day the schedule never counts as a gap");
for (const [label, seeds, today, exp, why] of [
  ["A", [["2026-09-21", "count"], ["2026-09-22", "count"], ["2026-09-24", "count"]], "2026-09-24", 1,
    "Mon, Tue, skip Wed, Thu: the skipped Wednesday breaks the run"],
  ["B", [["2026-09-26", "count"], ["2026-09-28", "count"]], "2026-09-28", 2,
    "Sat, Sun spa, Mon: Sunday is never a gap"],
  ["C", [["2026-09-21", "count"], ["2026-09-22", "freeze"], ["2026-09-23", "count"]], "2026-09-23", 3,
    "Mon, recovery Tue, Wed: the freeze holds and counts in the length"],
  ["D", [["2026-09-21", "count"], ["2026-09-22", "count"]], "2026-09-23", 2,
    "Mon, Tue, today Wed untrained: today is not a gap yet"],
  ["E", [["2026-09-21", "count"], ["2026-09-22", "count"]], "2026-09-24", 0,
    "Mon, Tue, Wed missed, today Thu: a scheduled day missed ends it"],
  ["F", [["2026-09-14", "count"], ["2026-09-15", "count"], ["2026-09-17", "count"]], "2026-09-17", 3,
    "before the cutoff the old two-day grace still reads 3, so nothing she stands on drops"],
  ["G", [["2026-09-16", "count"], ["2026-09-17", "count"], ["2026-09-18", "count"], ["2026-09-21", "count"]], "2026-09-21", 1,
    "a run across the cutoff: Wed, Thu, Fri, then the scheduled Saturday missed under the new rule breaks it; Sun spa, Mon restarts"],
  ["H", [["2026-09-16", "count"], ["2026-09-17", "count"], ["2026-09-18", "count"], ["2026-09-19", "count"], ["2026-09-21", "count"]], "2026-09-21", 5,
    "and unbroken across it, the old days join the new"]
]) {
  fresh(); clockAt(today + "T22:00:00Z");
  const rows = seeds.map(([d, k]) => dayRow(d, wdOf(d), k));
  rows.forEach(r => store.saveSession(r));
  const recs = outcome.dayRecords({ sessions: rows, events: [], dayProgress: () => null });
  same(outcome.scheduleStreak(recs, today), exp, "S10 " + label + ": " + why);
  same(store.currentStreakOf(rows), exp, "S10 " + label + ": the store reads the same");
  same(store.currentStreakOf(), exp, "S10 " + label + ": with or without the rows handed in");
  ok(store.longestStreakOf(rows) >= exp, "S10 " + label + ": the longest run is never shorter than the current one");
  clock.restore();
}
{
  fresh(); clockAt("2026-09-28T22:00:00Z");
  const rows = [["2026-09-21", "count"], ["2026-09-22", "count"], ["2026-09-23", "count"], ["2026-09-28", "count"]]
    .map(([d, k]) => dayRow(d, wdOf(d), k));
  same(store.currentStreakOf(rows), 1, "S10: after a broken run the current streak restarts");
  same(store.longestStreakOf(rows), 3, "S10: and the longest remembers the three-day run");
  clock.restore();
}

/* ============================================================
   S13 · crash after a SKIPPED warm-up move, then four done — reconstructed by
   NAME, so the skipped one is the one offered back, and the minutes survive
   ============================================================ */
await scenario("S13", T.start, T.read, async () => {
  // Within warm-up round 1 (round 16: two rounds, the same names in each at
  // step 1), so every banked name is a move of the round the skip is in.
  const perRound = new Set(greenPlan().moves.filter(m => m.block === "warmup").map(m => m.name)).size;
  const target = Math.min(4, perRound - 1);
  let skippedName = null, elapsedAtKill = 0;
  const r1 = await drive({ dayKey: DAY, light: "green" }, (ms, s) => {
    if (clean(s)) return;
    if (!skippedName && ["work", "reps"].includes(s.phase) && s.currentEx && s.circuits[s.ci] && s.circuits[s.ci].block === "warmup" && !s.announceResolver) {
      skippedName = s.currentEx.name; engine.skipCurrentExercise(); return;
    }
    const p = store.loadDayProgress(DAY);
    const banked = ((p && p.rows) || []).filter(l => l.block === "warmup").length;
    if (skippedName && banked >= target && parked(s)) { elapsedAtKill = engine.readClock(); return "kill"; }
  });
  ok(r1.killed && skippedName, "S13: the device died after a skipped warm-up move and " + target + " done ones");
  const prog = store.loadDayProgress(DAY);
  const bankedNames = prog.rows.filter(l => l.block === "warmup").map(l => l.name);
  same(bankedNames.length, target, "S13: the record holds exactly the done moves");
  ok(!bankedNames.includes(skippedName), "S13: and not the skipped one");
  ok(!(prog.done || []).includes("warmup"), "S13: the block is not retired");
  const offered = engine.planResume(DAY, "green").circuits.find(c => c.block === "warmup");
  ok(offered && offered.exercises.some(e => e.name === skippedName), "S13: the relaunch offers the skipped move back");
  ok(offered && !offered.exercises.some(e => bankedNames.includes(e.name)), "S13: and not the ones she did");
  clock.set("2026-09-14T21:20:00Z");
  const r2 = await drive({ dayKey: DAY, light: "green" }, honest);
  return { ...r2, skippedName, bankedNames, elapsedAtKill };
}, (r) => {
  const rec = recordFor();
  expectFullDay(rec, "S13");
  const row = store.loadSessions()[0];
  same((row.bankedRows || []).map(l => l.name).sort().join("|"), r.bankedNames.slice().sort().join("|"),
       "S13: the saved row names exactly the moves the crashed sitting banked");
  ok(row.ledger.some(l => l.name === r.skippedName && l.status === "done"), "S13: the skipped move was done in the second sitting");
  const banked = rec.rows.filter(l => l.banked).map(l => l.name).sort().join("|");
  same(banked, r.bankedNames.slice().sort().join("|"), "S13: the day record reconstructs the right names");
  ok(Math.abs(row.bankedSecs - r.elapsedAtKill) <= engine.HEARTBEAT_TICKS + 5,
     "S13: the crashed sitting's seconds are on the row (" + row.bankedSecs + " of " + r.elapsedAtKill + ")");
  same(rec.minutes, Math.round((row.durationSecs + row.bankedSecs) / 60), "S13: and in the day's minutes, rounded once");
  ok(rec.minutes > loggedMinutes(), "S13: which the log alone would have lost");
});

/* ============================================================
   S14 · "I need to start over" after the warm-up — the restart re-offers it
   ============================================================ */
await scenario("S14", T.start, T.read, async () => {
  let discarded = false;
  const r1 = await drive({ dayKey: DAY, light: "green" }, (ms, s) => {
    clean(s);
    const p = store.loadDayProgress(DAY);
    if (!discarded && p && (p.done || []).includes("warmup") && s.running) { discarded = true; engine.discardSession(); }
  });
  ok(discarded && r1.snap.discard === true, "S14: she started over after the warm-up");
  same(r1.snap.savedEntry, null, "S14: no row was written");
  same(r1.snap.saveFailed, false, "S14: and it is not called a failed save");
  same(store.loadSessions().length, 0, "S14: the log is empty");
  same(store.loadDayProgress(DAY), null, "S14: and the record is cleared");
  same(recordFor(), null, "S14: so the day has no record to show");
  const offered = engine.planResume(DAY, "green").circuits;
  // The whole warm-up: every one of its performances (round 16: moves × rounds).
  ok(engine.countExpectedWork(offered.filter(c => c.block === "warmup")) === warmupSize(),
     "S14: the restart offers the whole warm-up again");
  clock.set("2026-09-14T21:10:00Z");
  return drive({ dayKey: DAY, light: "green" }, honest);
}, (r) => {
  const rec = recordFor();
  expectFullDay(rec, "S14");
  ok(!rec.rows.some(l => l.banked), "S14: nothing from the discarded attempt was banked into the day");
  same(r.snap.xpEarned, XP_FULL, "S14: and the restart is paid the day");
});

/* "Start over" keeps what an EARLIER sitting already saved: the log, not the
   record, is what a resume subtracts first. */
await scenario("S14b", T.start, T.read, async () => {
  await drive({ dayKey: DAY, light: "green" }, stopAt(1, null));
  clock.set("2026-09-14T22:00:00Z");
  let discarded = false;
  await drive({ dayKey: DAY, light: "green" }, (ms, s) => {
    clean(s);
    if (!discarded && s.ledger.length >= 2 && s.running) { discarded = true; engine.discardSession(); }
  });
  return {};
}, () => {
  same(store.loadSessions().length, 1, "S14b: the morning row is still there");
  same(store.loadDayProgress(DAY), null, "S14b: the record is cleared");
  const plan = engine.planResume(DAY, "green");
  same(plan.bankedRounds, 1, "S14b: the morning's round is still banked, from the log");
  same(plan.mainOwed, FULL_ROUNDS - 1, "S14b: so the restart owes the rest of the day, not all of it");
  same(recordFor().mainRoundsDone, 1, "S14b: and the day record still shows the round");
});

/* ============================================================
   THE OVERRIDE FLAG — true only when an adult moved the light
   ============================================================ */
await scenario("override", T.start, T.read, async () => {
  /* Round 16: red is the warm-up and one main round, and nothing runs after
     it, so the morning stops part-way through that round (one main move done)
     — a finished red day would leave the evening nothing to resume. */
  let stopped = false;
  const r1 = await drive({ dayKey: DAY, light: "red", suggestedLight: "red" }, (ms, s) => {
    if (clean(s)) return;
    if (!stopped && s.ledger.some(l => l.block === "main" && l.status === "done")
        && ["work", "reps"].includes(s.phase) && s.running) { stopped = true; engine.endEarly(); }
  });
  same(r1.snap.savedEntry.wasOverridden, false, "override: a red morning under a red check is no override");
  clock.set("2026-09-15T00:00:00Z");
  /* The evening check is GREEN and nobody touched it; the day's lock holds
     the workout at red. This used to be stamped as a grown-up override. */
  const r2 = await drive({ dayKey: DAY, light: "green", suggestedLight: "green" }, honest);
  same(r2.snap.light, "red", "override: the lock still holds the day at red");
  same(r2.snap.savedEntry.wasOverridden, false, "override: a resume the lock lowered is NOT an override");
  return {};
}, () => {
  same(recordFor().overridden, false, "override: the day record blames no one");
});
await scenario("override-real", T.start, T.read,
  () => drive({ dayKey: DAY, light: "green", suggestedLight: "red" }, honest), (r) => {
  same(r.snap.savedEntry.wasOverridden, true, "override: a green session started over a red check IS an override");
  same(recordFor().overridden, true, "override: and the day record says so");
});

/* ============================================================
   THE HEARTBEAT — the record's clock moves while the session runs
   ============================================================ */
await scenario("heartbeat", T.start, T.read, async () => {
  const seen = [];
  const r = await drive({ dayKey: DAY, light: "green" }, (ms, s) => {
    clean(s);
    const p = store.loadDayProgress(DAY);
    if (s.running && p && Number.isFinite(p.activeSecs)) seen.push([ms, p.activeSecs, p.sittingStartedAt]);
    if (ms > 400000 && s.running) engine.endEarly();
  });
  return { snap: r.snap, seen };
}, (r) => {
  ok(r.seen.length > 0, "heartbeat: the record carried activeSecs while the session ran");
  const starts = new Set(r.seen.map(x => x[2]));
  same(starts.size, 1, "heartbeat: one sittingStartedAt for one sitting");
  const lag = r.seen.map(([ms, secs]) => ms / 1000 - secs);
  ok(Math.max(...lag) <= engine.HEARTBEAT_TICKS + 2, "heartbeat: the record is never more than a heartbeat behind the clock (max lag " + Math.max(...lag) + "s)");
  const prog = store.loadDayProgress(DAY);
  same(prog.activeSecs, 0, "heartbeat: a saved row takes the seconds with it, so the record starts from zero");
  same(store.loadSessions()[0].bankedSecs, 0, "heartbeat: and a first sitting stamps no banked seconds");
});

/* ============================================================
   CARE DAYS — a recovery day keeps its completion record

   Sunday (spa) and a weekday whose light came out Recovery run the same menu
   (assembleRecoveryCircuit). The saved session was always right; the day
   record threw the moves away (rows [], 0/0 moves), so every screen read a
   finished recovery as nothing — the Today card still said "Start Recovery",
   Progress "care / n/a", the Grown-up row "—" — and one Done tapped early on a
   long hold turned a finished menu into "stopped partway" on the finish
   screen.

   One verdict, `careComplete`: every move of the menu has a row, none was
   skipped, none came in under half its dose, and the session was not ended
   early. Every screen below reads it. XP, `recovery`, `dayComplete` and the
   streak gap rules keep their meanings. Nothing here names a move.
   ============================================================ */
const CARE = [
  { dayKey: "sunday", start: "2026-10-04T18:00:00Z", read: "2026-10-04T19:30:00Z", opts: { dayKey: "sunday" } },
  { dayKey: "wednesday", start: "2026-09-30T18:00:00Z", read: "2026-09-30T19:30:00Z", opts: { dayKey: "wednesday", light: "recovery" } }
];
const careAnswer = s => { if (clean(s)) return true; if (s.phase === "repcheck") { engine.answerRepCheck("all"); return true; } return false; };
const careRuns = {
  full: () => (ms, s) => { careAnswer(s); },
  /* One Done tapped on a long one-sided timed hold at about 65% of its clock:
     a partial row (under the 80% done floor, over the half-dose floor). */
  earlyTap: () => { let tapped = false; return (ms, s) => {
    if (careAnswer(s)) return;
    if (!tapped && s.phase === "work" && s.timerMax >= 60 && !s.sideLabel && !s.announceResolver && s.timerSecs > 0 && s.timerSecs <= Math.ceil(s.timerMax * 0.35)) {
      tapped = true; engine.advance();
    }
  }; },
  skip: () => { let skipped = false; return (ms, s) => {
    if (careAnswer(s)) return;
    if (!skipped && s.phase === "work" && s.timerMax > 0) { skipped = true; engine.skipCurrentExercise(); }
  }; },
  endedEarly: () => { let ended = false; return (ms, s) => {
    if (careAnswer(s)) return;
    if (!ended && s.running && s.ledger.length >= 2 && s.phase === "work") { ended = true; engine.endEarly(); }
  }; }
};
const careRecordFor = dayKey => outcome.dayRecords().find(r => r.dayKey === dayKey && r.care) || null;
const finishVm = () => svm.buildSessionVM({ inSession: true, isWide: true, detailOverlay: false, detailEx: null });
for (const c of CARE) {
  const menu = engine.assembleRecoveryCircuit(c.dayKey);
  const menuSize = engine.countExpectedWork(menu);
  const SHORT = data.DAY_SHORT[c.dayKey];
  const label = (k) => "care " + c.dayKey + " " + k;
  const isSpa = !!data.DAYS[c.dayKey].spa;
  ok(menuSize >= 4, label("menu") + ": the recovery menu has moves to count");

  for (const kind of ["full", "earlyTap", "skip", "endedEarly"]) {
    await scenario(label(kind), c.start, c.read, () => drive(c.opts, careRuns[kind]()), (r) => {
      const L = label(kind);
      const complete = kind === "full" || kind === "earlyTap";
      const rec = careRecordFor(c.dayKey);
      ok(rec, L + ": the day has a care record");
      if (kind === "earlyTap") ok(rec.rows.some(l => l.status === "partial"), L + ": the early tap left a partial row");
      if (kind === "skip") ok(rec.rows.some(l => l.status === "skipped"), L + ": the skip left a skipped row");
      /* THE RECORD keeps its facts. */
      same(rec.careComplete, complete, L + ": careComplete");
      same(rec.movements.planned, menuSize, L + ": moves measured against the recovery menu");
      if (complete) {
        same(rec.movements.performed, menuSize, L + ": every move performed");
        same(rec.performances.performed + "/" + rec.performances.planned, menuSize + "/" + menuSize, L + ": every time done");
        same(rec.rows.length, menuSize, L + ": the record keeps the menu's rows");
      } else {
        ok(rec.movements.performed < menuSize, L + ": fewer moves performed than the menu (" + rec.movements.performed + ")");
      }
      same(rec.streakFreeze, complete && rec.outcome.streakJudged, L + ": the freeze is the same verdict");
      /* Unchanged meanings. */
      same(rec.recovery, !isSpa, L + ": `recovery` still means a weekday recovery");
      same(rec.dayComplete, false, L + ": `dayComplete` still means a finished TRAINING day");
      same(rec.countsForStreak, false, L + ": care never adds a streak day");
      /* Round 16 (R2): a Sunday recovery pays the show-up too, 90 XP, once —
         new rows only (they carry careXp); a weekday recovery is unchanged. */
      same(rec.xpByRounds, store.XP_SHOWED_UP, L + ": XP is the show-up (Sunday 90 since round 16, weekday as before)");

      /* FINISH SCREEN. */
      const fvm = finishVm();
      same(fvm.completionState, "recovery", L + ": finish state");
      same(fvm.completionKey, complete ? "recovery-held" : "recovery-short", L + ": finish key");
      const fhtml = sscreen.sessionScreen(fvm);
      const performedNow = r.snap.ledger.filter(l => l.status !== "skipped").length;
      ok(fhtml.includes(performedNow + " of " + menuSize + " moves"), L + ": the finish summary says " + performedNow + " of " + menuSize + " moves");
      if (complete) {
        ok(/Recovery done/.test(fhtml), L + ": the finish screen says Recovery done");
        ok(!/stopped partway/.test(fhtml), L + ": and never 'stopped partway'");
      } else if (kind === "skip") {
        ok(/got skipped/.test(fhtml) && !/stopped partway/.test(fhtml), L + ": the finish screen names the skip, not 'stopped partway'");
      } else {
        ok(/stopped partway/.test(fhtml), L + ": an early end says 'stopped partway'");
      }

      /* TODAY CARD — today's card, the finished-day card. */
      const dv = tvm.buildTodayVM({ selectedDay: c.dayKey, expanded: {}, isWide: true }).dayView;
      same(dv.badgeLabel, SHORT.toUpperCase() + (complete ? " · COMPLETED ✓" : " · PARTLY DONE ✓"), L + ": Today badge");
      same(dv.movesLabel, rec.movements.performed + " of " + menuSize + " moves", L + ": Today moves");
      same(dv.minsLabel, rec.minutes + " of " + tvm.planStats(c.dayKey, "recovery").mins + " min", L + ": Today minutes");
      if (complete) {
        same(dv.doneHeadline, "Nice reset — recovery complete!", L + ": Today headline");
        same(dv.ctaLabel, "Do it again", L + ": Today CTA");
        same(dv.ctaAction, "goExplore", L + ": which records nothing");
      } else {
        same(dv.ctaLabel, "Finish recovery", L + ": Today CTA");
        same(dv.ctaAction, "goSession", L + ": which records");
      }

      /* PROGRESS TABLE. */
      const pcol = pvm.buildProgressVM({}).analyticsWeek.find(d => d.key === c.dayKey);
      same(pcol.movementsLabel, rec.movements.performed + "/" + menuSize, L + ": Progress moves");
      same(pcol.performancesLabel, rec.performances.performed + "/" + menuSize, L + ": Progress times done");
      same(pcol.roundsLabel, "n/a", L + ": Progress rounds stay n/a");
      same(pcol.paceLabel, "Care", L + ": Progress pace stays Care");
      same(pcol.earlyLabel, complete ? "No" : "Yes", L + ": Progress ended early");
      same(pcol.skippedLabel, String(rec.rows.filter(l => l.status === "skipped").length), L + ": Progress skipped");

      /* GROWN-UP ZONE, by weekday. */
      const wd = gvm.buildGrownupVM({ gsScope: "week", grownupTab: "analytics" }).analytics.byWeekday.find(d => d.k === SHORT);
      same(wd.statusChip, complete ? "✓ recovery " + rec.minutes + "m" : "recovery · part", L + ": Grown-up chip");
      same(wd.mins, rec.minutes, L + ": Grown-up minutes");
      ok(/grape/.test(wd.statusStyle) && !/sun/.test(wd.statusStyle), L + ": in the recovery colour, never partial's yellow");
    });
  }
}

/* ---- ROUND 16: THE MORNING STRETCH, SUNDAY'S XP AND TODAY'S PARTS --------
   The stretch is its own record: no rounds, not the day's training, 90 XP
   once a date (P1, Q6 / R2 A). Sunday recovery pays 90 on rows saved under the
   new rule; an older Sunday row stays at 0 (R2 A: new rows only). Today's three
   parts read done from the same records (R4 A). */
{
  clockAt("2026-09-14T14:00:00Z");   // Monday 08:00 Edmonton
  fresh();
  const m1 = await drive({ dayKey: DAY, mode: "morning" }, honest);
  const e1 = m1.snap.savedEntry;
  ok(e1 && e1.sessionType === "morning", "stretch: saved as its own kind of record");
  same(store.xpForSession(e1), store.XP_SHOWED_UP, "stretch: pays the show-up, 90");
  same(Number(e1.roundsPlanned) || 0, 0, "stretch: no rounds");
  same(recordFor(DAY), null, "stretch: not counted as the day's training");
  /* F3 (14 Dec 2026): the stretch's finish line says "Morning stretch", never
     the day's training title. */
  {
    const fv = finishVm(), line = (sscreen.sessionScreen(fv).match(/data-finish-summary="1">([^<]*)</) || [])[1] || "";
    same(fv.finishTitle, "Morning stretch", "stretch finish: the title is Morning stretch");
    ok(line.startsWith("Morning stretch · ") && / stretches/.test(line) && !line.includes(data.DAYS[DAY].title),
       "stretch finish: the line reads Morning stretch · min · x of n stretches, not the day title: " + line);
    // Training and Sunday keep the day's own title.
    await drive({ dayKey: DAY, light: "red" }, honest);
    const tv = finishVm(), tline = (sscreen.sessionScreen(tv).match(/data-finish-summary="1">([^<]*)</) || [])[1] || "";
    ok(tv.finishTitle === data.DAYS[DAY].title && tline.startsWith(data.DAYS[DAY].title + " · "), "training finish: the line still starts with the day title: " + tline);
    await drive({ dayKey: "sunday", light: "recovery" }, honest);
    const sv = finishVm(), sline = (sscreen.sessionScreen(sv).match(/data-finish-summary="1">([^<]*)</) || [])[1] || "";
    ok(sv.finishTitle === data.DAYS.sunday.title && sline.startsWith(data.DAYS.sunday.title), "Sunday finish: the line still starts with Sunday's title: " + sline);
    fresh();
    await drive({ dayKey: DAY, mode: "morning" }, honest);
  }
  /* Item S (13 Dec 2026): the warm-up runs in round 1 only, so a row per
     move per round it runs in — 9 + 8 = 17, not 18. */
  const stretchRows = Array.from({ length: engine.morningRounds() }, (_, i) =>
    data.MORNING.filter(m => !m.rounds || i + 1 <= m.rounds).length).reduce((a, b) => a + b, 0);
  same(e1.ledger.length, stretchRows, "stretch: one row per stretch move per round it runs in (warm-up round 1 only)");
  let parts = tvm.partsView({ dayKey: DAY, todayIso: MON, sessions: store.loadSessions(), careRec: null, light: "green", trainedToday: false });
  ok(parts.items.map(i => i.key).join() === "stretch,warmup,main", "parts: Stretch · Warm-up · Main set");
  ok(parts.items[0].done && !parts.items[1].done && !parts.items[2].done, "parts: the stretch reads done, training still open");
  same(parts.allAction, "goChain", "parts: All together runs what is open");

  clock.set("2026-09-14T15:00:00Z");
  await drive({ dayKey: DAY, mode: "morning" }, honest);
  const day1 = store.settledDayXp(store.loadSessions()).find(d => d.date === MON);
  same(day1 && day1.settled, store.XP_SHOWED_UP, "stretch twice in one day pays 90 once");

  clock.set(T.start);
  const t = await drive({ dayKey: DAY, light: "green" }, honest);
  ok(t.snap.savedEntry && t.snap.savedEntry.sessionType === "main", "the evening training saved as the day's training");
  const rec = recordFor(DAY);
  ok(rec && rec.date === MON, "and the day's training record is the training, not the stretch");
  clock.set(T.read);
  const day2 = store.settledDayXp(store.loadSessions()).find(d => d.date === MON);
  same(day2.settled, XP_FULL + store.XP_SHOWED_UP, "the stretch's 90 sits on top of a full training day, outside its cap");
  parts = tvm.partsView({ dayKey: DAY, todayIso: MON, sessions: store.loadSessions(), careRec: null, light: "green", trainedToday: true });
  ok(parts.items.every(i => i.done) && parts.allDone && !parts.allAction, "parts: all three done, nothing left to start");
  clock.restore();
  fresh();
}
/* Round 16, decision 3A: one number for one part. The block list under the
   parts said "3 min" / "15 min" (work seconds only) while the parts above it
   said "about 4" / "about 19" (the session estimate, with change and rest
   time). Every training day and light: a block's minutes are its part's. */
{
  fresh();
  let checked = 0;
  for (const k of Object.keys(data.DAYS).filter(k => !data.DAYS[k].spa)) {
    for (const light of ["green", "yellow", "red"]) {
      const plan = engine.dayPlanState(k, { rows: [], light });
      const parts = tvm.partsView({ dayKey: k, todayIso: MON, sessions: [], careRec: null, light, trainedToday: false });
      /* What the block row SHOWS (11 Dec 2026, D2 A): the Today card prices
         its warm-up and main-set rows from one sum, trainingSplit, so they add
         up to the time chip; the engine's per-circuit rounding stays for the
         other screens. */
      const split = tvm.trainingSplit(plan.circuits);
      for (const b of plan.blocks) {
        const part = parts.items.find(i => i.key === b.block);
        if (!part) continue;
        same(split[b.block], part.mins, k + " " + light + ": the " + b.block + " block says the same minutes as its part");
        checked++;
      }
    }
  }
  ok(checked >= 30, "block and part minutes compared on every training day (" + checked + ")");
}
// Review fix: the Body Check light holds for the day across parts, but a pain
// stop in ANY sitting today — the stretch included — sends the next part back
// through the check.
{
  clockAt("2026-09-14T14:00:00Z");   // Monday 08:00 Edmonton
  fresh();
  await drive({ dayKey: DAY, light: "green", parts: ["warmup"] }, honest);
  same(engine.heldLightToday(DAY), "green", "held light: after the warm-up the day holds green");
  let stopped = false;
  await drive({ dayKey: DAY, mode: "morning" }, (ms, s) => {
    clean(s);
    if (!stopped && s.running && s.phase === "work") { stopped = true; engine.openStopOverlay(); engine.endFromStop("pain"); }
  });
  ok(stopped && store.loadSessions().some(r => r.sessionType === "morning" && r.safetyStop), "held light: the stretch ended on a pain stop");
  same(engine.heldLightToday(DAY), null, "held light: a pain stop in the stretch means the main set asks the Body Check again");
  clock.restore();
  fresh();
}
// Review fix: a care day is counted against what it asked for when saved, so a
// grown-up changing a step later does not re-read it as short.
{
  clockAt("2026-09-14T14:00:00Z");   // Monday 08:00 Edmonton
  fresh();
  await drive({ dayKey: DAY, light: "recovery" }, (ms, s) => { clean(s); if (s.phase === "tightcheck" && s.tightResolver) engine.answerTight("loose"); });
  clock.set(T.read);
  const careRec = () => outcome.dayRecords().find(r => r.dayKey === DAY && r.care) || null;
  const r1 = careRec();
  ok(r1 && r1.care && r1.movements.planned > 0 && r1.movements.performed === r1.movements.planned, "care day: N of N moves (" + (r1 && r1.movements.performed) + "/" + (r1 && r1.movements.planned) + ")");
  const key = (data.DAYS[DAY].blocks.warmup.find(e => e && e.station) || {}).station;
  store.setStationStep(key, 3);
  const r2 = careRec();
  same(r2.movements.performed + "/" + r2.movements.planned, r1.movements.performed + "/" + r1.movements.planned, "care day: a step changed later does not change the record");
  clock.restore();
  fresh();
}
{
  const base = { app: "x", dayKey: "sunday", dayTitle: "Sun", sessionType: "spa", spa: true, isoDate: "2026-09-20T18:00:00Z",
    completedFully: true, ledger: [{ name: "Calf Stretch", block: "recovery", round: 1, status: "done" }] };
  same(store.xpForSession(base), 0, "an older Sunday row (no careXp) stays at 0 XP");
  same(store.xpForSession({ ...base, careXp: true }), store.XP_SHOWED_UP, "a Sunday saved under the new rule pays 90");
  same(store.xpForSession({ ...base, careXp: true, safetyStop: true }), 0, "and a Sunday that stopped for pain pays 0");
}

/* R1 (13 Dec 2026): THE MOVE LIST EVERY DAY. Sunday shows its whole menu
   before the session (every move with its dose) and the per-move review after
   it, each move with her "still tight" answer and extra rounds; "Do it again"
   stays. A weekday her Body Check turned into Recovery shows its care moves
   the same way. 12 moves in the swim app, 13 in the skate app. */
{
  clockAt("2026-09-20T15:00:00Z");   // Sunday 09:00 Edmonton
  fresh();
  const menu = engine.assembleRecoveryCircuit("sunday")[0].exercises;
  ok(menu.length === 11 || menu.length === 12, "Sunday's menu is the app's 11 or 12 moves (" + menu.length + ")");
  const before = tvm.buildTodayVM({ selectedDay: "sunday", expanded: { recovery: true }, isWide: true });
  ok(before.dayView.showBlocksList, "Sunday before the session: the move list is shown");
  const rb = before.blocks.find(b => b.key === "recovery");
  // S1 (15 Dec 2026): Sunday has the morning stretch too, so its row comes first.
  ok(rb && before.blocks[0].key === "morning" && before.blocks[1] === rb, "Sunday's list: the stretch, then the recovery menu");
  same(rb.moves.length, menu.length, "before: every Sunday move is listed");
  ok(menu.every((ex, i) => rb.moves[i].text === ex.name + " · " + (ex.byReps ? data.doseLines(ex).short : ex.dose)), "before: each with its dose");
  ok(!(before.dayView.recoveryItems || []).length, "the 3-line teaser is not drawn beside the full list");
  const html = tscreen.todayWide(before);
  ok(menu.every(ex => html.includes(ex.name.replace(/&/g, "&amp;").replace(/</g, "&lt;")) || html.includes(ex.name)), "before: the screen draws every move");
  // The session: the first move still tight once (one extra round), the rest loose.
  let first = null;
  await drive({ dayKey: "sunday", light: "recovery" }, (ms, s) => {
    clean(s);
    if (s.phase === "repcheck") engine.answerRepCheck("all");
    if (s.phase === "tightcheck" && s.tightResolver) {
      const n = s.currentEx && s.currentEx.name;
      if (!first) first = n;
      engine.answerTight(n === first && !(s.tight[n] && s.tight[n].tight) ? "tight" : "loose");
    }
  });
  const after = tvm.buildTodayVM({ selectedDay: "sunday", expanded: { recovery: true }, isWide: true });
  ok(after.dayView.showBlocksList && after.dayView.isDone, "Sunday after the session: the list is still shown, as a review");
  const ra = after.blocks.find(b => b.key === "recovery");
  same(ra.review.length, menu.length, "after: one review row per Sunday move");
  ok(ra.review.every(r => ["done", "partial", "skipped", "missing"].includes(r.status)), "after: each row says done / partial / skipped");
  const tr = ra.review.find(r => r.name === first);
  ok(tr && /^Loose now · \+1 extra round$/.test(tr.tight), "after: the still-tight move shows its answer and extra round: " + (tr && tr.tight));
  ok(ra.review.filter(r => r.name !== first).every(r => !r.tight || r.tight === "Loose now"), "after: the other moves read Loose now");
  same(after.dayView.ctaLabel, "Do it again", "Do it again stays on Sunday");
  const h2 = tscreen.todayWide(after);
  ok((h2.match(/data-move-review=/g) || []).length === menu.length && /data-move-tight="1"/.test(h2), "after: the screen draws every review row and the still-tight line");
  // Browser check (14 Dec): on a phone the Sunday list sat under a "See the 1 block" fold; a Mon–Sat today has none.
  const nv = tvm.buildTodayVM({ selectedDay: "sunday", expanded: { recovery: true }, isWide: false });
  const hn = tscreen.todayNarrow(nv);
  ok(!/data-action="toggleBlocks"/.test(hn) && (hn.match(/data-move-review=/g) || []).length === menu.length,
     "phone, Sunday today: the list is open with no fold, every review row drawn");
  clock.restore();
  fresh();
}
{
  clockAt("2026-09-14T14:00:00Z");   // Monday 08:00 Edmonton, a Recovery-light day
  fresh();
  await drive({ dayKey: DAY, light: "recovery" }, (ms, s) => { clean(s); if (s.phase === "tightcheck" && s.tightResolver) engine.answerTight("loose"); });
  const care = engine.assembleRecoveryCircuit(DAY)[0].exercises;
  const vm = tvm.buildTodayVM({ selectedDay: DAY, expanded: { recovery: true }, isWide: true });
  const rb = vm.blocks.find(b => b.key === "recovery");
  ok(vm.dayView.showBlocksList && rb, "Recovery-light weekday: the care moves are listed");
  same(rb.review.length, new Set(care.map(e => e.name)).size, "Recovery-light weekday: one review row per care move");
  ok(/data-move-review=/.test(tscreen.todayWide(vm)), "Recovery-light weekday: the review is drawn, not hidden under the parts");
  clock.restore();
  fresh();
}

console.log("✓ day records passed (" + passed + " assertions)");
