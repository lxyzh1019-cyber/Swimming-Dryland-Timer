/* ============================================================
   Action-layer tests — run with `npm test` (Node ≥ 18, no deps).

   These live in their own process because importing js/main.js runs boot()
   (first render, cloud restore), whose side effects do not compose with the
   fake-clock session tests in smoke.mjs.

   They exist because two of the app's shipped defects lived HERE and nowhere
   else: an action that closed the instructions card and silently restarted the
   workout clock, and one that closed Try-It without disarming it. Neither is
   visible from the engine, and neither can be proved by looking at markup.
   ============================================================ */

globalThis.localStorage = (() => { const m = new Map(); return {
  getItem: k => (m.has(k) ? m.get(k) : null),
  setItem: (k, v) => m.set(k, String(v)),
  removeItem: k => m.delete(k), clear: () => m.clear(), _keys: () => m.keys() }; })();
globalThis.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
globalThis.window = {
  SpeechSynthesisUtterance: globalThis.SpeechSynthesisUtterance,
  speechSynthesis: { getVoices: () => [], cancel() {}, speaking: false, pending: false,
    set onvoiceschanged(f) {}, speak(u) { if (u && u.onstart) u.onstart(); if (u && u.onend) u.onend(); } },
  AudioContext: function () { this.state = "running"; this.currentTime = 0;
    this.createOscillator = () => ({ type: "", frequency: { value: 0 }, connect() {}, start() {}, stop() {} });
    this.createGain = () => ({ gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} });
    this.destination = {}; this.resume = () => {}; },
  innerWidth: 1200, innerHeight: 800, addEventListener() {},
  fetch: () => Promise.reject(new Error("no net"))
};
const fakeEl = () => ({
  innerHTML: "", scrollIntoView() {}, addEventListener() {}, removeEventListener() {},
  contains: () => true, closest: () => null, insertAdjacentHTML() {},
  querySelector: () => null, querySelectorAll: () => [],
  getBoundingClientRect: () => ({ top: 0, left: 0, width: 0, height: 0 }),
  style: {}, classList: { add() {}, remove() {}, toggle() {} }, dataset: {}, value: ""
});
/* ---- a DOM stub real enough to DRIVE THE LISTENERS -----------------------
   The old stub returned a NEW element from every getElementById and made
   addEventListener a no-op, so js/main.js's click / input / change listeners
   were never executed by any test — every test called main.actions.x() and the
   path a real tap takes was unproven. This one keeps a single `root`, records
   what is registered on it, and can fire a synthetic event at it. */
const listeners = {};
function makeRoot() {
  const el = fakeEl();
  el.addEventListener = (type, fn) => { (listeners[type] = listeners[type] || []).push(fn); };
  el.contains = () => true;
  return el;
}
const testRoot = makeRoot();
/* Fire a real event at the real listener. `target` is what e.target will be —
   normally a stub element carrying the dataset / value the handler reads. */
globalThis.fireEvent = (type, target) => {
  let defaultPrevented = false;
  const ev = { type, target, preventDefault: () => { defaultPrevented = true; } };
  (listeners[type] || []).forEach(fn => fn(ev));
  return defaultPrevented;
};
/* An element as the delegated click listener expects to find it. */
globalThis.clickTarget = (action, arg) => {
  const el = fakeEl();
  el.dataset = { action, ...(arg === undefined ? {} : { arg }) };
  el.closest = sel => (sel === "[data-action]" ? el : null);
  el.tagName = "BUTTON";
  el.getAttribute = () => null;
  return el;
};
/* An input as the input / change listeners expect to find it. */
globalThis.inputTarget = (name, value, files) => {
  const el = fakeEl();
  el.matches = sel => sel === `[data-input="${name}"]`;
  el.value = value == null ? "" : value;
  if (files) el.files = files;
  return el;
};

/* WebAuthn. `passkeyStub.mode` decides what the platform does:
     "ok"     — the ceremony succeeds
     "cancel" — the grown-up dismisses the prompt (a rejected promise)
     "none"   — no platform authenticator at all */
globalThis.passkeyStub = { mode: "ok", id: "test-credential-id", creates: 0, gets: 0 };
const credId = () => new Uint8Array([...globalThis.passkeyStub.id].map(c => c.charCodeAt(0)));
const navStub = {
  credentials: {
    create: async () => {
      globalThis.passkeyStub.creates++;
      if (globalThis.passkeyStub.mode === "cancel") throw new Error("NotAllowedError");
      return { rawId: credId(), id: globalThis.passkeyStub.id };
    },
    get: async () => {
      globalThis.passkeyStub.gets++;
      if (globalThis.passkeyStub.mode === "cancel") throw new Error("NotAllowedError");
      return { rawId: credId(), id: globalThis.passkeyStub.id };
    }
  }
};
// Node 22 defines globalThis.navigator as a getter, so it has to be replaced.
Object.defineProperty(globalThis, "navigator", { value: navStub, configurable: true, writable: true });
globalThis.window.PublicKeyCredential = function PublicKeyCredential() {};
globalThis.PublicKeyCredential = globalThis.window.PublicKeyCredential;
/* passkeySupported() reads window.*, so unsupported means removing it. */
globalThis.setPasskeySupport = on => {
  if (on) globalThis.window.PublicKeyCredential = globalThis.PublicKeyCredential;
  else delete globalThis.window.PublicKeyCredential;
};
globalThis.btoa = globalThis.btoa || (s => Buffer.from(s, "binary").toString("base64"));
globalThis.atob = globalThis.atob || (s => Buffer.from(s, "base64").toString("binary"));

globalThis.document = {
  getElementById: () => testRoot, createElement: () => fakeEl(),
  addEventListener() {}, removeEventListener() {},
  querySelector: () => null, querySelectorAll: () => [],
  body: fakeEl(), documentElement: fakeEl()
};

const base = new URL("../", import.meta.url).href;
const store  = await import(base + "store.js");
const engine = await import(base + "engine.js");
const gate    = await import(base + "gate.js");
const sport   = await import(base + "sport.js");
const passkey = await import(base + "passkey.js");
const main   = await import(base + "main.js");
const rvm    = await import(base + "vm/readiness.js");
const data   = await import(base + "data.js");
// Only today's card trains (D13, Oct 2026): a GO is for today.
const util   = await import(base + "util.js");
const TODAY  = util.edmontonDayKey();
const tvm    = await import(base + "vm/today.js");
const svm    = await import(base + "vm/session.js");
const sscreen= await import(base + "screens/session.js");
const layout = await import(base + "layout.js");

let passed = 0;
const ok = (cond, msg) => { if (!cond) throw new Error("FAIL: " + msg); passed++; };

/* Become the grown-up by walking the REAL flow: the device passkey confirms an
   adult, which earns the right to choose a PIN, which unlocks. There is no
   arithmetic question any more — that is the point of this round. */
const TEST_PIN = "4821";
async function unlockGrownup() {
  gate.lockGate();
  globalThis.passkeyStub.mode = "ok";
  setPasskeySupport(true);
  await enrollPasskeyForTest();
  if (!await passkey.verifyPasskey()) throw new Error("FAIL: test passkey did not verify");
  gate.allowPinChoice();
  if (!gate.choosePin(TEST_PIN)) throw new Error("FAIL: could not set the grown-up PIN");
  resetGateState();
}
async function enrollPasskeyForTest() {
  if (!passkey.hasPasskey() && !await passkey.enrollPasskey("test")) {
    throw new Error("FAIL: test passkey did not enrol");
  }
}
function resetGateState() {
  main.state.gateAsk = null; main.state.gateError = "";
  main.state.pendingAction = null; main.state.gatePayload = null;
  main.state.gateWantsNewPin = false; main.state.gateBusy = false;
}

/* ---- A. looking at the moves is a button, not a mode -------------------- */
localStorage.clear(); store.migrate();
await unlockGrownup();
gate.lockGate(); resetGateState();

/* Straight into explore, with no grown-up and nothing to arm first. Reading an
   instruction was never something a child should need an adult to unlock. */
main.actions.goExplore("monday");
ok(main.state.gateAsk === null, "a child can look at the moves on her own");
ok(main.state.inSession === true && engine.sess.explore === true, "explore opens the workout screen for the day she asked for");
ok(main.state.readiness === null, "with no Body Check in the way");
ok(engine.sess.running === true && engine.sess.dayKey === "monday", "and the engine is walking that day's moves");

main.actions.goBack();
ok(main.state.gateAsk === null, "Back is hers too");
await new Promise(r => setTimeout(r, 0));

/* ---- AND THE LIST IS THE NAVIGATION -------------------------------------
   Looking at one move used to mean tapping through every move in front of it.
   The row is a button now, and the status pill she is already reading is the
   tap target. */
const exploreSteps = engine.sess.steps || [];
const jumpTarget = exploreSteps[exploreSteps.length - 1];
ok(jumpTarget && exploreSteps.length > 1, "explore walks the whole day as a step list");
main.dispatch("goToMove", jumpTarget.ci + "|" + jumpTarget.ei);
await new Promise(r => setTimeout(r, 0));
ok(main.state.gateAsk === null, "tapping a move needs no grown-up");
ok(engine.sess.ci === jumpTarget.ci && engine.sess.ei === jumpTarget.ei,
   "and lands on the move she tapped, however far down the list it was");
ok(store.loadSessions().length === 0 && store.loadDayProgress("monday") === null,
   "jumping around records nothing, because explore records nothing");

main.actions.exitExplore();
ok(main.state.inSession === false && engine.sess.running === false, "Done looking closes it");
ok(main.state.selectedDay === "monday", "and leaves her on the day she was looking at");

/* ...and closing it leaves nothing behind. The old arm flag survived the close,
   so every later GO reopened Try-It and she could not reach a real session
   without finding the toggle again. */
main.actions.goSession(TODAY);
ok(main.state.readiness !== null, "the next GO opens Body Check");
ok(main.state.inSession === false, "not explore again");
ok(store.loadSessions().length === 0, "and looking at the moves wrote no session record at all");
ok(main.actionNames().includes("togglePractice") === false, "there is no mode left to toggle");
/* The jump is EXPLORE'S ALONE. A real session's ledger is one row per step in
   order, and a row that never arrives is a round she did not finish, so this
   has to be a no-op anywhere else — including with no session at all. */
main.state.readiness = null; main.state.inSession = false;
engine.exitSession();
main.dispatch("goToMove", "0|0");
ok(engine.sess.running === false, "tapping a move outside explore starts nothing");
ok(main.actionNames().includes("goSessionRedo"), "and \"+ Add them back\" is a real action");
main.actions.goSessionRedo(TODAY);
ok(main.state.gateAsk === null && main.state.readiness !== null,
   "which a child can take on her own, through the same Body Check as GO");
ok(main.state.redoPartials === true, "carrying her ask for the moves she cut short");
main.actions.goSession(TODAY);
ok(main.state.redoPartials === false, "and a plain GO clears it again");
main.state.readiness = null;

/* A DAY WITH NOTHING LEFT NEVER OPENS A DEAD SCREEN. A Red day fully trained
   used to be offered "Finish remaining moves" for blocks Red never asked for;
   the engine then assembled nothing and went quiet, and the app sat on a
   session screen with a clock at zero and buttons wired to nothing. */
main.state.readiness = null;
localStorage.clear(); store.migrate();
store.saveDayProgress("monday", { done: ["warmup", "main", sport.SKILL_BLOCK], mainRoundsCompleted: 1,
                                  lockedLight: "red", light: "red", moves: {}, bankedCredit: 12 });
const doneCard = tvm.buildTodayVM({ selectedDay: "monday", expanded: {}, isWide: true }).dayView;
ok(doneCard.ctaAction !== "goSession" || !/Finish remaining/.test(doneCard.ctaLabel),
   "the Today card does not offer to finish moves the light never asked for");
main.actions.goSession("monday");   // its fresh day progress lets it through the No-Debt guard
["q_sleep", "q_light", "q_ready", "q_pain"].forEach(q => main.actions.rAnswer(q + "|yes"));
main.actions.rResultCta("continue");
ok(main.state.inSession === false, "a GO with nothing to run steps back out instead of showing a dead session screen");
ok(engine.sess.running === false, "with no runner pretending otherwise");
ok(/nothing left|already done/i.test(main.state.startNote), "and says why");
localStorage.clear(); store.migrate();

/* Mini is gone as a thing that can be started, so there is no second door into
   a session that skips the arming rules — or into a shortened workout at all. */
ok(main.actionNames().includes("startMini") === false, "there is no startMini action left");
main.state.readiness = null;
main.actions.startMini("monday");
ok(main.state.readiness === null && main.state.inSession === false,
   "and dispatching the retired name does nothing at all");

/* ---- B2. THE BODY MAP IS NEVER A DEAD END -------------------------------
   "Rest 1-2 min, then re-check" and "✨ Feels fine now — remove mark" both
   clear the marks, and the result card — the only Continue on that step — is
   drawn from a severity. Clearing them left a child on a screen she could only
   leave by re-reporting a sore spot she had just said was fine. */
localStorage.clear(); store.migrate();
main.state.readiness = null;
main.actions.goSession(TODAY);
["q_sleep", "q_light", "q_ready"].forEach(q => main.actions.rAnswer(q + "|yes"));
main.actions.rAnswer("q_pain|no");
ok(main.state.readiness && main.state.readiness.step === "bodyArea", "a sore answer opens the body map");
main.actions.rPickZone("3");
main.actions.rSetZoneSev("3|2");
ok(main.state.readiness.severity === 2, "a tired shoulder is marked");
{
  const withMark = rvm.buildReadinessVM(main.state.readiness, true);
  ok(withMark.showInlineBodyResult === true, "and the result card offers Continue");
}
main.actions.rRetryCheck();
ok(main.state.readiness.severity === null, "'rest, then re-check' clears the marks");
{
  const cleared = rvm.buildReadinessVM(main.state.readiness, true);
  ok(cleared.showInlineBodyResult === false, "which takes the result card away, as it always did");
  ok(cleared.noZonesYet === true && !!cleared.noMarksCtaLabel,
     "so the empty map offers its own way on: " + JSON.stringify(cleared.noMarksCtaLabel + " — go with " + cleared.noMarksLight));
}
main.actions.rResultCta("continue");
ok(main.state.readiness === null, "and taking it leaves the check");
ok(store.loadReadiness() && store.loadReadiness().severity === null,
   "the check that is saved says nothing was sore");
ok(store.loadReadiness().light === "green",
   "and the day is the one her ANSWERS earned, not a light invented by the empty map: " + store.loadReadiness().light);
engine.exitSession();
main.state.inSession = false; main.state.pendingSession = null;
localStorage.clear(); store.migrate();

/* ---- C. closing the instructions is not resuming the workout ----------- */
localStorage.clear(); store.migrate();
engine.exitSession();
/* These actions read and write exactly these two flags; a live timed session is
   not needed to prove which of them restarts the clock. */
engine.sess.running = true; engine.sess.paused = false;

main.actions.openDetail({ name: "Superman" });
ok(engine.sess.paused === true, "opening the instructions pauses the run");
ok(main.state.detailOverlay === true, "and opens the card");

main.actions.closeDetail();
ok(engine.sess.paused === true,
   "✕ and the backdrop close the card and LEAVE IT PAUSED");
ok(main.state.detailOverlay === false, "the card is closed");
ok(main.state.detailEx === null, "and forgotten");

main.actions.openDetail({ name: "Superman" });
main.actions.resumeFromDetail();
ok(engine.sess.paused === false, "only the explicit Resume button restarts the clock");

/* ---- C2. THE HOLD A CLOSED OVERLAY LEAVES BEHIND IS STILL RELEASABLE ------
   The ✕ deliberately leaves the clock stopped, and the button that released
   the instructions hold went away with the card. The workout screen's own
   Resume named only "user" and the backgrounding hold, so from the first ✕
   onward it did nothing at all: every later tap of Resume was ignored, Done
   walked on to the next phase with the clock still stopped, and the only way
   out of the session was to end it. */
engine.sess.running = true; engine.sess.paused = false; engine.sess.pauseReasons = [];
main.actions.openDetail({ name: "Superman" });
main.actions.closeDetail();
ok(engine.sess.paused === true, "after the ✕ the clock is still stopped");
main.actions.pauseTimer();
ok(engine.sess.paused === false,
   "and the workout screen's Resume starts it again — this is the dead end the owner hit");
ok((engine.sess.pauseReasons || []).length === 0, "with no hold left stranded behind it");

/* The video hold has no overlay in front of her AT ALL — the link opens
   another tab — so it could stand the session's whole remaining length. */
engine.sess.running = true; engine.sess.paused = false; engine.sess.pauseReasons = [];
main.actions.watchVideo();
ok(engine.sess.paused === true, "opening the demo video stops the clock before she leaves");
main.actions.pauseTimer();
ok(engine.sess.paused === false, "and the Resume she comes back to releases that hold too");

/* What must NOT change: a pause she took herself outlives the card. */
engine.sess.running = true; engine.sess.paused = false; engine.sess.pauseReasons = [];
main.actions.pauseTimer();
main.actions.openDetail({ name: "Superman" });
main.actions.resumeFromDetail();
ok(engine.sess.paused === true,
   "reading a move and closing it does not restart a clock she deliberately stopped");
main.actions.pauseTimer();
ok(engine.sess.paused === false, "her own Resume does");
engine.exitSession();
ok(main.state.detailOverlay === false, "and it closes the card too");

/* THE VIDEO LINK IS A LEAVING-THE-APP LINK.

   The exercise video opens a YouTube search in another tab — kept as it is by
   owner decision — and the whole time she is over there the workout's clock is
   a wall-clock deadline that does not care where she went. Opening it takes its
   own pause, and coming back needs the explicit Resume, exactly like the
   instructions card. */
engine.sess.running = true; engine.sess.paused = false; engine.sess.pauseReasons = [];
engine.pauseSession("video");
ok(engine.sess.paused === true, "opening the exercise video pauses the workout before she leaves");
ok((engine.sess.pauseReasons || []).includes("video"),
   "under its own reason, so returning to the tab cannot silently restart the clock");
engine.resumeSession("user");
ok(engine.sess.paused === true, "and a stray user-resume does not release the hold the video took");
main.actions.resumeFromDetail();
ok(engine.sess.paused === false, "only the explicit Resume does");

/* THE BACKGROUNDING HOLD IS RELEASED BY THE BUTTON SHE COMES BACK TO.

   The app pauses itself when the iPad is locked (see PAUSE_HIDDEN in
   js/engine.js). If the workout screen's own Resume did not release that hold,
   the workout could not be restarted from the workout screen at all — and there
   is no second control a ten-year-old could be expected to find. */
engine.sess.running = true; engine.sess.paused = false; engine.sess.pauseReasons = [];
engine.pauseSession(engine.PAUSE_HIDDEN);
ok(engine.sess.paused === true, "the app pauses itself when the page goes away");
main.actions.pauseTimer();
ok(engine.sess.paused === false,
   "and the workout screen's Resume gets her out of it — it used to be held by a reason no button named");

/* Reading the instructions must not be able to un-pause a session she paused
   herself before opening them. */
engine.sess.paused = true;
main.actions.openDetail({ name: "Superman" });
main.actions.closeDetail();
ok(engine.sess.paused === true, "a session already paused stays paused through a read");

/* ============================================================
   A CHILD CANNOT SELF-AUTHORIZE ANYTHING

   These drive the ACTIONS and the real DOM LISTENERS. That is the only thing
   that proves anything: an action is reachable whether or not a button for it
   was rendered, so asserting that a control is hidden proves nothing — and
   asserting that requireGrownup("unknown") returns false proves nothing either,
   because an action that never calls it is not protected by it.
   ============================================================ */
localStorage.clear(); store.migrate();
await unlockGrownup();          // set the PIN + passkey once, as a parent would
gate.lockGate();                // then be the child

/* --- the door: the Zone itself was never gated --- */
main.state.nav = "today";
main.actions.nav("grownup");
ok(main.state.nav !== "grownup",
   "a child tapping 🧑 does NOT get into the Grown-up Zone — it used to open for anyone");
ok(main.state.gateAsk === "nav", "it asks for a grown-up first");
main.actions.cancelGate();
ok(main.state.nav === "today", "cancelling leaves her where she was");
ok(main.state.pendingAction === null, "and forgets what she was trying to do");

/* --- EVERY mutating action, enumerated from the LIVE table ----------------
   Not a hand-written list that a new action can be forgotten out of: this walks
   whatever main.js actually registered. The day someone adds an action and does
   not think about authorization, THIS test fails. */
const snapshot = () => JSON.stringify({
  settings: { ...store.settings },
  gate: store.loadGate(), ladder: store.loadLadderRungs(),
  tracker: store.loadTracker(), journey: store.loadJourney(),
  verdicts: store.formVerdicts(),
  sessions: store.loadSessions().length, profile: store.activeProfileId(),
  steps: store.loadStationSteps(),
  // Round 16 PR 2: the split checks, the parent email (in settings, above) and the step log (in steps).
  split: store.loadSplitCheck(), parentEmail: store.settings.parentEmail, stepLog: store.loadStationSteps().log
});
/* Arguments that would really change something, so "nothing happened" means the
   guard stopped it rather than the argument being inert. */
const ARG = {
  setVoiceStyle: "fun", setVoiceSpeed: "normal", bumpRest: "exerciseRestSeconds|5|3|120",
  setLadderRung: "Box Jump|3", formCheckPass: "Dead Bug", formCheckFail: "Dead Bug",
  setStationStep: "front|3", approveStepUp: "front", declineStepUp: "front",
  pickEngagement: "yes", restorePrize: "some-id", markPrizeUsed: "some-id", removePrizePoolItem: "0",
  pickAthlete: "someone-else", renameAthlete: "Hacked", nav: "grownup",
  rPickLight: "green", restoreBackup: null,
  // Round 16 PR 2: values that would really be saved.
  saveSplitCheck: "18|21|30", saveParentEmail: "parent@example.com",
  // Round 16 PR 3: the force-line check — a move, a clip, a panel, a saved clip.
  videoMove: "landings", openClip: { panel: "a", file: new File(["clip"], "IMG_0042.MOV", { type: "video/quicktime" }) },
  saveClip: "a", lookOnlyClip: "a", pickClip: "a:clip-1", deleteClip: "clip-1", shareClip: "a"
};
const VIDEO_ACTIONS = ["videoMove", "openClip", "saveClip", "lookOnlyClip", "pickClip", "deleteClip", "shareClip"];
const gatedNames = main.actionNames().filter(n => !gate.UNGATED_ACTIONS.includes(n));
ok(gatedNames.length > 20, "there are " + gatedNames.length + " gated actions to check");
// Round 16: the step actions are on the list — a grown-up's call, never hers.
["setStationStep", "approveStepUp", "declineStepUp"].forEach(n =>
  ok(gatedNames.includes(n), n + " is gated"));
// Round 16 PR 2: the grown-up's report controls are gated, with a reason; her send is not.
["saveSplitCheck", "saveParentEmail"].forEach(n =>
  ok(gatedNames.includes(n) && typeof gate.GATE_REASON[n] === "string" && gate.GATE_REASON[n].length > 0,
     n + " is gated and says what the grown-up is approving"));
ok(["openMyWeek", "closeMyWeek", "myWeekAtEnd", "sendMyWeek"].every(n => main.actionNames().includes(n) && gate.UNGATED_ACTIONS.includes(n)),
   "her My week actions (open, close, reached the end, send) are on the kid-safe list");
ok(!main.actionNames().includes("emailReport") && !main.actionNames().includes("sendWeeklyReport") && !("emailReport" in gate.GATE_REASON),
   "Email it and the old mail-first send are gone (R2, 13 Dec 2026: only she sends, after reading)");
// Round 16 PR 3: every force-line action is the grown-up's, with a reason; none is on the kid-safe list.
VIDEO_ACTIONS.forEach(n =>
  ok(gatedNames.includes(n) && !gate.UNGATED_ACTIONS.includes(n) && typeof gate.GATE_REASON[n] === "string" && gate.GATE_REASON[n].length > 0,
     n + " is gated and says what the grown-up is approving"));
gatedNames.forEach(name => {
  gate.lockGate();
  resetGateState();
  // An open ask, so Approve / Not yet would really change something.
  store.askStepUp(["front"]);
  main.state.readiness = { answers: {}, zoneSev: {}, grownupOk: false, light: "red", overridden: false };
  const before = snapshot();
  main.actions[name](ARG[name]);
  ok(snapshot() === before, `a locked ${name} changes nothing at all`);
  ok(main.state.gateAsk !== null, `and ${name} asks for a grown-up`);
});
resetGateState();

/* --- ROUND 16 PR 3: THE FORCE-LINE CHECK IS SHOWN ONLY --------------------
   Unlocked, every video action runs — and her progress, steps, XP, prizes,
   gate, sessions, split checks and backup snapshot are exactly as they were.
   Clips live in their own store on the device (IndexedDB, absent here), never
   in anything the backup or the cloud reads. */
{
  await unlockGrownup();
  resetGateState();
  const before = snapshot();
  const lsDump = () => { const o = {}; for (const k of [...localStorage._keys()].sort()) o[k] = localStorage.getItem(k); return JSON.stringify(o); };
  const lsBefore = lsDump();
  for (const n of VIDEO_ACTIONS) {
    let threw = null;
    try { await main.actions[n](ARG[n]); } catch (e) { threw = e; }
    ok(!threw, n + " runs unlocked without throwing" + (threw ? ": " + threw.message : ""));
    ok(main.state.gateAsk === null, n + " needed no second PIN once unlocked");
  }
  ok(snapshot() === before, "after every video action, her progress, steps, prizes, gate and sessions are unchanged");
  ok(lsDump() === lsBefore, "and not one stored key changed — her XP, settings and everything the backup reads included");
  gate.lockGate(); resetGateState();

  // "🎥 Record or choose clip" is ONE file input: the iPad's own sheet offers
  // Take Video or Photo Library. Its change goes through dispatch like any tap,
  // and the File rides along so the grown-up who unlocks opens the clip chosen.
  const file = new File(["clip"], "IMG_0043.MOV", { type: "video/quicktime" });
  const t = inputTarget("videoClip", "C:\\fakepath\\IMG_0043.MOV", [file]);
  t.dataset = { input: "videoClip", key: "b" };
  fireEvent("change", t);
  ok(main.state.gateAsk === "openClip" && main.state.gatePayload && main.state.gatePayload.file === file && main.state.gatePayload.panel === "b",
     "choosing a clip while locked asks for the PIN and keeps the chosen clip for panel B");
  ok(t.value === "", "and the input is cleared, so the same clip can be chosen again");
  resetGateState();
}

/* --- HER CLOCK ANSWER (9 Dec 2026): hers to give; putting a clock back is a
   grown-up's. Tapped the real way. */
{
  localStorage.clear(); store.migrate();
  gate.lockGate(); resetGateState();
  store.voteStepClock("front", 2, 50, "short", "2026-12-01");
  store.voteStepClock("front", 2, 50, "short", "2026-12-02");
  fireEvent("click", clickTarget("voteClock", "front|2|right"));
  ok(main.state.gateAsk === null, "her clock answer asks nobody");
  fireEvent("click", clickTarget("resetStepClock", "front|2"));
  ok(main.state.gateAsk === "resetStepClock" && store.stepClockVotes("front", 2, 50).length === 2,
     "Back to the plan's clock asks for a grown-up first and changes nothing until one answers");
  resetGateState();
}

/* --- ROUND 16: STATION STEPS — she asks, a grown-up answers --------------
   Her picks and her ask need nobody; setting a step, Approve and Not yet ask
   for the PIN, and nothing moves a step on its own. Tapped the real way. */
{
  localStorage.clear(); store.migrate();
  gate.lockGate(); resetGateState();
  main.state.stepAsk = { picked: [], sent: false };
  fireEvent("click", clickTarget("toggleStepAsk", "front"));
  fireEvent("click", clickTarget("toggleStepAsk", "hip"));
  fireEvent("click", clickTarget("toggleStepAsk", "hip"));
  ok(main.state.gateAsk === null && main.state.stepAsk.picked.join() === "front",
     "picking moves to step up asks nobody, and a second tap un-picks");
  fireEvent("click", clickTarget("sendStepAsk"));
  ok(main.state.gateAsk === null && main.state.stepAsk.sent === true, "sending the ask asks nobody");
  const sent = store.loadStationSteps();
  ok(sent.asks.front && !sent.asks.hip && store.stationStep("front") === 1,
     "the ask is stored and the step has not moved");
  fireEvent("click", clickTarget("toggleStepAsk", "hip"));
  ok(main.state.stepAsk.picked.join() === "front", "a sent ask cannot be changed from her screen");

  fireEvent("click", clickTarget("approveStepUp", "front"));
  ok(main.state.gateAsk === "approveStepUp" && store.stationStep("front") === 1,
     "Approve asks for a grown-up first and changes nothing until one answers");
  main.actions.answerGate(TEST_PIN);
  ok(store.stationStep("front") === 2 && !store.loadStationSteps().asks.front,
     "the grown-up's Approve moves the movement one step up and clears the ask");
  resetGateState();

  store.askStepUp(["front"]);
  main.actions.declineStepUp("front");
  ok(store.stationStep("front") === 2 && !store.loadStationSteps().asks.front,
     "Not yet clears the ask and leaves the step where it was");
  main.actions.setStationStep("hip|4");
  ok(store.stationStep("hip") === 4, "a grown-up sets a step directly");
  main.actions.setStationStep("hip|9");
  ok(store.stationStep("hip") === 5, "and a step never goes past 5");
  store.setStationStep("back", 5);
  store.askStepUp(["back"]);
  ok(!store.loadStationSteps().asks.back, "a movement at step 5 cannot be asked for");
  gate.lockGate(); resetGateState();
  localStorage.clear(); store.migrate();
}

/* --- ROUND 16 PR 2 / R2 (13 Dec 2026): "MY WEEK", THE PARENT EMAIL, THE SPLIT CHECK
   Her button opens "My week": she reads the tables, and Send — enabled only
   once she has reached the bottom — shares one HTML file and the 5-line
   summary through the share sheet (main.sharer), or, where files cannot be
   shared, opens her mail with the 5 lines (main.opener.openUrl). The week is
   marked sent when the share finishes or the mail opens; a cancelled share
   keeps her button. A grown-up saves the email and the split check behind
   the PIN. Both seams are captured here. */
{
  localStorage.clear(); store.migrate();
  store.updateSettings({ athleteName: "Robin" });
  gate.lockGate(); resetGateState();
  const opened = [], shared = [];
  const realOpen = main.opener.openUrl, realSharer = { ...main.sharer };
  main.opener.openUrl = url => { opened.push(url); };
  const week = util.reportWeek(util.todayISODate());
  const isSent = () => Number.isFinite((store.settings.reportSent || {})[week.from]);
  // The layer is painted with insertAdjacentHTML, which the DOM stub drops: catch it.
  const realInsert = testRoot.insertAdjacentHTML;
  testRoot.insertAdjacentHTML = (_pos, html) => { testRoot.innerHTML += html; };
  const sendBtn = () => (document.getElementById("app").innerHTML.match(/<button[^>]*data-action="sendMyWeek"[^>]*>/) || [""])[0];

  // Her button: no PIN, nothing opens, "My week" is drawn with Send off.
  fireEvent("click", clickTarget("openMyWeek"));
  ok(main.state.gateAsk === null && main.state.myWeek && opened.length === 0, "her button asks nobody and opens nothing yet: My week");
  ok(/data-my-week="1"/.test(document.getElementById("app").innerHTML), "the My week layer is drawn");
  ok(/disabled/.test(sendBtn()), "Send is disabled before she has scrolled to the bottom: " + sendBtn());
  await main.actions.sendMyWeek();
  ok(opened.length === 0 && !isSent(), "Send before the bottom does nothing");

  // She reaches the bottom: Send is on. A share sheet that takes files gets the file and the 5 lines.
  main.sharer.makeFile = (text, name) => ({ text, name });
  main.sharer.canShareFiles = files => files.every(Boolean);
  let fail = { name: "AbortError" };
  main.sharer.share = async d => { shared.push(d); if (fail) throw fail; };
  // The real scroll listener: halfway down nothing changes; at the bottom Send is on.
  const scroller = top => ({ dataset: { myWeekScroll: "1" }, scrollTop: top, clientHeight: 600, scrollHeight: 2000 });
  fireEvent("scroll", scroller(500));
  ok(!main.state.myWeek.atEnd, "halfway down, Send stays off");
  fireEvent("scroll", { dataset: {}, scrollTop: 1400, clientHeight: 600, scrollHeight: 2000 });
  ok(!main.state.myWeek.atEnd, "another scroller reaching its end does not count");
  fireEvent("scroll", scroller(1390));
  ok(main.state.myWeek.atEnd, "at the bottom, Send is enabled");
  main.render();
  ok(sendBtn() && !/disabled/.test(sendBtn()), "and drawn enabled");
  await main.actions.sendMyWeek();
  ok(shared.length === 1 && !isSent() && main.state.myWeek && !main.state.myWeek.sent && /Not sent yet/.test(main.state.myWeek.note),
     "a cancelled share sheet sends nothing and keeps her button, with a note");
  fail = null;
  await main.actions.sendMyWeek();
  const d = shared[1];
  ok(d && d.files.length === 1 && d.files[0].name === "Robin week " + week.from + ".html" && /^<!DOCTYPE html>/.test(d.files[0].text),
     "the share carries one HTML file, <Name> week <Monday>.html");
  ok(d.text.split("\n").length === 5 && /^Stretch days: \d of 6$/.test(d.text.split("\n")[0]), "and the 5-line summary as its text");
  ok(isSent() && main.state.myWeek.sent && main.state.reportMailOpened === week.from, "a finished share marks the week sent");
  await main.actions.sendMyWeek();
  ok(shared.length === 2, "a sent week does not send again");
  fireEvent("click", clickTarget("closeMyWeek"));
  ok(main.state.myWeek === null, "Close leaves My week");

  // No file sharing: her mail opens with the 5 lines, and the week is marked on the tap.
  store.updateSettings({ reportSent: {} });
  main.sharer.canShareFiles = () => false;
  main.actions.openMyWeek(); main.actions.myWeekAtEnd();
  await main.actions.sendMyWeek();
  ok(opened.length === 1 && /^mailto:\?subject=/.test(opened[0]) && decodeURIComponent(opened[0].split("&body=")[1]).split("\r\n").length === 5,
     "no file sharing: her mail opens with the 5-line summary (no parent email yet: an empty To)");
  ok(isSent(), "and the week is marked sent");
  main.actions.closeMyWeek();
  Object.assign(main.sharer, realSharer);

  // The parent email: a simple x@y.z address, an empty value clears it.
  fireEvent("click", clickTarget("saveParentEmail"));
  if (main.state.gateAsk) main.actions.answerGate(TEST_PIN);
  main.actions.saveParentEmail("mom@example.com");
  ok(store.settings.parentEmail === "mom@example.com", "a grown-up saves the parent email");
  main.actions.saveParentEmail("not an email");
  ok(store.settings.parentEmail === "mom@example.com" && /email/i.test(main.state.parentEmailNote || ""),
     "a value that is not an address is refused, with a note");
  store.updateSettings({ reportSent: {} });
  main.sharer.canShareFiles = () => false;
  main.actions.openMyWeek(); main.actions.myWeekAtEnd();
  await main.actions.sendMyWeek();
  ok(opened[opened.length - 1].startsWith("mailto:mom%40example.com?subject="), "her fallback mail now goes to that address");
  main.actions.closeMyWeek();
  Object.assign(main.sharer, realSharer);
  main.actions.saveParentEmail("  ");
  ok(store.settings.parentEmail === "", "an empty value clears it");

  // The split check: three numbers, a blank is null, one entry per day.
  main.actions.saveSplitCheck("18|21|");
  const e = store.loadSplitCheck().entries;
  ok(e.length === 1 && e[0].iso === util.todayISODate() && e[0].left === 18 && e[0].right === 21 && e[0].middle === null,
     "a grown-up saves a split check for today; the blank middle is null");
  main.actions.saveSplitCheck("17|20|29");
  ok(store.loadSplitCheck().entries.length === 1 && store.loadSplitCheck().entries[0].left === 17, "a second save today replaces it");

  // Locked again: neither changes anything.
  gate.lockGate(); resetGateState();
  const before = snapshot(), n = opened.length;
  main.actions.saveSplitCheck("1|1|1"); main.actions.cancelGate();
  main.actions.saveParentEmail("x@y.zz"); main.actions.cancelGate();
  ok(snapshot() === before && opened.length === n, "locked, the split check and the email change and open nothing");
  main.opener.openUrl = realOpen;
  testRoot.insertAdjacentHTML = realInsert;
  gate.lockGate(); resetGateState();
  localStorage.clear(); store.migrate();
}

/* --- ROUND 16 PR 2 (D5): A STOP CHECK IS KEPT IN THE READINESS LOG --------
   A Body Check that ends on "Stop — back to Today" is appended to the log,
   marked as a stop. It does not become the latest check (that one decides
   the next session's light), and a check from a look-around is never kept. */
{
  localStorage.clear(); store.migrate();
  gate.lockGate(); resetGateState();
  const stopCheck = (sev, extra = {}) => ({ dayKey: TODAY, practice: false, answers: { q_pain: "yes" }, zoneSev: { 4: sev },
    step: "result", severity: sev, light: "red", suggestedLight: "red", resultSource: "bodycheck", overridden: false,
    readinessDone: true, grownupOk: false, ...extra });
  const latestBefore = JSON.stringify(store.loadReadiness());
  main.state.readiness = stopCheck(4);
  main.actions.rResultCta("back");
  let log = store.loadReadinessLog();
  ok(main.state.gateAsk === null && main.state.readiness === null, "Stop — back to Today asks nobody and leaves the check");
  ok(log.length === 1 && log[0].ended === "stop" && log[0].finalLight === null && log[0].abnormal === true
     && log[0].zoneSev[4] === 4, "the stop check is in the readiness log, marked as a stop");
  ok(JSON.stringify(store.loadReadiness()) === latestBefore, "and the latest check is not changed");
  // Severity 3: its secondary button is the same "Stop — back to Today".
  main.state.readiness = stopCheck(3);
  main.actions.rResultSecondary("back");
  log = store.loadReadinessLog();
  ok(log.length === 2 && log[1].ended === "stop", "a severity-3 check stopped from its second button is kept too");
  // Not a stop: back from a check with nothing wrong (today already finished).
  main.state.readiness = stopCheck(1, { zoneSev: {}, light: "green", suggestedLight: "green" });
  main.actions.rResultCta("back");
  ok(store.loadReadinessLog().length === 2, "going back from a check with nothing wrong logs nothing");
  // A look-around's check is never kept.
  main.state.readiness = stopCheck(4, { practice: true });
  main.actions.rResultCta("back");
  ok(store.loadReadinessLog().length === 2, "a practice check is not logged");
  localStorage.clear(); store.migrate();
}

/* --- HER OWN SCREEN IS HERS: hiding the panel and opening 👀 ------------
   Both are views of her own session and change nothing that is stored, but
   neither was on the kid-safe list, so a child hiding the move list or asking
   what to watch for was met by the PIN. Start-over still asks: it throws her
   progress away. Tapped the real way, through the click dispatcher. */
{
  gate.lockGate(); resetGateState();
  const railWas = main.state.railOpen !== false;
  fireEvent("click", clickTarget("toggleRail"));
  ok(main.state.gateAsk === null, "hiding the move panel asks nobody");
  ok((main.state.railOpen !== false) === !railWas, "and the panel actually toggles");
  fireEvent("click", clickTarget("toggleRail"));
  ok((main.state.railOpen !== false) === railWas, "and toggles back");

  gate.lockGate(); resetGateState();
  const watchWas = !!main.state.watchOpen;
  fireEvent("click", clickTarget("toggleWatch"));
  ok(main.state.gateAsk === null, "opening what to watch for asks nobody");
  ok(!!main.state.watchOpen === !watchWas, "and it actually opens");
  fireEvent("click", clickTarget("toggleWatch"));
  ok(!!main.state.watchOpen === watchWas, "and closes again");

  gate.lockGate(); resetGateState();
  const restartWas = !!engine.sess.confirmRestart;
  fireEvent("click", clickTarget("askRestart"));
  ok(main.state.gateAsk === "askRestart", "\"I need to start over\" still asks for a grown-up");
  ok(!!engine.sess.confirmRestart === restartWas, "and does nothing until one answers");
  ["askRestart", "cancelRestart", "doRestart"].forEach(n =>
    ok(!gate.UNGATED_ACTIONS.includes(n), n + " stays gated — it erases her progress"));
  main.actions.cancelGate();
  resetGateState();
}

/* --- an action NOBODY REMEMBERED TO GATE is blocked by the dispatcher -----
   The real claim. `defineAction` is the only way an action gets into the table,
   and the guard is on dispatch rather than on registration, so a brand-new
   mutating action written by someone who never heard of requireGrownup is
   refused anyway. This is what the old
   `requireGrownup("somethingNobodyHasWrittenYet") === false` assertion looked
   like it was proving and was not. */
let canaryRan = false;
main.defineAction("canaryMutation", () => { canaryRan = true; });
gate.lockGate(); resetGateState();
main.actions.canaryMutation();
ok(canaryRan === false,
   "a newly added action nobody gated NEVER RUNS while locked — deny-by-default is applied "
   + "at the dispatcher, not remembered action by action");
ok(main.state.gateAsk === "canaryMutation", "the dispatcher put the challenge up for it by name");
main.actions.answerGate(TEST_PIN);
ok(canaryRan === true, "and a grown-up who unlocks gets the action she asked for, unchanged");

/* An argument survives the round trip through the challenge. */
let canaryArg = null;
main.defineAction("canaryArg", a => { canaryArg = a; });
gate.lockGate(); resetGateState();
main.actions.canaryArg("the-argument");
ok(canaryArg === null, "the deferred action has not run");
main.actions.answerGate(TEST_PIN);
ok(canaryArg === "the-argument", "and it re-runs with the argument she originally gave");

/* --- the DISPATCHER PATH itself, not just direct calls -------------------
   js/main.js's click listener used to look the function up and invoke it with
   no check of its own. Until now no test ever executed it at all. */
gate.lockGate(); resetGateState();
const gateBefore = store.loadGate().unlocked;
fireEvent("click", clickTarget("toggleGate"));
ok(store.loadGate().unlocked === gateBefore, "a real TAP on a gated control changes nothing");
ok(main.state.gateAsk === "toggleGate", "the click dispatcher asks for a grown-up");
main.actions.answerGate(TEST_PIN);
ok(store.loadGate().unlocked === !gateBefore, "and the tap she made is carried out after unlocking");

/* An unknown data-action is simply ignored — it must not raise a challenge for
   an action that does not exist. */
gate.lockGate(); resetGateState();
fireEvent("click", clickTarget("noSuchActionAtAll"));
ok(main.state.gateAsk === null, "a typo'd data-action asks nobody for anything");

/* --- the two handlers that bypassed the action layer completely ----------
   The athlete-name field and the backup-file picker were raw DOM listeners
   calling straight into the store. Restoring a backup OVER LIVE HISTORY asked
   nobody at all. */
gate.lockGate(); resetGateState();
const nameBefore = store.settings.athleteName;
fireEvent("input", inputTarget("athleteName", "Renamed By The Child"));
ok(store.settings.athleteName === nameBefore,
   "typing in the athlete-name field renames nobody while locked — it used to rename her instantly");
ok(main.state.gateAsk === "renameAthlete", "it asks for a grown-up");

gate.lockGate(); resetGateState();
let restoreAttempted = false;
const fakeFile = { name: "backup.json", __fake: true };
const fileInput = inputTarget("restoreBackup", "", [fakeFile]);
fireEvent("change", fileInput);
ok(main.state.gateAsk === "restoreBackup",
   "choosing a backup file asks for a grown-up — writing a backup over her live history used to ask NOBODY");
ok(main.state.backupNote === "" || !/Restored/.test(main.state.backupNote), "and no restore was started");
main.actions.cancelGate();

/* --- the unlock EXPIRES while she is sitting in the Zone -----------------
   The Zone does not re-render on a timer, so after five minutes every control
   is still on screen and still tappable. None of them may work. */
await unlockGrownup();
main.state.nav = "grownup";
ok(gate.gateUnlocked() === true, "a grown-up is in the Zone");
const realNow = Date.now;
Date.now = () => realNow() + gate.GATE_UNLOCK_MS + 1000;      // six minutes pass
ok(gate.gateUnlocked() === false, "the unlock has expired");
ok(main.state.nav === "grownup", "but the Zone is still open and every control is still drawn");
gatedNames.forEach(name => {
  resetGateState();
  main.state.readiness = { answers: {}, zoneSev: {}, grownupOk: false, light: "red", overridden: false };
  const before = snapshot();
  main.actions[name](ARG[name]);
  ok(snapshot() === before, `${name} does nothing once the unlock has expired, Zone open or not`);
});
/* And the same for the two listener paths and the click dispatcher. */
resetGateState();
const nameAtExpiry = store.settings.athleteName;
fireEvent("input", inputTarget("athleteName", "Renamed After Expiry"));
ok(store.settings.athleteName === nameAtExpiry, "the name field is dead once the unlock expires too");
resetGateState();
const gateAtExpiry = store.loadGate().unlocked;
fireEvent("click", clickTarget("toggleGate"));
ok(store.loadGate().unlocked === gateAtExpiry, "and so is a tap on a control still on screen");
Date.now = realNow;
resetGateState();

/* --- the PIN, the passkey, and the reset, driven through the actions ---- */
await unlockGrownup();
gate.lockGate(); resetGateState();
main.actions.toggleGate();
ok(main.state.gateAsk === "toggleGate", "a gated tap raises the challenge");
main.actions.answerGate("0000");
ok(main.state.gateAsk === "toggleGate", "a wrong PIN leaves it up");
ok(main.state.gateError !== "", "with a visible retry message");
main.actions.answerGate(TEST_PIN);
ok(main.state.gateAsk === null, "the right PIN closes it");

/* Forgot the PIN: the passkey is the only way through, and the old PIN survives
   merely being asked about — clearing it up front would make "forgot" a bypass. */
gate.lockGate(); resetGateState();
main.actions.toggleGate();
main.actions.forgotPin();
ok(gate.hasGrownupPin() === true, "the old PIN is not thrown away just for asking");
ok(gate.gateMode(main.state.gateWantsNewPin) === "passkey", "the device passkey is what is asked for");
globalThis.passkeyStub.mode = "cancel";
await main.actions.unlockWithPasskey();
await new Promise(r => setTimeout(r, 0));
ok(gate.gateUnlocked() === false, "a dismissed prompt unlocks nothing");
globalThis.passkeyStub.mode = "ok";
main.actions.unlockWithPasskey();
await new Promise(r => setTimeout(r, 0));
ok(gate.gateMode(main.state.gateWantsNewPin) === "setPin", "a confirmed grown-up may then choose a new PIN");
main.actions.answerGate("7788");
ok(gate.gateUnlocked() === true, "choosing it unlocks");
ok(gate.answerPin("7788") === true, "and the new PIN is the one that works from now on");
resetGateState();

/* ---- THE RESTORED DEVICE: history, no PIN, no passkey ----------------------
   The PIN and the passkey are device-local by design, so a second iPad, a
   reinstall or cleared browser data restores the family's history from the
   cloud and has neither. The gate then went to "passkey" mode and, with no
   passkey to confirm with, drew advice that cannot be followed (a passkey
   cannot be set up "on a device that already has a grown-up unlocked" — it
   does not travel) and a single Cancel button. The way through is to enrol a
   passkey right there: the platform demands Face ID / Touch ID / the passcode
   to create it, the same adult proof the ceremony gives. */
{
  /* The gate is painted over the page with insertAdjacentHTML, which the DOM
     stub drops; catch it so the card can be read back like the rest. */
  const realInsert = testRoot.insertAdjacentHTML;
  testRoot.insertAdjacentHTML = (_pos, html) => { testRoot.innerHTML += html; };
  const bootstrapBefore = gate.bootstrapState();
  if (store.loadSessions().length === 0) {
    ok(store.mergeSessions([{ isoDate: "2026-09-14T17:00:00.000Z", dayKey: "monday", durationSecs: 1200,
      xpEarned: 120, roundsDone: 3, roundsPlanned: 3, ledger: [], perExercise: [] }]) === 1,
       "a session restored from the cloud gives the device history");
  }
  store.clearGrownupPin(); passkey.forgetPasskey();
  gate.lockGate(); resetGateState();
  gate.setBootstrapState("restored");
  setPasskeySupport(true);
  globalThis.passkeyStub.mode = "ok";
  ok(!gate.hasGrownupPin() && !passkey.hasPasskey() && !gate.isFreshDevice(),
     "history present, no PIN, no passkey — a device restored from the cloud");

  // (a) the card offers enrolment, and nothing to type
  main.actions.toggleGate();
  ok(main.state.gateAsk === "toggleGate", "a gated tap raises the challenge");
  ok(gate.gateMode(main.state.gateWantsNewPin) === "passkey", "the gate is in passkey mode");
  main.render();
  let card = testRoot.innerHTML;
  ok(card.includes('data-action="enrollPasskey"'), "the card offers to set up a passkey on this device");
  ok(card.includes("Set up a passkey on this device"), "with that label");
  ok(!card.includes('data-action="submitGate"'), "and nothing to type or submit — there is no PIN yet");
  ok(!card.includes('data-action="unlockWithPasskey"'), "and no ceremony to run — there is no passkey yet");
  ok(card.includes("no grown-up PIN has been set on it yet") && card.includes("Face ID, Touch ID or the device passcode"),
     "the copy says why, and what confirming will prove");
  ok(!card.includes("device that already has a grown-up unlocked"), "the impossible advice is gone");
  ok(card.includes('data-action="cancelGate"'), "Cancel is still there");

  // (b) a successful enrolment flips the card to choosing a PIN
  const creates = globalThis.passkeyStub.creates;
  fireEvent("click", clickTarget("enrollPasskey"));
  ok(main.state.gateBusy === true, "a real tap on the button starts the ceremony");
  await new Promise(r => setTimeout(r, 0));
  ok(globalThis.passkeyStub.creates === creates + 1, "and the platform was asked to create the credential");
  ok(passkey.hasPasskey() === true, "the passkey is enrolled on this device");
  ok(main.state.gateAsk === "toggleGate" && main.state.gateBusy === false, "the challenge is still up, no longer busy");
  ok(gate.gateMode(main.state.gateWantsNewPin) === "setPin", "and the grown-up it just proved may choose a PIN");
  main.render();
  card = testRoot.innerHTML;
  ok(card.includes("Choose a grown-up PIN") && card.includes('data-action="submitGate"') && card.includes(">Set PIN<"),
     "the card now offers Set PIN");
  ok(card.includes("Now choose a PIN"), "with a note that says what to do next");
  main.actions.answerGate("2468");
  ok(gate.gateUnlocked() === true && main.state.gateAsk === null, "choosing it unlocks and closes the challenge");
  ok(gate.answerPin("2468") === true, "and the PIN chosen on the restored device is the one that works from now on");

  // a dismissed enrolment earns nothing
  store.clearGrownupPin(); passkey.forgetPasskey();
  gate.lockGate(); resetGateState();
  main.actions.toggleGate();
  globalThis.passkeyStub.mode = "cancel";
  main.actions.enrollPasskey();
  await new Promise(r => setTimeout(r, 0));
  ok(gate.gateMode(main.state.gateWantsNewPin) === "passkey" && !passkey.hasPasskey(),
     "a dismissed prompt enrols nothing and grants nothing");
  main.render();
  ok(testRoot.innerHTML.includes("set up a passkey. Try again, or open the app in Safari or Chrome") && !testRoot.innerHTML.includes("The PIN still works"),
     "the failure note is honest about there being no PIN yet");
  globalThis.passkeyStub.mode = "ok";

  // (c) no WebAuthn at all: no button that cannot work, and honest copy
  setPasskeySupport(false);
  main.render();
  card = testRoot.innerHTML;
  ok(!card.includes('data-action="enrollPasskey"'), "a browser without passkeys is not offered one");
  ok(!card.includes('data-action="submitGate"') && !card.includes('data-action="unlockWithPasskey"'),
     "and there is genuinely no way to unlock here");
  ok(card.includes("Safari or Chrome on this device") && card.includes("restore on a device that has one"),
     "so the card says what to do instead");
  ok(!card.includes("device that already has a grown-up unlocked"), "and never the impossible advice");
  setPasskeySupport(true);

  // "Forgot the PIN?" on a device that has a PIN but no passkey is the same
  // dead end, and the same enrolment is the way through
  resetGateState(); gate.lockGate();
  gate.allowPinChoice(); ok(gate.choosePin("1357") === true, "a PIN exists");
  gate.lockGate(); resetGateState();
  main.actions.toggleGate();
  main.actions.forgotPin();
  ok(gate.gateMode(main.state.gateWantsNewPin) === "passkey", "forgot-PIN asks for the passkey");
  main.render();
  ok(testRoot.innerHTML.includes('data-action="enrollPasskey"') && testRoot.innerHTML.includes("pick a new PIN"),
     "and with none enrolled, offers to enrol one");
  main.actions.enrollPasskey();
  await new Promise(r => setTimeout(r, 0));
  ok(gate.gateMode(main.state.gateWantsNewPin) === "setPin", "enrolling flips it to choosing a new PIN");
  ok(gate.answerPin("1357") === true, "the old PIN survives until a new one replaces it");
  main.actions.answerGate("9753");
  ok(gate.gateUnlocked() === true && gate.answerPin("9753") === true && gate.answerPin("1357") === false,
     "and the new PIN replaces it");

  resetGateState(); gate.lockGate();
  gate.setBootstrapState(bootstrapBefore);
  testRoot.insertAdjacentHTML = realInsert;
}

/* ---- "CHECKING…" CAN NEVER STICK ------------------------------------------
   The gate's bootstrap state was only ever set inside restoreFromCloud().then;
   a rejected restore left it on "checking", and the card on "Checking for this
   family's history…" with only Cancel, for the rest of the launch. */
{
  const bootstrapBefore = gate.bootstrapState();
  const sessionsBefore = store.loadSessions();
  // An empty device: the case where "checking" stuck and nothing could be decided.
  store.writeStorage(store.LS_SESSIONS, []);
  store.clearGrownupPin(); gate.lockGate(); resetGateState();
  gate.setBootstrapState("checking");
  ok(gate.gateMode() === "checking", "while checking, nothing is decided");
  await main.settleBootstrap(Promise.reject(new Error("firestore exploded")));
  ok(gate.bootstrapState() === "offline-unverified",
     "a rejected restore resolves to offline-unverified, never stays on checking");
  ok(gate.cloudHistoryResolved() === true && gate.gateMode() !== "checking", "so the gate can go on");
  gate.lockGate();
  gate.setBootstrapState("checking");
  await main.settleBootstrap(Promise.resolve({ reachedCloud: false }));
  ok(gate.bootstrapState() === "offline-unverified", "a restore that could not reach the mirror says so");
  gate.setBootstrapState("checking");
  await main.settleBootstrap(undefined);
  ok(gate.bootstrapState() === "offline-unverified", "a restore that returned nothing at all still resolves");
  gate.setBootstrapState("checking");
  await main.settleBootstrap(Promise.resolve({ reachedCloud: true }));
  ok(gate.bootstrapState() === "empty", "a restore that reached the mirror and found nothing says the family is new");
  // A device that holds history: whatever the cloud did, it is not a new family.
  store.writeStorage(store.LS_SESSIONS, sessionsBefore);
  ok(store.loadSessions().length > 0, "the restored history is back on the device");
  gate.setBootstrapState("checking");
  await main.settleBootstrap(Promise.reject(new Error("firestore exploded")));
  ok(gate.bootstrapState() === "restored", "a rejected restore on a device with history resolves to restored");
  gate.setBootstrapState(bootstrapBefore);
  gate.lockGate(); resetGateState();
}

/* Leaving the Grown-up Zone drops the unlock — she cannot walk out, hand the
   phone back, and have the next tap on 🧑 still be authorized. */
await unlockGrownup();
main.state.nav = "grownup";
main.actions.nav("today");
ok(gate.gateUnlocked() === false, "walking out re-locks it immediately");
ok(main.gateExpiryArmed() === false, "and the expiry repaint is dropped with it");
/* The unlock ends ON SCREEN: a timer repaints when the five minutes lapse, so
   the Zone does not sit open until the next tap. */
await unlockGrownup();
main.state.nav = "grownup";
main.actions.nav("grownup");
main.actions.setGuTab("settings");
ok(main.gateExpiryArmed() === false, "an unlock that never went through the gate arms nothing");
gate.lockGate(); resetGateState();
main.actions.setVoiceStyle("fun");
ok(main.state.gateAsk === "setVoiceStyle", "a locked Zone asks");
main.actions.answerGate(TEST_PIN);
ok(gate.gateUnlocked() && main.gateExpiryArmed() === true, "answering the PIN arms the expiry repaint");
main.actions.nav("today");
ok(main.gateExpiryArmed() === false, "leaving drops it");
ok(main.state.nav === "today", "leaving is never itself blocked");
main.actions.nav("grownup");
ok(main.state.nav !== "grownup" && main.state.gateAsk === "nav", "so coming back asks again");
main.actions.cancelGate();

/* The severity-3 confirmation is no longer a checkbox she can tick herself. */
await unlockGrownup(); gate.lockGate(); resetGateState();
main.state.readiness = { answers: {}, zoneSev: {}, grownupOk: false, light: "green", overridden: false };
main.actions.rGrownupOk();
ok(main.state.readiness.grownupOk === false,
   "a child cannot clear her own severity-3 pain report by tapping the checkbox");
ok(main.state.gateAsk === "rGrownupOk", "it asks for a grown-up");
main.actions.answerGate(TEST_PIN);
ok(main.state.readiness.grownupOk === true, "a grown-up who is actually there can clear it");
/* Un-ticking it again does not need the grown-up back. */
gate.lockGate(); resetGateState();
main.actions.rGrownupOk();
ok(main.state.readiness.grownupOk === false, "and withdrawing the confirmation is always allowed");

/* "Rest 1–2 min, then re-check" wipes the body-check marks. A mild report is
   hers to redo; a severity-3 report is a pain record a grown-up has to see, and
   the same ungated tap used to clear it. */
gate.lockGate(); resetGateState();
main.state.readiness = { answers: {}, zoneSev: { 3: 2 }, severity: 2, grownupOk: false, light: "yellow", overridden: false, step: "result" };
main.actions.rRetryCheck();
ok(main.state.readiness.severity === null && main.state.gateAsk === null, "a child may re-check after a mild (severity 2) report");
main.state.readiness = { answers: {}, zoneSev: { 3: 3 }, severity: 3, grownupOk: false, light: "red", overridden: false, step: "result" };
main.actions.rRetryCheck();
ok(main.state.readiness.severity === 3, "a severity-3 pain report is NOT cleared by the child's re-check tap");
ok(main.state.gateAsk === "rRetryCheck", "it asks for a grown-up");
main.actions.cancelGate();
main.actions.rResultSecondary("retry");
ok(main.state.readiness.severity === 3 && main.state.gateAsk === "rRetryCheck", "nor through the result card's own retry path");
main.actions.cancelGate();
main.actions.rResultCta("retry");
ok(main.state.readiness.severity === 3 && main.state.gateAsk === "rRetryCheck", "nor through the primary button's");
main.actions.answerGate(TEST_PIN);
ok(main.state.readiness.severity === null, "a grown-up who is there can clear it and start the check over");
main.state.readiness = { answers: {}, zoneSev: {}, grownupOk: false, light: "green", overridden: false };
gate.lockGate(); resetGateState();
main.actions.rRetryCheck();
ok(main.state.gateAsk === "rRetryCheck", "and with no severity recorded there is nothing for her to re-check");
main.actions.cancelGate();

/* Overriding the light the body check produced is an adult decision. */
gate.lockGate(); resetGateState();
main.state.readiness = { answers: {}, zoneSev: {}, grownupOk: false, light: "red", overridden: false };
main.actions.rPickLight("green");
ok(main.state.readiness.light === "red", "a red light cannot be overridden to green by the child");
ok(main.state.gateAsk === "rPickLight", "it asks for a grown-up");
main.actions.answerGate(TEST_PIN);
ok(main.state.readiness.light === "green" && main.state.readiness.overridden === true,
   "and a grown-up can, with the override recorded");

/* ---- and the whole result card follows the light the grown-up picked ------
   The card used to keep taking its description and its button from the body
   check's SEVERITY, which an override never touches. Overriding a sore-shoulder
   Yellow to Green drew a green "Full power!" header directly above "2 rounds
   max", a button reading "Start easy — Yellow light", and then ran three
   rounds. */
gate.lockGate(); resetGateState();
main.state.readiness = rvm.newReadinessFlow("monday");
rvm.answerQuestion(main.state.readiness, "q_pain", "no");     // "a bit sore" → body map
main.actions.rSetZoneSev("2|2");                              // shoulders, tired but controlled
let rv = rvm.buildReadinessVM(main.state.readiness, true);
ok(main.state.readiness.light === "yellow", "a severity-2 mark suggests Yellow");
ok(rv.suggestedLight === "yellow" && rv.wasOverridden === false, "and nothing has been overridden yet");
ok(/2 rounds/.test(rv.resultDesc), "the card describes the yellow dose");

main.actions.rPickLight("green");
ok(main.state.gateAsk === "rPickLight", "moving it asks for a grown-up");
main.actions.answerGate(TEST_PIN);
rv = rvm.buildReadinessVM(main.state.readiness, true);
ok(main.state.readiness.light === "green", "the grown-up's light is the one that stands");
ok(rv.wasOverridden === true, "the card knows it was overridden");
ok(rv.resultDesc === data.LIGHT_META.green.desc, "the description follows the final light, not the severity");
ok(rv.resultCta.label === data.LIGHT_META.green.btnLabel, "and so does the button");
ok(rv.resultCta.action === "continue", "which starts the session");
ok(/suggested Yellow — 2 rounds/.test(rv.suggestionLine) &&
   /selected Green — 3 rounds/.test(rv.suggestionLine),
   "and both decisions are shown, so the override is never mistaken for the body's answer");

/* Picking the suggested light back out of the list is not an override. */
gate.lockGate(); resetGateState();
main.actions.rPickLight("yellow");
main.actions.answerGate(TEST_PIN);
rv = rvm.buildReadinessVM(main.state.readiness, true);
ok(rv.wasOverridden === false, "returning to the suggested light clears the override");
ok(rv.suggestionLine === "", "and the two-decision line goes away with it");
ok(/2 rounds/.test(rv.resultDesc), "the body-check wording comes back");

/* ---- the saved check records BOTH readings, not just the winner ----------
   A Yellow body map that lost to a Recovery readiness score is the interesting
   half of that morning, and the grown-up's log had no way to see it. */
gate.lockGate(); resetGateState();
main.state.readiness = rvm.newReadinessFlow("monday");
["q_sleep", "q_light", "q_ready"].forEach(q => rvm.answerQuestion(main.state.readiness, q, "no"));
rvm.answerQuestion(main.state.readiness, "q_pain", "no");
main.actions.rSetZoneSev("2|2");
main.actions.rResultCta("continue");
const savedCheck = store.loadReadiness();
ok(savedCheck.light === "recovery", "the check that is saved is the combined one");
ok(savedCheck.bodyLight === "yellow" && savedCheck.readinessLight === "recovery",
   "and it carries both readings, so the log can say why the smaller day was run");

/* Severity 4 carries action "back". Overriding it used to leave a button that
   EXITED instead of starting — dead on the one path a grown-up most needs. */
gate.lockGate(); resetGateState();
main.state.readiness = rvm.newReadinessFlow("monday");
rvm.answerQuestion(main.state.readiness, "q_pain", "no");
main.actions.rSetZoneSev("2|4");
rv = rvm.buildReadinessVM(main.state.readiness, true);
ok(main.state.readiness.light === "recovery", "a severity-4 mark suggests Recovery");
ok(rv.resultCta.action === "back", "and on its own the button sends her back to Today");
main.actions.rPickLight("green");
main.actions.answerGate(TEST_PIN);
rv = rvm.buildReadinessVM(main.state.readiness, true);
ok(rv.resultCta.action === "continue",
   "a grown-up who overrides a pain report gets a button that actually starts");
ok(rv.resultCta.label === data.LIGHT_META.green.btnLabel, "and it is labelled for the light they chose");

/* A fresh mark on the body map replaces the override — the body gets the last
   word on its own answer. */
main.actions.rSetZoneSev("3|3");
rv = rvm.buildReadinessVM(main.state.readiness, true);
ok(main.state.readiness.light === "recovery" && rv.wasOverridden === false,
   "marking another sore area re-suggests from the body, clearing the stale override");
ok(rv.resultCta.action === "back", "so the pain result governs again until a grown-up says otherwise");
main.actions.cancelGate();

/* Turning the safety voice back ON is always hers; turning it off is not. */
gate.lockGate(); resetGateState();
store.updateSettings({ safetyVoiceOn: false });
main.actions.toggleSafetyVoice();
ok(store.settings.safetyVoiceOn === true, "she may always turn the safety voice back ON");
gate.lockGate(); resetGateState();
main.actions.toggleSafetyVoice();
ok(store.settings.safetyVoiceOn === true, "but she may not turn it off");
ok(main.state.gateAsk === "toggleSafetyVoice", "that asks for a grown-up");
main.actions.cancelGate();

/* ---- the repair message says what actually happened -------------------- */
localStorage.clear(); store.migrate();
await unlockGrownup();
store.saveJourney({ ...(store.loadJourney() || {}), xp: 0, pendingDraws: 0, prizesWon: [
  { id: "a", label: "Movie night", date: "2026-01-05", redeemed: true },
  { id: "a", label: "Ice cream", date: "2026-01-06", redeemed: true }
] });
main.actions.repairWallet();
const note = main.state.walletRepairNote;
ok(/ID/.test(note), "the repair note reports the IDs it actually fixed");
ok(!/unstuck/i.test(note), "and never claims a prize was unstuck when it is still marked used");
ok(/marked used/.test(note), "it says plainly that prizes are still marked used");
ok(store.redeemedPrizesForReview().length === 2, "and offers them for review");

engine.exitSession();

/* ---- EVERY BUTTON THE SCREEN DRAWS MUST DO SOMETHING ----------------------

   The ❗ beside the coach tip shipped inert: the session screen emitted
   data-action="toggleWatch" and the action table had no such entry, so tapping
   it dispatched into nothing. dispatch() returns silently on an unknown name —
   correct for a typo'd attribute, and exactly why a missing handler is
   invisible. The markup was right and the handler was absent, and no test
   joined the two. This one does. */
{
  const names = new Set(main.actionNames());
  const emitted = new Set();
  for (const st of [
    { isWide: true,  isTablet: false, tightColumn: false },
    { isWide: true,  isTablet: true,  tightColumn: true },
    { isWide: false, isTablet: false, tightColumn: false }
  ]) {
    for (const extra of [{}, { stopOverlay: true }, { stopOverlay: true, confirmRestart: true }]) {
      /* A REAL session state, not a hand-posed one: the ❗ only draws when the
         current move actually has a parentWatch, so a stub sess would render a
         screen with no ❗ on it and the test would pass by drawing nothing. */
      engine.exitSession();
      main.actions.goExplore("monday");        // builds real circuits for the day
      /* ...then aim it at a move that HAS a parentWatch, and out of explore
         mode, because the ❗ only draws for a move with something to watch for
         and explore has its own reduced control set. A stub session renders a
         screen with no ❗ on it, and the test would pass by drawing nothing. */
      let ci = 0, ei = 0, pick = null;
      (engine.sess.circuits || []).forEach((c, i) =>
        (c.exercises || []).forEach((e, j) => { if (!pick && e.parentWatch) { pick = e; ci = i; ei = j; } }));
      Object.assign(engine.sess, { phase: "work", running: true, explore: false,
                                   ci, ei, stepIdx: 2, currentEx: pick }, extra);
      const html = sscreen.sessionScreen(svm.buildSessionVM(
        { inSession: true, detailOverlay: false, detailEx: null, ...st }));
      for (const m of html.matchAll(/data-action="([a-zA-Z]+)"/g)) emitted.add(m[1]);
    }
  }
  ok(emitted.size > 12, "the session screen emits a realistic number of actions: " + emitted.size);
  const orphans = [...emitted].filter(a => !names.has(a));
  ok(orphans.length === 0, "every data-action the session screen draws has a handler — orphans: " + orphans.join(", "));
  ok(emitted.has("toggleWatch") && names.has("toggleWatch"),
     "including the ❗, which is the one that shipped without one");
}

/* ---- THE BREAKPOINT HAS TO BE CALLED, NOT JUST BE CORRECT ----------------

   layoutFor() was written, unit-tested, and imported by nobody: main.js still
   measured the viewport with its own older rule, so state.isTablet and
   state.tightColumn stayed undefined and every iPad held UPRIGHT drew the
   phone layout. The pure function passed its test; the app did not call it.

   So assert the wiring instead of the opinion: move the viewport, repaint,
   read the state back. */
{
  const at = (w, h) => {
    window.innerWidth = w; window.innerHeight = h;
    main.render();
    return { isWide: main.state.isWide, isTablet: main.state.isTablet,
             tightColumn: main.state.tightColumn };
  };
  const ipad = at(810, 1080), want = layout.layoutFor(810, 1080);
  ok(ipad.isWide === want.isWide && ipad.isTablet === want.isTablet
     && ipad.tightColumn === want.tightColumn,
     "a repaint sets all three flags from layoutFor — upright iPad got " + JSON.stringify(ipad));
  ok(ipad.isWide === true && ipad.tightColumn === true,
     "an upright iPad is wide with a tight column, not the phone layout");
  const phone = at(393, 852);
  ok(phone.isWide === false && phone.isTablet === false && phone.tightColumn === false,
     "a phone is still a phone: " + JSON.stringify(phone));
  const desk = at(1440, 900);
  ok(desk.isWide === true && desk.isTablet === false && desk.tightColumn === false,
     "a desktop still gets desktop proportions: " + JSON.stringify(desk));
  window.innerWidth = 1200; window.innerHeight = 800;
}

/* ---- AND THE LIST HAS TO BE PUT BACK ------------------------------------

   sessionListScrollIntoView was written, exported, and called by nobody, so the
   exercise list still came back scrolled to the top on every phase change and
   the current move still walked off the bottom. Same shape of bug as the
   breakpoint: the helper was right, the call site was missing.

   Watch for the query it makes, rather than for a scroll position the shim
   cannot have. */
{
  const asked = [];
  const realQS = testRoot.querySelector;
  testRoot.querySelector = (sel) => { asked.push(sel); return null; };
  engine.exitSession();
  main.actions.goExplore("monday");
  main.state.inSession = true;
  main.render();
  testRoot.querySelector = realQS;
  main.state.inSession = false;
  ok(asked.includes("[data-ex-list]"),
     "painting the session screen asks the list to re-centre — selectors seen: " + asked.join(" "));
}

/* ---- THE QUIZ PAYS FOR, AND KEEPS SHOWING, THE QUESTION SHE ANSWERED -----

   The real tap path. A right answer masters the question, and the question
   used to be re-chosen on every render by "ask something she has not
   mastered" — so the tap that paid for one question redrew the card as
   another, and the ✓ sat on options she had never read. */
{
  localStorage.clear(); store.migrate();
  engine.exitSession();
  Object.assign(engine.sess, { phase: "done", running: false, explore: false, dayKey: "monday",
    savedEntry: { app: "x", dayKey: "monday", isoDate: new Date().toISOString(), ledger: [] }, savedKey: null });
  const before = svm.buildSessionVM({ isWide: true, detailEx: null });
  const shown = svm.coachQuizPool().find(q => q.q === before.quizQuestion);
  ok(shown, "the finish screen shows a question from the pool");
  const right = shown.opts.findIndex(o => o.ok);
  main.actions.quizPick(String(right));
  ok((store.loadQuiz().qLedger[shown.ledgerKey] || {}).mastered === true,
     "the tap pays and masters the question that was on screen");
  ok(engine.sess.quizXp > 0, "and banks XP for it: " + engine.sess.quizXp);
  const after = svm.buildSessionVM({ isWide: true, detailEx: null });
  ok(after.quizQuestion === before.quizQuestion,
     "the card still shows the question she answered — got " + JSON.stringify(after.quizQuestion));
  ok(/^Nailed it!/.test(after.quizFeedback), "and says so: " + JSON.stringify(after.quizFeedback));
  engine.exitSession();
  localStorage.clear(); store.migrate();
}

/* --- PHONE TODAY: "See the N blocks ▾" is hers (R4 PR 4) ------------------
   The fold is a view of her own day card and stores nothing, so it opens with
   no PIN; and because its state lives in main.js, the repaint that follows a
   block tap does not snap it shut. Tapped the real way, through the click
   dispatcher. */
{
  gate.lockGate(); resetGateState();
  ok(gate.UNGATED_ACTIONS.includes("toggleBlocks"), "toggleBlocks is on the kid-safe list");
  const was = !!main.state.blocksOpen;
  ok(was === false, "the phone block list starts folded");
  fireEvent("click", clickTarget("toggleBlocks"));
  ok(main.state.gateAsk === null, "unfolding the blocks asks nobody");
  ok(main.state.blocksOpen === true, "and the list actually opens");
  fireEvent("click", clickTarget("toggleBlock", "warmup"));
  fireEvent("click", clickTarget("toggleBlock", "warmup"));
  ok(main.state.blocksOpen === true, "tapping a block inside it does not fold it again");
  fireEvent("click", clickTarget("toggleBlocks"));
  ok(main.state.blocksOpen === false, "and it folds again");
  resetGateState();
}

/* --- FINISH SCREEN: "See every move ▾" is hers (R4 PR 5) -----------------
   The per-move list and the exact counts sit behind one button. It is a view
   of her own finish screen and stores nothing, so it opens with no PIN; its
   state lives in main.js, so a repaint (any other tap) does not shut it.
   Tapped the real way, through the click dispatcher. */
{
  gate.lockGate(); resetGateState();
  ok(gate.UNGATED_ACTIONS.includes("toggleMoveReview"), "toggleMoveReview is on the kid-safe list");
  ok(main.state.moveReviewOpen === false, "the move review starts folded");
  fireEvent("click", clickTarget("toggleMoveReview"));
  ok(main.state.gateAsk === null, "opening it asks nobody");
  ok(main.state.moveReviewOpen === true, "and it actually opens");
  main.actions.toggleWatch(); main.actions.toggleWatch();
  ok(main.state.moveReviewOpen === true, "another tap's repaint does not fold it");
  fireEvent("click", clickTarget("toggleMoveReview"));
  ok(main.state.moveReviewOpen === false, "and it folds again");
  /* Left open, it does not follow her into the next session: every finish
     screen opens folded. */
  fireEvent("click", clickTarget("toggleMoveReview"));
  ok(main.state.moveReviewOpen === true, "opened again and left open");
  main.state.readiness = null; main.state.inSession = false; engine.exitSession();
  // The stub DOM has no session ring; the per-second tick writes skip it.
  const realGetById = document.getElementById;
  document.getElementById = (id) => (/^s-/.test(id) ? null : realGetById(id));
  main.actions.goSession(TODAY);
  ["q_sleep", "q_light", "q_ready", "q_pain"].forEach(q => main.actions.rAnswer(q + "|yes"));
  main.actions.rResultCta("continue");
  ok(main.state.inSession === true && main.state.moveReviewOpen === false, "the next session starts with the move review folded");
  // Let the runner reach its first await before stopping it, then wait for finalize.
  await new Promise(r => setTimeout(r, 300));
  engine.endFromStop("break");
  for (let i = 0; i < 100 && engine.sess.phase !== "done"; i++) await new Promise(r => setTimeout(r, 100));
  ok(engine.sess.phase === "done", "that session reaches its finish screen");
  const nextFinish = sscreen.sessionScreen(svm.buildSessionVM(main.state));
  ok(main.state.moveReviewOpen === false && !/data-move-review/.test(nextFinish),
     "and its finish screen opens with See every move folded");
  engine.exitSession(); main.state.inSession = false; main.state.pendingSession = null;
  document.getElementById = realGetById;
  localStorage.clear(); store.migrate();
  resetGateState();
}

/* --- THE LIGHT AFTER THE FOUR QUESTIONS IS BROUGHT INTO VIEW, ONCE (R4 PR 4)
   The same one-shot as the body-map result: only the answer that completes the
   four scrolls; an answer changed afterwards does not jump the page. */
{
  let scrolled = 0;
  const card = { scrollIntoView() { scrolled++; } };
  const qs = testRoot.querySelector;
  testRoot.querySelector = (sel) => (sel === "[data-body-result]" ? card : null);
  main.state.readiness = rvm.newReadinessFlow("wednesday");
  ["q_sleep", "q_light", "q_ready"].forEach(q => main.actions.rAnswer(q + "|yes"));
  ok(scrolled === 0, "no scroll while questions are still open");
  main.actions.rAnswer("q_pain|yes");
  ok(main.state.readiness.readinessDone && scrolled === 1, "the answer that completes the four brings the light into view");
  main.actions.rAnswer("q_sleep|no");
  ok(scrolled === 1, "changing an answer afterwards does not scroll again");
  testRoot.querySelector = () => null;
  main.state.readiness = rvm.newReadinessFlow("wednesday");
  ["q_sleep", "q_light", "q_ready", "q_pain"].forEach(q => main.actions.rAnswer(q + "|yes"));
  ok(main.state.readiness.readinessDone, "with no card in the page the scroll is skipped, nothing throws");
  testRoot.querySelector = qs;
  main.state.readiness = null;
}

/* --- THE RIPPLES / SNOW SWITCH (R5) ------------------------------------------
   A grown-up setting like the other switches: behind the same gate, named in
   GATE_REASON, on by default — and a backup written before the setting existed
   restores with it ON (a missing key is on, never off). */
{
  gate.lockGate(); resetGateState();
  store.updateSettings({ heroDecorOn: true });
  ok(!gate.UNGATED_ACTIONS.includes("toggleHeroDecor") && typeof gate.GATE_REASON.toggleHeroDecor === "string",
     "the ripples / snow switch is gated, with a reason the gate can name");
  main.actions.toggleHeroDecor();
  ok(store.settings.heroDecorOn === true && main.state.gateAsk === "toggleHeroDecor",
     "a locked tap on the ripples / snow switch asks for a grown-up and changes nothing");
  main.actions.answerGate(TEST_PIN);
  ok(store.settings.heroDecorOn === false && store.loadSettings().heroDecorOn === false,
     "after the grown-up check it is off, and saved off");
  ok(tvm.buildTodayVM({ expanded: {}, isWide: true }).heroDecorOn === false, "and the screens read it as off");
  main.actions.toggleHeroDecor();
  ok(store.settings.heroDecorOn === true, "switched again (still unlocked), it is back on");
  gate.lockGate(); resetGateState();

  /* An old backup: its settings carry no heroDecorOn at all. */
  localStorage.clear(); store.migrate();
  ok(store.DEFAULT_SETTINGS.heroDecorOn === true && store.loadSettings().heroDecorOn === true, "a fresh device starts with it on");
  store.updateSettings({ athleteName: "Old Backup" });
  const payload = store.exportProfileData();
  const sKey = sport.STORAGE_KEYS.settings;
  delete payload.data[sKey].heroDecorOn;
  localStorage.clear(); store.migrate();
  store.importProfileData(payload, { force: true });
  const raw = JSON.parse(localStorage.getItem(sKey) || "{}");
  ok(raw.athleteName === "Old Backup" && !("heroDecorOn" in raw),
     "the old backup's settings were restored as written, with no heroDecorOn in them");
  ok(store.loadSettings().heroDecorOn === true, "and the restored settings read the ripples / snow as ON");
  localStorage.clear(); store.migrate();
  resetGateState();
}

/* ---- ONE PICK PER PRIZE DRAW (Nov 2026) -----------------------------------
   The ✕ used to close the draw and throw it away, so opening it again dealt
   three new envelopes and a second pick. The draw and the pick are kept. */
{
  localStorage.clear(); store.migrate();
  const ov = await import(base + "screens/overlays.js");
  const lvlXp = n => { let x = 0; for (let i = 1; i < n; i++) x += data.levelCost(i); return x; };
  store.saveJourney({ xp: 0, sessionXp: 0, prizesWon: [], pendingDraws: 0 });
  store.addXp(lvlXp(2));
  ok(store.pendingDrawCount() === 1, "one level gained: one draw owed");
  main.actions.openPrizeDraw();
  const dealt = main.state.prizeDraw.cards.map(c => c.label).join("|");
  ok(/data-action="closePrizeDraw"/.test(ov.prizeDrawHtml(main.state.prizeDraw)), "before a pick, the ✕ is there");
  main.actions.pickPrize(1);
  ok(!/data-action="closePrizeDraw"/.test(ov.prizeDrawHtml(main.state.prizeDraw)), "after a pick, the ✕ is gone");
  main.actions.closePrizeDraw();
  main.actions.openPrizeDraw();
  ok(main.state.prizeDraw.cards.map(c => c.label).join("|") === dealt && main.state.prizeDraw.picked === 1,
     "closed and opened again: the same envelopes, the same pick");
  main.actions.pickPrize(0);
  ok(main.state.prizeDraw.picked === 1, "a second tap cannot change the pick");
  main.state.prizeDraw = null;   // the app closed
  ok(store.loadOpenDraw().picked === 1, "the pick is saved on the device");
  main.actions.openPrizeDraw();
  ok(main.state.prizeDraw.picked === 1, "after the app closes, the pick comes back");
  ok(/data-action="closePrizeDraw"/.test(ov.prizeDrawHtml({ ...main.state.prizeDraw, waiting: true })),
     "the waiting-for-the-other-device message keeps its ✕");
  const won = main.state.prizeDraw.cards[1].label;
  main.actions.claimPrize();
  ok(store.loadJourney().prizesWon.length === 1 && store.loadJourney().prizesWon[0].label === won,
     "the picked prize is the one added");
  ok(store.loadOpenDraw() === null && store.pendingDrawCount() === 0, "claimed: the saved draw is cleared");

  /* A saved draw goes stale when a prize is claimed some other way (the other
     device's claim arriving in a merge): the next level deals new envelopes. */
  store.addXp(data.levelCost(2));
  ok(store.pendingDrawCount() === 1, "a second level: one draw owed");
  main.actions.openPrizeDraw(); main.actions.pickPrize(2); main.actions.closePrizeDraw();
  { const j = store.loadJourney(); j.prizesWon = [{ icon: "🎁", label: "from the iPad", date: "2026-11-04", redeemed: false, id: "x" }, ...j.prizesWon]; store.saveJourney(j); }
  store.addXp(data.levelCost(3));
  ok(store.pendingDrawCount() === 1, "the other device claimed it, a third level owes a new draw");
  main.actions.openPrizeDraw();
  ok(main.state.prizeDraw.picked === null && /data-action="closePrizeDraw"/.test(ov.prizeDrawHtml(main.state.prizeDraw)),
     "the stale draw is not shown again: three new envelopes, nothing picked");
  main.actions.closePrizeDraw();
  localStorage.clear(); store.migrate();
}

console.log(`✓ action-layer tests passed (${passed} assertions)`);
process.exit(0);
