/* INTERACTION — the plan's manual verification list, driven instead of tapped.

   Tapping the ❗, advancing through moves to watch the list stay marked,
   driving each STOP reason, listening for the dose, rotating mid-session: all
   of it was going to be "I checked by hand", which is the same promise that
   let an entirely unwired app ship with perfect screenshots. */
import "./harness.mjs";
const base = new URL("../", import.meta.url).href;
const engine = await import(base + "engine.js");
const svm    = await import(base + "vm/session.js");
const sscreen= await import(base + "screens/session.js");
const store  = await import(base + "store.js");
const H      = await import("./harness.mjs");
const data   = await import(base + "data.js");

/* Nothing here may name a move or a day: this suite runs against BOTH apps'
   content. Ask the plan for a day that has a timed move in it, the way the
   session suite does — the skate app's Monday opens on a rep move, which has
   no SVG arc, and a hardcoded "monday" fails there and only there. */
const timedDay = Object.keys(data.DAYS).find(k => !data.DAYS[k].spa
  && Object.values(data.DAYS[k].blocks || {}).flat().some(e => !e.byReps && e.work > 0));

let passed = 0;
const ok = (cond, msg) => { if (!cond) throw new Error("FAIL: " + msg); passed++; };

// a real mid-session moment
let snap = null;
ok(!!timedDay, "the plan has a day with a timed move to test on");
await H.runSession({ dayKey: timedDay, light: "green", gateUnlocked: true }, {
  onTick: (ms, s) => { if (s.phase === "formcheck") engine.pickClean();
    const ex = engine.sess.currentEx;
    /* A TIMED move specifically: the arc below only exists on the SVG ring, and
       a day that merely contains a timed move can still reach its cue-and-watch
       move by reps first. */
    if (!snap && s.phase === "work" && ex && !ex.byReps && ex.cue && ex.parentWatch)
      snap = { ...engine.sess, circuits: engine.sess.circuits }; },
  limitMs: 1800000
});
const draw = (st, sessX) => { engine.exitSession(); Object.assign(engine.sess, snap, sessX || {});
  return sscreen.sessionScreen(svm.buildSessionVM({ inSession:true, detailOverlay:false, detailEx:null, ...st })); };

const shut = draw({ isWide:true, watchOpen:false });
const open = draw({ isWide:true, watchOpen:true });
ok(!/👀 Watch for/.test(shut) && /👀 Watch for/.test(open), "closed hides the watch-for, open reveals it");
ok(/aria-expanded="false"/.test(shut) && /aria-expanded="true"/.test(open), "aria-expanded flips with it");
ok(/id="s-timer-text"/.test(open), "the tick target s-timer-text survives the repaint");
ok(/id="s-ring-arc"/.test(open), "and so does the progress arc — this snapshot is a timed move");
ok(!/id="s-ex-actual"/.test(open), "and the pace bar is absent on a timed move — the ring already counts it");
ok(/id="s-watch"/.test(open), "and the panel is the one aria-controls points at");

let seen = 0, marked = 0;
await H.runSession({ dayKey: timedDay, light: "green", gateUnlocked: true }, {
  onTick: (ms, s) => { if (s.phase === "formcheck") engine.pickClean();
    if (ms % 60000) return;
    const vm = svm.buildSessionVM({ inSession:true, isWide:true, detailOverlay:false, detailEx:null });
    const cur = vm.sessionExList.filter(r => r.isCur);
    if (vm.sessionExList.length) { seen++; if (cur.length === 1) marked++; } },
  limitMs: 1800000
});
ok(seen > 5 && marked === seen, `exactly one row was current at every sampled phase (${marked}/${seen})`);

const warn = draw({ isWide:true }, { stopOverlay:true, confirmRestart:true });
ok(/Start this session over\?/.test(warn) && /erased/.test(warn), "the warning says the attempt is erased");
ok(/Keep what I've done/.test(warn), "and offers to keep it");
const reasons = draw({ isWide:true }, { stopOverlay:true });
for (const r of ["pain","break","restart"]) ok(new RegExp(`data-arg="${r}"|askRestart`).test(reasons), `STOP offers the '${r}' path`);
await H.runSession({ dayKey: timedDay, light:"green", gateUnlocked:true }, {
  onTick:(ms,s)=>{ if (s.phase==="formcheck") engine.pickClean(); if (ms===60000) engine.discardSession(); }, limitMs:600000 });
// runSession clears storage on entry, so anything present now was written by THIS run
ok(store.loadSessions().length === 0, "a real discarded run wrote no row");
ok(engine.sess.saveFailed === false, "and did not claim the save failed");

store.updateSettings({ coachVoiceOn: true });
H.spoken.length = 0;
await H.runSession({ dayKey: timedDay, light:"green", gateUnlocked:true }, {
  onTick:(ms,s)=>{ if (s.phase==="formcheck") engine.pickClean();
                   if (ms===1000) store.updateSettings({ coachVoiceOn:true }); if (ms>200000) engine.endFromStop("break"); },
  limitMs:600000 });
const line = H.spoken.find(l => /Three, two, one, go\.$/.test(l));
ok(line && /\d/.test(line), "opening line carries a number: " + JSON.stringify(line));

const { layoutFor } = await import(base + "layout.js");
const up = layoutFor(810,1080), side = layoutFor(1080,810);
ok(up.tightColumn !== side.tightColumn, "upright and landscape iPad differ in tightColumn — a rotation changes the layout");
ok(/linear-gradient\(165deg,var\(--aqua-wash\)/.test(draw({ isWide:true, ...side })), "and the photo comes back on rotation to landscape");
/* ---- ROUND 16 PR 2 / R2: THE WEEKLY REPORT, SENT BY HER --------------------
   D1: after Sunday's recovery she can send the week's report herself — on the
   recovery's finish screen and on Today for the rest of Sunday. If Sunday's
   recovery was not done, the button is on Monday's Today instead, all day,
   until it is sent. Never after a look-around. The button opens "My week"
   (R2, 13 Dec 2026); the grown-up's Overview card shows the same tables,
   read-only — only she sends. */
const tvm = H.tvm, tscreen = H.tscreen, gvm = H.gvm, gscreen = H.gscreen, util = H.util;
const OUT = { sun: "2026-09-20", mon: "2026-09-21" };
const sundayRow = (iso) => store.saveSession({ app: "test", athlete: store.athleteId(), dayKey: "sunday",
  isoDate: iso + "T23:00:00Z", dayIso: iso, durationSecs: 1200, sessionType: "spa", careXp: true, light: "recovery",
  lightResult: "recovery", safetyStop: false, pain: false, expectedWork: 1, outcomeVersion: 6, completedFully: true,
  ledger: [{ name: "Foam roll", block: "recovery", ci: 0, ei: 0, round: 1, driver: "time", plannedSecs: 60, actualSecs: 60, status: "done", at: 1 }] });
const todayHtml = () => { const v = tvm.buildTodayVM({ selectedDay: util.edmontonDayKey(), expanded: {}, isWide: true }); return { v, html: tscreen.todayWide(v) }; };
const hasSend = html => /data-action="openMyWeek"/.test(html);
{
  localStorage.clear(); store.migrate(); store.updateSettings({ cloudMirror: false });
  let restore = H.pinClock(OUT.sun + "T18:00:00Z");          // Sunday noon in Edmonton
  let t = todayHtml();
  ok(t.v.reportSend === null && !hasSend(t.html), "Sunday before the recovery: no send button");
  sundayRow(OUT.sun);
  t = todayHtml();
  ok(t.v.reportSend && hasSend(t.html), "Sunday after the recovery: Today shows the send button");
  ok(/Send this week(&#39;|')s report to a grown-up/.test(t.html), "in her words: Send this week's report to a grown-up");
  restore();

  restore = H.pinClock(OUT.mon + "T15:00:00Z");              // Monday morning
  t = todayHtml();
  ok(t.v.reportSend === null && !hasSend(t.html), "Monday after a Sunday recovery: no button (it was offered on Sunday)");
  restore();

  localStorage.clear(); store.migrate(); store.updateSettings({ cloudMirror: false });
  restore = H.pinClock(OUT.mon + "T15:00:00Z");
  t = todayHtml();
  ok(t.v.reportSend && hasSend(t.html), "Monday with no Sunday recovery: Today shows the send button");
  restore();
  restore = H.pinClock("2026-09-22T05:30:00Z");               // Monday 23:30 in Edmonton: still Monday
  ok(todayHtml().v.reportSend, "all day Monday");
  restore();
  restore = H.pinClock("2026-09-22T18:00:00Z");               // Tuesday
  ok(todayHtml().v.reportSend === null, "and not on Tuesday");
  restore();
  restore = H.pinClock(OUT.mon + "T15:00:00Z");
  store.updateSettings({ reportSent: { [util.reportWeek(OUT.mon).from]: Date.now() } });
  t = todayHtml();
  ok(t.v.reportSend === null && !hasSend(t.html), "Monday once it was sent: gone");
  restore();
}

/* The Saturday split check (D3): the stretch line says a grown-up measures today. */
{
  localStorage.clear(); store.migrate();
  ok(data.DAYS.saturday.splitCheck === true && !Object.keys(data.DAYS).some(k => k !== "saturday" && data.DAYS[k].splitCheck),
     "Saturday, and only Saturday, is the split-check day");
  let restore = H.pinClock("2026-09-19T15:00:00Z");           // Saturday
  let t = todayHtml();
  const stretch = t.v.dayView.parts && t.v.dayView.parts.items.find(i => i.key === "stretch");
  ok(stretch && stretch.note === "Split check today — a grown-up measures", "Saturday's stretch row carries the split-check line");
  ok(t.html.includes("Split check today — a grown-up measures"), "and the Today card shows it");
  restore();
  restore = H.pinClock("2026-09-18T15:00:00Z");               // Friday
  ok(!todayHtml().html.includes("Split check today"), "not on Friday");
  restore();
}

/* The Sunday recovery's finish screen offers it; a look-around and a training day do not. */
{
  localStorage.clear(); store.migrate();
  const sun = await H.runSession({ dayKey: "sunday", light: "recovery", gateUnlocked: true, limitMs: 4 * 3600000 }, {
    onTick: (ms, s) => { if (s.phase === "formcheck") engine.pickClean(); if (s.phase === "repcheck") engine.answerRepCheck("all"); } });
  ok(sun.savedEntry && sun.spa, "a Sunday recovery ran and saved");
  const finish = (x = {}) => svm.buildSessionVM({ inSession: true, isWide: true, detailOverlay: false, detailEx: null, ...x });
  ok(finish().reportSend && finish().reportSend.sent === false && hasSend(sscreen.sessionScreen(finish())),
     "the Sunday finish screen shows the send button");
  const html = sscreen.sessionScreen(finish());
  ok(html.indexOf('data-report-send="1"') > html.indexOf("data-finish-quiz"), "after the finish screen's quiz, where the step-up ask sits");
  Object.assign(engine.sess, { explore: true });
  ok(finish().reportSend === null && !hasSend(sscreen.sessionScreen(finish())), "a look-around's finish screen does not");
  Object.assign(engine.sess, { explore: false, spa: false });
  ok(finish().reportSend === null, "nor does a training day's");
  engine.exitSession();
}

/* Email it (grown-up) and her send both open the same mailto, through the seam,
   and the body is the card's text. main.js boots on import, so it comes last. */
{
  localStorage.clear(); store.migrate();
  globalThis.fetch = () => Promise.reject(new Error("no net"));
  /* The root records its listeners, so a real change event can be fired at
     main.js's own handler (round 16 PR 3: the clip file input). */
  const rootListeners = {};
  const realGetById = document.getElementById;
  document.getElementById = (id) => {
    const el = realGetById(id);
    if (id === "app") el.addEventListener = (type, fn) => { (rootListeners[type] = rootListeners[type] || []).push(fn); };
    return el;
  };
  const main = await import(base + "main.js");
  document.getElementById = realGetById;
  const gate = await import(base + "gate.js");
  store.updateSettings({ cloudMirror: false, parentEmail: "mom@example.com", athleteName: "Robin" });
  const opened = [];
  main.opener.openUrl = url => { opened.push(url); };
  const body = url => decodeURIComponent(url.split("&body=")[1]);
  /* The whole report is on its own tab since 14 Dec 2026 (G3); the Overview
     keeps one line for each of its parts and a button to it (G1). */
  const ovw = gvm.buildGrownupVM({ grownupTab: "overview", gsScope: "week", isWide: true });
  const ovHtml = gscreen.grownupScreen({ ...ovw, grownupUnlocked: true });
  ok(!/data-report-tables="1"/.test(ovHtml) && /data-ov-brief="1"/.test(ovHtml) && /data-action="setGuTab" data-arg="report"/.test(ovHtml),
     "the Overview has no report tables, only its summary lines and a button to the Weekly report");
  const card = gvm.buildGrownupVM({ grownupTab: "report", gsScope: "week", isWide: true });
  ok(card.report && card.report.model.subject.startsWith("Weekly report — Robin — "), "the Weekly report tab has the Weekly report card");
  const gHtml = gscreen.grownupScreen({ ...card, grownupUnlocked: true });
  ok(!/data-action="emailReport"/.test(gHtml) && /data-input="parentEmail"/.test(gHtml) && /data-action="saveParentEmail"/.test(gHtml),
     "with the parent email field and its Save, and no Email it (R2: only she sends)");
  ok(/data-report-tables="1"/.test(gHtml) && /data-report-table="days"/.test(gHtml) && /data-report-section="repeats"/.test(gHtml),
     "and the report as tables, with the grown-up's repeat list");
  // Her send, the way she taps it: My week, the bottom, Send. No PIN. Files cannot be shared here: her mail opens.
  gate.lockGate();
  main.sharer.canShareFiles = () => false;
  main.actions.openMyWeek(); main.actions.myWeekAtEnd();
  await main.actions.sendMyWeek();
  ok(main.state.gateAsk === null && opened.length === 1 && opened[0].startsWith("mailto:mom%40example.com?subject="), "her send opens her mail to the parent, no PIN");
  ok(body(opened[0]).split("\r\n").length === 5, "with the 5-line summary");
  ok(Object.keys(store.settings.reportSent || {}).includes(util.reportWeek(util.todayISODate()).from), "and marks the week sent");
  main.actions.closeMyWeek();

  /* ---- ROUND 16 PR 3: THE FORCE-LINE CHECK (Grown-up › Form check) --------
     The card is on the Form check tab, above the claims; it names the move,
     the filming tip and the move's Freeze-on tip, and holds the clip panels.
     A clip opened through the iPad's own sheet (one file input) lands in its
     panel; Share hands that clip to the iPad's share sheet (Save Video puts it
     in Photos), or a download link where the browser cannot share files. */
  const V = await import(base + "video.js");
  const fc = gvm.buildGrownupVM({ grownupTab: "formcheck", gsScope: "week", isWide: true });
  ok(fc.forceLine && fc.forceLine.moves.length === 7 && fc.forceLine.moves[0].on, "the Form check VM has the force-line card, first move chosen");
  const fHtml = gscreen.grownupScreen({ ...fc, grownupUnlocked: true });
  ok(/Force-line check/.test(fHtml) && fHtml.indexOf("Force-line check") < fHtml.indexOf("What she claims vs what you saw"),
     "the card sits at the top of the Form check tab");
  ok(fHtml.includes(V.FILM_TIP) && /Freeze on:<\/b> the deepest point of the landing\./.test(fHtml), "with the filming tip and the move's Freeze-on tip");
  ok(/data-action="videoMove"/.test(fHtml) && /data-fl-host="a"/.test(fHtml) && /data-fl-host="b"/.test(fHtml) && /data-fl-host="cmp"/.test(fHtml),
     "a move picker, two clip panels and the compare table");
  ok(/How to read it/.test(fHtml) && /Not a medical measure/.test(fHtml), "and How to read it");
  ok(/Clips use 0 GB of 2 GB\./.test(fHtml), "and the storage line");
  ok(/data-action="videoMove" data-arg="other"[^>]*>Other clip \(program, anything else\)</.test(fHtml), "the Other chip says what it is for: program, anything else");
  const file = new File(["clip"], "IMG_0042.MOV", { type: "video/quicktime" });
  gate.unlockByPasskey();
  main.actions.openClip({ panel: "a", file });
  ok(V.flState.panels.a.file === file && V.flState.panels.a.saved === false, "Record or choose clip: the clip lands in panel A, not saved yet");
  const shared = [], downloads = [];
  V.shareSeam.canShare = d => !!(d && d.files && d.files.length);
  V.shareSeam.share = d => { shared.push(d); return Promise.resolve(); };
  V.shareSeam.download = f => { downloads.push(f); };
  await main.actions.shareClip("a");
  ok(shared.length === 1 && shared[0].files.length === 1 && shared[0].files[0].name === "IMG_0042.MOV" && downloads.length === 0,
     "Share hands the clip itself to the iPad's share sheet");
  V.shareSeam.canShare = () => false;
  await main.actions.shareClip("a");
  ok(shared.length === 1 && downloads.length === 1 && downloads[0].name === "IMG_0042.MOV", "where files cannot be shared, a download link instead");
  await main.actions.shareClip("b");
  ok(shared.length === 1 && downloads.length === 1, "an empty panel shares nothing");
  /* A saved clip's row has its own Share: it opens the clip in panel A and
     says to tap Share there (the iPad shares only straight from a tap, so the
     sheet is not opened after the database read). */
  V.flState.list = [{ id: "clip-9", name: "Drop landing · Mon 7 Dec", iso: "2026-12-07", size: 4, move: "landings", hasPoints: false }];
  const lHtml = gscreen.grownupScreen({ ...gvm.buildGrownupVM({ grownupTab: "formcheck", gsScope: "week", isWide: true }), grownupUnlocked: true });
  ok(/data-action="pickClip" data-arg="a:clip-9:share"[^>]*>Share</.test(lHtml), "each saved clip row has a Share button");
  const blob = new File(["saved"], "saved.mp4", { type: "video/mp4" });
  const realGet = V.clipStore.get;
  V.clipStore.get = async id => (id === "clip-9" ? { id, athlete: store.athleteId(), name: "Drop landing · Mon 7 Dec", blob, type: "video/mp4", frameTime: null, points: null } : null);
  const before = shared.length + downloads.length;
  await V.pickClip("a:clip-9:share");
  V.clipStore.get = realGet;
  ok(V.flState.panels.a.id === "clip-9" && V.flState.panels.a.file === blob, "the row's Share opens that clip in panel A");
  ok(V.flState.panels.a.note === V.SHARE_NEXT && /Share/.test(V.SHARE_NEXT || ""), "and says to tap Share there: " + V.flState.panels.a.note);
  ok(shared.length + downloads.length === before, "it does not open the share sheet by itself");
  V.flState.list = [];
  /* The file input → openClip, through main.js's real change handler: the
     File chosen on the iPad's own sheet rides along to the panel named. */
  {
    const chosen = new File(["clip"], "IMG_0044.MOV", { type: "video/quicktime" });
    const input = { matches: sel => sel === '[data-input="videoClip"]', value: "C:\\fakepath\\IMG_0044.MOV", files: [chosen], dataset: { input: "videoClip", key: "b" } };
    ok((rootListeners.change || []).length > 0, "main.js listens for the clip input's change");
    gate.unlockByPasskey();
    (rootListeners.change || []).forEach(fn => fn({ type: "change", target: input, preventDefault() {} }));
    ok(V.flState.panels.b.file === chosen && V.flState.panels.b.saved === false, "choosing a clip on the file input opens it in that panel (B), not saved yet");
    ok(input.value === "", "and clears the input, so the same clip can be chosen again");
    gate.lockGate();
  }
  gate.lockGate();
}

console.log("✓ interaction passed (" + passed + " assertions)");
process.exit(0);
