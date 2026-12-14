/* "STILL TIGHT?" — the recovery check after every move (Oct 2026).

   On a recovery session (Sunday, or a weekday the Body Check turned into
   Recovery) every move she did is followed by "Is your <area> still tight?".
   "Still tight" runs the move again, at most TIGHT_MAX_EXTRA extra rounds; a
   zone she marked sore in today's Body Check gets no extra round. Extra rounds
   are care, not owed work: no ledger row, no change to the day's completion.
   The answers go on the session record (`tightness`) and into the Grown-up
   Zone's "Still tight after recovery" card. Nothing here names a move, so it
   holds for both apps. Run by `npm test`. */
import { engine, store, data, svm, sscreen, gvm, gscreen, rvm, tvm, tscreen, runSession } from "./harness.mjs";

let passed = 0;
const ok = (cond, msg) => { if (!cond) throw new Error("FAIL: " + msg); passed++; };
const same = (a, b, msg) => ok(a === b, msg + " (got " + JSON.stringify(a) + ", wanted " + JSON.stringify(b) + ")");

const menu = engine.assembleRecoveryCircuit("sunday")[0].exercises;
const MOVES = menu.length;
// Every move but an open-ended part (Sunday rope) gets the card (round 16 review).
const ASKED = menu.filter(ex => !ex.openEnded).length;

/* Answer every card the same way; count what the card asked. */
function answering(answer, seen = []) {
  return { onTick: (ms, s) => {
    if (s.phase === "formcheck") engine.pickClean();
    if (s.phase === "repcheck") engine.answerRepCheck("all");
    if (s.phase === "tightcheck" && s.tightResolver) {
      const v = svm.buildSessionVM ? svm.buildSessionVM({}) : null;
      seen.push({ move: s.tightMove, q: v ? v.tightQuestion : "" });
      engine.answerTight(typeof answer === "function" ? answer(s) : answer);
    }
  } };
}
const last = () => { const h = store.loadSessions(); return h[h.length - 1]; };

// 1. Every recovery move carries an area, except the ones with none (D6).
ok(menu.every(ex => ex.area === null || data.BODY_ZONES.some(z => z.n === ex.area)), "every recovery move names a real body zone or none");
ok(menu.filter(ex => ex.area != null).length >= MOVES - 2, "at most two recovery moves have no single area");

// 2. "Loose now" after every move: asked once per move, no extra round.
{
  const seen = [];
  const s = await runSession({ dayKey: "sunday", light: "recovery" }, answering("loose", seen));
  same(seen.length, ASKED, "Loose now: the card is asked once per move");
  const rec = last();
  ok(rec.tightness, "the answers ride on the saved session");
  same(Object.keys(rec.tightness).length, ASKED, "one answer record per move");
  ok(Object.values(rec.tightness).every(t => t.asked === 1 && t.extra === 0 && t.stillTight === false), "Loose now: asked 1, extra 0, not still tight");
  same(rec.ledger.length, MOVES, "the ledger holds one row per move");
  ok(seen.some(x => /^Is your .+ still tight\?$/.test(x.q)), "a move with an area asks about that area");
  ok(seen.some(x => x.q === "Is anything still tight?"), "a move with no single area asks about anything (D6)");
}

// 3. "Still tight" every time: 2 extra rounds per move, then "tell a grown-up".
let tightSecs = 0, looseSecs = 0;
{
  const base = await runSession({ dayKey: "sunday", light: "recovery" }, answering("loose"));
  looseSecs = last().durationSecs;
  const seen = [];
  await runSession({ dayKey: "sunday", light: "recovery", limitMs: 4 * 3600000 }, answering("tight", seen));   // round 16: a longer Sunday
  const rec = last();
  tightSecs = rec.durationSecs;
  same(seen.length, ASKED * (engine.TIGHT_MAX_EXTRA + 1), "Still tight: asked 1 + 2 times per move");
  ok(Object.values(rec.tightness).every(t => t.extra === engine.TIGHT_MAX_EXTRA && t.stillTight === true), "Still tight: 2 extra rounds each, still tight at the end");
  same(rec.ledger.length, MOVES, "extra rounds add no ledger row — 'N of N moves' unchanged");
  ok(rec.ledger.every(r => r.status === "done"), "every move still reads done");
  ok(tightSecs > looseSecs + 60, "the extra rounds really ran (" + looseSecs + "s → " + tightSecs + "s)");
  // R4 (13 Dec 2026): the extra rounds' seconds are saved per move, and the
  // per-move split (hold + extra rounds + gaps) still adds up to the sitting.
  const asked = rec.ledger.filter(r => rec.tightness[r.name]);
  ok(asked.length === ASKED && asked.every(r => r.extraSecs > 0 && r.endAt >= r.at), "every asked move saves its extra-round seconds and its end");
  const REPORT = await import(new URL("../vm/report.js", import.meta.url).href);
  const times = REPORT.moveTimes(rec);
  const sum = times.reduce((a, t) => a + t.real, 0), real = REPORT.sittingRealSecs(rec);
  ok(Math.abs(sum - real) <= 5, "the per-move times add up to the sitting within 5 s (" + Math.round(sum) + " of " + Math.round(real) + ")");
  ok(times.filter(t => t.extra > 0).every(t => t.why === "Extra rounds" || t.over <= 0), "a move run over by its extra rounds says so");
  const sum2 = REPORT.sittingSummary(rec);
  ok(sum2.over.length === 3 && sum2.over.every(o => o.why === "Extra rounds"), "the finish summary's top 3 are over by Extra rounds: " + JSON.stringify(sum2.over));
}

// 4. A zone marked sore today: still tight, but no extra round on it.
{
  const sore = menu.find(ex => ex.area != null && !ex.openEnded);
  const readiness = { answers: { q_pain: "no" }, zoneSev: { [sore.area]: 2 }, severity: 2, resultSource: "bodycheck" };
  await runSession({ dayKey: "sunday", light: "recovery", readiness, limitMs: 4 * 3600000 }, answering("tight"));
  const t = last().tightness[sore.name];
  ok(t && t.sore === true && t.extra === 0 && t.stillTight === true, "a sore zone: recorded tight and sore, no extra round");
  const other = menu.find(ex => ex.area != null && !ex.openEnded && ex.area !== sore.area);
  ok(last().tightness[other.name].extra === engine.TIGHT_MAX_EXTRA, "a zone not marked sore still gets its extra rounds");
}

// 5. Done on the card ("Move on →") records nothing and runs nothing.
{
  const seen = [];
  await runSession({ dayKey: "sunday", light: "recovery" }, { onTick: (ms, s) => {
    if (s.phase === "repcheck") engine.answerRepCheck("all");
    if (s.phase === "tightcheck" && s.tightResolver) { seen.push(1); engine.advance(); }
  } });
  same(seen.length, ASKED, "Move on: asked once per move");
  ok(Object.values(last().tightness).every(t => t.asked === 0 && t.extra === 0), "Move on: no answer recorded, no extra round");
}

// 6. A weekday the check turned into Recovery asks too; a training day never does.
{
  const seen = [];
  await runSession({ dayKey: "wednesday", light: "recovery" }, answering("loose", seen));
  ok(seen.length > 0, "a weekday recovery asks the card");
  let asked = 0;
  await runSession({ dayKey: "wednesday", light: "green" }, { onTick: (ms, s) => {
    if (s.phase === "formcheck") engine.pickClean();
    if (s.phase === "repcheck") engine.answerRepCheck("all");
    if (s.phase === "tightcheck") asked++;
  } });
  same(asked, 0, "a training day never asks the card");
  ok(!last().tightness, "and its record has no tightness field");
}

// 7. The card on screen: question, two 56px answers, Done reads "Move on →".
{
  let html = "", vm = null;
  await runSession({ dayKey: "sunday", light: "recovery" }, { onTick: (ms, s) => {
    if (s.phase === "repcheck") engine.answerRepCheck("all");
    if (s.phase === "tightcheck" && s.tightResolver) {
      if (!html) { vm = svm.buildSessionVM({ isWide: true }); html = sscreen.sessionScreen(vm); }
      engine.answerTight("loose");
    }
  } });
  ok(/data-tight-check/.test(html), "the card is drawn");
  same((html.match(/data-action="answerTight"/g) || []).length, 2, "exactly two answers");
  ok(/😌 Loose now/.test(html) && /😣 Still tight/.test(html), "the two answers read Loose now / Still tight");
  same(vm.doneLabel, "Move on →", "Done on the card reads Move on →");
}

// 8. Grown-up Zone: a still-tight spot is listed for the coach or physio.
{
  await runSession({ dayKey: "sunday", light: "recovery", wipe: true, limitMs: 4 * 3600000 }, answering("tight"));
  const a = gvm.buildGrownupVM({ gsScope: "week", grownupTab: "overview", isWide: true }).analytics;
  ok(a.hasStillTight, "the Still tight list has rows");
  const asked1 = menu.find(ex => ex.area != null && !ex.openEnded);
  const zoneLabel = data.BODY_ZONES.find(z => z.n === asked1.area).label;
  // Round 16: two moves can share a zone (calf roller and calf stretch), so
  // the extra rounds are the zone's moves × 2 — and it is still ONE day.
  const zoneMoves = menu.filter(ex => ex.area === asked1.area && !ex.openEnded).length;
  ok(a.stillTight.some(t => t.label === zoneLabel && new RegExp("1 recovery day · " + (2 * zoneMoves) + " extra rounds").test(t.note)),
     "the row names the zone, the day and the extra rounds: " + JSON.stringify(a.stillTight.find(t => t.label === zoneLabel)));
  /* The Overview is a summary since 14 Dec 2026 (G1): it names the spot under
     "Needs you", and the card with every row is on Analytics. */
  const ovVm = gvm.buildGrownupVM({ gsScope: "week", grownupTab: "overview", isWide: true });
  ok(ovVm.overview.needs.some(n => n.label === "Still tight" && n.value.startsWith(zoneLabel) && n.tab === "analytics"),
     "Overview: Needs you names the spot and opens Analytics");
  const html = gscreen.grownupScreen({ ...gvm.buildGrownupVM({ gsScope: "week", grownupTab: "analytics", isWide: true }), grownupUnlocked: true });
  ok(/Still tight after recovery/.test(html), "the card shows on Analytics");
}

// 9. Sunday's Body Check shows the Recovery card — never "Full 3 rounds".
{
  const r = { step: "questions", dayKey: "sunday", light: "green", suggestedLight: "green", readinessDone: true, answers: { q_sleep: "yes", q_muscles: "yes", q_energy: "yes", q_pain: "yes" } };
  const v = rvm.buildReadinessVM(r, true);
  same(v.light.label, data.LIGHT_META.recovery.label, "Sunday: the card shows the Recovery light");
  same(v.resultCta.label, data.LIGHT_META.recovery.btnLabel, "Sunday: the button starts recovery");
  ok(!/3 rounds/.test(v.resultDesc), "Sunday: no 'Full 3 rounds' promise");
  ok(v.hideLightOverride === true, "Sunday: no light to change");
  ok(/before recovery/.test(v.introLine), "Sunday: a rest-day intro line");
  const w = rvm.buildReadinessVM({ ...r, dayKey: "wednesday" }, true);
  ok(w.light.label === data.LIGHT_META.green.label && w.hideLightOverride === false, "a weekday keeps its own light and the override");
}

// 10. Today on Sunday: the day's mantra; no weather chip without a reading.
{
  store.migrate();
  const v = tvm.buildTodayVM({ selectedDay: "sunday", expanded: {}, isWide: true });
  same(v.echoLine, data.DAYS.sunday.mantra || "Rest IS training.", "Sunday shows the day's mantra");
  same(v.weather, null, "no weather reading → no chip data");
  ok(!/aria-label="Weather"/.test(tscreen.todayWide(v)), "and no chip is drawn");
}

// 11. Round 16 Sunday (P8, R2): the saved Sunday pays the show-up credit once,
//     and an open-ended part in rounds (skate rope: 3 rounds, up to 4 min
//     each) is ended round by round by her Done — Done never skips the rest.
{
  await runSession({ dayKey: "sunday", light: "recovery", wipe: true }, answering("loose"));
  const rec = last();
  ok(rec.careXp === true, "a Sunday saved now carries the round 16 care rule");
  same(store.xpForSession(rec), store.XP_SHOWED_UP, "Sunday recovery pays the show-up credit (90)");
  const open = menu.filter(ex => ex.openEnded && ex.timedSets > 1);
  for (const ex of open) {
    const rounds = new Set(), restTitles = new Set();
    let lastTap = -1;
    await runSession({ dayKey: "sunday", light: "recovery", limitMs: 4 * 3600000 }, { onTick: (ms, s) => {
      if (s.phase === "repcheck") engine.answerRepCheck("all");
      if (s.phase === "tightcheck" && s.tightResolver) engine.advance();
      const cur = s.currentEx;
      if (cur && cur.name === ex.name && s.phase === "sideswitch") { const v = svm.buildSessionVM({}); restTitles.add(v.stageTitle + " · " + v.timerZone); }
      if (!cur || cur.name !== ex.name || s.phase !== "work" || !/^Round \d+ of \d+$/.test(s.sideLabel || "")) return;
      rounds.add(s.sideLabel);
      // Done 20 s into each round, once per round: "500 skips reached".
      if (!s.announceResolver && s.timerMax - s.timerSecs >= 20 && lastTap !== rounds.size) { lastTap = rounds.size; engine.advance(); }
    } });
    same(rounds.size, ex.timedSets, ex.name + ": Done ends one round, every round still runs");
    ok(restTitles.size > 0 && [...restTitles].every(t => /^Rest — round \d next · REST$/.test(t)), ex.name + ": the rest between rounds says Rest — round N next, not Switch sides (" + [...restTitles] + ")");
    const row = last().ledger.find(r => r.name === ex.name);
    ok(row && row.status === "done", ex.name + ": the move still reads done");
  }
}

// 12. Review fixes. (a) No "still tight?" after an open-ended part (Sunday
//     rope): one more round of rope is not care. (b) On a weekday Recovery the
//     stretch's moves done in timed holds get ONE more hold, not the whole
//     3 × 30 s as one clock. (c) Done in the rest between two holds starts the
//     next hold; the move still reads done.
{
  await runSession({ dayKey: "sunday", light: "recovery", wipe: true, limitMs: 4 * 3600000 }, answering("loose"));
  const rope = menu.filter(ex => ex.openEnded).map(ex => ex.name);
  ok(rope.every(n => !(last().tightness || {})[n]), "no still-tight card after an open-ended part (" + (rope.join(", ") || "none in this app") + ")");

  /* Since item S (13 Dec 2026) no plan move is done in timed holds — the
     splits are one 45 s hold a round. The engine still runs that shape, so a
     test-only stretch move done in 3 holds stands in for the old split while
     this block runs, and the real list is put back after it. */
  const realSplit = data.MORNING[1];
  data.MORNING[1] = data.X({ ...realSplit, block: "morning", driver: "time", work: 90, timedSets: 3, setRest: 10, dose: "3 × 30 s, 10 s rest" });
  const wk = engine.assembleRecoveryCircuit("wednesday")[0].exercises;
  const held = wk.find(ex => Number(ex.timedSets) > 1);
  ok(!!held, "a weekday Recovery runs a stretch move done in timed holds (test move)");
  let lastTight = null; const extraMax = []; let tappedRest = false, holdAfterTap = false;
  await runSession({ dayKey: "wednesday", light: "recovery", wipe: true, limitMs: 4 * 3600000 }, { onTick: (ms, s) => {
    if (s.phase === "repcheck") engine.answerRepCheck("all");
    const cur = s.currentEx;
    if (s.phase === "tightcheck" && s.tightResolver) {
      lastTight = cur && cur.name;
      engine.answerTight(cur && cur.name === held.name && !extraMax.length ? "tight" : "loose"); return;
    }
    if (!cur || cur.name !== held.name) return;
    if (lastTight === held.name && s.phase === "work" && !extraMax.length && s.timerMax > 0) extraMax.push(s.timerMax);
    // (c) one tap in the first rest between holds
    if (!tappedRest && s.phase === "sideswitch" && /^Rest — hold 2 next$/.test(s.breakTitle || "")) { tappedRest = true; engine.advance(); }
    if (tappedRest && s.phase === "work" && /^Hold 2 of/.test(s.sideLabel || "")) holdAfterTap = true;
  } });
  const hold = Math.floor(held.work / held.timedSets);
  same(extraMax[0], hold, "still tight on " + held.name + ": one more hold of " + hold + " s, not " + held.work + " s");
  ok(tappedRest && holdAfterTap, "Done in the rest between holds starts the next hold");
  const row = last().ledger.find(r => r.name === held.name);
  same(row && row.status, "done", "and the move still reads done");
  data.MORNING[1] = realSplit;
}

console.log("✓ still-tight check passed (" + passed + " assertions)");
