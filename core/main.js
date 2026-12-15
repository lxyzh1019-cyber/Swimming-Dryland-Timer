/* ============================================================
   MAIN — app state, render dispatcher, event delegation, boot.
   Screens are innerHTML render functions in js/screens/*; their
   dynamic values come from pure view-model builders in js/vm/*.
   Buttons carry data-action / data-arg attributes handled by one
   delegated click listener below.
   ============================================================ */

import { migrate, settings, updateSettings, saveReadiness, appendReadinessLog, addXp, patchSession, pendingDrawCount, saveOpenDraw, onStorageError, payQuizQuestion, quizQuestionKey, REDEEM_UNDO_MS, migratePrizeAmnesty } from "./store.js";
import { edmontonDayKey, escapeHtml, kidButton, todayISODate } from "./util.js";
import { APP_NAME, ATHLETE_DEFAULT, COPY } from "./sport.js";
import { DAYS } from "./data.js";
import { heldLightToday } from "./engine.js";
import { restoreFromCloud, publishJourney, publishReadiness } from "./sync.js";
import { downloadBackup, restoreBackupFile } from "./backup.js";
import { buildTodayVM, journeyPathScrollIntoView } from "./vm/today.js";
import { layoutFor } from "./layout.js";
import { todayWide, todayNarrow } from "./screens/today.js";
import { page, shellWithRail, bottomNav } from "./screens/shell.js";
import { newReadinessFlow, answerQuestion, setZoneSev, resetBodyCheck, confirmGrownup, buildReadinessVM, mayStartFromReadiness } from "./vm/readiness.js";
import { readinessScreen } from "./screens/readiness.js";
import * as engine from "./engine.js";
import { buildSessionVM, sessionQuizOf, sessionListScrollIntoView } from "./vm/session.js";
import { sessionScreen, updateSessionTick } from "./screens/session.js";
import { buildQuizDeck, answerQuizDeck, finishQuizDeck, quizDeckHtml, newPrizeDraw, claimPrize, prizeDrawHtml } from "./screens/overlays.js";
import { buildProgressVM, toggleRedeem } from "./vm/progress.js";
import { progressScreen } from "./screens/progress.js";
import { buildGrownupVM, exportCsv } from "./vm/grownup.js";
import { weekReport, summaryMailto } from "./vm/report.js";
import { myWeekScreen, reportFile } from "./screens/report.js";
import { grownupScreen } from "./screens/grownup.js";
import { requireGrownup, answerPin, choosePin, allowPinChoice, clearPinChoice,
         pinRefusalReason, gateMode, lockGate, gateUnlocked, unlockByPasskey,
         hasGrownupPin, isFreshDevice, PIN_MIN_DIGITS, PIN_MAX_DIGITS,
         GATE_REASON, GATE_UNLOCK_MS, setBootstrapState, bootstrapState, gateNeedsOfflineSetup } from "./gate.js";
import { passkeySupported, hasPasskey, enrollPasskey, verifyPasskey, forgetPasskey } from "./passkey.js";
import { loadSessions, loadDayProgress } from "./store.js";
import { setStationStep as storeSetStationStep, askStepUp, answerStepUp, resetStepClock } from "./store.js";
import { saveSplitCheck as storeSaveSplitCheck, markReportSent } from "./store.js";
import * as video from "./video.js";
import { loadGate, saveGate, loadLadderRungs, saveLadderRungs, loadTracker, saveTracker, getCurrentTrackerWeek, setEngagementPick, switchProfile, addProfile, renameProfile, activeProfileId, LS_SESSIONS, recordFormVerdict, repairPrizeWallet, redeemedPrizesForReview, restorePrize, markPrizeUsed } from "./store.js";

export const state = {
  nav: "today",                 // 'today' | 'progress' | 'grownup'
  grownupTab: "overview",       // 'overview' | 'report' | 'analytics' | 'coaching' | 'formcheck' | 'library' | 'settings'
  guOpen: {},                   // Grown-up folds left open (data-gu-fold key → true), kept across redraws
  gateAsk: null,                // the pending grown-up action, or null
  gateError: "",                // "that's not it" after a wrong answer
  gatePayload: null,            // the argument the pending action was called with
  pendingAction: null,          // { name, arg } — re-run once a grown-up is here
  gateWantsNewPin: false,       // "Forgot the PIN?" — the passkey is the way through
  gateBusy: false,              // a passkey ceremony is in flight
  passkeyNote: "", passkeyNoteOk: false,   // result line under the passkey row
  prizeReviewOpen: false,       // the redeemed-prize review list
  gsScope: "week",
  logScope: "week",
  progressScope: "4w",          // '4w' | 'month' | 'quarter' — Progress period board
  formCheckMonth: null,         // 'YYYY-MM' — Form Check month being reviewed (null = current)
  expanded: {},                 // day-card block expansion
  selectedDay: null,            // monday..sunday
  startNote: "",                // one-line reason a GO could not start, shown on the day card
  redoPartials: false,          // this GO also wants back the moves she cut short
  inSession: false,
  readiness: null,              // active readiness-check flow state (null = not in flow)
  pendingSession: null,         // { light, dayKey } — readiness → session handoff
  quizDeck: null,
  prizeDraw: null,
  detailOverlay: false,
  detailEx: null,
  moveReviewOpen: false,        // the finish screen's "See every move" list
  stepAsk: { picked: [], sent: false },   // the finish screen's "ready to step up?" picks (not saved until sent)
  reportMailOpened: null,       // round 16 PR 2: the report week (Monday ISO) she just sent from this finish screen
  myWeek: null,                 // R2: her "My week" layer — { atEnd, sent, busy, note } while open (not saved)
  parentEmailNote: "", parentEmailNoteOk: false,   // result line under the parent email (Grown-up › Overview)
  pendingParts: null,           // which training parts the next GO runs (null = all that is left)
  chain: false,                 // "All together": the stretch's finish screen offers "Keep going"
  blocksOpen: false,            // phone Today: the day card's blocks, folded until she opens them (not saved)
  weather: null,                // { icon, temp, caption } once fetched
  appVersion: "",               // the service-worker cache this device runs, e.g. "splash-v35"
  backupNote: "", backupNoteOk: false,   // result line under Backup & restore
  walletRepairNote: "",         // result line under the prize wallet repair
  pendingRestore: null,         // { file, from, to } — a backup from another athlete, awaiting confirmation
  storageError: null,           // { name } — set when a write is rejected (disk full)
  /* Set from layoutFor() on every paint — see computeLayout. isTablet and
     tightColumn used to be absent entirely, which read as `undefined` and so as
     false: the session screen asked for them, got nothing, and every iPad drew
     the desktop proportions or the phone layout. */
  isWide: true, isTablet: false, tightColumn: false,
  railOpen: true,               // the session rail; collapsed by hand, never on its own
  watchOpen: false              // the ❗ beside the coach tip
};

const root = document.getElementById("app");
let undoTimer = null;              // repaints the prize wallet when an undo window closes

/* The one place the viewport is measured. The rule itself lives in layout.js so
   a test can ask it about a device without a browser — but a pure function
   nothing calls is just a well-tested opinion, so this is the call. */
function computeLayout() {
  return layoutFor(window.innerWidth, window.innerHeight);
}

/* ---- screen renderers (filled in phase by phase) ---- */

function renderToday() {
  const vm = buildTodayVM(state);
  const inner = state.isWide
    ? shellWithRail(vm, todayWide(vm))
    : todayNarrow(vm) + bottomNav(vm);
  root.innerHTML = page(inner);
  journeyPathScrollIntoView(root);
}

/* Set by a body-map answer, or by the answer that completes the four
   questions: the next render brings the result card (and its Start) into view.
   The card sits under the maps or the questions, below the fold on iPad
   portrait and phone, so without this the answer she just gave seemed to do
   nothing. Only after an answer — a tap inside the card (the grown-up tick, the
   light picker) must not jump the page. */
let showBodyResultNext = false;

function renderReadiness() {
  const vm = buildReadinessVM(state.readiness, state.isWide);
  root.innerHTML = page(readinessScreen(vm));
  if (showBodyResultNext && (vm.showInlineBodyResult || vm.showInlineReadinessResult)) {
    const card = root.querySelector && root.querySelector("[data-body-result]");
    if (card && typeof card.scrollIntoView === "function") card.scrollIntoView({ block: "start", behavior: "smooth" });
  }
  showBodyResultNext = false;
}

function renderSession() {
  const vm = buildSessionVM(state);
  root.innerHTML = page(sessionScreen(vm));
  // The whole screen is replaced on every phase change, so the exercise list
  // comes back scrolled to the top unless something puts it back.
  sessionListScrollIntoView(root);
}

engine.onSessionUpdate(kind => {
  if (!state.inSession) return;
  if (kind === "tick") updateSessionTick(buildSessionVM(state));
  else renderSession();
});

/* A write that never reached storage used to be invisible. It now surfaces
   here until the app is reloaded, so nobody keeps training into a full disk
   believing it's being recorded. */
function storageBannerHtml() {
  if (!state.storageError) return "";
  return `<div role="alert" style="position:fixed;left:0;right:0;bottom:0;z-index:200;background:var(--stop-wash);border-top:3px solid var(--stop);padding:12px 16px;display:flex;align-items:center;gap:12px;justify-content:center;font-family:var(--font-ui);">
    <span style="font-size:20px;">⚠️</span>
    <span style="font-weight:800;font-size:14px;color:var(--stop-ink);line-height:1.4;max-width:640px;">This device's storage is full, so the last thing ${escapeHtml(state.storageError.name)} did wasn't saved. Free up space on the device (or clear other sites' data) — sessions won't be recorded until then.</span>
    <button type="button" data-action="dismissStorageError" style="${kidButton("stop", { px: 19 })}padding:0 14px;">Dismiss</button>
  </div>`;
}

/* The grown-up gate, drawn over whatever screen asked for it — the pain-severity
   confirmation lives on her readiness screen, the prize repair in the Grown-up
   Zone, and both need the same question. */
function gateHtml() {
  if (!state.gateAsk) return "";
  const reason = GATE_REASON[state.gateAsk] || "continue";
  const mode = gateMode(state.gateWantsNewPin);
  const inputStyle = "width:100%;min-height:48px;border:2px solid var(--hairline);border-radius:12px;padding:0 14px;font-size:18px;font-weight:900;font-family:inherit;box-sizing:border-box;";
  /* The one button look (R5) at the grown-up 48px: the main colour for the
     action, the calm neutral slots for Cancel and the passkey set-up. */
  const btn = (action, label, primary) => `<button type="button" data-action="${action}"${state.gateBusy ? " disabled" : ""} style="${primary
    ? "flex:1;" + kidButton("primary", { minH: 48, px: 15 })
    : kidButton("neutral", { minH: 48, px: 14 }) + "padding:0 16px;"}">${label}</button>`;

  /* Three shapes, one card: confirm with the device passkey, type the PIN, or
     choose one. There is no arithmetic question any more — see js/gate.js. */
  const body =
    mode === "pin" ? `
      <div style="font-size:15px;font-weight:800;color:var(--ink);margin-bottom:10px;">Enter the grown-up PIN.</div>
      <input type="password" inputmode="numeric" autocomplete="off" data-input="gatePin" style="${inputStyle}" placeholder="PIN">`
    : mode === "checking" ? `
      <div style="font-size:15px;font-weight:800;color:var(--ink);margin-bottom:4px;">Checking for this family's history…</div>
      <div style="font-size:13px;font-weight:700;color:var(--ink-soft);line-height:1.5;">This device has no training on it yet. Before it offers to set a new grown-up PIN, it checks whether the family already has one — a wiped or brand-new iPad looks identical to a first-ever setup until that answer comes back. One moment.</div>`
    : mode === "setPin" ? `
      ${gateNeedsOfflineSetup() ? `<div style="background:var(--sun-wash);border:2px solid var(--sun);border-radius:12px;padding:11px 13px;margin-bottom:10px;font-size:13px;font-weight:800;color:var(--sun-ink);line-height:1.45;">⚠️ This device could not reach the family's saved history, so it cannot tell whether a grown-up PIN already exists somewhere else. Setting one here creates a NEW setup. If this family has used the app before, connect to the internet and reopen the app instead.</div>` : ""}
      <div style="font-size:15px;font-weight:800;color:var(--ink);margin-bottom:4px;">Choose a grown-up PIN.</div>
      <div style="font-size:13px;font-weight:700;color:var(--ink-soft);line-height:1.5;margin-bottom:10px;">${PIN_MIN_DIGITS}–${PIN_MAX_DIGITS} digits. It stays on this device — never in a backup file, never sent anywhere. Pick one she doesn't know.${hasPasskey() ? "" : ` <strong>There is no passkey on this device yet, so a forgotten PIN could not be reset.</strong> Set one up below, or write the PIN down.`}</div>
      <input type="password" inputmode="numeric" autocomplete="off" data-input="gateNewPin" style="${inputStyle}" placeholder="New PIN">
      ${passkeySupported() && !hasPasskey() ? `<div style="margin-top:10px;">${btn("enrollPasskey", "🔐 Set up a passkey on this device", false)}</div>` : ""}
      ${state.passkeyNote ? `<div style="margin-top:8px;font-size:13px;font-weight:800;line-height:1.45;color:${state.passkeyNoteOk ? "var(--mint-ink)" : "var(--stop-ink)"};">${escapeHtml(state.passkeyNote)}</div>` : ""}`
    : /* passkey */ `
      <div style="font-size:15px;font-weight:800;color:var(--ink);margin-bottom:4px;">${state.gateWantsNewPin ? "Confirm you're the grown-up, then pick a new PIN." : "Confirm you're the grown-up."}</div>
      <div style="font-size:13px;font-weight:700;color:var(--ink-soft);line-height:1.5;margin-bottom:10px;">${hasPasskey()
        ? "This device will ask for your face, fingerprint or passcode."
        : passkeySupported()
          /* THE RESTORED-DEVICE DEAD END. The PIN and the passkey are both
             device-local by design, so a second iPad, a reinstall or cleared
             browser data restores the family's history from the cloud and has
             neither. This card used to say "set one up on a device that
             already has a grown-up unlocked" — impossible, a passkey cannot
             travel — and offered only Cancel. Enrolling a passkey HERE is the
             honest way through: the platform demands Face ID / Touch ID / the
             device passcode to enrol, which is the same adult proof the
             ceremony gives, and the enrol handler then grants the PIN choice. */
          ? (state.gateWantsNewPin
              ? "There is no passkey on this device, so there is nothing yet to confirm with. Set one up now: confirming with Face ID, Touch ID or the device passcode proves a grown-up is here, and then you choose a new PIN for this device."
              : "This device has the family's training history, but no grown-up PIN has been set on it yet — the PIN and the passkey stay on the device they were made on, so a restored device starts without them. Set up a passkey now: confirming with Face ID, Touch ID or the device passcode proves a grown-up is here, and then you choose a PIN for this device.")
          : (state.gateWantsNewPin
              ? "This browser has no passkey support, so a forgotten PIN cannot be reset here. Open the app in Safari or Chrome on this device, or restore on a device that has one."
              : "This device has the family's training history but no grown-up PIN yet, and this browser has no passkey support, so there is no way to prove a grown-up is here. Open the app in Safari or Chrome on this device, or restore on a device that has one.")}</div>
      ${hasPasskey() ? btn("unlockWithPasskey", state.gateBusy ? "Waiting for the device…" : "🔐 Confirm with this device", true)
        : passkeySupported() ? btn("enrollPasskey", state.gateBusy ? "Waiting for the device…" : "🔐 Set up a passkey on this device", true) : ""}
      ${state.passkeyNote ? `<div style="margin-top:8px;font-size:13px;font-weight:800;line-height:1.45;color:${state.passkeyNoteOk ? "var(--mint-ink)" : "var(--stop-ink)"};">${escapeHtml(state.passkeyNote)}</div>` : ""}`;

  return `<div style="position:fixed;inset:0;z-index:210;background:var(--scrim);display:flex;align-items:center;justify-content:center;padding:24px;font-family:var(--font-ui);">
    <div data-stop-propagation="1" style="background:var(--surface);border-radius:var(--radius-lg);padding:22px 24px;max-width:380px;width:100%;box-shadow:var(--shadow-pop);">
      <div style="font-family:var(--font-display);font-weight:600;font-size:22px;color:var(--ink);margin-bottom:6px;">Grown-up check</div>
      <div style="font-size:13px;font-weight:800;color:var(--ink-soft);line-height:1.5;margin-bottom:14px;">A grown-up needs to be here to ${escapeHtml(reason)}.</div>
      ${body}
      ${state.gateError ? `<div role="alert" style="margin-top:8px;font-size:13px;font-weight:800;color:var(--stop-ink);line-height:1.45;">${escapeHtml(state.gateError)}</div>` : ""}
      <div style="display:flex;gap:10px;margin-top:14px;">
        ${mode === "passkey" || mode === "checking" ? "" : btn("submitGate", mode === "setPin" ? "Set PIN" : "Unlock", true)}
        ${btn("cancelGate", "Cancel", false)}
      </div>
      ${mode === "pin" ? `<button type="button" data-action="forgotPin" style="margin-top:10px;background:none;border:none;padding:4px;color:var(--ink-soft);font-weight:800;font-size:13px;text-decoration:underline;cursor:pointer;font-family:inherit;">Forgot the PIN?</button>` : ""}
    </div>
  </div>`;
}

function overlaysHtml() {
  let html = storageBannerHtml();
  html += gateHtml();
  if (state.quizDeck) html += quizDeckHtml(state.quizDeck);
  if (state.prizeDraw) html += prizeDrawHtml(state.prizeDraw);
  if (state.myWeek) html += myWeekScreen({ model: weekReport(todayISODate()), ...state.myWeek });
  return html;
}

/* WHAT A FULL RE-RENDER WOULD LOSE, and how it is given back.

   Every render replaces the whole page. That is the simplest possible model
   and it has one cost: anything the DOM was holding that the state was not.
   A half-typed athlete name, a prize being written, the caret position, the
   scrolled position of a tab strip — a background render (the weather
   arriving, a cloud restore finishing, the redeem-undo timer retiring a
   button, a passkey ceremony completing) wiped all of them mid-keystroke.
   Inputs are addressed by `data-input` (and `data-key` where one name covers a
   row of fields), so the same field can be found again in the new page. */
function captureFocus() {
  const el = typeof document !== "undefined" ? document.activeElement : null;
  if (!el || !el.dataset || !el.dataset.input || el.type === "file") return null;
  return { input: el.dataset.input, key: el.dataset.key || "", value: el.value,
           start: el.selectionStart, end: el.selectionEnd };
}
function captureScroll() {
  return [...(root.querySelectorAll("[data-tab-scroll]") || [])].map(el => el.scrollLeft || 0);
}
function restoreView(focus, scroll) {
  [...(root.querySelectorAll("[data-tab-scroll]") || [])].forEach((el, i) => { if (scroll[i]) el.scrollLeft = scroll[i]; });
  if (!focus) return;
  const sel = `[data-input="${focus.input}"]` + (focus.key ? `[data-key="${focus.key}"]` : "");
  const el = root.querySelector(sel);
  if (!el) return;
  if (el.value !== focus.value) el.value = focus.value;
  try {
    el.focus({ preventScroll: true });
    if (focus.start != null && typeof el.setSelectionRange === "function") el.setSelectionRange(focus.start, focus.end);
  } catch (e) { /* a field that cannot take a selection (number inputs in some browsers) — the value is what matters */ }
}

export function render() {
  const focus = captureFocus();
  const scroll = captureScroll();
  // "My week" (R2) keeps her place through a redraw (a note, a rotation, a
  // banner): its note and Send sit at the bottom, where she tapped.
  const mw = typeof root.querySelector === "function" ? root.querySelector("[data-my-week-scroll]") : null;
  const mwTop = mw ? mw.scrollTop : 0;
  paint();
  restoreView(focus, scroll);
  if (mwTop && state.myWeek) {
    const el = root.querySelector("[data-my-week-scroll]");
    if (el) el.scrollTop = mwTop;
  }
}

function paint() {
  Object.assign(state, computeLayout());
  if (state.readiness) { renderReadiness(); }
  else if (state.inSession) { renderSession(); }
  else if (state.nav === "progress") {
    const railVm = buildTodayVM(state);
    const pvm = buildProgressVM(state);
    root.innerHTML = page(state.isWide
      ? shellWithRail(railVm, progressScreen(pvm))
      : `<div style="display:flex;background:var(--surface);border-radius:24px;box-shadow:var(--shadow-frame);overflow:hidden;">${progressScreen(pvm)}</div>` + bottomNav(railVm));
  }
  else if (state.nav === "grownup") {
    const railVm = buildTodayVM(state);
    const gvm = buildGrownupVM(state);
    root.innerHTML = page(state.isWide
      ? shellWithRail(railVm, grownupScreen(gvm))
      : `<div style="display:flex;background:var(--surface);border-radius:24px;box-shadow:var(--shadow-frame);overflow:hidden;">${grownupScreen(gvm)}</div>` + bottomNav(railVm));
  }
  else { renderToday(); }
  const ov = overlaysHtml();
  if (ov) root.insertAdjacentHTML("beforeend", ov);
  // A week that fits on one screen has no bottom to scroll to: Send is on.
  if (state.myWeek && !state.myWeek.atEnd && typeof root.querySelector === "function") {
    const sc = root.querySelector("[data-my-week-scroll]");
    if (sc && sc.scrollHeight > 0 && sc.scrollHeight <= sc.clientHeight + 24) setTimeout(() => dispatch("myWeekAtEnd"), 0);
  }
  // The force-line check's clip panels live through a redraw (round 16 PR 3).
  video.mountForceLine(root);
}

/* ---- delegated actions ---- */

/* ---- the action layer, and the ONE place authorization happens ----------

   Every mutating action used to carry its own `gate("…")` call, backed by a
   hand-maintained 23-entry re-run table. That made protection opt-in: the click
   dispatcher looked an action up and invoked it with no check of its own, so
   `requireGrownup`'s deny-by-default never ran for an action whose author
   forgot the line. Two handlers — the athlete-name field and the backup-file
   picker — never went through the action layer at all, which is how restoring a
   backup over live history came to ask nobody.

   So there is now exactly one way in. `dispatch` is it: the click listener, the
   input and change listeners, and a direct call from a test all arrive here,
   and an action's body cannot run until this function says so. Adding an action
   to RAW without a thought about authorization gets you a GATED action, because
   deny-by-default is applied here rather than remembered per action. */
const RAW = {};

/* THE ONE PLACE A URL IS OPENED (round 16 PR 2): the weekly report's mailto.
   An object, so a test can put its own openUrl in and capture the URL. */
export const opener = {
  openUrl(url) {
    if (typeof window !== "undefined" && window.location) window.location.href = url;
  }
};

/* THE ONE PLACE A FILE IS SHARED (R2, 13 Dec 2026): her week as one HTML
   file through the share sheet. An object, so a test can put its own in. */
export const sharer = {
  makeFile(text, name) { return typeof File === "function" ? new File([text], name, { type: "text/html" }) : null; },
  canShareFiles(files) {
    const nav = typeof navigator !== "undefined" ? navigator : null;
    try { return !!(nav && nav.share && nav.canShare && files.every(Boolean) && nav.canShare({ files })); }
    catch (e) { return false; }
  },
  share(data) { return navigator.share(data); }
};

/* Actions whose answer depends on the ARGUMENT, not just the name. A rule here
   is the WHOLE answer for that action — none of them appears in
   UNGATED_ACTIONS, because "sometimes safe" is not the same as "safe", and an
   action listed in both places would be permanently open. */
const CHILD_MAY = {
  // Moving around the app is hers; opening the Grown-up Zone is not.
  nav: arg => arg !== "grownup",
  // Turning the safety voice back ON never needs a grown-up. Turning it off does.
  toggleSafetyVoice: () => settings.safetyVoiceOn === false,
  // Withdrawing a severity-3 confirmation is always allowed; giving one is not.
  rGrownupOk: () => !!(state.readiness && state.readiness.grownupOk),
  // "Rest 1–2 min, then re-check" wipes the marks. A mild report (1–2) is hers
  // to redo; a severity-3 report is a pain record a grown-up has to see, and
  // clearing it used to be one ungated tap on the same button.
  rRetryCheck: () => { const s = Number(state.readiness && state.readiness.severity) || 0; return s > 0 && s < 3; }
};

function childMay(name, arg) {
  const rule = CHILD_MAY[name];
  return typeof rule === "function" ? !!rule(arg) : false;
}

/* True when this call may proceed with no grown-up present. */
function mayProceed(name, arg) {
  return childMay(name, arg) || requireGrownup(name);
}

/* Put the challenge up and remember what she was trying to do, so a grown-up
   who unlocks does not then have to go and find the button again. */
function askGrownup(name, arg) {
  state.gateAsk = name;
  state.gatePayload = arg;
  state.pendingAction = { name, arg };
  state.gateError = "";
  render();
}

export function dispatch(name, arg, el) {
  const fn = RAW[name];
  if (!fn) return;                    // a typo'd data-action: nothing to authorize
  if (!mayProceed(name, arg)) { askGrownup(name, arg); return; }
  return fn(arg, el);
}

/* The only way an action gets into the table. Registration cannot bypass the
   guard, because the guard is on dispatch rather than on registration — which
   is what lets a test register a brand-new mutating action and prove it is
   blocked, rather than asserting that requireGrownup("unknown") returns false
   and calling that a boundary. */
export function defineAction(name, fn) { RAW[name] = fn; }
export function actionNames() { return Object.keys(RAW); }

/* Exported so the test suite can drive the action layer directly — several of
   the defects this app has shipped lived here and are invisible from rendered
   markup. Every property is a call into `dispatch`, so driving it directly is
   driving the real path, not a shortcut around it. */
export const actions = new Proxy(RAW, {
  get: (_t, name) => (typeof name === "string" ? (arg, el) => dispatch(name, arg, el) : undefined)
});

/* THE UNLOCK ENDS ON SCREEN, not at the next tap. gateUnlocked() answers by
   the clock, so a page rendered while unlocked stayed up — Settings, the
   backup button, the prize review — until something else caused a render,
   however long after the five minutes that was. The timer repaints the moment
   the unlock lapses; the repaint then shows the locked Zone, because the
   screens ask gateUnlocked() themselves. Exported for the test that proves
   the timer is armed on unlock and dropped on lock. */
let gateTimer = null;
function armGateExpiry() {
  clearTimeout(gateTimer);
  gateTimer = setTimeout(() => { gateTimer = null; if (!gateUnlocked()) render(); }, GATE_UNLOCK_MS + 250);
}
function dropGateExpiry() { clearTimeout(gateTimer); gateTimer = null; }
export function gateExpiryArmed() { return gateTimer != null; }

/* Close the challenge and re-run whatever she asked for, now that a grown-up is
   here. The re-run goes back through dispatch, so an unlock that somehow did not
   take cannot slip an action past. */
function finishUnlock() {
  if (gateUnlocked()) armGateExpiry();
  const p = state.pendingAction;
  state.gateAsk = null;
  state.gateError = "";
  state.pendingAction = null;
  state.gatePayload = null;
  state.gateWantsNewPin = false;
  state.gateBusy = false;
  if (p) dispatch(p.name, p.arg);
  render();
}

/* The actions themselves. Not one of them checks authorization: that is
   dispatch's job, above, and duplicating it here is exactly the arrangement
   that let seventeen of them forget. */
Object.assign(RAW, {
  nav(arg) {
    // Leaving drops the unlock, so coming back asks again — the five-minute
    // expiry is a backstop, not the mechanism. (Getting IN is CHILD_MAY's job.)
    if (arg !== "grownup" && state.nav === "grownup") {
      lockGate(); dropGateExpiry();
      state.prizeReviewOpen = false;
      state.walletRepairNote = ""; state.backupNote = "";
    }
    state.nav = arg;
    render();
  },
  dismissStorageError() { state.storageError = null; render(); },
  // Switching athlete swaps every storage namespace; a reload is the only way
  // to be sure no module is still holding the previous kid's data.
  pickAthlete(arg) {
    if (arg !== activeProfileId() && switchProfile(arg)) location.reload();
  },
  addAthlete() {
    // Gated BEFORE the input is read, so the re-run after unlocking reads the
    // field as it stands then rather than replaying a stale value.
    const inp = root.querySelector('[data-input="newProfile"]');
    const name = (inp && inp.value || "").trim();
    if (!name) return;
    const id = addProfile(name);
    if (id && switchProfile(id)) location.reload();
  },
  selectDay(arg) { state.selectedDay = arg; state.expanded = {}; state.startNote = ""; state.redoPartials = false; render(); },
  toggleBlock(arg) { state.expanded[arg] = !state.expanded[arg]; render(); },
  // Phone Today: "See the N blocks ▾" / "Hide the blocks ▴". A view of her own card; stores nothing.
  toggleBlocks() { state.blocksOpen = !state.blocksOpen; render(); },
  /* Every one of these lives in the Grown-up Zone and changes how her sessions
     run or what gets recorded. All of them were reachable by anyone holding the
     phone; the gate is on the ACTION, so hiding the control was never what was
     protecting them — and now doesn't need to be. */
  toggleCoachVoice() {
    updateSettings({ coachSpeechOn: settings.coachSpeechOn === false }); render();
  },
  toggleTimerSounds() {
    updateSettings({ timerSoundsOn: settings.timerSoundsOn === false }); render();
  },
  /* The ripples / snow behind the hero cards (R5). On unless switched off. */
  toggleHeroDecor() {
    updateSettings({ heroDecorOn: settings.heroDecorOn === false }); render();
  },
  toggleSafetyVoice() {
    // Safety cues are the point of the readiness system, so turning them OFF is
    // a grown-up decision. Turning them back on never needs one.
    updateSettings({ safetyVoiceOn: settings.safetyVoiceOn === false });
    render();
  },
  /* ---- the three parts of today (round 16, R4) ----
     The stretch has no Body Check. The Body Check comes before the first
     TRAINING part, and its light holds for the day: a second part starts on
     it without asking again (heldLightToday — null after a pain stop, so the
     check runs again then, as before). */
  startMorning() {
    state.startNote = ""; state.redoPartials = false; state.readiness = null;
    state.detailOverlay = false; state.detailEx = null;
    launchSession({ dayKey: edmontonDayKey(), mode: "morning" });
  },
  goPart(arg) {
    const parts = arg === "warmup" || arg === "main" ? [arg] : null;
    state.chain = false;
    startTraining(parts);
  },
  /* "All together": the stretch first if it is still open, then — from the
     stretch's finish screen, "Keep going" — the training that is left. */
  goChain() {
    const vm = buildTodayVM({ ...state, selectedDay: edmontonDayKey() });
    const parts = vm.dayView && vm.dayView.parts;
    const stretchOpen = parts && !parts.items[0].done;
    if (stretchOpen) { state.chain = true; dispatch("startMorning"); return; }
    state.chain = false;
    startTraining(null);
  },
  goChainNext() {
    state.chain = false;
    engine.exitSession();
    state.inSession = false; state.pendingSession = null;
    state.nav = "today"; state.selectedDay = edmontonDayKey();
    startTraining(null);
  },
  goSession(arg) {
    const dayKey = arg || state.selectedDay || edmontonDayKey();
    state.pendingParts = null;
    /* NO-DEBT (D13): only today's card trains. Any other day opens to look at. */
    // (A bout begun before midnight and still fresh may still be finished.)
    if (dayKey !== edmontonDayKey() && !loadDayProgress(dayKey)) {
      state.startNote = ""; state.redoPartials = false; state.readiness = null;
      state.selectedDay = dayKey; state.detailOverlay = false; state.detailEx = null;
      launchSession({ dayKey, mode: "explore" });
      return;
    }
    // GO always means GO. Looking at the moves has its own button, so nothing
    // can re-point this one at the move list behind her.
    state.startNote = "";
    state.redoPartials = false;
    state.readiness = newReadinessFlow(dayKey);
    render();
  },
  /* "+ Add them back" — the same start, asking for the moves she tapped Done on
     early as well. They are held back by default (see bankMove and planResume
     in js/engine.js) so a rushed warm-up is not handed to her all over again;
     this is how she says she wants one back. */
  goSessionRedo(arg) {
    const dayKey = arg || state.selectedDay || edmontonDayKey();
    if (dayKey !== edmontonDayKey() && !loadDayProgress(dayKey)) return;   // NO-DEBT (D13): today's card only
    state.startNote = "";
    state.redoPartials = true;
    state.readiness = newReadinessFlow(dayKey);
    render();
  },
  /* EXPLORE — the workout screen with nothing counting down and nothing
     saved. Straight in, no Body Check: there is no load to check a body
     against. See runExplore in js/engine.js. */
  goExplore(arg) {
    const dayKey = arg || state.selectedDay || edmontonDayKey();
    state.startNote = "";
    state.redoPartials = false;
    state.readiness = null;
    state.selectedDay = dayKey;   // Done looking lands back on this day
    state.detailOverlay = false; state.detailEx = null;
    launchSession({ dayKey, mode: "explore" });
  },
  /* "✕ Done looking" — nothing to confirm and nothing to save. */
  exitExplore() {
    engine.endEarly();
    leaveSession({ keepDay: true });
  },
  goBack() { engine.goBackExercise(); },
  /* A tap on a move in the side list. Explore only — the engine refuses it
     anywhere else, because a real session's ledger is written in step order. */
  goToMove(arg) {
    const [ci, ei] = String(arg).split("|").map(Number);
    engine.jumpToExercise(ci, ei);
  },
  startQuizDeck() {
    state.quizDeck = buildQuizDeck(8);
    render();
  },
  answerQuizDeck(arg) {
    answerQuizDeck(state.quizDeck, Number(arg));
    render();
  },
  nextQuizDeck() {
    const qd = state.quizDeck;
    if (!qd) return;
    if (qd.idx >= qd.qs.length - 1) { qd.done = true; finishQuizDeck(qd); publishJourney(); }
    else qd.idx += 1;
    render();
  },
  exitQuizDeck() { state.quizDeck = null; render(); },
  pickPrize(arg) {
    // One pick per draw: it is saved, so a closed pop-up or app shows it again.
    if (state.prizeDraw && state.prizeDraw.picked == null) { state.prizeDraw.picked = Number(arg); saveOpenDraw(state.prizeDraw); render(); }
  },
  closePrizeDraw() { state.prizeDraw = null; render(); },
  claimPrize() {
    const r = claimPrize(state.prizeDraw);
    // The draw is owed but cannot be settled yet: keep it open, say why.
    if (r && r.waiting) { render(); return; }
    state.prizeDraw = null;
    publishJourney();   // a prize won here must not be invisible on her other device
    // One prize per level gained: once every pending draw is claimed, retire
    // the "Pick your prize" buttons so the draw can't be re-farmed.
    if (pendingDrawCount() < 1) {
      engine.sess.leveledUp = false;
      if (state.quizDeck) state.quizDeck.leveledUp = false;
    }
    render();
  },

  /* ---- readiness flow ---- */
  rAnswer(arg) {
    const [id, val] = arg.split("|");
    const wasDone = !!(state.readiness && state.readiness.readinessDone);
    answerQuestion(state.readiness, id, val);
    // The light has just appeared under the questions: show it once.
    if (!wasDone && state.readiness && state.readiness.readinessDone) showBodyResultNext = true;
    render();
  },
  rPickZone(arg) { state.readiness.pendingZone = Number(arg); render(); },
  rSetZoneSev(arg) {
    const [num, level] = arg.split("|").map(Number);
    setZoneSev(state.readiness, num, level);
    showBodyResultNext = true;
    render();
  },
  rClosePopup() { state.readiness.pendingZone = null; render(); },
  rGoBack() { state.readiness.step = "questions"; render(); },
  /* "A grown-up said it's OK" used to be a checkbox on her own screen — the app
     asked whether an adult had cleared a severity-3 pain report and took the
     answer from whoever was holding the phone. */
  rGrownupOk() {
    confirmGrownup(state.readiness);
    render();
  },
  rPickLight(arg) {
    // Overriding the light the body check produced is an adult decision.
    state.readiness.light = arg; state.readiness.overridden = true; render();
  },
  rExit() { state.readiness = null; render(); },
  rResultCta(arg) {
    const r = state.readiness;
    if (arg === "back") { logStopCheck(r); state.readiness = null; render(); return; }
    // Re-checking goes back through dispatch, so the severity-3 rule applies
    // however the retry was reached.
    if (arg === "retry") { dispatch("rRetryCheck"); return; }
    /* THE SAFETY GATE, IN THE TRANSITION AND NOT ONLY IN THE MARKUP.

       A severity-3 body check needs a grown-up to say so before she trains.
       That was enforced by rendering the Continue button `disabled`, which is
       what a normal tap meets and nothing else: a stale screen, a replayed
       action or any future caller reached this handler with the gate wide open.
       The rule is asked here, of the one function that states it. */
    if (!mayStartFromReadiness(r)) { render(); return; }
    // continue: persist the check (try-it runs don't overwrite the real day's
    // check), then hand the resolved light to the session
    // Both decisions are saved: what the check produced, and what actually ran.
    // Storing only the final light is what made a grown-up's override
    // indistinguishable from the body's own answer in the history.
    const suggested = r.suggestedLight || r.light || "green";
    // Both inputs are stored, not just the one that won: a Yellow body map that
    // lost to a Recovery readiness score is the interesting part of that morning.
    const check = { answers: r.answers, zoneSev: r.zoneSev, light: r.light,
                    suggestedLight: suggested, severity: r.severity,
                    readinessLight: r.readinessLight || null,
                    bodyLight: r.bodyLight || null,
                    resultSource: r.resultSource, overridden: r.light !== suggested };
    saveReadiness(check);
    // A sore or non-green morning belongs on the grown-up's other device, and it
    // must get there whether or not a session follows this tap.
    publishReadiness();
    startPendingSession({ light: r.light || "green", dayKey: r.dayKey,
                          suggestedLight: suggested, readiness: check,
                          redoPartials: !!state.redoPartials, parts: state.pendingParts });
  },
  rResultSecondary(arg) {
    if (arg === "retry") dispatch("rRetryCheck");
    else { if (arg === "back") logStopCheck(state.readiness); state.readiness = null; render(); }
  },
  rRetryCheck() {
    if (!state.readiness) return;
    resetBodyCheck(state.readiness);
    render();
  },

  /* ---- session controls (delegate to the engine) ---- */
  advance() { engine.advance(); },
  pauseTimer() { engine.togglePause(); },
  skipEx() { engine.skipCurrentExercise(); },
  stopNow() { engine.openStopOverlay(); },
  resumeFromStop() { engine.resumeFromStop(); },
  endFromStop(arg) { engine.endFromStop(arg || "pain"); },
  toggleWatch() { state.watchOpen = !state.watchOpen; render(); },
  // "See every move" on the finish screen — the per-move review, collapsed by default.
  toggleMoveReview() { state.moveReviewOpen = !state.moveReviewOpen; render(); },
  /* "Which moves are you ready to step up?" — her picks, then her ask. The ask
     changes no step: a grown-up answers it in the Station steps card. */
  toggleStepAsk(arg) {
    const a = state.stepAsk || (state.stepAsk = { picked: [], sent: false });
    if (a.sent || !arg) return;
    a.picked = a.picked.includes(arg) ? a.picked.filter(k => k !== arg) : a.picked.concat(arg);
    render();
  },
  // "Was the clock right?" — key|step|vote; tunes only that step's clock.
  voteClock(arg) {
    const [key, step, vote] = String(arg || "").split("|");
    engine.voteStepClock(key, Number(step), vote);
    render();
  },
  sendStepAsk() {
    const a = state.stepAsk || (state.stepAsk = { picked: [], sent: false });
    if (a.sent || !a.picked.length) return;
    askStepUp(a.picked);
    a.sent = true;
    render();
  },
  /* "📬 Send this week's report to a grown-up" (round 16 PR 2, D1; R2 13 Dec
     2026) — hers, no PIN. It no longer opens her mail: it opens "My week",
     where she reads the week's tables. Send is at the bottom. */
  openMyWeek() { state.myWeek = { atEnd: false, sent: false, busy: false, note: "" }; render(); },
  closeMyWeek() { state.myWeek = null; render(); },
  /* She reached the bottom (the scroll listener below, or a week that fits on
     one screen): Send is enabled. The button is switched on in place, so the
     page is not redrawn under her finger and does not jump back to the top. */
  myWeekAtEnd() {
    const mw = state.myWeek;
    if (!mw || mw.atEnd) return;
    mw.atEnd = true;
    const b = root.querySelector('[data-action="sendMyWeek"]');
    if (b && typeof b.removeAttribute === "function" && b.style) {
      b.disabled = false; b.removeAttribute("disabled"); b.removeAttribute("aria-disabled");
      b.style.opacity = ""; b.style.cursor = "";
      const hint = root.querySelector("[data-my-week-hint]");
      if (hint) hint.textContent = "All read — send it to a grown-up.";
    } else render();
  },
  /* Send: the share sheet with the week as one HTML file and the 5-line
     summary. A device that cannot share files opens her mail with the 5-line
     summary instead. The week is marked sent when the share finishes (a
     cancelled share sheet keeps her button), or when the mail opens. */
  async sendMyWeek() {
    const mw = state.myWeek;
    if (!mw || !mw.atEnd || mw.sent || mw.busy) return;
    const model = weekReport(todayISODate());
    const markSent = () => {
      markReportSent(model.range.from);
      state.reportMailOpened = model.range.from;
      mw.sent = true;
    };
    let file = null;
    try { file = sharer.makeFile(reportFile(model), model.fileName); } catch (e) { file = null; }
    if (file && sharer.canShareFiles([file])) {
      mw.busy = true;
      try {
        await sharer.share({ files: [file], title: model.subject, text: model.summary.join("\n") });
        markSent(); mw.note = "";
      } catch (e) {
        mw.note = e && e.name === "AbortError" ? "Not sent yet — tap Send when you are ready." : "That didn't send — tap Send to try again.";
      }
      mw.busy = false;
      render();
      return;
    }
    opener.openUrl(summaryMailto(model));
    markSent();
    mw.note = "Your mail app opened — tap Send there.";
    render();
  },
  toggleRail() { state.railOpen = state.railOpen === false; render(); },
  askRestart() { engine.sess.confirmRestart = true; render(); },
  cancelRestart() { engine.sess.confirmRestart = false; render(); },
  doRestart() { restartDay(); },
  askSkip() { engine.sess.confirmSkip = true; render(); },
  cancelSkip() { engine.sess.confirmSkip = false; render(); },
  confirmSkipEx() { engine.sess.confirmSkip = false; engine.skipCurrentExercise(); },
  pickIntent(arg) { engine.pickIntentWord(arg); },
  answerMicro(arg) { engine.answerMicroLoop(arg); },
  answerRepCheck(arg) { engine.answerRepCheck(arg); },
  answerTight(arg) { engine.answerTight(arg); },
  pickClean() { engine.pickClean(); },
  pickWobbly() { engine.pickWobbly(); },
  skipFormCheck() { engine.skipFormCheck(); },
  pickMood(arg) { const [key, emoji] = arg.split("|"); engine.setMood(key, emoji); },
  reflectWell(arg) { engine.setReflect("wentWell", arg); },
  reflectNext(arg) { engine.setReflect("nextTime", arg); },
  quizPick(arg) {
    const i = Number(arg);
    // The first tap locks the card (setQuizPick refuses a second one too), so
    // a later tap on the green answer cannot turn a wrong pick into a right
    // one on screen while the ledger remembers the truth.
    const first = engine.sess.quizPick == null;
    if (!first) return;
    // No saved row means nothing to pay against — and a pick consumed here
    // wasted the question's XP for good. The finish screen is already showing
    // the "didn't save" note; the question stays open to pay another time.
    if (!engine.sess.savedEntry) return;
    engine.setQuizPick(i);
    // Priced off the same ledger as the Quiz Deck: a question pays +10 the
    // first time it's attempted and +25 the first time it's answered right,
    // and never again. The Coach's Quiz question rotates but the bank is only
    // six deep, so without the ledger this paid 25 XP a session forever for
    // re-answering questions the kid already knew.
    if (first && engine.sess.savedEntry) {
      // The question ON SCREEN, pinned the first time the finish screen asked
      // (see sessionQuizOf) — never the rule asked afresh, which may already
      // have moved on.
      const q = sessionQuizOf(engine.sess);
      const correct = !!(q.opts[i] && q.opts[i].ok);
      // The question's OWN key, not always "coach". A training principle is
      // asked both here and in the Quiz Deck; keying it by where it was asked
      // would pay for the same understanding twice and count it twice toward
      // mastery.
      const { xp, capped } = payQuizQuestion(q.ledgerKey || quizQuestionKey("coach", q.id), correct);
      engine.sess.quizXp = xp;    // the done screen quotes what was actually banked
      engine.sess.quizCapped = capped;
      if (xp > 0) {
        // Quiz XP is priced by the quiz LEDGER, and rebuildJourneyXp adds the
        // ledger to the session log. Folding it into the session's xpEarned as
        // well meant every rebuild counted it twice — 360 + 30 came back as
        // 420. It rides on the record as its own field, for display only.
        if (addXp(xp).leveledUp && pendingDrawCount() > 0) engine.sess.leveledUp = true;
        patchSession(engine.sess.savedKey, { quizXp: xp });
        engine.mirrorSessionPatch({ quizXp: xp });
        publishJourney();
      }
      render();
    }
  },
  /* Reading the instructions PAUSES the run. The countdown is derived from a
     wall-clock deadline, so it used to keep going — and could finish the
     exercise, or the whole block — while she was reading, or off in a YouTube
     tab watching the demo. Closing asks for a deliberate Resume rather than
     dropping her back into a clock that never stopped. */
  openDetail(ex) {
    if (!ex) return;
    state.detailEx = ex;
    state.detailOverlay = true;
    // Named reason, not a borrowed user pause: reading a move must not be
    // announced out loud, and must not count as her stopping for a breather.
    // (In explore the engine ignores this — nothing there is counting.)
    engine.pauseSession("instructions");
    render();
  },
  openDetailCur() { actions.openDetail(engine.sess.currentEx); },
  openDetailAt(arg) {
    const [ci, ei] = arg.split("|").map(Number);
    // The list is the DAY on a resume, not this sitting's remainder, so the row
    // index addresses `listCircuits` — the array the row was rendered from.
    const from = (engine.sess.listCircuits && engine.sess.listCircuits.length)
      ? engine.sess.listCircuits : engine.sess.circuits;
    const c = from[ci];
    if (c && c.exercises[ei]) actions.openDetail(c.exercises[ei]);
  },
  watchVideo() {
    // The link opens in a new tab on its own; all this has to do is make sure
    // the clock is stopped before she leaves.
    engine.pauseSession("video");
  },
  /* Closing the instructions and RESUMING the workout are two different
     intentions. The ✕ and a tap on the backdrop are how you dismiss something
     you opened by accident, or close it to keep reading the move on the card —
     they must not start the clock again. Only the Resume button does that. */
  /* The hold this leaves behind is released by the workout screen's own Resume
     (see togglePause) — it used to name only two reasons and left this one
     stranded, which is what made Resume inert after a ✕. */
  closeDetail() {
    state.detailOverlay = false; state.detailEx = null;
    render();
  },
  resumeFromDetail() {
    state.detailOverlay = false; state.detailEx = null;
    // Releases only the pause the instructions took. A session she had already
    // paused herself, or left open on a video, stays paused.
    engine.resumeSession("instructions");
    engine.resumeSession("video");
    // If the iPad also went to sleep while the card was open, that hold is hers
    // to release too — this button says "resume my workout", and it has to mean
    // it however many reasons are stacked behind it.
    engine.resumeSession(engine.PAUSE_HIDDEN);
    render();
  },
  openPrizeDraw() {
    if (pendingDrawCount() < 1) return;
    state.prizeDraw = newPrizeDraw();
    render();
  },
  redeemPrize(arg) {
    toggleRedeem(arg);
    render();
    // Redemption is the half of a prize's life that must reach the other
    // device promptly — until it did, the same prize could be spent twice.
    publishJourney();
    // The undo window closes on a timer, not on a tap, so schedule the repaint
    // that retires the button — otherwise it keeps offering an undo the store
    // would refuse.
    clearTimeout(undoTimer);
    undoTimer = setTimeout(render, REDEEM_UNDO_MS + 1000);
  },
  logScope(arg) { state.logScope = arg; render(); },
  progressScope(arg) { state.progressScope = arg; render(); },

  /* ---- grown-up zone ---- */
  setGuTab(arg) { state.grownupTab = arg; render(); },

  /* ---- the grown-up gate --------------------------------------------------
     See js/gate.js for what the PIN and the passkey are each worth. There is no
     arithmetic here any more: a sum a 10-year-old can do was authorizing both
     the first PIN and every reset, which made the PIN worth exactly that sum. */

  /* One place where an unlock becomes real, whichever way it was proved. */
  answerGate(arg) {
    if (!state.gateAsk) return;
    const mode = gateMode();
    let opened = false;
    if (mode === "pin") {
      opened = answerPin(arg);
      if (!opened) state.gateError = "That's not the PIN.";
    } else if (mode === "setPin") {
      opened = choosePin(arg);
      if (!opened) state.gateError = pinRefusalReason();
    } else {
      // "passkey" — nothing to type; the ceremony is the answer.
      return;
    }
    if (!opened) { render(); return; }
    finishUnlock();
  },
  submitGate() {
    const mode = gateMode();
    const inp = root.querySelector(`[data-input="${mode === "pin" ? "gatePin" : "gateNewPin"}"]`);
    dispatch("answerGate", inp ? inp.value : "");
  },

  /* The passkey ceremony: Face ID / Touch ID / the device's own passcode. It is
     async, which is why it is its own action rather than a branch of answerGate
     — the guard itself stays synchronous. */
  unlockWithPasskey() {
    if (!state.gateAsk || state.gateBusy) return;
    state.gateBusy = true;
    state.gateError = "";
    render();
    verifyPasskey().then(ok => {
      state.gateBusy = false;
      if (!ok) { state.gateError = "That didn't confirm a grown-up. Try again."; render(); return; }
      // A passkey proves an adult is here. If there is no PIN yet, or she came
      // in through "Forgot the PIN", the next thing to do is choose one.
      if (state.gateWantsNewPin || !hasGrownupPin()) { allowPinChoice(); state.gateWantsNewPin = true; render(); return; }
      finishUnlock();
    }).catch(() => {
      state.gateBusy = false;
      state.gateError = "That didn't confirm a grown-up. Try again.";
      render();
    });
  },

  /* Enrol this device's passkey. Offered from the Zone's settings, and from the
     gate card on first setup — a PIN with no passkey behind it has NO reset. */
  enrollPasskey() {
    if (state.gateBusy) return;
    state.gateBusy = true;
    state.passkeyNote = "";
    render();
    /* From the gate card with no PIN to type (a device restored from the cloud
       has the history but neither PIN nor passkey), or from "Forgot the PIN?",
       a successful enrolment IS the adult proof: the platform demanded Face ID /
       Touch ID / the device passcode to create the credential, exactly what
       unlockWithPasskey would ask for next. So it earns the PIN choice the same
       way, and the card re-renders as "Choose a grown-up PIN". */
    const earnsPin = !!state.gateAsk && (state.gateWantsNewPin || !hasGrownupPin());
    const failNote = earnsPin
      ? "This device or browser wouldn't set up a passkey. Try again, or open the app in Safari or Chrome on this device."
      : "This device or browser wouldn't set up a passkey. The PIN still works — but there is no way to reset it if it is forgotten, so write it down.";
    enrollPasskey(settings.athleteName || APP_NAME).then(ok => {
      state.gateBusy = false;
      state.passkeyNote = ok
        ? (earnsPin ? "Passkey enrolled on this device. Now choose a PIN." : "Passkey enrolled on this device. If the PIN is ever forgotten, this is how you get back in.")
        : failNote;
      state.passkeyNoteOk = !!ok;
      if (ok && earnsPin) allowPinChoice();
      render();
    }).catch(() => {
      state.gateBusy = false;
      state.passkeyNote = failNote;
      state.passkeyNoteOk = false;
      render();
    });
  },
  forgetPasskey() {
    forgetPasskey();
    state.passkeyNote = "Passkey removed from this device.";
    state.passkeyNoteOk = true;
    render();
  },

  /* "Forgot the PIN?" — the passkey is the only way through. The old PIN stays
     put until a new one actually replaces it, so cancelling here cannot leave
     the app with no PIN at all, which would be a bypass rather than a recovery. */
  forgotPin() {
    state.gateWantsNewPin = true;
    state.gateError = "";
    render();
  },
  cancelGate() {
    state.gateAsk = null; state.gateError = ""; state.gatePayload = null;
    state.pendingAction = null; state.gateWantsNewPin = false; state.gateBusy = false;
    clearPinChoice();
    render();
  },
  confirmRestore() {
    const p = state.pendingRestore;
    if (!p || !p.file) return;
    runRestore(p.file, { force: true });
  },
  cancelRestore() { state.pendingRestore = null; state.backupNote = ""; render(); },
  /* Repairing IDs and repairing a wrongly-redeemed prize are two different
     jobs, and the app used to report the first as if it were the second:
     backfilling a missing timestamp was announced as a "stuck used prize
     unstuck" while the prize stayed firmly used. */
  repairWallet() {
    const { reissued, dated } = repairPrizeWallet();
    publishJourney();
    const parts = [];
    if (reissued) parts.push(reissued + " duplicate or missing ID" + (reissued === 1 ? "" : "s") + " fixed");
    if (dated) parts.push(dated + " redemption date" + (dated === 1 ? "" : "s") + " filled in");
    const stillRedeemed = redeemedPrizesForReview().length;
    state.walletRepairNote = parts.length
      ? "Repaired: " + parts.join(", ") + ". Nothing she earned was removed."
      : "Nothing to repair — every prize already has a unique ID and a proper redemption date.";
    if (stillRedeemed) {
      state.walletRepairNote += " " + stillRedeemed + " prize" + (stillRedeemed === 1 ? " is" : "s are")
        + " marked used. The app can't tell which of those she actually spent — open the review to restore any that are wrong.";
    }
    render();
  },
  reviewPrizes() {
    state.prizeReviewOpen = true;
    render();
  },
  closePrizeReview() { state.prizeReviewOpen = false; state.walletRepairNote = ""; render(); },
  restorePrize(arg) {
    const r = restorePrize(arg);
    publishJourney();
    state.walletRepairNote = r.restored
      ? "Restored “" + (r.label || "that prize") + "”. It is available again on every device, and the corrupted copy can't come back."
      : r.reason === "not-redeemed" ? "That prize was already available — nothing to restore."
      : "Couldn't find that prize to restore.";
    render();
  },
  /* A prize the app gave back by mistake, marked used again by a grown-up
     with the girls, from the list in the prize review. */
  markPrizeUsed(arg) {
    const r = markPrizeUsed(arg);
    publishJourney();
    state.walletRepairNote = r.marked
      ? "Marked “" + (r.label || "that prize") + "” as used, on every device."
      : r.reason === "already-used" ? "That prize is already marked used."
      : "Couldn't find that prize.";
    render();
  },
  setGsScope(arg) { state.gsScope = arg; render(); },
  formCheckMonth(arg) { state.formCheckMonth = arg; render(); },
  // A form verdict is the parent's own observation of how she moves — it feeds
  // the valgus gate and the technique reports, so she cannot grade herself.
  formCheckPass(arg) { recordFormVerdict(arg, true, state.formCheckMonth); render(); },
  formCheckFail(arg) { recordFormVerdict(arg, false, state.formCheckMonth); render(); },
  setVoiceStyle(arg) { updateSettings({ voiceStyle: arg }); render(); },
  setVoiceSpeed(arg) { updateSettings({ voiceSpeed: arg }); render(); },
  bumpRest(arg) {
    const [key, step, min, max] = arg.split("|");
    const next = Math.min(Number(max), Math.max(Number(min), (settings[key] || 0) + Number(step)));
    updateSettings({ [key]: next });
    render();
  },
  // Both of these hand her entire training history to whoever asked for it.
  exportCsv() { exportCsv(); },
  downloadBackup() {
    const p = downloadBackup();
    const n = (p.data[LS_SESSIONS] || []).length;
    state.backupNote = `Backup downloaded — ${n} session${n === 1 ? "" : "s"} and everything ${p.profile.name} has earned.`;
    state.backupNoteOk = true;
    render();
  },
  toggleGate() {
    // The valgus gate decides whether she is jumping at all. That is not hers.
    const g = loadGate();
    g.unlocked = !g.unlocked;
    // Re-locking starts the count again: the 2 clean weeks in a row are earned
    // from here (D15).
    if (!g.unlocked) { g.weeks = {}; g.cleanWeeks = []; }
    saveGate(g);
    render();
  },
  /* Station steps (round 16) — the grown-up's call, all three behind the PIN
     (none is in UNGATED_ACTIONS). The app never moves a step by itself. */
  setStationStep(arg) {
    const [key, lvl] = String(arg || "").split("|");
    if (!key) return;
    storeSetStationStep(key, Number(lvl));
    render();
  },
  // "Back to N s" on a moving step's clock: her answers for that step are cleared.
  resetStepClock(arg) { const [key, step] = String(arg || "").split("|"); if (key) resetStepClock(key, Number(step)); render(); },
  approveStepUp(arg) { if (arg) answerStepUp(arg, true); render(); },
  declineStepUp(arg) { if (arg) answerStepUp(arg, false); render(); },
  /* Round 16 PR 2 — the weekly report's grown-up controls, all behind the PIN.
     Email it opens the same mailto as her button. */
  /* The parent email (D2): a simple x@y.z address; empty clears it. Read from
     the field unless a value is handed in. */
  saveParentEmail(arg) {
    const inp = arg == null ? root.querySelector('[data-input="parentEmail"]') : null;
    const v = String(arg != null ? arg : (inp && inp.value) || "").trim();
    if (v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) {
      state.parentEmailNote = "That doesn't look like an email address — nothing was changed.";
      state.parentEmailNoteOk = false;
      render();
      return;
    }
    updateSettings({ parentEmail: v });
    state.parentEmailNote = v ? "Saved — the report goes to " + v + "." : "Cleared — her mail leaves the To for you to fill.";
    state.parentEmailNoteOk = true;
    render();
  },
  /* The split check (D3): left | right | middle in cm, today's entry. Read
     from the three fields (the PR board's pattern) unless handed in. */
  saveSplitCheck(arg) {
    let vals;
    if (arg != null) {
      const [left, right, middle] = String(arg).split("|");
      vals = { left, right, middle };
    } else {
      vals = {};
      root.querySelectorAll('[data-input="split"]').forEach(inp => { vals[inp.dataset.key] = inp.value; });
    }
    storeSaveSplitCheck(vals);
    render();
  },
  /* Round 16 PR 3 — the force-line check (Grown-up › Form check). Every one is
     the grown-up's: none is on the kid-safe list. The clip store is the
     device's own (IndexedDB) and nothing here touches her steps, XP or any
     stored key the backup or the cloud reads. */
  videoMove(arg) { video.setMove(arg); },
  openClip(arg) { video.openClip(arg); },
  saveClip(arg) { return video.saveClip(arg); },
  lookOnlyClip(arg) { video.lookOnly(arg); },
  pickClip(arg) { return video.pickClip(arg); },
  deleteClip(arg) { return video.deleteClip(arg); },
  shareClip(arg) { return video.shareClip(arg); },
  setLadderRung(arg) {
    const [name, lvl] = arg.split("|");
    const rungs = loadLadderRungs();
    rungs[name] = Number(lvl);
    saveLadderRungs(rungs);
    render();
  },
  saveTrackerWeek() {
    const t = loadTracker();
    const wk = "week" + getCurrentTrackerWeek();
    t[wk] = t[wk] || {};
    root.querySelectorAll('[data-input="pr"]').forEach(inp => {
      if (inp.value !== "") t[wk][inp.dataset.key] = Number(inp.value);
      else delete t[wk][inp.dataset.key];
    });
    saveTracker(t);
    render();
  },
  pickEngagement(arg) { setEngagementPick(arg); render(); },
  addPrizePoolItem() {
    const inp = root.querySelector('[data-input="newPrize"]');
    const text = (inp && inp.value || "").trim();
    if (!text) return;
    const m = text.match(/^(\p{Extended_Pictographic}(?:️)?)\s*(.*)$/u);
    const item = m && m[2] ? { icon: m[1], label: m[2] } : { icon: "🎁", label: text };
    const pool = (Array.isArray(settings.prizePool) && settings.prizePool.length)
      ? settings.prizePool.slice() : buildGrownupVM(state).prizePool.slice();
    pool.push(item);
    updateSettings({ prizePool: pool });
    render();
  },
  removePrizePoolItem(arg) {
    const pool = buildGrownupVM(state).prizePool.slice();
    pool.splice(Number(arg), 1);
    updateSettings({ prizePool: pool });
    render();
  },
  resetPrizePool() { updateSettings({ prizePool: null }); render(); },
  /* These two used to live in raw DOM listeners, outside the action layer
     entirely — which is how renaming the athlete asked nobody, and how
     restoring a backup OVER LIVE HISTORY asked nobody. They are ordinary
     actions now, so they are authorized by the same dispatch as everything
     else and cannot be reached any other way. */
  renameAthlete(arg) {
    const name = String(arg == null ? "" : arg).trim() || ATHLETE_DEFAULT;
    updateSettings({ athleteName: name });
    renameProfile(activeProfileId(), name);
  },
  restoreBackup(arg) {
    if (!arg) return;
    state.pendingRestore = null;
    runRestore(arg, {});
  },

  exitSession() {
    // An explore walk-through ends on the day she was looking at; a real
    // session always lands back on today.
    leaveSession({ keepDay: !!engine.sess.explore });
  }
});

/* A BODY CHECK THAT ENDS ON "STOP — BACK TO TODAY" IS KEPT (round 16 PR 2, D5).
   The check that told her to stop is the one a grown-up most needs to see, and
   it used to vanish with the screen. It goes into the readiness LOG only,
   marked as a stop: not saveReadiness (the latest check decides the next
   session's light, and a stop ran nothing), not the cloud publish, and never
   for a look-around's check. A stop is the Body Check's own severity-3/4
   result; "Back to Today" from a day already finished is not one. */
function logStopCheck(r) {
  if (!r || r.practice || r.resultSource !== "bodycheck" || !(Number(r.severity) >= 3)) return;
  appendReadinessLog({ answers: r.answers, zoneSev: r.zoneSev, severity: r.severity,
    suggestedLight: r.suggestedLight || r.light || null, light: null,
    resultSource: r.resultSource, overridden: false, ended: "stop" });
}

/* Back to Today from any session screen, with the engine reset first. */
function leaveSession({ keepDay = false } = {}) {
  engine.exitSession();
  state.inSession = false;
  state.pendingSession = null;
  state.detailOverlay = false; state.detailEx = null;
  state.nav = "today";
  if (!keepDay) state.selectedDay = edmontonDayKey();
  // The unlock does not follow her back out of the Grown-up Zone.
  lockGate(); dropGateExpiry();
  state.gateAsk = null; state.prizeReviewOpen = false;
  render();
}

/* THE ONE DOOR INTO A SESSION SCREEN, real or explore.

   The engine can refuse to start — a day whose every block is already banked
   under its light assembles nothing — and it says so by leaving `sess.running`
   false BEFORE its first await (see startSession). This used to be ignored:
   the screen had already been switched to the session, and she was left on a
   dead "Ready?" with a clock at zero and buttons wired to a runner that did not
   exist. A reload was the only way out. Now a refusal steps straight back to
   Today and says why. */
/* "I need to start over": bin this attempt and run the same day again.

   The relaunch cannot be the next statement — discardSession only ASKS the
   runner to stop, and the runner is several awaits from noticing. Starting
   here would hit startSession's `if (sess.running) return` and quietly do
   nothing, leaving her on a dead finish screen. So we wait on the run's own
   promise, which resolves after finalize has cleaned up. */
async function restartDay() {
  const again = state.pendingSession ? { ...state.pendingSession } : null;
  const finished = sessionRun;
  engine.discardSession();
  await finished;
  engine.exitSession();
  if (!again) { leaveSession(); return; }
  state.detailOverlay = false; state.detailEx = null;
  state.watchOpen = false;
  launchSession(again);
  render();
}

let sessionRun = null;
function launchSession(pending) {
  state.pendingSession = pending;
  // Every session's finish screen opens with "See every move" folded.
  state.moveReviewOpen = false;
  state.stepAsk = { picked: [], sent: false };
  state.reportMailOpened = null;
  state.inSession = true;
  render();
  /* Kept, because "start over" has to WAIT for this run to unwind before it
     can begin another: startSession refuses outright while one is running. */
  sessionRun = engine.startSession(pending);
  if (engine.sess.running) return;
  state.inSession = false;
  state.pendingSession = null;
  const day = DAYS[pending.dayKey];
  state.startNote = pending.mode === "explore"
    ? "There are no moves to look at for that day."
    : "Every block of " + ((day && day.title) || "that day") + " is already done for today's light — nothing left to finish. Tap Explore to look at the moves.";
  render();
}

/* Start today's training — one part or all that is left. A light already
   held today skips the Body Check; otherwise the check runs first and hands
   `state.pendingParts` on with its light. */
function startTraining(parts) {
  const dayKey = edmontonDayKey();
  state.startNote = ""; state.redoPartials = false;
  state.pendingParts = parts;
  state.selectedDay = dayKey;
  const held = heldLightToday(dayKey);
  if (held) {
    state.readiness = null;
    launchSession({ dayKey, light: held, suggestedLight: held, readiness: null, parts });
    return;
  }
  state.readiness = newReadinessFlow(dayKey);
  render();
}

function startPendingSession(pending) {
  state.readiness = null;
  launchSession(pending);
}

/* "My week" (R2): Send is enabled once she has scrolled to the bottom. Scroll
   does not bubble, so this listens in the capture phase. */
root.addEventListener("scroll", e => {
  const t = e.target;
  if (!state.myWeek || state.myWeek.atEnd || !t || !t.dataset || t.dataset.myWeekScroll === undefined) return;
  if (t.scrollTop + t.clientHeight >= t.scrollHeight - 24) dispatch("myWeekAtEnd");
}, true);

/* A Grown-up fold (Analytics group, Move Library move) remembers being opened,
   so the next redraw — a period switch, a save — draws it open again. Only
   remembered, never drawn here: no redraw, which would swallow the tap. The
   toggle event does not bubble, hence the capture. */
root.addEventListener("toggle", e => {
  const t = e.target;
  if (!t || !t.dataset || t.dataset.guFold === undefined) return;
  state.guOpen = { ...(state.guOpen || {}), [t.dataset.guFold]: !!t.open };
}, true);

root.addEventListener("click", e => {
  const el = e.target.closest("[data-action]");
  if (!el || !root.contains(el)) return;
  // A data-stop-propagation wrapper (e.g. a modal card inside a click-to-close
  // overlay) swallows clicks that would otherwise trigger its ancestor's action.
  const stopEl = e.target.closest("[data-stop-propagation]");
  if (stopEl && el.contains(stopEl) && el !== stopEl) return;
  // A real link (the "watch the move" demo) must still navigate — its action
  // only stops the clock before she leaves the tab.
  const isLink = el.tagName === "A" && el.getAttribute("href");
  if (!isLink) e.preventDefault();
  // By NAME, through the one guard. This listener used to look the function up
  // and call it with no check of its own.
  dispatch(el.dataset.action, el.dataset.arg, el);
});

// Settings name edits flow straight back into the greeting. Saved on every
// keystroke; the greeting picks it up on the next render (no re-render here —
// replacing the DOM mid-blur would swallow the tap that moved focus away).
root.addEventListener("input", e => {
  if (e.target.matches && e.target.matches('[data-input="athleteName"]')) {
    dispatch("renameAthlete", e.target.value);
  }
});

/* Restoring a backup rewrites storage under the app's feet — settings and the
   engine hold module-level copies — so the page reloads once the merge lands. */
function runRestore(file, opts) {
  restoreBackupFile(file, opts).then(res => {
    state.backupNote = res.message;
    state.backupNoteOk = true;
    state.pendingRestore = null;
    render();
    if (res.sessionsAdded || res.filled.length) setTimeout(() => location.reload(), 1200);
  }).catch(err => {
    state.backupNote = err.message || "That restore didn't work.";
    state.backupNoteOk = false;
    // A backup belonging to the OTHER athlete isn't rejected outright — a
    // grown-up may genuinely be moving her onto this device — but it takes a
    // deliberate second tap, because the merge cannot be undone.
    state.pendingRestore = err.identityMismatch ? { file, ...err.identityMismatch } : null;
    render();
  });
}

root.addEventListener("change", e => {
  // "🎥 Record or choose clip" — one file input; the iPad offers Take Video or
  // Photo Library. The File rides along, like a backup restore's, so a grown-up
  // who unlocks opens the clip that was chosen.
  if (e.target.matches && e.target.matches('[data-input="videoClip"]')) {
    const file = e.target.files && e.target.files[0];
    const panel = (e.target.dataset && e.target.dataset.key) === "b" ? "b" : "a";
    e.target.value = "";
    if (file) dispatch("openClip", { panel, file });
    return;
  }
  if (!(e.target.matches && e.target.matches('[data-input="restoreBackup"]'))) return;
  const file = e.target.files && e.target.files[0];
  e.target.value = "";
  // The File rides along as the argument, so a deferred re-run after the
  // grown-up unlocks restores the file she actually chose.
  dispatch("restoreBackup", file);
});

window.addEventListener("resize", () => {
  const next = computeLayout();
  if (next.isWide !== state.isWide || next.isTablet !== state.isTablet
      || next.tightColumn !== state.tightColumn) render();
});

/* Weather chip (Red Deer, same source as the old app) — cosmetic, fails silently. */
/* The release this device runs, for the Grown-up Zone: the newest
   service-worker cache name ("splash-v35"). No cache yet (first visit, or a
   browser without one) leaves it unknown. */
async function readAppVersion() {
  try {
    if (typeof caches === "undefined") return;
    const names = (await caches.keys()).filter(n => /-v\d+$/.test(n));
    if (!names.length) return;
    names.sort((a, b) => Number(b.match(/(\d+)$/)[1]) - Number(a.match(/(\d+)$/)[1]));
    state.appVersion = names[0];
    if (!state.inSession) render();
  } catch { /* unknown is fine */ }
}

async function fetchWeather() {
  try {
    const r = await fetch("https://api.open-meteo.com/v1/forecast?latitude=52.1833&longitude=-113.8&current=temperature_2m,weather_code&timezone=America/Edmonton");
    const data = await r.json();
    const code = data.current.weather_code;
    const icon = code <= 1 ? "☀️" : code <= 3 ? "⛅" : code <= 48 ? "🌤" : code <= 67 ? "🌧" : code <= 86 ? "🌨" : "🌦";
    state.weather = { icon, temp: Math.round(data.current.temperature_2m), caption: COPY.weatherCaption };
    if (!state.inSession) render();
  } catch { /* keep the placeholder chip */ }
}

function boot() {
  onStorageError(() => {
    state.storageError = { name: settings.athleteName || "your athlete" };
    if (!state.inSession) render();
  });
  // A clip saved, deleted or listed (they finish later, in IndexedDB) redraws
  // the Grown-up screen — never a running session.
  video.onForceLineChange(() => { if (!state.inSession && state.nav === "grownup") render(); });
  migrate();
  // Try-it survives a reload now (it lives in settings), and expires on its own
  // if it was armed hours ago and never used.
  if (!state.selectedDay) state.selectedDay = edmontonDayKey();
  render();
  fetchWeather();
  readAppVersion();
  // Pull anything this device is missing back out of the cloud mirror (a wiped
  // or brand-new browser starts empty, but the history is still up there), then
  // repaint so the restored streak / XP / log show up straight away.
  settleBootstrap(restoreFromCloud());
}

/* WHAT THE RESTORE ACTUALLY ESTABLISHED, handed to the gate.

   Until the restore resolves, an empty session list says nothing about whether
   this family is new — see setBootstrapState in js/gate.js. A restore that
   brought rows back, or found the device already holding history, proves it
   is not; one that reached the mirror and found nothing proves it is; one
   that could not reach the mirror at all proves neither, and says so.

   It ALWAYS resolves. restoreFromCloud is written never to throw, but the gate
   card's "Checking for this family's history…" has no way out except this
   call, so a rejection — a thrown import, a bug in a merge step, anything —
   used to leave the gate on "checking" for the rest of the launch, with no
   button at all. A rejected restore is treated as "could not reach the
   mirror": the honest answer, and the one that still lets an adult set the
   device up. Exported so the rule can be tested without a live boot. */
export function settleBootstrap(restore) {
  const settle = (result) => {
    const reached = !!(result && result.reachedCloud);
    const hasHistory = (loadSessions() || []).length > 0;
    setBootstrapState(hasHistory ? "restored" : reached ? "empty" : "offline-unverified");
  };
  return Promise.resolve(restore).then(settle, (e) => {
    console.warn("Cloud restore failed:", e);
    settle(null);
  }).then(() => {
    /* A second amnesty pass, now that the other device's wallet has merged in:
       prizes it still held as spent have only just arrived. The cutoff is one
       fixed instant on every device (PRIZE_AMNESTY_AT), so this forgives
       exactly the same set and cannot reach anything redeemed since. */
    try { migratePrizeAmnesty(); } catch (e) { console.warn("Prize amnesty skipped:", e); }
  }).finally(() => {
    // The XP total is rebuilt from the synced sources, and the gate may have
    // been waiting on this answer, so repaint regardless.
    if (!state.inSession) render();
  });
}

boot();
