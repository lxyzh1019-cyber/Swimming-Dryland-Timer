/* SUNDAY, PHYSIO HOLDS, THE DONE WAIT AND THE STRETCH REVIEW (owner's
   S1–S3, P1–P3, R1 A and R2 — 15 Dec 2026).

   S1  Sunday has the morning stretch too: two parts (Stretch, Recovery), the
       stretch first in the list, "All together" runs both; the weekly report
       counts stretch days out of 7.
   P1  A hold that also has a total shows its hold: "3 × 20 s each arm", in
       the lists and on the ring (it read "3 each arm · 6 reps in total").
   P2  The physio's stretches sit under "🩺 Physio stretches" in Sunday's
       list, and the timer names them.
   R1  After the coach's count on a counted move, the move waits for Done:
       the ring says "Finished? Tap Done", the coach reminds her every 15 s,
       the seconds she takes are recorded, and after 60 s with no tap the move
       ends, marked `noDoneTap`. A hold counted by the clock ends with it.
   R2  Once the stretch is done its row on the day card is a review: "17 of
       17", a ✓ per round, the warm-up with one slot (it runs in round 1). */
import { engine, store, data, tvm, tscreen, svm, sscreen, runSession, pinClock, spoken } from "./harness.mjs";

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
const sunMenu = () => engine.assembleCircuits("sunday", "recovery")[0].exercises;

/* ---- P1: the hold on every hold that has a total ---------------------- */
{
  const holds = [];
  const add = ex => { const p = data.exPrescription(ex); if (p && p.holdSeconds > 0) holds.push(ex); };
  for (const d of data.WEEK_ORDER) for (const light of ["green", "recovery"])
    engine.assembleCircuits(d, light).forEach(c => c.exercises.forEach(add));
  const withTotal = holds.filter(ex => /in total/.test(data.doseLines(ex).sub));
  ok(withTotal.length >= 4, "P1: this app has holds with a total (" + withTotal.length + ")");
  withTotal.forEach(ex => {
    const d = data.doseLines(ex), p = data.exPrescription(ex);
    ok(d.short.includes("× " + p.holdSeconds + " s"), "P1: " + ex.name + " lists its hold: " + d.short);
    ok(d.big === d.short && d.big.length <= 22, "P1: and the ring says the same, and fits: " + d.big);
  });
  const quad = sunMenu().find(e => e.name === "Standing Quad Stretch");
  same(data.doseLines(quad).short, "3 × 20 s each leg", "P1: Standing Quad Stretch");
  same(data.doseLines(quad).sub, "6 reps in total", "P1: the total stays on the line under the ring");
  const toe = sunMenu().find(e => e.name === "Towel Toe Curl (sitting)");
  if (toe) same(data.doseLines(toe).short, "3 × 20 s each foot", "P3: Towel Toe Curl says each foot");
  const sleeper = sunMenu().find(e => e.name === "Sleeper Stretch at Wall (standing)");
  if (sleeper) same(data.doseLines(sleeper).short, "3 × 20 s each arm", "P1: Sleeper Stretch");
}

/* ---- S2 / S3: Sunday's list ------------------------------------------- */
{
  const menu = sunMenu();
  const rope = menu[0];
  ok(rope && rope.name === "Rope Intervals" && rope.timedSets > 1, "S2: Sunday opens with Rope Intervals in rounds");
  ok(!menu.some(e => ["Superman Hold", "Easy Single-Leg Balance", "Crocodile Breathing"].includes(e.name)), "S3: the dropped holds are gone");
  ok(data.DAYS.sunday.equipment.includes("Jump rope"), "S2: the gear list has the rope");
  ok(menu.filter(e => e.physio).length >= 3, "P2: the physio stretches are marked (" + menu.filter(e => e.physio).length + ")");
}

/* ---- S1 + P2: Sunday's day card --------------------------------------- */
const sunIso = "2026-12-20";
let restore = pinClock(sunIso + "T16:00:00Z");   // Sunday 09:00 Edmonton
{
  localStorage.clear(); store.migrate();
  const vm = tvm.buildTodayVM({ selectedDay: "sunday", expanded: {}, isWide: true });
  const dv = vm.dayView;
  ok(dv.parts && dv.parts.items.map(p => p.key).join() === "stretch,recovery", "S1: Sunday's parts are the stretch and the recovery");
  same(dv.ctaAction, "goChain", "S1: the big button runs both");
  same(dv.ctaLabel, "All together", "S1: and says so");
  ok(/min stretch$/.test(dv.stretchLabel) && dv.trainingWord === "recovery", "S1: the chips say stretch and recovery");
  same(vm.blocks.map(b => b.key).join(), "morning,recovery", "S1: the list starts with the stretch");
  const rec = vm.blocks.find(b => b.key === "recovery");
  const menu = sunMenu();
  const grouped = rec.moves.filter(m => m.group === "🩺 Physio stretches");
  same(grouped.length, menu.filter(e => e.physio).length, "P2: every physio row carries the heading");
  const firstP = menu.findIndex(e => e.physio);
  ok(rec.moves.every((m, i) => menu[i].physio ? m.group === "🩺 Physio stretches" : i > firstP ? m.group === "More moves" : !m.group),
     "P2: the heading closes — a move after the physio stretches that is not one is under \"More moves\"");
  const html = tscreen.todayWide({ ...vm, blocks: vm.blocks.map(b => ({ ...b })) });
  same((html.match(/🩺 Physio stretches/g) || []).length, 1, "P2: the physio heading is drawn once, above the first physio stretch");
  same((html.match(/data-move-group="1"/g) || []).length, 2, "P2: and one \"More moves\" heading after them");
  ok(html.includes('data-part="recovery"'), "S1: the Recovery part row is drawn");
}
restore();

/* ---- S1 + R2: Sunday's stretch, then its review ----------------------- */
{
  localStorage.clear(); store.migrate();
  // The stretch is dated by the clock it starts on: Sunday morning.
  restore = pinClock(sunIso + "T16:00:00Z");
  await runSession({ dayKey: "sunday", mode: "morning", wipe: false }, { onTick: (ms, s) => answer(s) });
  restore();
  restore = pinClock(sunIso + "T17:00:00Z");
  const vm = tvm.buildTodayVM({ selectedDay: "sunday", expanded: { morning: true }, isWide: true });
  const st = vm.dayView.parts.items[0];
  ok(st.done, "S1: Sunday's stretch is ticked once done");
  same(vm.dayView.ctaLabel, "Do the rest", "S1: the big button then runs the recovery");
  const row = vm.blocks[0];
  const planned = data.MORNING.length * engine.morningRounds() - data.MORNING.filter(e => Number(e.rounds) > 0 && e.rounds < engine.morningRounds()).length;
  same(row.doneLabel, planned + " of " + planned, "R2: the stretch row says what she did");
  same(row.review.length, data.MORNING.length, "R2: one review row per stretch move");
  ok(row.review.every(r => r.status === "done" && r.slots.every(sl => sl.icon === "✓")), "R2: a ✓ per round");
  const warm = row.review.find(r => r.name === data.MORNING[0].name);
  same(warm.slots.length, 1, "R2: the warm-up has the one round it runs in, no \"not reached\" slot");
  ok(row.review.filter(r => r !== warm).every(r => r.slots.length === engine.morningRounds()), "R2: the stretches have a slot per round");
  ok(!!vm.reviewLegend, "R2: the review has its legend");
  const html = tscreen.todayWide(vm);
  ok(html.includes('data-move-review="done"'), "R2: the review is drawn");
  restore();
  // The weekly report counts Sunday's stretch, out of 7.
  const rep = await import("../vm/report.js");
  const R = rep.weekReport(sunIso);
  ok(R.stretchDays >= 1 && /^Stretch days: \d of 7$/.test(R.summary[0]), "S1: the report counts Sunday's stretch, of 7: " + R.summary[0]);
}

/* ---- S1: a part-done Sunday recovery, and Sunday seen ahead ---------------- */
{
  localStorage.clear(); store.migrate();
  restore = pinClock(sunIso + "T16:00:00Z");
  // STOP after the third move: the recovery is saved part done.
  let n = 0, last = null;
  await runSession({ dayKey: "sunday", light: "recovery", wipe: false }, { onTick: (ms, s) => {
    answer(s);
    const nm = s.currentEx && s.currentEx.name;
    if (nm && nm !== last) { last = nm; n++; if (n === 4) engine.endEarly(); }
  } });
  restore();
  restore = pinClock(sunIso + "T18:00:00Z");
  const vm = tvm.buildTodayVM({ selectedDay: "sunday", expanded: {}, isWide: true });
  const rec = vm.dayView.parts && vm.dayView.parts.items[1];
  ok(rec && !rec.done && rec.action === "goSession", "S1: a part-done recovery is not ticked; its Start finishes it (" + JSON.stringify(rec && { done: rec.done, action: rec.action }) + ")");
  same(vm.dayView.ctaLabel, "Finish recovery", "S1: the big button stays Finish recovery");
  restore();
  // Monday looking ahead at Sunday: the stretch row and chip are there.
  restore = pinClock("2026-12-14T16:00:00Z");
  localStorage.clear(); store.migrate();
  const ahead = tvm.buildTodayVM({ selectedDay: "sunday", expanded: {}, isWide: true });
  ok(ahead.blocks[0] && ahead.blocks[0].key === "morning" && /min stretch$/.test(ahead.dayView.stretchLabel || ""),
     "S1: Sunday seen ahead shows the stretch row and chip, as Mon–Sat do");
  restore();
}

/* ---- R1: a counted move waits for Done --------------------------------- */
const findRepMove = (s) => s.awaitDone && s.currentEx && s.currentEx.byReps;
async function runWait(tapAfter, action = null) {
  localStorage.clear(); store.migrate();
  spoken.length = 0;
  let first = null, firstStep = null, waitStart = null, sawRing = false, tapped = false;
  await runSession({ dayKey: "monday", light: "green", wipe: false, waitForDone: true,
    seed: () => store.updateSettings({ coachVoiceOn: true }) }, {
    onTick: (ms, s) => {
      answer(s);
      if (!findRepMove(s)) return;
      if (!first) {
        first = s.currentEx.name; firstStep = s.stepIdx; waitStart = s.exElapsed;
        const v = svm.buildSessionVM({ inSession: true });
        sawRing = v.awaitDone && v.awaitDoneLine === "Finished? Tap Done"
          && sscreen.sessionScreen(v).includes("Finished? Tap Done");
      }
      // Only the first wait is watched; every later one is tapped at once.
      if (s.stepIdx !== firstStep) { engine.advance(); return; }
      if (tapAfter != null && !tapped && s.exElapsed - waitStart >= tapAfter) {
        tapped = true;
        if (action === "skip") engine.skipCurrentExercise();
        else if (action === "stop") engine.endEarly();
        else engine.advance();
      }
    }
  });
  const sess = store.loadSessions().slice(-1)[0];
  const row = (sess.ledger || []).find(r => r.name === first);   // its first round
  return { first, waitStart, row, sawRing, said: spoken.slice() };
}
{
  const a = await runWait(7);
  ok(a.first && a.row, "R1: a counted move waited after its count (" + a.first + ")");
  ok(a.sawRing, "R1: the ring says \"Finished? Tap Done\"");
  ok(a.row.status === "done" && !a.row.noDoneTap, "R1: a Done tap ends it as done");
  const extra = a.row.actualSecs - a.waitStart;
  ok(extra >= 6 && extra <= 9, "R1: the 7 s she took are recorded on the move (" + extra + " s)");

  const b = await runWait(null);
  ok(b.row && b.row.noDoneTap === true, "R1: no tap for 60 s ends the move, marked noDoneTap");
  const extraB = b.row.actualSecs - b.waitStart;
  ok(extraB >= 59 && extraB <= 63, "R1: after the 60 s wait (" + extraB + " s)");
  same(b.said.filter(l => l === "Tap Done when you've finished.").length, 3, "R1: the coach reminds her every 15 s (15, 30, 45)");
  ok(b.said.includes("Finished? Tap Done."), "R1: and asks once when the count ends");
  same(b.row.status, "done", "R1: the count was full, so the move still counts as done");
}
{
  // Skip while waiting: the count was complete, so the move is done, not skipped.
  const c = await runWait(3, "skip");
  ok(c.row && c.row.status === "done", "R1: Skip during the wait keeps the finished move as done (" + (c.row && c.row.status) + ")");
  // STOP while waiting: the session ends, and the finished move is still saved.
  const d = await runWait(3, "stop");
  ok(d.row && d.row.status === "done", "R1: STOP during the wait still saves the finished move (" + (d.row && d.row.status) + ")");
}
{
  // A landing stuck for 2 s is a counted move: it waits. A 10 s or 20 s hold does not.
  const p = n => data.exPrescription(store.allPlanMoves().map(([, e]) => e).find(e => e.name === n));
  ok(engine.waitsForDone(p("Drop Landing from a 20 cm Box")), "R1: Drop Landing (5, hold 2 s) waits for Done");
  ok(!engine.waitsForDone(p("Standing Quad Stretch")), "R1: a 20 s hold ends with its clock");
}
{
  // A hold counted by the clock does not wait.
  const holdP = data.exPrescription(sunMenu().find(e => e.name === "Standing Quad Stretch"));
  ok(!engine.waitsForDone(holdP), "R1: a hold counted by the clock ends with its clock");
  ok(engine.DONE_WAIT_SECS === 60 && engine.DONE_REMIND_SECS === 15, "R1: 60 s cap, a reminder every 15 s");
}

console.log("✓ sunday, physio holds, done wait and stretch review passed (" + passed + " assertions)");
