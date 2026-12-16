/* ============================================================
   SESSION view-model — derives the design's session-screen
   values from the engine's `sess` view-state.
   ============================================================ */

import { sess, refTime, pausedByBackground, canGoBack, tightAreaWord, restLockedSecs } from "../engine.js";
import { exAtRound } from "../plan.js";
import { sittingSummary } from "./report.js";
import { DAYS, CHEERS, INTENT_WORDS, MICRO_LOOP, BREATH_REHEARSAL, BLOCK_META, BLOCK_LABEL, SESSION_QUIZ,
         TRAINING_QS, REFLECT_WELL, REFLECT_NEXT, exWork, doseLines, videoSearchUrl, STEPS } from "../data.js";
import { SKILL_BLOCK, COPY } from "../sport.js";
import { fmtMMSS, exercisePhotoUrl, photoSources, plural, kidButton, markedAnswer, reportWeek, todayISODate } from "../util.js";
import { loadSessions, loadQuiz, quizQuestionKey, settings, loadStationSteps, STEP_MAX, reportSentFor } from "../store.js";
import { deriveSessionOutcome, outcomeOf, OUTCOME_VERSION, STREAK_WORK_FRACTION, paceBand,
         dayRecordFor,
         roundHistoryByMove, roundStatusOf, shortRoundsFrom,
         shortRoundsByMoveFromPlan, shortRoundsLabel, moveReviewReason } from "../outcome.js";

/* What changes at the end of this segment — named before she gets there, so the
   switch is never a surprise she hears about only if the voice is on. */
function coachNext(sess) {
  if (!sess.totalSegments || sess.currentSegment >= sess.totalSegments) return "";
  if (sess.currentSide < sess.totalSides) return "NEXT: SWITCH SIDES";
  if (sess.currentDirection < sess.totalDirections) return "NEXT: OTHER DIRECTION";
  if (sess.currentSet < sess.totalSets) return "NEXT: SET " + (sess.currentSet + 1);
  return "";
}

const MOOD_DEFS = [
  { key: "great", emoji: "😀", label: "Great" },
  { key: "okay",  emoji: "🙂", label: "Okay" },
  { key: "tired", emoji: "😴", label: "Tired" }
];
// Acknowledge the reported mood instead of silently recording it — especially a
// tired day, which deserves a caring, regulation-modeling response.
const MOOD_ACK = {
  great: "Love that energy! 💙 Remember this feeling.",
  okay:  "Showing up on an okay day still counts. Nice.",
  tired: "Thanks for telling me — tired is real. Rest well, drink water, and tell a grown-up if it sticks around. 💙"
};
/* REFLECT_WELL and REFLECT_NEXT used to be hardcoded here, in shared core, with
   swimming words — so the skater was offered "Point my toes" and "Breathe out
   loud". They come from each app's own data.js now. */


/* Subtitles for the training-principle cards — the move subtitle in sport.js
   asks how today's work helps her sport, which is not what a principle card is
   asking. */
const QUIZ_INTRO_PRINCIPLE = {
  attitude:   "How you train matters as much as what you train.",
  efficiency: "Getting more out of the same half hour.",
  results:    "Why the training works — and what breaks it."
};

/* Everything the end-of-session card can ask: the Coach's Quiz about the moves,
   AND the training principles — attitude, efficiency, and why results come from
   repeating the same movement rather than a similar one.

   The principles used to live only in the Quiz Deck, which she has to choose to
   open, and came up on roughly one card in twenty. So the one thing the app most
   wanted her to understand was the thing she was least likely to be asked. They
   are in the automatic rotation now.

   Each carries the ledger key it is priced by, and a principle keeps the SAME
   key here as in the Quiz Deck — one question, one key, wherever it is asked, so
   it can never be paid for twice or counted twice toward mastery. */
export function coachQuizPool() {
  const moves = SESSION_QUIZ.map(q => ({
    ...q, topic: "move",
    ledgerKey: quizQuestionKey("coach", q.id),
    prereqKey: q.after ? quizQuestionKey("coach", q.after) : null
  }));
  const principles = (TRAINING_QS || []).map(q => ({
    ...q, topic: "principle",
    ledgerKey: quizQuestionKey("Principle: " + q.id, "principle"),
    prereqKey: q.after ? quizQuestionKey("Principle: " + q.after, "principle") : null
  }));
  return [...moves, ...principles];
}

/* The questions she can be asked today: every tier-1 question, plus the tier-2
   ones whose prerequisite she has already mastered. A tier-2 card asks what to
   CHANGE when something felt wrong, which is not a fair question until she knows
   what it was supposed to feel like. Falls back to the whole pool if a data edit
   ever leaves nothing unlocked — a session must always have a question to end
   on. */
export function unlockedSessionQuiz(quiz) {
  const led = (quiz || loadQuiz()).qLedger || {};
  const all = coachQuizPool();
  const open = all.filter(q => !q.prereqKey || (led[q.prereqKey] || {}).mastered);
  return open.length ? open : all;
}

/* The day's Coach's Quiz question. Asks something she has NOT mastered yet
   whenever one is left, the same rule the Quiz Deck deals by, and only falls
   back to rotating the mastered ones once she knows them all.

   Rotating the whole bank by session count was never enough on its own: the
   index moves by one per session, so a question she got right on Tuesday came
   back within the week while a dozen she had never seen waited. The finish
   screen and main.js do not ask it directly: they read it through
   sessionQuizOf below, which asks once and keeps the answer, so the displayed
   question and the XP-awarding question always match. */
export function sessionQuizFor(dayKey) {
  const open = unlockedSessionQuiz();
  const led = loadQuiz().qLedger || {};
  const fresh = open.filter(q => !(led[q.ledgerKey] || {}).mastered);
  const bank = fresh.length ? fresh : open;
  const n = (dayKey ? String(dayKey).length : 0) + loadSessions().length;
  return bank[n % bank.length];
}

/* THE QUESTION THIS FINISH SCREEN ASKED — chosen once, then kept.

   sessionQuizFor is a RULE, and a rule asked twice can answer twice. It was
   asked on every render: a RIGHT answer marks the question mastered, the rule
   then skips it, and the very next render dealt a different question — her ✓
   or ✕ landing on options she had never read, while the XP had been paid for
   the one she had. A wrong answer masters nothing, which is why it only
   happened sometimes.

   So the first time the finish screen asks, the question's ledger key is
   written onto the session, and every later render — and main.js, which pays
   for the answer — reads that same question back. It is pinned only once the
   row is saved, because that is when the quiz is on screen at all (see
   showCompletionExtras); before then the rule is asked as it always was.
   exitSession clears the pin, so the next session deals by the rule again. A
   key that no longer names a question (a data edit) falls back to the rule
   rather than leaving the card empty. */
export function sessionQuizOf(s) {
  if (s.quizKey) {
    const kept = coachQuizPool().find(q => q.ledgerKey === s.quizKey);
    if (kept) return kept;
  }
  const q = sessionQuizFor(s.dayKey);
  if (s.phase === "done" && s.savedEntry) s.quizKey = q.ledgerKey;
  return q;
}

export function buildSessionVM(state) {
  const circuits = sess.circuits || [];
  const circuit = circuits[sess.ci] || { exercises: [], rounds: 1, name: "", block: "main" };
  const ex = sess.currentEx || {};
  const phase = sess.phase;

  const sessionDone = phase === "done";
  const explore = !!sess.explore;
  /* The finish screen reads THE SAVED RECORD. Not `endedEarly === false`, which
     only ever meant "the loop reached its end" and therefore called a Recovery
     pass, and a session of nothing but skips, a completed workout. The record is
     what the week strip, the streak and the parent reports will be built from
     tomorrow, so it is what she is told about tonight.

     While the session is still running there is no saved row yet, so the same
     authority is asked about the live ledger instead. */
  const liveOutcome = sess.savedEntry
    ? outcomeOf(sess.savedEntry)
    : deriveSessionOutcome({
        ledger: sess.ledger || [],
        expectedWork: Number.isFinite(sess.expectedWork) ? sess.expectedWork : null,
        // The finish screen has to agree with the row that gets saved: on a
        // resume both are judged against the whole day, credit included.
        bankedCredit: sess.bankedCredit || 0,
        // The live screen has to be judged by the same evidence the saved row
        // will be: which rounds each asked for, and what the engine thinks it
        // counted. Without these the running screen scored a round the record
        // then scored differently.
        expectedByRound: sess.expectedByRound || null,
        roundsDone: Number.isFinite(sess.roundsCompleted) ? sess.roundsCompleted : null,
        safetyStop: !!sess.painFlag,
        explicitAbort: sess.endedEarly === true,
        sessionType: sess.morning ? "morning" : sess.mode === "recovery" ? "recovery" : sess.spa ? "spa" : null,
        outcomeVersion: OUTCOME_VERSION,
        completedFully: !sess.endedEarly
      });

  /* THE DAY RECORD, once this sitting is saved.

     The finish screen judged THIS SITTING — its own ledger plus a banked count
     — and the strip, the card, the streak and the reports judged the day. On a
     day trained in two goes, or finished after a pain stop, the two disagreed:
     "complete, 3 of 3, streak earned" here and "partly done, 2 rounds, no
     streak" on the strip she looked at next. So once the row is saved, every
     day-level fact below is read off dayRecordFor — the same record every
     other screen reads — and the live ledger is only asked while the session
     is still running, or for a care pass (whose record is the day's care, not
     its training). */
  const dayRec = (sessionDone && sess.savedEntry && !explore && liveOutcome.state !== "recovery" && !sess.morning)
    ? dayRecordFor(sess.dayKey, sess.dayIso || null) : null;
  const useRec = !!(dayRec && !dayRec.care && dayRec.outcome);

  /* The one value the finish screen switches on. Six states, in priority order:
     a failed save outranks everything (nothing was recorded, so nothing may be
     claimed), then safety, then care, then what the day record says: complete
     ⇔ the record's own `dayComplete`, which is the same fact the week strip
     ticks and the log labels. */
  const completionState = explore ? "explore" : sess.saveFailed ? "save-failed"
    : useRec
      ? (dayRec.safetyStop ? "safety-stop"
         : !dayRec.outcome.countsAsTraining ? "none"
         : dayRec.dayComplete ? "complete" : "partial")
      : liveOutcome.state;

  /* A partial is not one outcome, it is two: the day that cleared the streak
     bar and the day that did not. Both were shown the same words — "part of the
     way, and it counts" — which is true of the work and silent about the thing
     she actually wants to know. The numbers to say which have been computed all
     along (js/outcome.js surfaces workRatio precisely so a screen can say how
     far short it fell) and were read by nobody. The streak note is the DAY's:
     `countsForStreak` on the record, never this sitting's alone. */
  const streakEarned = useRec ? !!dayRec.countsForStreak : !!liveOutcome.countsForStreak;
  const streakFrozen = !!liveOutcome.streakFreeze;
  const ratio = Number(useRec ? dayRec.outcome.workRatio : liveOutcome.workRatio);
  const askSize = useRec ? (Number(dayRec.expectedWork) || 0) : (sess.expectedWork || 0);
  const streakShortBy = Number.isFinite(ratio)
    ? Math.max(1, Math.round((STREAK_WORK_FRACTION - ratio) * askSize))
    : null;
  /* A care pass is "Recovery done" on the one care verdict (careComplete in
     js/outcome.js) — the same one the Today card, Progress and the Grown-up
     Zone read. It used to be the streak freeze's 100%-of-every-clock rule, so
     one Done tapped early on a long roller move told her she stopped partway. */
  const careComplete = completionState === "recovery" && !!liveOutcome.careComplete;
  /* The morning stretch (round 16) is its own row: "stretch" when she did any
     of it, "none" when every move was skipped. */
  const stretchDid = completionState === "stretch"
    && (sess.ledger || []).some(l => l && l.status !== "skipped");
  const completionKey = explore ? "explore"
    : completionState === "stretch" ? (stretchDid ? "stretch" : "none")
    : completionState === "partial"
    ? (streakEarned ? "partial-streak" : "partial-short")
    : completionState === "recovery"
    ? (careComplete ? "recovery-held" : "recovery-short")
    : completionState;
  const roundsDone = Math.max(0, Number(liveOutcome.mainRoundsDone) || 0);

  /* HOW FAR SHE GOT, AND WHAT IS LEFT — in numbers, on the screen.

     Every partial day got one fixed sentence. The two numbers a kid actually
     wants ("how close was I?" and "what did I miss?") were computed for the
     streak and shown to nobody, so "part of the way" covered both a day three
     moves short and a day half done. */
  const donePercent = Number.isFinite(ratio)
    ? Math.max(0, Math.min(100, Math.round(ratio * 100))) : null;
  const skippedRows = (useRec ? dayRec.rows : (sess.ledger || [])).filter(l => l && l.status === "skipped");
  const skippedCount = skippedRows.length;
  const skippedNames = [...new Set(skippedRows.map(l => l.name).filter(Boolean))];
  const skippedPhrase = skippedCount
    ? (skippedNames.length && skippedNames.length <= 3
        ? plural(skippedCount, "move") + " got skipped (" + skippedNames.join(", ") + ")"
        : plural(skippedCount, "move") + " got skipped")
    : "";
  /* THE SECOND CHANCE, SAID OUT LOUD AND ONLY WHILE IT IS TRUE.

     A skipped move is never banked (see bankMove in js/engine.js), so it is
     offered again the moment she comes back — for the rest of today. That has
     always worked and was never mentioned anywhere, so the one thing she could
     do about a short day was the one thing the screen never told her. It is
     today's offer only: a partial does not carry into a new training day (the
     No-Debt rule, js/store.js), and promising otherwise would be a promise the
     next morning breaks. */
  const comeBackLine = "Everything you did is saved, so you can come back later today and finish the rest — that would make it a full day.";
  const partialNote = donePercent === null ? null
    : streakEarned
      ? `You got ${donePercent}% of today done${skippedPhrase ? ", and " + skippedPhrase : ""}. Your streak keeps going — today counts. 🔥 ` + comeBackLine
      : `You got ${donePercent}% of today done${skippedPhrase ? ", and " + skippedPhrase : ""}. Everything you DID do is saved — the moves, the minutes and the XP for them. Today didn't reach the streak${Number.isFinite(streakShortBy) && streakShortBy > 0 ? ` — about ${plural(streakShortBy, "more move")} would do it` : ""}. Come back later today and finish the rest; it still counts for today. 💛`;
  /* A care pass that is not complete says WHY: a skipped move by name, or a
     move that came in very short. "Stopped partway" is the row's own words and
     is only true when she ended the session early. */
  const careRows = completionState === "recovery" ? (sess.savedEntry ? sess.savedEntry.ledger : sess.ledger) || [] : [];
  const careMovesDone = new Set(careRows.filter(l => l && l.status !== "skipped").map(l => l.name)).size;
  const careAsk = Number(liveOutcome.expectedWork) || 0;
  const careEndedEarly = sess.savedEntry ? sess.savedEntry.endedEarly === true : sess.endedEarly === true;
  const recoveryNote = completionState !== "recovery" || careComplete || careEndedEarly ? null
    : (skippedPhrase
        ? "You did most of the recovery menu, and " + skippedPhrase + "."
        : "You went through the recovery menu, and a move came in very short.")
      + " What you did is saved. Finishing the whole menu is what keeps your streak safe on a sore day — it's short and gentle, and it's worth coming back for. ❄️";
  const completionNote = completionState === "partial" ? partialNote : recoveryNote;

  /* HOW WELL SHE HELD IT, which is a different question from how much of it
     there was, and one the finish screen has never asked. A thirty-second hold
     let go at twelve seconds and one held the whole way both left the screen
     saying "done". The bands come off the same ledger everything else here
     reads — see paceReport in js/outcome.js — and they change no XP and no
     streak day: this is a coaching line, not a verdict. */
  const pace = liveOutcome.pace || null;
  const paceCounts = pace ? pace.counts : null;
  const paceNote = !pace || !pace.graded ? null
    : pace.shortCount === 0
      ? (paceCounts.amber
          ? `Every move was there. ${plural(paceCounts.green, "hold")} full, ${paceCounts.amber} nearly — good, steady work.`
          : "Every move held its full time. That's the whole dose. 💪")
      : `${plural(pace.shortCount, "move")} came in short today`
        + (pace.worst && pace.worst.name && Number.isFinite(pace.worst.ratio)
            ? ` — ${pace.worst.name} at ${Math.round(pace.worst.ratio * 100)}% of its hold.` : ".")
        + " Holding the whole time is what makes it count in the water.";

  /* A DAY SHE CAME BACK AND FINISHED reads differently from one done in a
     single go, and should: coming back is the harder thing. bankedCredit is
     only ever above zero on a resumed sitting. */
  const finishedAResume = completionState === "complete" && (Number(sess.bankedCredit) || 0) > 0;

  /* THE DAY'S ROUNDS, not this sitting's.

     A day can be trained in two goes, and this line was the only thing on the
     finish screen that did not know it: the numerator counted this sitting's
     ledger and the denominator was `roundsPlanned`, the rounds this sitting had
     LEFT to do. So a green day resumed after one banked round read "2 of 2 main
     rounds" — beside XP, a streak and a "today counts" headline all judging the
     full three, and with the round she trained before lunch nowhere on the
     screen at all.

     The engine now carries the head start and the day's own ask (see
     startSession), so the line can say what every other number here is saying.
     On a first sitting bankedRounds is 0 and dayRoundsPlanned IS roundsPlanned,
     which is why nothing about a single-sitting day moves. */
  const dayRoundsDone = useRec ? Math.max(0, Number(dayRec.mainRoundsDone) || 0)
    : Math.max(0, Number(sess.bankedRounds) || 0) + roundsDone;
  const dayRoundsAsked = useRec ? Math.max(0, Number(dayRec.roundsPlanned) || 0)
    : Math.max(0, Number(sess.dayRoundsPlanned) || 0);

  /* WHAT THIS SITTING WAS PAID, with the day's settled total beside it when
     the two differ. `xpEarned` is already the day-delta (see claimSessionXp),
     so a resume that added one round reads "+90 XP this time · 360 today"
     rather than a bare +90 that looks like the whole day was worth 90. */
  const settledToday = useRec ? (Number(dayRec.settledXp) || 0) : null;
  const xpLine = !sess.xpEarned ? ""
    : (settledToday != null && settledToday !== sess.xpEarned)
      ? "+" + sess.xpEarned + " XP this time · " + settledToday + " today"
      : "+" + sess.xpEarned + " XP";

  /* WHAT IS STILL OWED — and nothing else.

     This printed every planned performance of the day: on a green day, every
     move three times, each with a tick. A wall of ticks is not a report, it is
     a receipt, and the one thing she needs off this screen — what did I not
     finish, and can I go back for it — was buried in it.

     So it is an exception list now. A move appears only if a round of it came
     up short or got skipped, and the rounds are NAMED, in the same order the
     Today list draws its per-round icons, so the two line up. Everything done
     in full is one closing line. On a clean day this list is empty and the
     screen says so in a sentence.

     A round she never reached is `missing`, not short (see roundIsShort): it
     is not something she left undone, and offering it back would be a
     different promise from the one this list makes. */
  const notFullGroups = useRec && dayRec.plan
    ? [...shortRoundsByMoveFromPlan(dayRec.plan.moves || []).values()].filter(g => g.short.length)
    : [];
  const notFull = notFullGroups.map(g => ({
    name: g.name,
    circuit: g.circuit || "",
    label: shortRoundsLabel(g.short, g.rounds.length),
    anySkipped: g.short.some(r => r.status === "skipped")
  }));

  /* One line per main round that did not count, naming the move that cost it.
     Deliberately factual and never scolding: she is told what happened and what
     "counting" means, not that she failed. A round short of ROWS is a round she
     did not reach, which is a different sentence from a round she trained short. */
  const roundShortNotes = ((useRec ? dayRec.mainRounds : liveOutcome.roundReport) || [])
    .filter(r => !r.counts)
    .map(r => {
      if (r.skipped.length) return `Round ${r.round} wasn't a full round — ${r.skipped[0]} got skipped.`;
      if (r.missing > 0)    return `Round ${r.round} wasn't a full round — you stopped partway through it.`;
      const b = r.blockedBy;
      if (!b || !Number.isFinite(Number(b.planned)) || Number(b.planned) <= 0)
        return `Round ${r.round} wasn't a full round — it was a bit short.`;
      const got = Math.round(Number(b.got) || 0), planned = Math.round(Number(b.planned));
      return b.driver === "reps"
        ? `Round ${r.round} wasn't a full round — ${b.name} was ${got} of ${planned} reps.`
        : `Round ${r.round} wasn't a full round — ${b.name} was ${got}s of ${planned}s.`;
    });

  const isResting = phase === "rest" || phase === "roundRest" || phase === "sectionRest";
  const isPrompt = phase === "intent" || phase === "microloop" || phase === "breath" || phase === "formcheck" || phase === "repcheck" || phase === "tightcheck";
  // "Still tight?" after a recovery move — see tightPrompt in core/engine.js.
  const isTightCheck = phase === "tightcheck";
  // "Did you get all N?" — asked when Done lands before the coach's count
  // finishes. See repCheckPrompt in js/engine.js.
  const isRepCheck = phase === "repcheck";
  // The clean-check is asked ABOUT a move, so the move stays on screen — the
  // photo and the ring's spot hold the question, not the breath card.
  const isFormCheck = phase === "formcheck";
  // A move is only skippable while it is underway. Elsewhere Done already says
  // "skip rest", and a "Skip this move? It won't count." over a breather
  // was a question about a move that had already been recorded.
  const canSkipExercise = phase === "work" || phase === "reps" || phase === "sideswitch"
    || (phase === "getready" && !!sess.leadIn);   // a move's lead-in — see runLeadIn
  const isBigRest = phase === "roundRest" || phase === "sectionRest";
  const timerIsReps = phase === "reps";
  const timerIsTime = !timerIsReps && !isPrompt;

  const bzMap = { warmup: "warmup", coordination: "work", main: "work", prep: "work", finisher: "rest", [SKILL_BLOCK]: "rest", recovery: "rest" };
  const pzMap = { work: bzMap[circuit.block] || "work", rest: "rest", roundRest: "evening", sectionRest: "evening", sideswitch: "rest", getready: "warmup", greeting: "warmup", breath: "rest" };
  const timerZoneType = pzMap[phase] || "work";
  /* "WORK" only said "not a rest". It never said which KIND of work, which is
     the thing she needs: a clock she has to outlast, or a count she has to
     finish. The rep ring says BY REPS, so the timed one says TIMED SET —
     "session" is already the whole workout here (Session time, End session)
     and would collide. */
  /* BLOCK, not section: the coach SPEAKS "Block done!" at this exact moment
     (see engine.js), and every other screen says block too. And TIMED, not
     TIMED SET: "set" already means a prescription set here — SET 1 OF 2 sits
     in the coach strip a few lines down, counting something else entirely. */
  const timerZone = ({ work: "TIMED", rest: "REST", roundRest: "ROUND REST", sectionRest: "BLOCK REST",
    sideswitch: sess.breakZone || "SWITCH", getready: "READY", greeting: "READY", breath: "BREATHE" })[phase] || "TIMED";
  const timerUrgent = sess.urgent && phase !== "roundRest" && phase !== "sectionRest";
  /* THE RING'S SLOTS (R5): warm-up and get ready are "ready", work is "work",
     rest is "rest" — and the rest between rounds and blocks is "work" too
     (it was grape, and purple is recovery's colour only). Each slot is read
     with a fallback equal to the look before it existed. */
  const RING_FALLBACK = { ready: ["var(--sun)", "var(--sun-ink)"], work: ["var(--aqua)", "var(--aqua-ink)"], rest: ["var(--mint)", "var(--mint-ink)"] };
  const ringKey = ({ warmup: "ready", work: "work", rest: "rest", evening: "work" })[timerZoneType] || "work";
  const [ringC, ringInk] = RING_FALLBACK[ringKey];
  const timerRing = {
    key: ringKey,
    color: "var(--ring-" + ringKey + "," + ringC + ")",
    light: "var(--ring-" + ringKey + "-light," + ringC + ")",
    track: "var(--ring-" + ringKey + "-light,var(--surface-2))",
    fill: "var(--ring-" + ringKey + "-fill,var(--surface))",
    ink: "var(--ring-" + ringKey + "-ink," + ringInk + ")"
  };

  /* Block badges: prep is warm-up work, so it takes the work slots ("work");
     only recovery keeps grape. */
  const bvMap = { warmup: "sun", coordination: "sun", main: "aqua", prep: "work", finisher: "mint", [SKILL_BLOCK]: "sea", recovery: "grape" };
  const blockBadgeVariant = bvMap[circuit.block] || "aqua";
  /* ONE NAME AND ONE EMOJI PER BLOCK, FROM THE ONE PLACE THAT DEFINES THEM.

     This used to carry its own copy of BLOCK_LABEL and the emoji set, and the
     two copies had drifted: the day card said "Warm-up" where this said
     "Warm-Up", the finisher was 🪝 on one screen and 🏁 on the other, recovery
     🧊 and ❄️ — and the main block was "Main Circuit" here while the progress
     label three lines down said "Main". A second copy of a label map is a
     second answer waiting to disagree, which is the same fault this whole
     change is about. */
  const blockLabel = (BLOCK_LABEL[circuit.block]
    ? (circuit.block === SKILL_BLOCK ? COPY.skillBlockLabel : BLOCK_LABEL[circuit.block])
      + ((BLOCK_META[circuit.block] || {}).emoji ? " " + BLOCK_META[circuit.block].emoji : "")
    : (circuit.name || ""));
  /* THE ROUND NUMBER AND THE ROUND COUNT MUST BE ABOUT THE SAME THING.
     sess.round is the round of the DAY (a resume's first round is round two);
     circuit.rounds is only what THIS SITTING owes. Put together they read
     "Round 3 of 2" on a resumed day, and the dots below indexed off the same
     mismatch, so the last round had no active dot at all. The day's own ask is
     what every other number on this screen uses (see dayRoundsAsked). */
  const roundsShown = Math.max(Number(sess.dayRoundsPlanned) || 0, circuit.rounds || 0);
  /* A block other than the main set that runs in rounds (the round 16 warm-up,
     2 rounds) names its round too: the coach says "Round 1 done", so the screen
     has to say which round she is in. Its count is its own, not the day's main
     rounds; a resumed sitting's first round starts at roundBase. */
  // A resumed sitting splits a block into circuits (the leftover round, then
  // the rest), so the block's count is the largest end round among them.
  const blockEnd = c => (Number.isFinite(Number(c.roundBase)) ? Number(c.roundBase) - 1 : 0) + (Number(c.rounds) || 0);
  const ownRoundsTotal = circuit.block === "main" ? 0
    : Math.max(blockEnd(circuit), ...(sess.circuits || []).filter(c => c && c.block === circuit.block).map(blockEnd));
  const ownRoundText = ownRoundsTotal > 1 ? "Round " + sess.round + " of " + ownRoundsTotal : "";
  const roundLabelText = circuit.block === "main" ? (roundsShown > 1 ? ("Round " + sess.round + " of " + roundsShown) : "") : ownRoundText;

  const stageTitle =
    phase === "greeting" ? "Ready?" :
    // A move's own lead-in names what to do ("Get on the bar"); the session's
    // opening lead-in has no move yet.
    phase === "getready" ? (sess.leadIn || "Get ready…") :
    phase === "sideswitch" ? (sess.breakTitle || "Switch sides") :
    phase === "sectionRest" ? "Block Done! 🎉" :
    phase === "roundRest" ? "Round Done! 💪" :
    phase === "rest" ? "Quick Rest" :
    phase === "breath" ? "Breath rehearsal" :
    (ex.name || "");

  /* THE RING SAYS WHAT SHE COUNTS TO; THE LINE UNDER IT SAYS THE WHOLE DOSE.

     Both used to render the same authored string, so "8/dir" appeared twice
     and the thirty-two reps it stands for appeared nowhere. The ring is a
     fixed circle, so it keeps the short form; the line below has room for the
     total, and DURING the reps it counts up instead — which is how she can see
     the coach trailing her and know not to tap Done yet. */
  const exPrescriptionUnit = (e) => (e && e.prescription && e.prescription.unit) || "reps";
  const lines = timerIsReps ? doseLines(ex) : null;
  const curExDose = lines ? lines.big : (sess.sideLabel || ex.dose || "");
  const curExDoseSub = !lines ? ""
    : (phase === "reps" && sess.repsTarget > 0)
      ? sess.repsCounted + " of " + sess.repsTarget + " " + (exPrescriptionUnit(ex) || "reps")
      : lines.sub;
  const curPlanned = refTime(ex);
  const curActual = timerIsReps ? sess.exElapsed : Math.max(0, (sess.timerMax || 0) - (sess.timerSecs || 0));
  const exOver = curActual > curPlanned + 2;

  // Per-section progress + whole-session pacing. exDone counts every
  // completed exercise in every round, so the bar actually reaches 100%
  // (exStatus keys are per-exercise and top out below rounds × exercises).
  /* Counted the way the steps were BUILT (see buildSteps): a move capped to
     fewer rounds than its circuit contributes only the rounds it actually
     runs, so the denominator matches the exDone that climbs toward it. It used
     to assume every move ran every round, and the bar could never fill on a
     day that capped one. */
  const totalExCount = circuits.reduce((acc, c) => {
    let n = 0;
    for (let r = 1; r <= c.rounds; r++) {
      const abs = (Number.isFinite(Number(c.roundBase)) ? Number(c.roundBase) : 1) + r - 1;
      c.exercises.forEach(ex => { if (exAtRound(ex, abs)) n++; });
    }
    return acc + n;
  }, 0);
  const doneCount = sess.exDone || 0;
  /* A third copy of the same names lived here, and it was the one that said
     "Main" while the badge above said "Main Circuit". Same source now. */
  const secName = circuit.block === SKILL_BLOCK ? COPY.skillBlockLabel : (BLOCK_LABEL[circuit.block] || "");
  const progressLabel = secName + " · " + Math.min(sess.ei + 1, circuit.exercises.length) + " of " + circuit.exercises.length;
  const sessionTimePct = Math.min(100, Math.round(sess.elapsed / Math.max(1, sess.plannedSecs) * 100));
  /* THE DOTS SHOW ROUNDS THAT COUNTED, in the colour the finish screen will
     use for them. They used to be drawn off the round NUMBER: every round
     before the current one green whether or not it counted, the current one
     always in the accent, and once the main block ended the finisher's own
     "round 1" reset the line to one accent dot — so after three of three she
     saw one green at most, and never three. Green is now the day's counted
     rounds — the banked ones plus the ones this sitting's ledger proves, the
     same `dayRoundsDone` the finish screen prints — the accent is the round
     she is in, and the rest are hollow. The line is only about the main
     block: shown while she is in it, and kept, with its verdict, once she has
     come out the other side. */
  const mainIdx = circuits.map((c, i) => c.block === "main" ? i : -1).filter(i => i >= 0);
  const inMain = circuit.block === "main";
  const mainFinished = !inMain && mainIdx.length > 0 && mainIdx.every(i => i < sess.ci);
  const showRoundLine = (inMain || mainFinished) && (roundsShown || 1) > 1;
  const roundsCounted = Math.min(roundsShown, dayRoundsDone);
  const roundLine = !showRoundLine ? ""
    : mainFinished ? "Main · " + roundsCounted + " of " + roundsShown + " done"
    : (circuit.name || "") + " · Round " + sess.round + " of " + roundsShown;
  /* The same fact without the block's name in front of it, because the title it
     now sits on already says the name. `roundLine` is kept as it was: the HUD
     strip it was written for is gone, but the field is the one thing that told
     us this belongs to the block, and removing it would only move the coupling
     somewhere less obvious. */
  const roundShort = !showRoundLine ? ownRoundText
    : mainFinished ? roundsCounted + " of " + roundsShown + " done"
    : "Round " + sess.round + " of " + roundsShown;
  const roundDots = showRoundLine ? Array.from({ length: roundsShown }, (_, i) => ({
    style: "width:10px;height:10px;border-radius:50%;flex-shrink:0;"
      + (i < roundsCounted ? "background:var(--mint);"
        : (inMain && i === sess.round - 1) ? "background:var(--aqua);"
        : "background:var(--surface-2);border:1.5px solid var(--hairline);box-sizing:border-box;")
  })) : [];

  // Exercise timeline (left pane list)
  // Block titles are words on white, so every block uses its family's -ink shade.
  const BLOCK_COLORS = { warmup: "var(--coral-ink)", coordination: "var(--sun-ink)", main: "var(--sea-ink)", prep: "var(--ring-work-ink,var(--aqua-ink))", finisher: "var(--mint-ink)", [SKILL_BLOCK]: "var(--aqua-ink)", recovery: "var(--grape-ink)" };

  /* ---- THE LIST IS THE DAY, AND THE PILL IS WHERE SHE PICKS UP -------------

     The list used to render `sess.circuits` — what THIS SITTING runs. On a
     resume that is the remainder, so a day half-trained showed a short stub of
     leftovers with every pill blank: nothing on screen said what she had
     already done, what she had cut short, or where in the day she was picking
     up, which is the one question the list exists to answer. The engine now
     hands over `listCircuits` (the whole day) and `priorRows` (today's merged
     ledger from the earlier sittings) so it can say all three.

     Rows are keyed `block|name`, because the list has always collapsed rounds —
     a main circuit prints its moves once under a "×3" header — and that key is
     the one thing a day row and a live ledger row can both be matched on. The
     old `ci-ei` index cannot: `listCircuits` and `circuits` are different
     arrays on a resume, where a main block is two circuits to the day's one. */
  const listCircuits = (sess.listCircuits && sess.listCircuits.length)
    ? sess.listCircuits : circuits;
  const moveKey = (block, name) => block + "|" + name;

  /* While she redoes a move after "◀ Back", the moves she passed keep their
     rows set aside (see rewindTo) — and their marks: the one she went back to
     is the only result that is open again. */
  const passedAside = Object.keys(sess.aside || {})
    .filter(k => Number(k) !== sess.redoStep).map(k => sess.aside[k]);
  const historyRows = (sess.priorRows || []).concat(sess.ledger || [], passedAside);
  /* ONE MARK PER MOVE, ABOUT THE ROUND SHE IS IN — AND NOTHING ELSE.

     This used to grade a move across ALL its rounds: `done` only once every
     round the day asked for was done, and anything less with work in it read
     `partial`. So a main move finished perfectly in round 1 of 3 showed a ½
     under a legend that says "cut short", for the whole of rounds 1 and 2 —
     the app telling a kid she had rushed a move she had just nailed.

     That was a ROUND fact wearing a MOVE's clothes. The round belongs to the
     round title (see roundLine), so the list answers the only question it is
     in a position to answer: how did THIS move go in THIS round. When a new
     round starts every mark clears and fills again, which is what a round is.

     Across-rounds history is a different question for a different screen —
     the end report and the Today list answer it, through shortRoundsFor. */
  const historyByMove = roundHistoryByMove(historyRows);

  /* Which round each block is showing. The one she is in shows the round she
     is in; a block she has already left shows the last round of it she did,
     so a finished warm-up keeps its ticks instead of blanking. */
  const activeBlock = circuit ? circuit.block : null;
  const lastRoundOf = new Map();
  historyRows.forEach(l => {
    if (!l || !l.block) return;
    const r = Number(l.round) || 1;
    if (!lastRoundOf.has(l.block) || r > lastRoundOf.get(l.block)) lastRoundOf.set(l.block, r);
  });
  const shownRound = (c) => (activeBlock && c.block === activeBlock)
    ? (Number(sess.round) || Number(c.roundBase) || 1)
    : (lastRoundOf.has(c.block) ? lastRoundOf.get(c.block) : (Number(c.roundBase) || 1));

  // Where she is standing, named rather than indexed — for the same reason.
  // The move she is on is the ROUND's move (round 16 byRound), so it is named
  // off the runner's current move rather than the station's first-round one.
  const curKey = (sess.running && !sessionDone && circuit && circuit.exercises[sess.ei])
    ? moveKey(circuit.block, (sess.currentEx && sess.currentEx.name) || circuit.exercises[sess.ei].name) : null;

  /* Five states, in the four colours the finish screen and the Grown-up Zone
     already use, so nobody has to learn a second vocabulary. Standing on a move
     outranks its history: she has to be able to find herself first. */
  /* R4 PR 7 contrast: a done / short / skipped number sits on its family's
     wash in the -ink shade, with a 2px ring in the bright colour (white on
     mint and coral was 2.2–2.6:1); the marks ✓ ½ ⏭ ▶ are in the -ink shade.
     The move she is standing on keeps the solid btn-primary pill. */
  const PILL = {
    done:    { bg: "var(--mint-wash)",  ring: "var(--mint)",  ink: "var(--mint-ink)",  icon: "✓", sec: "var(--mint-ink)" },
    partial: { bg: "var(--sun-wash)",   ring: "var(--sun)",   ink: "var(--sun-ink)",   icon: "½", sec: "var(--sun-ink)" },
    skipped: { bg: "var(--coral-wash)", ring: "var(--coral)", ink: "var(--coral-ink)", icon: "⏭", sec: "var(--coral-ink)" },
    current: { bg: "var(--btn-primary-bg,var(--aqua))", ink: "var(--btn-primary-text,#fff)", icon: "▶", sec: "var(--aqua-ink)" },
    pending: { bg: "var(--surface-2)", ink: "var(--ink-soft)", icon: "",  sec: "var(--ink-soft)" }
  };
  const NAME_INK = {
    done: "var(--ink-soft);text-decoration:line-through;",
    partial: "var(--ink-soft);", skipped: "var(--ink-soft);",
    current: "var(--ink);", pending: "var(--ink-soft);"
  };

  let sawHistory = false;
  const sessionExList = [];
  listCircuits.forEach((c, ci) => {
    /* The block title is where a round is named, and the only place. It used to
       print a static "×3" off the plan — a round figure on the list that never
       moved, which is what sent a reader hunting for per-move round state in
       the first place. It carries the live round now. */
    /* DOTS, NOT WORDS. The round is NAMED beside the timer, which is never
       collapsed; this list lives in a rail she can close, so a round that only
       said its name here would vanish with it. The dots are the glance that
       explains why the marks below reset. */
    const hostsRound = c.rounds > 1 && !!roundShort && c.block === "main";
    sessionExList.push({ isHeader: true, name: c.name, color: BLOCK_COLORS[c.block] || "var(--ink-soft)",
      roundDots: hostsRound ? roundDots : [] });
    c.exercises.forEach((station, ei) => {
      /* Each row names the move of the round it shows: a station whose move
         changes per round (round 16 physio) reads "Airplane" in round 2, and its
         mark is that move's. A station with no move this round keeps its
         first-round name and shows no mark. */
      const e = exAtRound(station, shownRound(c)) || station;
      const k = moveKey(c.block, e.name);
      const isCur = !!curKey && k === curKey;
      /* Explore writes no ledger at all — nothing there is recorded, which is
         the whole point of it — so its own in-memory verdicts answer instead. */
      let st, row = null;
      if (explore) {
        st = sess.exStatus[ci + "-" + ei];
      } else {
        const perRound = historyByMove.get(k);
        row = (perRound && perRound.get(shownRound(c))) || null;
        st = roundStatusOf(row) || undefined;
      }
      if (st) sawHistory = true;
      const state = isCur ? "current" : st === "done" ? "done"
        : st === "partial" ? "partial" : st === "skipped" ? "skipped" : "pending";
      const pill = PILL[state];
      /* A ½ OR A ⏭ SAYS WHY, in the sentence the Today review already uses
         for the same row (moveReviewReason) — so the two screens can never
         word one verdict two ways. Only the mark on screen gets a note: the
         move she is standing on shows ▶, not its history, and a ✓ or a move
         not reached needs no explaining. Explore has no rows, so no notes. */
      const statusNote = (state === "partial" || state === "skipped") && row
        ? moveReviewReason(row, st) : "";
      sessionExList.push({
        isEx: true, num: ei + 1, name: e.name, ci, ei, isCur,
        /* Tapping a move is navigation, and navigation is explore's alone: a
           real session's ledger is one row per step, written in order, and a
           row that never arrives is a round she did not finish. */
        jumpAction: explore && sess.running && !sessionDone && !isCur,
        /* Rows sit on the see-through white row slot (the rail is the hero
           now); the move she is on is solid white with the 3px ring in the
           main button's edge colour (R5). */
        cardStyle: "display:flex;align-items:center;gap:9px;padding:7px 9px;border-radius:var(--radius-md);margin:3px 0;box-sizing:border-box;"
          + (isCur ? "background:var(--surface);box-shadow:inset 0 0 0 3px var(--btn-primary-edge,var(--aqua-light));"
            : "background:var(--hero-row-bg,transparent);"),
        numStyle: "width:24px;height:24px;border-radius:50%;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:900;"
          + "background:" + pill.bg + ";color:" + pill.ink + ";" + (pill.ring ? "box-shadow:inset 0 0 0 2px " + pill.ring + ";" : ""),
        nameStyle: "flex:1;min-width:0;font-weight:800;color:" + NAME_INK[state],
        statusIcon: pill.icon,
        statusNote,
        secColor: pill.sec
      });
    });
  });
  /* What the colours mean, said once and only where there is history to read.
     Done and cut-short shared a glyph before this. */
  const exListLegend = (!explore && sawHistory)
    ? "this round — ✓ done · ½ short · ⏭ skipped — you’re picking up at ▶"
    : "";


  const de = state.detailEx || {};
  const day = DAYS[sess.dayKey] || {};

  const moodOpts = MOOD_DEFS.map(m => ({
    ...m,
    /* The one calm answer button, 72px tall; the picked mood carries the
       3px ring in the main button's edge colour (R5). */
    style: "display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;min-width:76px;padding:12px 14px;"
      + kidButton("neutral", { minH: 72, picked: sess.mood === m.key })
  }));
  /* Chips stay pills; the picked one carries the 3px ring in the main
     button's edge colour (2px border + 1px ring, so nothing moves). */
  const rChip = (sel) => "min-height:56px;padding:9px 14px;border-radius:var(--radius-pill);border:2px solid " + (sel ? "var(--btn-primary-edge,var(--aqua))" : "var(--hairline)") + ";background:var(--surface);color:" + (sel ? "var(--ink)" : "var(--ink-soft)") + ";" + (sel ? "box-shadow:0 0 0 1px var(--btn-primary-edge,var(--aqua));" : "") + "font-weight:800;font-size:14px;cursor:pointer;font-family:inherit;";
  const reflectWellOpts = REFLECT_WELL.map(t => ({ label: t, style: rChip(sess.wentWell === t) }));
  const reflectNextOpts = REFLECT_NEXT.map(t => ({ label: t, style: rChip(sess.nextTime === t) }));

  const QZ = sessionQuizOf(sess);
  const quizAnswered = sess.quizPick != null;
  const quizOpts = QZ.opts.map((o, i) => ({
    label: o.t, idx: i,
    // One answer per question: the options go grey and dead after the reveal.
    disabled: quizAnswered,
    prefix: quizAnswered ? (o.ok ? "✓" : (sess.quizPick === i ? "✕" : "")) : String.fromCharCode(65 + i),
    style: "display:flex;align-items:center;gap:10px;width:100%;text-align:left;padding:12px 16px;box-sizing:border-box;"
      + (!quizAnswered ? kidButton("neutral")
        : o.ok ? markedAnswer("mint")
        : sess.quizPick === i ? markedAnswer("coral")
        : kidButton("neutral", { ink: "var(--ink-soft)" }))
      + (quizAnswered ? "cursor:default;" : "")
  }));
  const quizCorrect = quizAnswered && !!(QZ.opts[sess.quizPick] && QZ.opts[sess.quizPick].ok);
  // The XP line quotes what was ACTUALLY banked (main.js prices the answer off
  // the quiz ledger, so a question already learned pays nothing). Promising
  // "+25 XP" for a repeat and then not paying it is how a kid learns to
  // distrust the numbers.
  const quizXp = sess.quizXp || 0;
  const quizXpLine = quizXp ? " +" + quizXp + " XP"
    : sess.quizCapped ? " That’s today’s quiz XP maxed out — this one still counts tomorrow."
    : quizAnswered ? " You already learned this one — no XP, but it’s still true."
    : "";
  const quizFeedback = quizCorrect
    ? "Nailed it!" + quizXpLine + (quizXp ? " ⭐" : "")
    : "Good try! The best answer is highlighted — now you know it." + quizXpLine + (quizXp ? " 💭" : "");

  return {
    isWide: state.isWide, isNarrow: !state.isWide, isTablet: !!state.isTablet, tightColumn: !!state.tightColumn,
    watchOpen: !!state.watchOpen,
    sessionDone, sessionInProgress: !sessionDone,
    stopOverlay: sess.stopOverlay,
    confirmSkip: !!sess.confirmSkip,
    detailOverlay: state.detailOverlay,
    detailName: de.name || "", detailDose: de.byReps ? doseLines(de).full : (de.dose || ""), detailCue: de.cue || "",
    detailWatchFor: de.parentWatch || "", detailFix: de.redFlag || de.fix || "",
    detailTransfer: de.transfer || "",
    // The repo holds 39 "- Timer Image.png" files and zero "- Demo Image.png",
    // so asking for a demo photo guaranteed the placeholder on every move.
    detailPhotoUrl: exercisePhotoUrl(de.name, "Demo"),
    detailPhotoFallbackUrl: exercisePhotoUrl(de.name, "Timer"),
    // Demo first, the timer photo as its stand-in, each as WebP before PNG.
    detailPhotoSources: [...photoSources(exercisePhotoUrl(de.name, "Demo")), ...photoSources(exercisePhotoUrl(de.name, "Timer"))],
    detailVideoUrl: videoSearchUrl(de),
    // Opening instructions PAUSES the run, and closing them asks for an
    // explicit Resume — the countdown is timestamp-based, so it used to keep
    // running (and finish the exercise) while she was reading or on YouTube.
    detailShowResume: sess.running && sess.paused && !explore,

    /* ---- explore: the same screen with nothing counting down --------------
       One flag, read by the screen to drop the controls that only mean
       something when a clock is running: pause, stop, the session time, the
       end-early confirm. */
    explore,
    exploreBanner: explore ? "🧪 EXPLORE — just looking. Tap Next, or tap any move in the list to jump straight to it. Nothing counts down and nothing is recorded." : "",
    showClock: !explore,
    showPause: !explore, showStop: !explore,
    // "◀ Back a move" — only where the engine can honour it (see canGoBack).
    canGoBack: canGoBack(),
    canSkipExercise,
    isFormCheck,
    isTightCheck,
    tightQuestion: (() => { const w = tightAreaWord(sess.tightArea); return w ? "Is your " + w + " still tight?" : "Is anything still tight?"; })(),
    tightMoveName: sess.tightMove || "",
    tightNote: "Still tight = one more round of " + (sess.tightMove || "this move") + ".",
    checkKind: sess.checkKind || "form",
    formCheckTitle: sess.checkKind === "landing" ? "Landing check" : "How did that feel?",
    checkCleanLabel: sess.checkKind === "landing" ? "🧊 Clean & frozen" : "✓ Clean",
    checkWobblyLabel: sess.checkKind === "landing" ? "〰️ A bit wobbly" : "😅 Wobbly",
    checkNote: sess.checkKind === "landing"
      ? "2 wobbly in a row = we drop a round. Quality over quantity."
      : "Answer below — or just move on.",

    sessionDayTitle: day.title || "",
    /* The finish line's first words (F3, 14 Dec 2026): the stretch is not the
       day's training, so its finish says "Morning stretch", not the day title. */
    finishTitle: sess.morning ? "Morning stretch" : (day.title || ""),
    elapsedDisplay: fmtMMSS(sess.elapsed),
    paceNote,
    paceBand: (pace && pace.band) || "",
    paceCounts,
    sessionPlannedDisplay: Math.max(1, Math.round(sess.plannedSecs / 60)) + " min",
    sessionTimePct, roundLine, roundDots, roundShort,
    progressLabel, progressValue: Math.min(doneCount, Math.max(1, totalExCount)), progressMax: Math.max(1, totalExCount),
    sessionExList, exListLegend,

    timerIsTime, timerIsReps, isPrompt, phase,
    timerDisplay: fmtMMSS(sess.timerSecs || 0),
    timerZone, timerZoneType, timerUrgent, timerRing, timerZoneInk: timerRing.ink,
    heroDecorOn: settings.heroDecorOn !== false,
    /* The side is live on TIMED two-sided moves too (engine sets sideLabel to
       "15s first side"), but it only ever reached the small italic dose line —
       the LEFT/RIGHT chips are gated on phase === "reps". The ring label can
       carry it at the same size as the phase word. */
    /* LEFT / RIGHT on every two-sided move, timed or counted (Oct 2026): the
       coach always starts on the left, so the app knows the side it names. */
    timerSideWord: (phase === "work" || phase === "reps") && sess.sideName ? sess.sideName.toUpperCase() : "",
    // The big side word in the ring: "LEFT", "RIGHT LEG" — readable from the mat.
    sideBig: (phase === "work" || phase === "reps") && sess.sideName
      ? sess.sideName.replace(/ side$/, "").toUpperCase() : "",
    railOpen: state.railOpen !== false,
    confirmRestart: !!sess.confirmRestart,
    restartExercises: sess.exDone || 0,
    restartRounds: sess.roundsCompleted || 0,
    timerProgress: sess.timerMax > 0 ? Math.max(0, sess.timerSecs / sess.timerMax) : 1,
    timerIsPaused: sess.paused, timerNotPaused: !sess.paused,
    // Paused BY the app, because the page went away — see PAUSE_HIDDEN in
    // js/engine.js. Worth its own line on the screen: the clock is not where
    // she left it, and she is owed the reason.
    pausedByBackground: pausedByBackground(),
    isResting, notResting: !isResting && !isPrompt, isBigRest,
    // Only offer the instructions when there is actually a move to describe.
    // During the lead-in there is no current exercise, so the old ⓘ button
    // rendered there and did nothing at all when tapped.
    canOpenDetail: !!sess.currentEx && !isResting && (!isPrompt || isFormCheck || isTightCheck),
    stageTitle, blockBadgeVariant, blockLabel, roundLabelText,
    curExName: ex.name || "", curExDose, curExDoseSub,
    /* Round 16: the station's head word (Front, Side, Twist…) small above the
       proper name, and the reminder clock beside a counted-rep station — it
       sounds once at zero and never ends the move; she taps Done. */
    /* A physio stretch says so on the timer (P2, 15 Dec 2026), in the slot a
       station's name uses — these moves have no station. */
    stationLabel: (phase === "work" || phase === "reps" || phase === "getready")
      ? (ex.stationLabel || (ex.physio ? "🩺 Physio stretch" : "")) : "",
    /* R1 A (15 Dec 2026): the count is over; the move waits for her Done. */
    awaitDone: phase === "reps" && !!sess.awaitDone,
    awaitDoneLine: phase === "reps" && sess.awaitDone ? "Finished? Tap Done" : "",
    remindLine: phase === "reps" && Number.isFinite(sess.remindLeft) && sess.remindMax > 0
      ? (sess.remindLeft > 0 ? "⏱ " + fmtMMSS(sess.remindLeft) + " left on the station" : "⏱ Time — finish the rep, then tap Done")
      : "",
    curExCue: isResting ? sess.restCue : (ex.cue || ""),
    curExWatchFor: ex.parentWatch || "", curExFix: ex.redFlag || "",
    curExTransfer: ex.transfer || "",
    curExPhotoUrl: exercisePhotoUrl(ex.name || "rest", "Timer"),
    curExPhotoSources: photoSources(exercisePhotoUrl(ex.name || "rest", "Timer")),
    exActualDisplay: fmtMMSS(curActual),
    overNudge: !!(exOver && timerIsReps),
    upNextName: sess.upNextName, upNextDose: sess.upNextDose,

    /* ---- live coach state -------------------------------------------------
       SET 1 OF 2 · FIRST SIDE · REP 5 OF 8 · NEXT: SWITCH SIDES. The engine has
       always tracked every one of these; nothing ever showed them, so a session
       run with the voice off (or on a device with no installed voice) gave her
       no way to know which set or which side she was on. */
    coachSetLine: sess.totalSets > 1 ? `SET ${sess.currentSet} OF ${sess.totalSets}` : "",
    coachSideLine: sess.totalSides > 1
      /* LEFT / RIGHT (Oct 2026, replacing FIRST / SECOND): the coach now
         always starts on the left and says so, so the side named on screen is
         the side she is on. */
      ? (sess.sideName ? sess.sideName.toUpperCase() : (sess.currentSide === 1 ? "LEFT SIDE" : "RIGHT SIDE")) : "",
    coachDirectionLine: sess.totalDirections > 1
      ? `DIRECTION ${sess.currentDirection} OF ${sess.totalDirections}` : "",
    coachRepLine: sess.repsInSegment > 0 ? `REP ${sess.repInSegment} OF ${sess.repsInSegment}` : "",
    coachNextLine: coachNext(sess),
    showCoachState: phase === "reps" && sess.totalSegments > 0,
    coachSegmentLine: sess.totalSegments > 1
      ? `${sess.currentSegment} of ${sess.totalSegments}` : "",
    cheerMsg: CHEERS[(sess.roundsCompleted || 0) % CHEERS.length],
    // Its own phase, not something rendered over a rest clock that is already
    // running down. Naming the move matters: two or three are watched per run
    // and she has to know which one she is answering for.
    showCleanCheck: phase === "formcheck" && !!sess.pendingCleanCheck,
    cleanCheckMove: sess.cleanCheckMove || "",
    cleanCheckQuestion: sess.checkKind === "landing"
      ? (sess.cleanCheckMove ? sess.cleanCheckMove + " — " : "") + "how did those landings freeze?"
      : sess.cleanCheckMove
        ? "Were your " + sess.cleanCheckMove + " reps clean?"
        : "Were your reps clean?",
    wobblyBanner: !!sess.lastWobbly && !isResting && !isPrompt,
    /* THE BUTTON SAYS WHAT THE TAP WILL DO. While the coach is announcing a
       move, a tap means "I know this one, go" and starts the clock — it does
       not end the move. The button said "✓ Done — Next" throughout, so the
       first tap looked like it had been ignored and the second one, landing on
       a move that had only just started, looked like it had skipped something.
       Same button, same action, honest label. */
    // The first half of a rest can't be skipped (D14) — the button says so.
    doneLocked: isResting && !explore && restLockedSecs() > 0,
    doneLabel: explore ? "Next move ▶"
      : isResting ? (restLockedSecs() === Infinity ? "Resting…" : restLockedSecs() > 0 ? "Resting… " + restLockedSecs() : "⏭ I'm ready")
      : isFormCheck ? "Move on →"
      // On the rep question, Done means "the coach's count is fine" — the
      // card's own buttons are the answers, and the label must not read as
      // a fourth one that means "all of them".
      : isRepCheck ? "Keep coach's count →"
      : isTightCheck ? "Move on →"
      : sess.announceResolver ? "▶ Go"
      // During a move's lead-in a tap starts the move — it does not end it.
      : sess.leadIn ? "▶ Go"
      // P-B: in the calf's pause before the other leg, a tap starts that leg.
      : sess.phase === "sideswitch" && sess.currentEx && sess.currentEx.sideRest ? "▶ Go"
      : "✓ Done — Next",

    // prompts
    intentWords: INTENT_WORDS, microQ: MICRO_LOOP.q, microOpts: MICRO_LOOP.opts,
    microAnswered: !!sess.microLoop, microCorrectAnswer: MICRO_LOOP.a,
    microPicked: sess.microLoop ? sess.microLoop.answer : null,
    breathText: BREATH_REHEARSAL,
    /* The rep question. Three answers and the rule in one line — a kid who
       finished before the coach did is being asked, not told off. */
    isRepCheck,
    /* NAME BOTH NUMBERS. This asked "Did you get all 32?" for a move whose ring
       had only ever said "8/dir" — a total she had never been shown, arriving
       at the one moment it decides what gets recorded. */
    repCheckQuestion: "You counted " + (sess.repsCounted || 0) + " of " + (sess.repsTarget || 0) + ". Did you finish the rest?",
    repCheckRule: "All " + (sess.repsTarget || 0) + " counts the move.",
    repCheckOpts: [
      /* Three answers in the one calm answer-button style (R5): none of them
         is the "right" one, so none of them gets a colour of its own. */
      { arg: "all",    label: "All of them" },
      { arg: "almost", label: "Almost" },
      { arg: "some",   label: "Some" }
    ],

    // complete screen
    endedEarly: sess.endedEarly, painFlag: sess.painFlag,
    /* Six mutually exclusive states, each with its own words. The screen may
       switch on THIS and on nothing else — `endedEarly === false` is not proof
       that anything was finished. */
    completionState,
    // What the finish screen actually switches on — the state, split where a
    // single state hides an answer she is owed.
    completionKey,
    // Set only where the screen should say something the static row cannot —
    // the percentage, the skipped moves, and today's second chance.
    completionNote,
    donePercent, skippedCount, skippedNames,
    finishedAResume,
    streakEarned, streakFrozen, streakShortBy,
    isComplete:   completionState === "complete",
    isPartial:    completionState === "partial",
    isRecovery:   completionState === "recovery",
    isSafetyStop: completionState === "safety-stop",
    noWorkDone:   completionState === "none",
    saveFailed: completionState === "save-failed",
    sessionMantra: day.mantra || "",
    sessionMinutes: Math.round(sess.elapsed / 60),
    /* THE LEDGER'S COUNT, not the engine's. This line used to read
       `sess.roundsCompleted` — the raw counter, incremented at the bottom of the
       round loop after the round rest — so a session interrupted during a
       breather printed "0 of 3 main rounds" under thirty-four minutes of work.
       It is the outcome authority's number now, the same one the XP is priced
       on and the parent report will show tomorrow. */
    roundsCompleted: dayRoundsDone,
    // "N of M main rounds", not a count of every block plus every round added
    // into one number and labelled "rounds". A care session trains no rounds at
    // all, so it says nothing rather than "0 of 0".
    showRoundsLine: completionState !== "recovery" && completionState !== "stretch" && !explore,
    // A care pass has no rounds; it says how much of the menu she did instead.
    careMovesLine: completionState === "recovery" && careAsk > 0
      ? careMovesDone + " of " + careAsk + " moves"
      : completionState === "stretch"
      ? new Set((sess.ledger || []).filter(l => l && l.status !== "skipped").map(l => l.name)).size
        + " of " + new Set((sess.ledger || []).map(l => l && l.name)).size + " stretches" : "",
    /* "All together" (round 16): after the stretch, "Keep going" opens the
       training that is left — the Body Check first when today has none. */
    chainNext: !!state.chain && !!sess.morning && sessionDone && completionState !== "save-failed"
      && completionState !== "safety-stop",
    careComplete,
    roundsLine: `${dayRoundsDone} of ${dayRoundsAsked} main round${dayRoundsAsked === 1 ? "" : "s"}`,
    /* And WHY a round did not count, in her own words, one line each. A bare
       zero next to a session she remembers finishing is the thing that sent a
       grown-up digging through an exported ledger — the app knew which move fell
       short the whole time and simply never said. */
    roundShortNotes,
    xpEarned: sess.xpEarned, leveledUp: sess.leveledUp,
    xpLine,
    // The per-move review, and whether she has opened it.
    notFull, notFullCount: notFull.length,
    // "See every move ▾" — the fold that holds the list and the exact counts
    // (state.moveReviewOpen in core/main.js; closed until she opens it).
    moveReviewOpen: !!state.moveReviewOpen,
    /* Only a day she FINISHED can say every move was done in full. A pain stop
       or an early stop leaves no short row (moves never reached are not
       short), so the empty list alone used to claim a full day (R4 PR 6). */
    allInFull: useRec && !!dayRec.plan && completionState === "complete" && notFull.length === 0,
    redoDayKey: sess.dayKey || "",
    /* MOOD, REFLECTION AND THE QUIZ ONLY EXIST IF THERE IS A RECORD TO PUT
       THEM ON.

       All three write through patchSession, which finds the row by its key —
       and when the save failed there IS no row. So the controls rendered, took
       her taps, acknowledged them on screen, and dropped every one: the quiz
       could not pay its XP either. Asking a kid how it felt and then losing the
       answer is worse than not asking, and it happens exactly when she is
       already being told something went wrong.

       A failed save shows what to do about it instead — see the recovery block
       on the finish screen. */
    showCompletionExtras: sessionDone && completionState !== "save-failed" && !explore,
    moodOpts, moodAck: sess.mood ? MOOD_ACK[sess.mood] : "",
    showReflection: sessionDone && completionState !== "save-failed" && !!sess.mood,
    reflectWellOpts, reflectNextOpts,
    quizQuestion: QZ.q, quizOpts, quizAnswered, quizWhy: QZ.why,
    /* The card's subtitle follows the question. "How does today's work help you
       swim?" is right for a move, and wrong over "Why do the same moves keep
       coming back every week?" */
    quizIntro: QZ.topic === "principle" ? QUIZ_INTRO_PRINCIPLE[QZ.kind] || COPY.sessionQuizIntro
                                        : COPY.sessionQuizIntro,
    quizFeedback,
    quizFeedbackColor: quizCorrect ? "var(--mint-ink)" : "var(--coral)",
    stepAsk: stepAskView(state, explore, completionState),
    clockAsk: clockAskView(explore, completionState),
    reportSend: reportSendView(state, explore),
    /* Plan vs real for the sitting just saved (R4, 13 Dec 2026). */
    sittingSummary: !explore && !sess.explore && !sess.practice && sess.savedEntry && completionState !== "save-failed"
      ? sittingSummary(sess.savedEntry) : null
  };
}

/* "📬 SEND THIS WEEK'S REPORT TO A GROWN-UP" on Sunday's recovery finish
   screen (round 16 PR 2, D1). Only after a saved Sunday recovery — never a
   look-around, a training day or a failed save. The button opens "My week"
   (R2, 13 Dec 2026); once she has sent this week's report it is gone, and
   right after her send it reads "Sent". */
function reportSendView(state, explore) {
  if (explore || sess.explore || sess.practice || !sess.spa || !sess.savedEntry) return null;
  const week = reportWeek(todayISODate()).from;
  if (!reportSentFor(week)) return { sent: false };
  return state && state.reportMailOpened === week ? { sent: true } : null;
}

/* "WHICH MOVES ARE YOU READY TO STEP UP?" (round 16).

   She asks; a grown-up decides. The window lists the movements she did today
   (a warm-up or main-set station not skipped) that have a higher step. A
   movement she already asked for shows as asked. Nothing here changes a step:
   "Send to a grown-up" only stores the ask (askStepUp), and the Grown-up Zone's
   Station steps card answers it behind the PIN. Not after the stretch, a care
   pass, a look-around or a failed save. */
function stepAskView(state, explore, completionState) {
  if (explore || sess.morning || sess.spa || sess.recovery || sess.mode === "recovery") return null;
  // Not after a pain stop: that finish is about telling a grown-up, not stepping up.
  if (!sess.savedEntry || completionState === "save-failed" || completionState === "none"
    || completionState === "safety-stop" || sess.savedEntry.safetyStop) return null;
  const store = loadStationSteps();
  const seen = new Set();
  const picked = new Set((state.stepAsk && state.stepAsk.picked) || []);
  const moves = [];
  (sess.ledger || []).forEach(r => {
    const key = r && r.station;
    if (!key || seen.has(key) || r.status === "skipped" || !STEPS[key]) return;
    seen.add(key);
    const at = Math.max(1, Math.min(STEP_MAX, Number(store.levels[key]) || 1));
    if (at >= STEP_MAX) return;
    const lvl = STEPS[key].levels[at - 1] || {};
    moves.push({ key, label: STEPS[key].label, name: lvl.name || STEPS[key].label,
      step: at, asked: !!store.asks[key], picked: picked.has(key) });
  });
  if (!moves.length) return null;
  const sent = !!(state.stepAsk && state.stepAsk.sent);
  return { moves, sent, anyPicked: moves.some(m => m.picked && !m.asked) };
}

/* "WAS THE CLOCK RIGHT?" (9 Dec 2026). The moving steps with a rep target she
   did today (not skipped), at most one per station. Her answer tunes only the
   clock of that step for next time (tunedWork in core/plan.js); the reps never
   change. One answer per day: a second tap replaces the first. Same finishes
   as the step-up ask. */
const CLOCK_OPTS = [
  { vote: "short", icon: "⏱️", label: "Ran out of time" },
  { vote: "right", icon: "👍", label: "Just right" },
  { vote: "early", icon: "⏸️", label: "Finished early, waited" }
];
function clockAskView(explore, completionState) {
  if (explore || sess.morning || sess.spa || sess.recovery || sess.mode === "recovery") return null;
  if (!sess.savedEntry || completionState === "save-failed" || completionState === "none"
    || completionState === "safety-stop" || sess.savedEntry.safetyStop) return null;
  const done = new Set();
  (sess.ledger || []).forEach(r => { if (r && r.station && r.status !== "skipped") done.add(r.station + "|" + (r.step || 1)); });
  const clocks = loadStationSteps().clocks || {};
  const today = todayISODate();
  const seen = new Set(), moves = [];
  (sess.circuits || []).forEach(c => (c.exercises || []).forEach(e => {
    if (!e || !e.tune || !e.station || seen.has(e.station)) return;
    const k = e.station + "|" + (e.step || 1);
    if (!done.has(k)) return;
    seen.add(e.station);
    const rec = clocks[k];
    const mine = rec && rec.start === e.tune.start && Array.isArray(rec.votes)
      ? (rec.votes.find(v => v && v.day === today) || {}).vote : null;
    moves.push({ key: e.station, step: e.step || 1, label: e.stationLabel || e.station, name: e.name, dose: e.dose,
      opts: CLOCK_OPTS.map(o => ({ ...o, arg: e.station + "|" + (e.step || 1) + "|" + o.vote, picked: mine === o.vote,
        style: kidButton("neutral", { minH: 48, px: 13, picked: mine === o.vote }) + "padding:6px 10px;flex:1 1 0;min-width:90px;" })) });
  }));
  return moves.length ? { moves } : null;
}

/* Keep the move she is ON in the middle of the exercise list.

   renderSession() replaces the whole screen on every phase change, so the
   list came back scrolled to the top every time and the current move walked
   off the bottom as the session ran. The journey map solved this already
   (journeyPathScrollIntoView in vm/today.js); this is the same three lines
   WITHOUT its run-once latch, because here it has to happen again at every
   phase. Assigning scrollTop is instant, so there is no motion to reduce. */
export function sessionListScrollIntoView(rootEl) {
  const el = rootEl && rootEl.querySelector("[data-ex-list]");
  if (!el) return;
  const put = () => {
    const cur = el.querySelector("[data-ex-cur]");
    if (cur) el.scrollTop = Math.max(0, cur.offsetTop - el.clientHeight / 2 + cur.offsetHeight / 2);
  };
  if (typeof requestAnimationFrame === "function") requestAnimationFrame(put); else put();
}
