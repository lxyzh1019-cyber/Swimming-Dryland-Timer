/* ============================================================
   CONTENT MODEL — workout data, overload, and static tables.
   Round 16 (Dec 2026): each training day = Warm-up (2 rounds) → Main set
   (Traffic-Light rounds); a morning stretch card every day (Sunday too since 15 Dec 2026); Sunday = Spa
   (recovery only). See the ROUND 16 HOME PLAN section below.
   The AM micro-activation and evening variants were retired with
   the Splash UI rebuild — GO always runs the day's main workout.
   ============================================================ */

/* The mechanism these tables are built with lives in the shared core. */
import { X } from "../core/plan.js";

export const MANTRA = "I am STRONG. I am FAST. I can SWIM THIS.";

export const PRONUNCIATION_MAP = {
  "Pallof Press (band)": "Pal-off Press, band",
  "Pallof Press": "Pal-off Press",
  "Bosu Squat": "Boh-soo Squat",
  "90/90": "ninety ninety"
};

export const ENCOURAGEMENTS_BY_STYLE = {
  classic: [
    "Strong finish.",
    "Good control on that set.",
    "Clean round. Stay steady.",
    "Solid effort.",
    "Discipline is showing. Nice work.",
    "Power and calm. Good combo.",
    "That round looked sharp.",
    "Quality work.",
    "Hold your line.",
    "Keep the form tidy."
  ],
  fun: [
    "Boom. That was awesome!",
    "Level up unlocked!",
    "Big energy. Love it!",
    "You're a beast — keep rolling!",
    "Crushing it. High five!",
    "Whoa, that was clean!",
    "Sparkly form. So good!",
    "You stayed cool under pressure. Nice!",
    "Banger of a round!",
    "That was straight up fire!"
  ],
  encouraging: [
    "You're doing great. Keep going.",
    "Every rep counts. Proud of you.",
    "One round at a time. You've got this.",
    "Breathe — you're strong.",
    "Trust the work. It's adding up.",
    "Steady. Strong. Calm.",
    "You showed up. That matters.",
    "Small wins build big wins.",
    "Your body remembers. Keep teaching it.",
    "Soft hands, strong core. Beautiful."
  ]
};

/* ------------------------------------------------------------
   HOW-TO / VALIDATED COACHING CHANNELS — a reference list, not a
   mechanism. Nothing appends these names. Where a move's best demo
   comes from one of these channels, the name is written INTO that
   move's `search` string by hand.
   ------------------------------------------------------------ */
export const COACH_CHANNELS = {
  swim:     { label: "Swim technique",       name: "Effortless Swimming", url: "https://www.youtube.com/@effortlessswimming" },
  mobility: { label: "Mobility & warm-up",   name: "Tom Merrick",         url: "https://www.youtube.com/@TomMerrick" },
  speed:    { label: "Speed & coordination", name: "ALTIS",               url: "https://www.youtube.com/@ALTIS" },
  strength: { label: "Strength & core",      name: "ATHLEAN-X",           url: "https://www.youtube.com/@athleanx" }
};
export const BLOCK_CHANNEL = {
  warmup: "mobility", recovery: "mobility",
  coordination: "speed",
  main: "strength", prep: "strength", finisher: "strength",
  swimskill: "swim"
};

export const EXERCISE_HOWTO = {
  // Video check 2026-12-09: the plain names found moving dead bugs, bridge reps and press-outs.
  "Dead Bug Hold with a Ball Squeeze": { search: "dead bug isometric hold ball squeeze" },
  "Glute Bridge Hold": { search: "glute bridge isometric hold" },
  "Half-Kneeling Pallof Press": { search: "half kneeling pallof press isometric hold band" },
  "Standing Pallof Press": { search: "banded pallof press isometric hold" },
  // — 2026.2 swim-skill drills —
  "Chair High-Elbow Catch": {
    text: "Stand bent over a chair-back (or table). With one arm, set a high-elbow catch: forearm turns IN, elbow stays HIGH, fingertips point down. Reach, catch, finish past the hip. Fixes the straight-arm pull.",
    search: "high elbow catch drill on land chair"
  },
  "Towel-Band Catch Pull": {
    text: "Hold a towel or band anchored high, one end in each hand. Pull with both arms together. Lead with a bent elbow, pull long and finish the stroke PAST your hip — feel the lats, not the shoulders.",
    search: "band lat pull swimming catch drill"
  },
  "Long-Axis Rotation Roll": {
    text: "Lie in a back-streamline (arms overhead, legs lifted). LEFT SIDE: roll your whole body as one unit to your left and back. Do all the left rolls, then roll to your right. Drive the rotation from the hips — no bending in the middle.",
    search: "long axis rotation core drill swimming"
  },
  "Side-Lying Breath Rehearsal": {
    text: "Lie on your side. Exhale/hum with your face down, rotate so one ear stays in the 'water', take a quick sip of air, return to neutral. Continuous exhale — never hold your breath.",
    search: "side lying freestyle breathing drill"
  },
  "Breaststroke Kick Shape": {
    text: "Lie face-down or sit on the floor. Practice the breaststroke 'whip kick': heels to bum with feet flexed out, then snap the feet back together in a circular kick.",
    search: "breaststroke whip kick dryland rehearsal"
  },
  "Standing Scap Squeeze": {
    text: "Stand tall, arms at your sides or in a W. Squeeze your shoulder blades down and together, hold 2 seconds, release. Wakes up the lats and scap stabilizers.",
    search: "standing scapular retraction squeeze"
  },
  "Standing Hollow Brace": {
    text: "Stand tall. Pull ribs down, tuck pelvis slightly, squeeze glutes and tense your core as if bracing for a punch. Breathe normally while holding the brace.",
    search: "standing core brace ribs down 360 breathing"
  },
  // — Opus-coined / descriptive labels —
  "Hollow-Body Flutter": {
    text: "Lie on your back in a hollow-body hold (lower back PRESSED into the floor, head + shoulders + legs lifted), then flutter-kick your legs quickly. Core stays braced the whole time.",
    search: "hollow body hold flutter kick swimmer"
  },
  "Prone Flutter + Brace": {
    text: "Lie face-down, arms by your sides. Lift legs and chest slightly off the floor (mini-superman) and flutter-kick from the hips while bracing your core.",
    search: "prone flutter kick superman swimmer"
  },
  "Prone Streamline Flutter Hold": {
    text: "Lie face-down with arms in swimming streamline overhead (hands stacked). Lift arms + chest + legs and hold a flutter kick.",
    search: "prone streamline flutter kick hold dryland"
  },
  "Floor Body-Line Hold": {
    text: "Face-down 'swimmer's superman' — arms streamline overhead, legs straight, lift everything off the floor and hold a long, straight body line.",
    search: "swimmer superman body line hold"
  },
  "Slow Flutter-Kick Rehearsal": {
    text: "Lie on your back, legs straight. Flutter-kick SLOWLY from the hips (not knees). It is a rehearsal — focus on quiet, small, controlled kicks, not speed.",
    search: "flutter kick from hips slow rehearsal dryland"
  },
  "Backstroke Arm Shape": {
    text: "Lie on your back and rehearse the backstroke pull shape — one arm enters straight overhead, pinky-first, then sweeps down past the hip while the other recovers. No resistance, just the shape.",
    search: "backstroke arm pull pattern dryland dry land"
  },
  "Dolphin Body-Wave Rehearsal": {
    text: "Stand or lie face-down. Initiate an undulation from the chest, through the hips, finishing at the feet — the same body wave used in butterfly kick. Smooth and rhythmic.",
    search: "dolphin kick body undulation dryland"
  },
  "Ball Prone Stroke Sim": {
    text: "Lie face-down on a stability ball with the ball under your hips/belly. Hold a long body line and simulate freestyle pulls with both arms (or one at a time).",
    search: "stability ball prone freestyle pull swim"
  },
  "Calm Breathing": {
    text: "Box breathing: inhale through the nose for 4 seconds, hold 4, exhale through the nose 4, hold 4. Repeat. Long, quiet, calm breaths.",
    search: "box breathing 4 4 4 4 technique"
  },
  // — Uncommon name aliases (real exercises, easier to search) —
  "Box Jump-Down": {
    text: "Step off a low box, land softly on the balls of your feet with bent knees and 'stick' the landing. Same as a 'Depth Drop'.",
    search: "depth drop landing drill"
  },
  "Streamline Wall Hold": {
    text: "Stand with your back to a wall, arms reaching overhead in swimming streamline (hands stacked, biceps by ears). Squeeze the streamline shape; lower back stays flat against the wall.",
    search: "swimmer streamline wall hold dryland"
  },
  "Streamline Hold": {
    text: "Same as the swimming streamline shape — hands stacked above your head, biceps by the ears, long body. Can be done standing, lying, or on a wall.",
    search: "swimming streamline position dryland"
  },
  "Catch-Position Hold": {
    text: "Set the freestyle 'catch': one arm forward and slightly down, fingertips down, forearm vertical, elbow high (Early Vertical Forearm / EVF). Hold the shape.",
    search: "early vertical forearm EVF catch hold dryland"
  },
  "Stability Ball Freestyle Pull": {
    text: "Lie face-down on a stability ball with the ball under your hips. Hold streamline, then perform slow freestyle pulls keeping a high elbow catch.",
    search: "stability ball freestyle pull simulation swim"
  },
  "Band Single-Arm Pull": {
    text: "Anchor a resistance band in front of you at chest height. Hinge forward into a freestyle posture and pull through the full stroke — entry, catch, push past the hip.",
    search: "resistance band single arm freestyle pull"
  },
  "Side-Lying Hip-Drive Kick": {
    text: "Lie on your side, body in a long line. Drive the top leg up and slightly forward with the hip (not the knee) — like the strong kick used to balance freestyle/back.",
    search: "side lying hip abduction kick swimmer"
  },
  // — warm-up / mobility (biased toward Tom Merrick's clean mobility demos) —
  "Jump Rope": { search: "jump rope basic bounce technique tutorial" },
  "Band Shoulder Dislocates": { search: "band shoulder dislocates mobility exercise tutorial" },
  "Seated Shoulder Extension Stretch": { search: "seated shoulder extension stretch hands behind tutorial" },
  "Band Pass-Through": { search: "resistance band pass through shoulder mobility drill Tom Merrick" },
  "Cat-Camel": { search: "cat camel spine mobility exercise tutorial" },
  "90/90 Hip Switch": { search: "90 90 hip switch mobility drill Tom Merrick" },
  "Leg Swings": { search: "leg swings dynamic warm up drill tutorial" },
  "Wall Slides": { search: "wall slides shoulder mobility exercise tutorial" },
  "Open-Book / T-Rotation": { search: "open book thoracic rotation stretch tutorial" },
  "Knee-to-Wall Ankle": { search: "knee to wall ankle mobility drill tutorial" },
  "Short-Foot": { search: "short foot exercise arch activation tutorial" },
  "Shoulder CARs": { search: "shoulder CARs controlled articular rotations tutorial" },
  "Hip Circles": { text: "Stand on one leg, hold a wall. LEFT SIDE: draw big slow circles with your left knee, one way, then the other way. Then the right leg.", search: "standing hip circles mobility drill tutorial" },
  "Band Ankle 4-Way": { text: "Band around one foot. LEFT SIDE: left foot points up, down, in and out against the band. Then the right foot.", search: "resistance band ankle four way mobility drill" },
  "World's Greatest Stretch": { text: "Lunge forward, hand down inside the front foot, reach the other arm up and rotate. LEFT SIDE: left foot forward. Do all the left reps, then the right foot forward.", search: "world's greatest stretch full body warm up tutorial" },
  // — coordination / running mechanics (biased toward Chari Hawkins' drill demos) —
  "A-March": { search: "A march running drill technique Chari Hawkins" },
  "A-Skip": { search: "A skip running drill technique Chari Hawkins" },
  "Carioca": { search: "carioca drill running technique Chari Hawkins" },
  "Butt Kicks": { search: "butt kicks running drill technique Chari Hawkins" },
  "Ankle Dribbles": { search: "ankle dribbles quick feet running drill" },
  "C-Skip": { search: "C skip running drill technique Chari Hawkins" },
  "Fast Leg": { search: "fast leg cyclic recovery running drill technique" },
  "Straight-Leg Bound": { search: "straight leg bound running drill technique" },
  "Wall Drive": { search: "wall drill sprint knee drive technique" },
  "Falling Start → 3m": { search: "falling start sprint acceleration drill technique" },
  "Lateral Shuffle": { search: "lateral shuffle agility drill technique" },
  // Video check 2026-12-08: the plain name found CrossFit handstand wall walks.
  "Scapular Wall Walk": { search: "Band Wall Walk serratus shoulder exercise" },
  // — main / finisher / prep strength & core (biased toward The Prehab Guys' short form demos) —
  "Hollow Tuck Flutter": { search: "hollow body hold flutter kick exercise tutorial" },
  "Clean Pull-Ups": { search: "strict pull up correct form tutorial" },
  "Dead Bug": { text: "Lie on your back, arms up, knees over hips. LEFT SIDE: your left leg and right arm reach out, then come back. Do all the left reps, then the right side.", search: "dead bug exercise correct form The Prehab Guys" },
  "Glute Bridge March": { text: "Lift into a bridge and hold it. LEFT SIDE: lift your left knee, put it down, again. Do all the left reps, then the right knee.", search: "glute bridge march exercise The Prehab Guys" },
  "Single-Leg Balance Reach": { search: "single leg balance reach exercise The Prehab Guys" },
  "Band Row": { search: "resistance band row exercise form tutorial" },
  "Bird Dog": { text: "On hands and knees. LEFT SIDE: your left leg and right arm reach long, hold, come back. Do all the left reps, then the right side.", search: "bird dog exercise correct form The Prehab Guys" },
  "Hip Hinge": { search: "hip hinge dowel drill exercise tutorial" },
  "Superman": { search: "superman exercise back extension correct form" },
  "Drop-and-Stick": { search: "depth drop soft landing mechanics drill" },
  "Single-Arm Band Row": { search: "single arm resistance band row exercise tutorial" },
  "Band External Rotation": { search: "band external rotation shoulder exercise The Prehab Guys" },
  "Side-Lying ER": { search: "side lying external rotation shoulder exercise The Prehab Guys" },
  "Pallof Press": { search: "pallof press anti rotation exercise The Prehab Guys" },
  "Side Plank Reach": { search: "side plank reach under exercise tutorial" },
  "Partner Ball Toss": { search: "rotational medicine ball throw exercise tutorial" },
  "Half-Kneeling Chop/Lift": { search: "half kneeling cable chop lift exercise tutorial" },
  "Scap Pull-Up + Dead Hang": { search: "scapular pull up dead hang exercise swimmers shoulder" },
  // — recovery (foam rolling / breathing) —
  "Calves — foam roller": { search: "foam rolling calves technique tutorial" },
  "Quads — roller or gun": { search: "foam rolling quads technique tutorial" },
  "Lats / upper back — roller, arms overhead": { search: "foam rolling lats upper back technique tutorial" },
  "Glutes — foam roller": { search: "foam rolling glutes technique tutorial" },
  "Touch-up — massage gun (parent)": { search: "massage gun technique legs safe use tutorial" },
  "Wind-down — Crocodile / 90-90 breathing": { search: "crocodile breathing 90 90 breathing exercise tutorial" },
  "Forearm Plank Dolphin Undulation": { search: "forearm plank dolphin kick undulation core exercise" },
  "Light Streamline Hold": { search: "swimming streamline position dryland hold" },
  "Easy Single-Leg Balance": { search: "single leg balance exercise The Prehab Guys" }
};
/* Round 16 (Rev 8): the week's new names keep the how-to of the move they renamed. */
for (const [was, now] of [["Calves — foam roller", "Foam Roll Calves"], ["Glutes — foam roller", "Foam Roll Glutes"], ["Touch-up — massage gun (parent)", "Massage Gun Touch-Up"]]) EXERCISE_HOWTO[now] = EXERCISE_HOWTO[was];

/* Best available YouTube search query for an exercise: a hand-picked
   query (biased toward a specific, kid-appropriate demo source) when
   one exists in EXERCISE_HOWTO, else a generic fallback. */
export function videoSearchQuery(ex) {
  if (!ex || !ex.name) return "";
  const howto = EXERCISE_HOWTO[ex.name];
  if (howto && howto.search) return howto.search;
  return (ex.searchableName || ex.name) + " exercise tutorial correct form";
}
export function videoSearchUrl(ex) {
  const q = videoSearchQuery(ex);
  return q ? "https://www.youtube.com/results?search_query=" + encodeURIComponent(q) : "#";
}

/* ONE LIGHT, ONE WHOLE-SESSION DOSE.

   The light used to change only the main round count, so a "red light" day
   still ran a full warm-up, full coordination, the prep pair, a finisher and
   swim-skill — measured at 65-72% of that weekday's green session, which is
   not a light day by any reading. Yellow came out at 82-86%. The light now
   decides which BLOCKS run as well as how many main rounds.

   Warm-up and swim-skill survive every light: one prepares the body, and the
   other is technique work at almost no load — the part that transfers to the
   pool, and the last thing worth cutting on a day she is already short of.

   Measured against green, per weekday, after this policy:
     yellow  71-82%   (target 70-80%; Mon 81% and Wed 82% run a little high,
                       having no prep block to drop in the first place)
     red     40-57%   (target 45-60%; Sat 40% is a little low)
   Those five points are not worth deleting a prescribed exercise over. */
export const LIGHT_SESSION_POLICY = {
  // Round 16 (P5): every light runs the warm-up and the main set; the light
  // only sets the main rounds. Coordination, prep, finisher and skill blocks
  // left the weekday plan.
  green:    { mainRounds: 3, blocks: ["warmup", "main"] },
  yellow:   { mainRounds: 2, blocks: ["warmup", "main"] },
  red:      { mainRounds: 1, blocks: ["warmup", "main"] },
  recovery: { mainRounds: 0, blocks: ["recovery"] }
};

/* Light → number of rounds for the Main block. Derived from the policy above so
   the rounds and the blocks can never drift apart. */
export const LIGHT_ROUNDS = Object.fromEntries(
  Object.entries(LIGHT_SESSION_POLICY).map(([k, v]) => [k, v.mainRounds]));

/* ---- the valgus gate ------------------------------------------------------
   The Grown-up Zone states the rule plainly: LOCKED means "all jumps stay at
   Drop-and-Stick", UNLOCKED means "jumps allowed beyond Drop-and-Stick". So
   the gate is a CEILING on jump progressions, and Drop-and-Stick is the safe
   floor she earns her way up from — never the thing held back. */
export const VALGUS_FLOOR = "Drop-and-Stick";
export const VALGUS_PROGRESSIONS = ["Box Jump", "Box Jump-Down", "Bosu Squat", "Depth Jump", "Broad Jump"];

/* The Independence Ladder (round 16, decision 1A): the main set's seven
   stations as the plan's main-set table names them. A core station's moves
   carry the name as their stationLabel; the power and physio moves are listed
   in TOP7_OF, below the moves. */
export const TOP7 = ["Power", "Front", "Side", "Twist", "Hip", "Back", "Physio"];

/* The one question the coach asks out loud at the end of the skill block. The
   options live HERE, beside the answer, because they used to be hardcoded in
   shared core/ — where they could only ever match one sport, and silently did
   not match the other. `a` must be one of `opts`; the smoke test enforces it. */
export const MICRO_LOOP = {
  q: "Where did the power start?",
  a: "the hips",
  opts: ["the hips", "the arms", "the knees"],
  yes: "Yes — the hips!",
  no: "It starts at the hips."
};
export const BREATH_REHEARSAL =
  "Side-lying head-turn: exhale face-down (hum), rotate, quick sip, rotate back.";
/* Same rehearsal, written to be heard rather than read. The engine used to
   speak a swim line in both apps; each app now says its own. */
export const BREATH_SAY =
  "Breath rehearsal. Exhale face down, hum, turn, quick sip, turn back.";

/* The two reflection chip sets on the finish screen. These lived in shared
   core/ with swimming words in them, which the skating app then offered to its
   skater; sport words belong to the app. */
export const REFLECT_WELL = ["My breathing", "Strong holds", "Clean form", "Staying focused"];
export const REFLECT_NEXT = ["Slow down", "Breathe out loud", "Point my toes", "Keep core tight"];

/* Shared finisher + swim-skill block builders */
export const COACH_HANDOFF = "Timing is a WATER skill — hand the coach: catch-up · 6-kick switch · single-arm freestyle. Land builds the parts (catch shape, body line, kick posture); the pool assembles the timing.";
export const BREATH_DECISION = "Breath = continuous exhale (hum / bubbles), NOT breath-hold-for-float. This overrides the hold-to-float video because breath-holding feeds the hip-sink fault. Coach preference overrides this.";

/* Intent words picked AFTER Round 1 (targets what R1 revealed). */
export const INTENT_WORDS = ["FAST", "LOCK", "PUSH", "HOLD", "DRIVE"];

/* ============================================================
   ROUND 16 HOME PLAN (approved 2026-12-06, built 2026-12-07).
   Each training day = Warm-up (3 moves × 2 rounds) → Main set (one power
   station + 5 core stations × the light's rounds, 40 s work, 10 s change).
   The morning stretch is its own card (MORNING). Sunday = recovery only.
   A station names its five steps in STEPS; a grown-up sets her step, and the
   session runs that step (warm-up round 1 one step lower).
   ============================================================ */
export const WARMUP_ROUNDS = 2;
export const STATION_CHANGE = 10;   // seconds after every main-set station (between rounds: the main round-rest setting, 25 s, since 17 Dec 2026)

/* A day lists a station by key; `base` is the dose, the same at every step. */
const ST = (station, base) => ({ station, base });
/* A station whose move changes per round: the first round's move stands for
   the station, `byRound` holds each round's move (null = none that round). */
const XR = (first, rounds) => X({ ...first, byRound: rounds.map(o => o ? X(o) : null) });

export const STEPS = {
  skips: { label: "Skips", tip: "Knee to hip height, foot under the hip",
    watch: "Knee below the hip, or the foot lands in front of the hip", fix: "Slow down to a march, then skip again",
    transfer: "Quick, light legs for the kick",
    levels: [{ name: "A-March", cue: "Knee to hip height, foot lands under the hip" }, { name: "A-Skip" }, { name: "B-March" }, { name: "B-Skip" }, { name: "Fast A-Skip and B-Skip" }] },
  side: { label: "Lateral moves", tip: "Chest forward, hips turn",
    watch: "Chest turns sideways or the feet tangle", fix: "Go one step down and slower",
    transfer: "Hip turn for body rotation",
    levels: [{ name: "Lateral Shuffle" }, { name: "Slow Carioca" }, { name: "Fast Carioca" }, { name: "Lateral Crossover Skip (Crossover Skip)", searchableName: "Lateral Crossover Skip warm up drill" }, { name: "Lateral Bound and Stick" }] },
  ninety: { label: "90/90 hip switch", tip: "Tall chest, knees drop together", area: 7,
    watch: "Hands push off the floor or the chest falls back", fix: "Hands down until the chest stays tall",
    transfer: "Hip turn for flip turns and the kick",
    levels: [{ name: "90/90 Hip Switch (hands on the floor)", cue: "Sit with both knees bent 90°, one leg in front and one to the side; drop both knees to the other side; tall chest" }, { name: "90/90 Hip Switch (no hands)" },
      { name: "90/90 Hip Switch (lean forward)" }, { name: "90/90 Hip Switch with Knee Turn-In" },
      { name: "90/90 Hip Switch to Stand (no hands)" }] },
  lunge: { label: "Lateral lunge", tip: "Heel down, knee over the 2nd toe", area: 7,
    watch: "Heel lifts or the knee falls in past the toes", fix: "Smaller step; hold the box again",
    transfer: "Strong, safe knees for the breaststroke kick",
    levels: [{ name: "Lateral Lunge (hands on a box in front)", cue: "Box or chair in front for balance; sit back into one side, the other leg straight; heel down, knee over the 2nd toe" }, { name: "Lateral Lunge" }, { name: "Lateral Lunge with 2-s Pause" },
      { name: "Cossack Squat" }, { name: "Cossack Squat with Twist Reach" }] },
  balance: { label: "Single-leg balance", tip: "Arch lifted", area: 10,
    watch: "The arch drops or the foot rolls in", fix: "Eyes open; go one step down",
    transfer: "Steady feet for the wall push-off",
    levels: [{ name: "Single-Leg Balance (eyes open)", cue: "Lift the arch, three points of the foot down" }, { name: "Single-Leg Balance (eyes closed)" },
      { name: "Single-Leg Balance (head turns)" }, { name: "Single-Leg Balance on a Cushion" },
      { name: "Single-Leg Balance with Ball Catch" }] },
  landings: { label: "Drop landing", tip: "Quiet; hold 2 s", area: 4,
    watch: "Loud landing or the knees cave in", fix: "Lower box; land softer",
    transfer: "Soft, strong legs for starts and turns",
    levels: [{ name: "Drop Landing from a 20 cm Box", cue: "Step off (do not jump), land on both feet quietly, hold 2 s" }, { name: "Drop Landing from 30 cm" }, { name: "Single-Leg Drop Landing", cue: "Step off and land on ONE foot, quietly; hold 2 s. Switch legs each rep (5 in all).", reset: "One foot. Land quietly, hold 2 seconds, switch legs each time." },
      { name: "Drop Jump (Drop Landing and Rebound)", cue: "Step off the box, land on both feet and jump straight up AT ONCE; land quietly and HOLD 2 s. 5 jumps.", reset: "Step off, land, jump straight up at once. Land and hold 2 seconds.", searchableName: "Drop Jump" }, { name: "Drop Landing with ¼ Turn" }] },
  pogo: { label: "Pogo hops", tip: "Stiff ankle, quick off the floor", area: 10,
    watch: "Heels touch down or the ankles go soft", fix: "Fewer hops, stiffer ankles",
    transfer: "Springy ankles for the push-off",
    levels: [{ name: "Pogo Hops in Place" }, { name: "Forward Pogo Hops" }, { name: "Pogo Hops with Turns" },
      { name: "Pogo Hops with Streamline Arms" }, { name: "Single-Leg Pogo Hops", cue: "10 hops: 5 on the LEFT foot, then 5 on the RIGHT. Stiff ankle, quick off the floor.", reset: "Five on the left foot, then five on the right." }] },
  front: { label: "Front", tip: "Paper under the low back; ball must not drop", area: 6,
    watch: "The low back lifts off the paper or the ball drops", fix: "Go one step down; reach slower",
    transfer: "A flat body line in the water",
    levels: [{ name: "Dead Bug Hold with a Ball Squeeze", cue: "HOLD STILL: arms and legs do NOT move. On the back, hips and knees at 90°, arms straight up; squeeze the ball between the hands and the knees, hard (7 of 10), for 40 s. Paper under the low back stays flat. Ball drops: rest a breath, then squeeze again.", reset: "Hold still. Squeeze the ball hard. Arms and legs do not move." }, { name: "Dead Bug Single-Arm Reach", cue: "8 slow reps on the LEFT, then 8 on the RIGHT, in 50 s. On the back, hips and knees at 90°, legs stay still; one arm reaches back overhead, then returns. Paper under the low back stays flat.", reset: "Legs still. One arm reaches back slowly. 8 on the left, then 8 on the right.", watch: "The low back lifts off the paper", tune: { reps: 16, minRep: 2.5 }, base: { work: 50, dose: "50 s · 8 slow reps each side" } },
      { name: "Dead Bug Reach with 0.5 L Bottle", cue: "8 slow reps on the LEFT, then 8 on the RIGHT, in 50 s. 0.5 L bottle in the reaching hand; LEFT arm reaches back overhead as the RIGHT leg reaches out, then both return; move the bottle to the right hand for the other side. Paper under the low back stays flat.", reset: "Opposite arm and leg reach out slowly. 8 on the left, then 8 on the right.", watch: "The low back lifts off the paper", tune: { reps: 16, minRep: 2.5 }, base: { work: 50, dose: "50 s · 8 slow reps each side" } }, { name: "Dead Bug (1 L bottle overhead, legs take turns)", cue: "8 slow reps with each leg, in 50 s. Both hands hold a 1 L bottle overhead and keep it STILL; the legs take turns reaching out and coming back. Paper under the low back stays flat.", reset: "Bottle stays still. Legs take turns reaching out. 8 with each leg.", watch: "The low back lifts off the paper or the bottle moves", tune: { reps: 16, minRep: 2.5 }, base: { work: 50, dose: "50 s · 8 slow reps each leg" } },
      { name: "Hollow Body Hold (ball between the feet, streamline arms, small kicks)" }] },
  sideplank: { label: "Side", tip: "Bottle on the top hip must not fall", area: 6,
    watch: "Hips sag or the bottle falls", fix: "Knees down; shorter hold",
    transfer: "Steady body roll in freestyle",
    levels: [{ name: "Kneeling Side Plank", cue: "On the forearm, elbow under the shoulder, knees bent; lift the hips into a straight line; water bottle on the top hip; stop when it falls" }, { name: "Full Side Plank" }, { name: "Side Plank with Band (top-leg lift)", cue: "6 slow top-leg lifts on each side (20 s a side). Side plank on the forearm, band above the knees; lift the top leg, lower it; hips stay up. No bottle for this one.", reset: "Hips up. Lift the top leg slowly, 6 times. No bottle.", watch: "Hips sag or the band goes slack", tune: { reps: 12, minRep: 2.5 }, base: { dose: "20 s each side · 6 slow lifts" } },
      { name: "Side Plank (top hand holds a bottle up)", cue: "Side plank on the forearm; top arm straight up holding the bottle; hips stay up in a straight line; 20 s each side.", reset: "Top arm up with the bottle. Hips stay up.", watch: "Hips sag or the top arm drifts" }, { name: "Short-Lever Copenhagen Plank (top knee on a bench)" }] },
  twist: { label: "Twist", tip: "Push out, then HOLD STILL; hands stay on the tape line", area: 6,
    watch: "The hands drift off the tape line", fix: "Step closer to the anchor for less pull",
    transfer: "No snaking in freestyle",
    levels: [{ name: "Half-Kneeling Pallof Press", cue: "PUSH OUT, THEN HOLD STILL: no pushing in and out. Band at chest height to the side; the knee nearest the band is down; push the hands straight out from the chest and hold 20 s; hands stay on the tape line; then face the other way.", reset: "Push out and hold still. Hands on the tape line." }, { name: "Standing Pallof Press", cue: "PUSH OUT, THEN HOLD STILL for 20 s each side: no pushing in and out. Stand side-on to the band, feet hip-width; hands straight out from the chest on the tape line.", reset: "Push out and hold still. Hands on the tape line." }, { name: "Pallof Press (out then up)", cue: "6 slow reps on each side (25 s a side): push the hands out, raise them overhead, bring them back down and in. Hips and chest keep facing forward.", reset: "Out, up, down, in. Slowly, 6 each side.", tune: { reps: 12, minRep: 2.5 }, base: { work: 50, dose: "25 s each side · 6 slow reps" } },
      { name: "Split-Stance Pallof Press" }, { name: "Single-Leg Pallof Press with Streamline Arms" }] },
  hip: { label: "Hip", tip: "Band above the knees stays tight; then a bottle on the hip", area: 13,
    watch: "The band goes slack (knees fall in) or the hips drop", fix: "Both feet down; shorter hold",
    transfer: "High hips in the water",
    levels: [{ name: "Glute Bridge Hold", cue: "HOLD STILL: hips stay UP, no up and down. On the back, feet hip-width; mini band above the knees stays tight; hips up in a straight line for 40 s. Hips drop: rest a breath, then lift again.", reset: "Hold still. Hips up and stay up. Knees push out on the band." }, { name: "Glute Bridge March", cue: "8 slow marches with the LEFT knee, then 8 with the RIGHT, in 40 s. Hips up and level; lift one foot a little, put it down; band above the knees stays tight.", reset: "Hips up. 8 marches with the left knee, then 8 with the right.", tune: { reps: 16, minRep: 2.5 }, base: { dose: "40 s · 8 slow marches each side" } },
      { name: "Single-Leg Glute Bridge", cue: "6 slow reps on each leg (20 s a side). One foot on the floor, the other leg straight; hips up, then down; hips stay level.", reset: "One leg. Hips up and down slowly, 6 times.", watch: "The hips drop or tilt to one side", tune: { reps: 12, minRep: 2.5 }, base: { eachSide: true, dose: "20 s each side · 6 slow reps" } },
      { name: "Single-Leg Bridge (feet on a step)", cue: "6 slow reps on each leg (20 s a side). Heel of the working foot on a step, the other leg up; hips up, then down; hips stay level.", reset: "Foot on the step. Hips up and down slowly, 6 times.", watch: "The hips drop or tilt to one side", tune: { reps: 12, minRep: 2.5 }, base: { eachSide: true, dose: "20 s each side · 6 slow reps" } },
      { name: "Single-Leg Hip Thrust (shoulders on the couch, 2-s hold)", cue: "6 reps on each leg (30 s a side): hips up, HOLD 2 s at the top, then down. Shoulders on the couch, one foot on the floor, the other leg up; hips stay level.", reset: "Hips up, hold two seconds, down. 6 each side.", watch: "The hips drop or tilt to one side", tune: { reps: 12, minRep: 4 }, base: { eachSide: true, work: 60, dose: "30 s each side · 6 reps, 2-s hold" } }] },
  back: { label: "Back", tip: "Small ball between the ankles must not drop", area: 11,
    watch: "The ball drops or the neck cranks up", fix: "Arms by the sides; smaller lift",
    transfer: "Streamline with high hips",
    levels: [{ name: "Superman Hold (arms by the sides)", cue: "Bottles in the hands; small ball between the ankles must not drop" }, { name: "Superman Hold (Y arms)" }, { name: "Superman Hold (streamline arms)" },
      { name: "Superman Hold (streamline arms, small kicks)", cue: "No ball for this one: on the tummy, arms in streamline, chest and legs a little off the floor; small quick kicks for 40 s.", reset: "Arms in streamline, small quick kicks. No ball.", watch: "The legs drop to the floor or the neck cranks up" }, { name: "Superman Flutter Kicks (streamline arch)", cue: "Kick for 40 s: on the tummy, arms in streamline, chest and legs a little off the floor; small fast flutter kicks from the hips. No ball for this one.", reset: "Small fast kicks from the hips. No ball.", watch: "The legs drop to the floor or the neck cranks up", searchableName: "Superman Flutter Kicks prone" }] }
};

/* ROUND 16 PR 3 — the force-line check (Grown-up Zone › Form check).
   The moves the owner's prototype films for Jess, as this week's plan names
   them, in the prototype's order, each with its "Freeze on" tip. A station
   move is shown at her current step. core/video.js adds "Other clip". */
export const FORCE_MOVES = [
  { key: "landings", label: "Drop landing", station: "landings", freeze: "the deepest point of the landing" },
  { key: "squatjump", label: "Squat Jumps", move: "Squat Jumps", freeze: "the deepest point after landing" },
  { key: "streamlinejump", label: "Streamline Vertical Jump (Streamline Jumps)", move: "Streamline Vertical Jump (Streamline Jumps)", freeze: "the deepest point after landing" },
  { key: "lunge", label: "Lateral lunge", station: "lunge", freeze: "the deepest point of the lunge" },
  { key: "balance", label: "Single-leg balance", station: "balance", freeze: "a steady frame; read the standing leg" },
  { key: "pogo", label: "Pogo hops", station: "pogo", freeze: "a ground contact" }
];

/* ---- warm-up (3 moves × 2 rounds; dose the same at every step) ---- */
const W = {
  skips:    ST("skips",    { block: "warmup", driver: "time", work: 30, dose: "10 m there and back · 30 s" }),
  side:     ST("side",     { block: "warmup", driver: "time", work: 30, dose: "10 m each way · 30 s" }),
  // P-B (owner, 16 Dec 2026): one count of 12, side to side.
  ninety:   ST("ninety",   { block: "warmup", driver: "reps", prescription: { reps: 12 }, dose: "12 a round (6 each way)",
    roundDose: "12 a round (6 each way)", roundTip: "Switch side to side, 12 in all; one go, or rest 10 s after 6." }),
  lunge:    ST("lunge",    { block: "warmup", driver: "reps", prescription: { reps: 4, sides: 2 }, dose: "4 each side" }),
  balance:  ST("balance",  { block: "warmup", driver: "time", work: 30, eachSide: true, dose: "15 s each leg" }),
  landings: ST("landings", { block: "warmup", driver: "reps", prescription: { reps: 5, holdSeconds: 2 }, dose: "5, hold 2 s" }),
  pogo:     ST("pogo",     { block: "warmup", driver: "reps", prescription: { reps: 10, secondsPerRep: 1 }, dose: "10" })
};

/* ---- main set: core stations, 40 s work, 10 s change ---- */
const core = (key, extra = {}) => ST(key, { block: "main", driver: "time", work: 40, dose: "40 s", change: STATION_CHANGE, ...extra });
const C = {
  front: core("front"),
  side: core("sideplank", { eachSide: true, dose: "20 s each side" }),
  twist: core("twist", { eachSide: true, dose: "20 s each side" }),
  hip: core("hip"),
  back: core("back")
};

/* ---- power stations (counted; a reminder clock of the station's length) ---- */
const PULL = X({ name: "Pull-Ups", block: "main", driver: "reps", leadInSeconds: 5, setup: true,
  /* P-B (owner, 16 Dec 2026): 7 a round, in one group or two, her choice;
     one count of 7, the Done wait covers a rest in the middle. */
  prescription: { reps: 7 }, remindSecs: 40, change: STATION_CHANGE,
  dose: "7 a round, one group or two", roundDose: "7 a round, one group or two",
  roundTip: "All 7 in one go, or 4, rest 10 s, then 3. Tap Done at 7.",
  cue: "Overhand grip from a dead hang; chin over the bar, no swing.",
  parentWatch: "Kicking, swinging or half reps", fix: "Count clean reps only; rest 10 s if needed, then finish the round",
  transfer: "Pull strength for the catch" });
const CALF = X({ name: "Single-Leg Calf Raise (slow)", block: "main", driver: "reps",
  prescription: { reps: 4, sides: 2, sideWord: "leg", tempo: [3, 3, 1] }, tempoWords: ["Up", "Hold", "Down"],
  remindSecs: 70, change: STATION_CHANGE,
  // P-B (owner, 16 Dec 2026): the round's number in the lists; the pause before the other leg is hers, up to 10 s.
  roundDose: "8 a round (4 each leg)", sideRest: 10,
  roundTip: "Straight to the other leg, or rest up to 10 s between legs.", dose: "4 each leg · up 3 s, hold 3 s, down", area: 15,
  cue: "On the edge of a step, one hand on the wall, backpack on; heel below the step, up 3 s, hold 3 s at the top, down.",
  parentWatch: "The heel drops fast or the ankle rolls out", fix: "Hand on the wall; lighter backpack",
  transfer: "A strong push-off from the wall" });
const NORDIC = X({ name: "Nordic Hamstring Lower", block: "main", driver: "reps",
  prescription: { reps: 3, tempo: [5, 0, 3] }, tempoWords: ["Lower", "Hold", "Back up"],
  remindSecs: 40, change: STATION_CHANGE, dose: "3 slow lowers", area: 14,
  cue: "Kneel, a parent holds the ankles; lower slowly, catch with the hands.",
  parentWatch: "The hips bend before the lower", fix: "Shorter lower; push back up with the hands",
  transfer: "Strong hamstrings guard the knees" });
const STREAMLINE_JUMP_O = ({ name: "Streamline Vertical Jump (Streamline Jumps)", searchableName: "Streamline Vertical Jump swimming", block: "main", driver: "time", work: 20, change: 0,
  dose: "20 s, full effort", area: 4,
  cue: "Arms locked overhead; stop at the first loud or caving landing.",
  parentWatch: "A loud landing or the knees cave in", fix: "Stop the set at the first loud landing",
  transfer: "Explosive starts and turns" });
const SQUAT_JUMP_O = ({ name: "Squat Jumps", block: "main", driver: "time", work: 20, change: 0,
  dose: "20 s, full effort", area: 4,
  cue: "Squat until the thighs are nearly level, jump straight up, land soft; stop at the first loud or caving landing.",
  parentWatch: "A loud landing or the knees cave in", fix: "Stop the set at the first loud landing",
  transfer: "Leg power for the push-off" });
const JUMPS = XR(STREAMLINE_JUMP_O, [STREAMLINE_JUMP_O, STREAMLINE_JUMP_O, SQUAT_JUMP_O]);
const TURN_OUT_O = ({ name: "Band Shoulder External Rotation", block: "main", driver: "reps", setup: true,
  prescription: { reps: 12, sides: 2, sideWord: "arm", secondsPerRep: 2 }, change: STATION_CHANGE, dose: "12 each arm", area: 2,
  cue: "Band at elbow height, elbow tucked at the side, turn the hand out slowly.",
  parentWatch: "The elbow leaves the side", fix: "Towel roll under the elbow; lighter band",
  transfer: "Healthy shoulders for a long swim week" });
const TURN_IN_O = ({ name: "Band Shoulder Internal Rotation", block: "main", driver: "reps", setup: true,
  prescription: { reps: 12, sides: 2, sideWord: "arm", secondsPerRep: 2 }, change: STATION_CHANGE, dose: "12 each arm", area: 2,
  cue: "Band at elbow height, elbow tucked at the side, turn the hand in slowly.",
  parentWatch: "The elbow leaves the side", fix: "Towel roll under the elbow; lighter band",
  transfer: "Healthy shoulders for a long swim week" });
// Mon and Thu: turn-out in round 1, turn-in in round 2, none in round 3.
const SHOULDER = XR(TURN_OUT_O, [TURN_OUT_O, TURN_IN_O, null]);

/* ---- physio station: one full set a round, a different move each round ---- */
const PHYSIO_R1_O = ({ name: "Lateral Band Walk (Band Toe Walk Sideways)", searchableName: "Lateral Band Walk", block: "main", driver: "reps", setup: true,
  prescription: { reps: 20, unit: "steps", secondsPerRep: 1.5 }, change: STATION_CHANGE, dose: "20 steps (10 each way)", area: 10,
  note: "band above the ankles, hand on a counter",
  cue: "Band just above the ankles; toes forward; one hand on the kitchen counter.",
  parentWatch: "The toes turn out or the band goes slack", fix: "Smaller steps; keep the band tight",
  transfer: "Stable ankles and hips for the kick" });
const PHYSIO_R2_O = ({ name: "Scapular Wall Walk", block: "main", driver: "time", work: 60, setup: true,
  change: STATION_CHANGE, dose: "until tired (up to 60 s)", area: 2, openEnded: true,
  note: "band on the wrists; tap Done when tired",
  cue: "Face the wall, band around the wrists, hands on the wall at shoulder height; keep pushing out against the band; walk the hands up, down and across.",
  parentWatch: "The shoulders shrug up to the ears", fix: "Shorter walk; lighter band",
  transfer: "Healthy shoulders overhead" });
const PHYSIO_R3_O = ({ name: "Split-Stance Pallof Press (figure 8)", block: "main", driver: "reps", setup: true,
  prescription: { reps: 5, sides: 2, holdSeconds: 10 }, change: STATION_CHANGE, dose: "5 × 10 s each side", area: 6,
  cue: "Band at chest height to the side; split stance; arms straight; tuck the pelvis; draw a big 8 with the hands; shoulders level.",
  parentWatch: "The hips turn with the hands", fix: "Smaller 8; step closer to the anchor",
  transfer: "A steady middle in every stroke" });
/* The round order turns day by day (owner, 14 Dec 2026, F5), so a Yellow day
   (2 rounds) and a Red day (1 round) do not always drop the same move: every
   move runs at least 3 times in a Yellow week. A Green day runs all three.
   Mon and Fri: 1-2-3 · Wed and Sat: 2-3-1 · Thu: 3-1-2. */
const PHYSIO_A = XR(PHYSIO_R1_O, [PHYSIO_R1_O, PHYSIO_R2_O, PHYSIO_R3_O]);
const PHYSIO_B = XR(PHYSIO_R2_O, [PHYSIO_R2_O, PHYSIO_R3_O, PHYSIO_R1_O]);
const PHYSIO_C = XR(PHYSIO_R3_O, [PHYSIO_R3_O, PHYSIO_R1_O, PHYSIO_R2_O]);
// The Ladder row of each power and physio move (TOP7, above).
export const TOP7_OF = Object.fromEntries([
  ...[PULL, CALF, NORDIC, STREAMLINE_JUMP_O, SQUAT_JUMP_O, TURN_OUT_O, TURN_IN_O].map(o => [o.name, "Power"]),
  ...[PHYSIO_R1_O, PHYSIO_R2_O, PHYSIO_R3_O].map(o => [o.name, "Physio"])]);

/* ---- the morning stretch (every day; Sunday since 15 Dec 2026, S1): the whole list twice, about 13 min ---- */
/* Two rounds at the SAME total time (owner, 13 Dec 2026, item S): the list
   twice with each hold halved — not twice the time. The warm-up runs in round 1
   only (`rounds: 1`, see exAtRound). Splits are one 45 s hold a round (90 s a
   day), no timed sets. Timed holds: 325 s in round 1, 265 s in round 2, 590 s in
   all; Band Shoulder Dislocates is counted, 8 reps a round (about 30 s). The Today card's stretch minutes are estimated from this list. */
export const MORNING_ROUNDS = 2;
const M = (o) => X({ block: "morning", driver: "time", ...o });
export const MORNING = [
  M({ name: "Warm Up: March or Jumping Jacks", rounds: 1, work: 60, dose: "60 s", parentWatch: "Stopping before 60 s", fix: "Keep moving the full 60 s", transfer: "A warm body stretches further, safely", cue: "Get warm before stretching." }),
  M({ name: "Front Split (left leg forward)", searchableName: "Front Split", work: 45, dose: "45 s", area: 14,
      parentWatch: "Pain past 7 of 10, or bouncing", fix: "Add a block; ease back to 6–7", transfer: "A long, free kick from the hip", cue: "Yoga blocks under the hips; stay at 6–7 out of 10." }),
  M({ name: "Front Split (right leg forward)", searchableName: "Front Split", work: 45, dose: "45 s", area: 14,
      parentWatch: "Pain past 7 of 10, or bouncing", fix: "Add a block; ease back to 6–7", transfer: "A long, free kick from the hip", cue: "Yoga blocks under the hips; stay at 6–7 out of 10." }),
  M({ name: "Middle Split", work: 45, dose: "45 s", area: 7,
      parentWatch: "Pain past 7 of 10, or bouncing", fix: "Add a block; ease back to 6–7", transfer: "Open hips for the breaststroke kick", cue: "Legs straight out to the sides, toes up, hips square; yoga blocks under the hips; stay at 6–7 out of 10." }),
  M({ name: "Frog Stretch", work: 35, dose: "35 s", area: 7,
      parentWatch: "Knees off the tape line, or pain past 7", fix: "Knees back on the line; ease to 6–7", transfer: "Open hips for the breaststroke kick", cue: "Face down, knees wide, shins parallel, ankles in line with the knees; knees on the tape line; rock the hips back." }),
  M({ name: "Kneeling Shin Stretch (Kneeling Ankle Stretch)", searchableName: "Kneeling Shin Stretch", work: 35, dose: "35 s", area: 10,
      parentWatch: "Pain in the ankle past 7, or knees lifted fast", fix: "Lift the knees less, slower", transfer: "Pointed feet for a stronger kick", cue: "Sit on the feet, lift the knees (pointed toes for the kick)." }),
  M({ name: "Kneeling Lat Stretch", work: 30, dose: "30 s", area: 11,
      parentWatch: "Arms out of one line, or low back sags", fix: "Bottle back in line; chest down less", transfer: "A long reach in streamline", cue: "Hands on a bench holding a bottle; chest sinks down." }),
  /* Counted, not timed (owner, 14 Dec 2026, F2): 8 slow reps a round at
     3.75 s a rep — the same 30 s a round the clock gave it. */
  M({ name: "Band Shoulder Dislocates", driver: "reps", prescription: { reps: 8, secondsPerRep: 3.75 }, dose: "8 slow reps", area: 5,
      parentWatch: "Elbows bend, or the arms go fast", fix: "Widen the grip; go slower", transfer: "Free shoulders for a long reach in streamline",
      cue: "Wide grip, arms straight, slow; narrow the grip as it gets easier." }),
  M({ name: "Seated Shoulder Extension Stretch", work: 30, dose: "30 s", area: 5,
      parentWatch: "Shoulders shrug up to the ears", fix: "Shoulders down; slide the hips less far", transfer: "An open chest for the arm recovery",
      cue: "Hands behind, fingers pointing back; slide the hips forward." })
];
export const MORNING_RULES = [
  "No pressing by a parent.",
  "Mornings feel tighter — that is normal.",
  "Take one block away after 2 easy days.",
  "Splits: 45 s a round, 2 rounds (90 s a day)"
];

const DAY = (o) => ({ defaultLight: "green", ...o });
export const DAYS = {
  monday: DAY({
    title: "Pull-Ups + Core", subtitle: "PM · single pool day", badge: "MON",
    theme: "Pull-Ups + Core", tag: "PULL + CORE",
    mantra: "I am STRONG. I am SMOOTH. I can SWIM THIS.", poolLoad: "pm",
    timeLo: 24, timeHi: 24,
    equipment: ["Pull-up bar", "Resistance band", "Small ball", "Water bottles", "Mat"],
    prSentinel: "Pull-Ups — clean reps in Round 1",
    blocks: { warmup: [W.skips, W.ninety, W.balance],
      main: [PULL, SHOULDER, C.front, C.side, C.twist, C.hip, PHYSIO_A] }
  }),
  tuesday: DAY({
    title: "Calf Raise + Core", subtitle: "AM+PM pool · double day", badge: "TUE",
    theme: "Calf Raise + Core", tag: "CALF + CORE",
    mantra: "I am SHARP. I am STRONG. I can SWIM THIS.", poolLoad: "double",
    timeLo: 21.5, timeHi: 21.5,
    equipment: ["Backpack", "Step", "Resistance band", "Small ball", "Water bottles", "Mat"],
    prSentinel: "Single-Leg Calf Raise (slow) — clean reps each leg",
    blocks: { warmup: [W.side, W.lunge, W.landings],
      main: [CALF, C.front, C.side, C.twist, C.hip, C.back] }
  }),
  wednesday: DAY({
    title: "Jumps + Pull-Ups + Core", subtitle: "PM pool day", badge: "WED",
    theme: "Jumps + Pull-Ups + Core", tag: "POWER + CORE",
    mantra: "Practice makes perfect.", poolLoad: "pm",
    timeLo: 22, timeHi: 22,
    equipment: ["Pull-up bar", "Resistance band", "Small ball", "Water bottles", "Mat"],
    prSentinel: "Jumps — clean landings",
    blocks: { warmup: [W.skips, W.ninety, W.pogo],
      main: [JUMPS, PULL, C.side, C.twist, C.hip, C.back, PHYSIO_B] }
  }),
  thursday: DAY({
    title: "Nordic + Core", subtitle: "PM pool day", badge: "THU",
    theme: "Nordic + Core", tag: "NORDIC + CORE",
    mantra: "I am SHARP. I am FAST. I can SWIM THIS.", poolLoad: "pm",
    timeLo: 23, timeHi: 23,
    equipment: ["Resistance band", "Small ball", "Water bottles", "Mat"],
    prSentinel: "Nordic Hamstring Lower — slow, clean lowers",
    blocks: { warmup: [W.side, W.lunge, W.landings],
      main: [NORDIC, SHOULDER, C.front, C.side, C.twist, C.back, PHYSIO_C] }
  }),
  friday: DAY({
    title: "Calf Raise + Core", subtitle: "AM pool only · fresh day", badge: "FRI",
    theme: "Calf Raise + Core", tag: "CALF + CORE",
    mantra: "Sweat in training, no tears in competition.", poolLoad: "am",
    timeLo: 23, timeHi: 23,
    equipment: ["Backpack", "Step", "Resistance band", "Small ball", "Water bottles", "Mat"],
    prSentinel: "Single-Leg Calf Raise (slow) — clean reps each leg",
    blocks: { warmup: [W.skips, W.ninety, W.balance],
      main: [CALF, C.front, C.twist, C.hip, C.back, PHYSIO_A] }
  }),
  saturday: DAY({
    // Round 16 PR 2 (D3): a grown-up measures the splits after the morning stretch.
    splitCheck: true,
    title: "Jumps + Pull-Ups + Core", subtitle: "No pool · the week's main dryland day", badge: "SAT",
    theme: "Jumps + Pull-Ups + Core", tag: "POWER + CORE",
    mantra: "I am STRONG. I am FAST. I can SWIM THIS.", poolLoad: "none",
    timeLo: 22, timeHi: 22,
    equipment: ["Pull-up bar", "Resistance band", "Small ball", "Water bottles", "Mat"],
    prSentinel: "Jumps — clean landings",
    blocks: { warmup: [W.side, W.lunge, W.pogo],
      main: [JUMPS, PULL, C.front, C.side, C.hip, C.back, PHYSIO_B] }
  }),
  sunday: {
    title: "Spa Sunday — Recovery Only",
    subtitle: "Rope intervals, foam roll, physio stretches, easy hold",
    badge: "SUN", theme: "Recovery", tag: "",
    mantra: "Rest IS training.", poolLoad: "none",
    defaultLight: "recovery", timeLo: 30, timeHi: 30, spa: true,
    equipment: ["Jump rope", "Foam roller", "Massage gun (parent-operated)", "Mat"],
    safety: "Roller slow (2–3 cm/sec), pause on tender spots. NEVER roll the low back or neck. Massage gun is PARENT-OPERATED only, lowest speed, big muscles only.",
    recovery: [
      /* 15 Dec 2026 (owner, S2): two rope rounds open Jess's Sunday, set up like
         Jenn's: 500 fast skips, up to 4 min a round, 2 min rest; she taps Done
         at 500. */
      { block: "recovery", name: "Rope Intervals", parentWatch: "Loud landings or heels touching down", redFlag: "Slower turns; stay on the toes", transfer: "Fitness and springy ankles for kicks and push-offs", area: 15, work: 480, timedSets: 2, setRest: 120, openEnded: true,
        dose: "500 fast skips, up to 4 min · 2 rounds, 2 min rest",
        cue: "500 skips fast; tap Done when you reach 500.", why: "Rope intervals for the legs and lungs." },
      { name: "Foam Roll Calves", parentWatch: "Rolling fast, or holding the breath on a sore spot", redFlag: "Slow down; stop on the spot and breathe", transfer: "Fresh calves for kick and push-offs", area: 15, dose: "60s/side", cue: "Slow, pause on tight spots.", why: "Kick and calf-raise volume lands here." },
      { name: "Foam Roll Quads (or Massage Gun)", parentWatch: "Rolling fast, or holding the breath on a sore spot", redFlag: "Slow down; stop on the spot and breathe", transfer: "Fresh legs for push-offs", area: 8, dose: "60s/side", cue: "Hip to knee, slow.", why: "Jump days." },
      { name: "Foam Roll Glutes", parentWatch: "Rolling fast, or holding the breath on a sore spot", redFlag: "Slow down; stop on the spot and breathe", transfer: "Loose hips for the kick", area: 13, dose: "45s/side", cue: "Sit on it, ankle on the knee, lean to that side.", why: "Bridges and landings." },
      { name: "Foam Roll Upper Back (arms overhead)", parentWatch: "Rolling onto the low back or neck", redFlag: "Stay between the shoulder blades", transfer: "A flat upper back in streamline", area: 11, dose: "60s", cue: "Never the low back or neck.", why: "Pull work." },
      { name: "Massage Gun Touch-Up", parentWatch: "Gun on the spine or neck, or it hurts", redFlag: "Lowest speed; on the muscle only", transfer: "An easier start to the new week", work: 120, dose: "2 min", cue: "A parent holds it, lowest speed, big muscles only.", why: "Parent only." }
    ],
    recoveryHolds: [
      X({ name: "Sleeper Stretch at Wall (standing)", physio: true, searchableName: "Sleeper Stretch at Wall standing", area: 2, block: "recovery", driver: "reps", prescription: { reps: 3, sides: 2, holdSeconds: 20, sideWord: "arm" }, dose: "3 × 20 s each arm", parentWatch: "Pushing hard, or pain in the front of the shoulder", fix: "Push lighter; stop at 6–7", transfer: "Healthy shoulders for a long swim week", cue: "Side to the wall, upper arm on the wall at shoulder height, elbow bent 90°; the other hand gently pushes the forearm down." }),
      X({ name: "Half-Kneeling Hip Flexor Stretch", physio: true, area: 7, block: "recovery", driver: "reps", prescription: { reps: 3, sides: 2, holdSeconds: 20 }, dose: "3 × 20 s each side", parentWatch: "Low back arches or the chest leans", fix: "Squeeze the back glute; hips forward less", transfer: "A flat body line in the water", cue: "Tuck the bottom in; push the hips forward; low back does not arch." }),
      X({ name: "Standing Calf Stretch (hands on the wall)", physio: true, area: 15, block: "recovery", driver: "reps", prescription: { reps: 3, sides: 2, holdSeconds: 20, sideWord: "leg" }, dose: "3 × 20 s each leg", parentWatch: "Back heel lifts or the knee bends", fix: "Shorter step; heel down", transfer: "Free ankles for the kick", cue: "Back heel down, back knee straight." }),
      X({ name: "Standing Quad Stretch", physio: true, area: 8, block: "recovery", driver: "reps", prescription: { reps: 3, sides: 2, holdSeconds: 20, sideWord: "leg" }, dose: "3 × 20 s each leg", parentWatch: "Knee swings forward or out, or the back arches", fix: "Knees together; hold the wall", transfer: "A loose front of thigh for the kick", cue: "Knees together, stand tall." }),
      X({ name: "Easy Streamline Hold", area: 2, block: "recovery", driver: "reps", prescription: { reps: 2, holdSeconds: 20 }, dose: "2 × 20 s", parentWatch: "Shoulders shrug or the back arches", fix: "Arms lower; relax the shoulders", transfer: "Streamline with high hips", cue: "Long and relaxed." })
      // 15 Dec 2026 (owner, S3): Easy Single-Leg Balance (too easy, already in
      // the warm-up) and Crocodile Breathing (needs no training time) dropped.
    ],
    blocks: { warmup: [], main: [] },
    prepMenu: []
  }
};

export const STANDING_RULES = [
  "No-Debt / Stop: a missed day is never doubled. Quality over quantity.",
  "Pull-Ups: full hang to chin over the bar; count clean reps only.",
  "Parent Echo: hum/count out loud on anti-extension holds. Can't hear it = the rep doesn't count.",
  "Stretch: no pressing by a parent; she says a number 0–10 and stays at 6–7.",
  "Sunday: never roll the low back or neck; massage gun by a parent only."
];

export const ENGAGEMENT_SYSTEMS = {
  peer: { label: "Peer Challenge vs Parent", desc: "Same marker, parent genuinely tries. Reveal after both are done." },
  roleflip: { label: "Role Flip", desc: "Jess demos one exercise + gives the parent ONE coaching cue." }
};

/* ------------------------------------------------------------
   Day keys — repo uses monday..sunday; the design's week strip
   runs Mon-first with short keys. One mapping, applied everywhere.
   ------------------------------------------------------------ */
export const WEEK_ORDER = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
export const DAY_SHORT = {
  monday: "Mon", tuesday: "Tue", wednesday: "Wed", thursday: "Thu",
  friday: "Fri", saturday: "Sat", sunday: "Sun"
};
export const DAY_LONG = {
  monday: "Monday", tuesday: "Tuesday", wednesday: "Wednesday", thursday: "Thursday",
  friday: "Friday", saturday: "Saturday", sunday: "Sunday"
};

export const BLOCK_ORDER = ["warmup", "coordination", "main", "finisher", "swimskill"];
export const BLOCK_LABEL = {
  warmup: "Warm-up", coordination: "Coordination", main: "Main",
  prep: "Prep Pair", finisher: "Finisher", swimskill: "Swim-Skill", recovery: "Recovery",
  morning: "Morning stretch"
};
/* Per-block emoji + Splash token color so the kid always knows which part she's in. */
export const BLOCK_META = {
  warmup:       { emoji: "🔥", color: "var(--coral)",  wash: "var(--coral-wash)",  ink: "var(--coral-ink)" },
  coordination: { emoji: "⚡", color: "var(--sun)",    wash: "var(--sun-wash)",    ink: "var(--sun-ink)" },
  main:         { emoji: "💪", color: "var(--sea)",    wash: "var(--sea-wash)",    ink: "var(--sea-ink)" },
  prep:         { emoji: "🎯", color: "var(--grape)",  wash: "var(--grape-wash)",  ink: "var(--grape-ink)" },
  finisher:     { emoji: "🪝", color: "var(--mint)",   wash: "var(--mint-wash)",   ink: "var(--mint-ink)" },
  swimskill:    { emoji: "🏊", color: "var(--aqua)",   wash: "var(--aqua-wash)",   ink: "var(--aqua-ink)" },
  recovery:     { emoji: "🧊", color: "var(--grape)",  wash: "var(--grape-wash)",  ink: "var(--grape-ink)" },
  morning:      { emoji: "🌅", color: "var(--sun)",    wash: "var(--sun-wash)",    ink: "var(--sun-ink)" }
};

/* ---- moves that need setting up ------------------------------------------
   A band has to be anchored, a bar walked to, a rope untangled. Those moves
   used to start on the same five-second rest as a floor move, so the clock was
   already running while she was still rigging the band — the timer punishing
   the one part of the session she cannot rush.

   Recognised two ways on purpose. An explicit `setup: true` marks the moves
   whose names say nothing about their gear (Pallof Press is a band move; Hip
   Hinge wants a dowel), and a name test catches everything that announces
   itself — including the band move somebody adds next year without knowing
   this list exists. HARD_EXERCISES in js/engine.js is a hand-kept list of
   names and it went stale exactly that way. */
export const SETUP_SECONDS = 5;
const SETUP_NAME = /\bband\b|pull-?up|dead hang|jump rope|roller|massage gun/i;
export function needsSetup(ex) {
  if (!ex) return false;
  if (ex.setup === true) return true;
  return SETUP_NAME.test(String(ex.name || ""));
}

/* Re-exported from util so the constant has exactly one definition. */
export { SIDE_SWITCH_BUFFER } from "../core/util.js";

/* ============================================================
   SPLASH DESIGN DATA — journey ranks, lore, prizes, readiness.
   Ported from the design prototypes (behavioral spec).
   ============================================================ */

export const CHEERS = [
  "Boom — that was awesome! 🌟", "Sparkly form, keep it up! ✨", "Big energy. Love it! 💪",
  "You stayed steady. Nice! 🌊", "Clean round — power and calm! 🏊"
];

/* Rank ladder — every original rank AND its level threshold is untouched, so
   a rank that has been earned can never move backwards. levelCost() below is
   likewise frozen for the same reason.

   The top eight ranks (29 → 50) extend the summit past Marlin. Raising the
   ceiling — rather than re-pricing levels or clawing XP back — is the only
   lever that adds a real climb ahead WITHOUT moving an already-earned level. */
export const LADDER = [
  { level: 1,  name: "Seahorse",       icon: "🌊", habitat: "#FF9B7A" },
  { level: 3,  name: "Sea Turtle",     icon: "🐢", habitat: "#4FAE7A" },
  { level: 6,  name: "Penguin",        icon: "🐧", habitat: "#BFE3F5" },
  { level: 9,  name: "Sea Otter",      icon: "🦦", habitat: "#2F8F5B" },
  { level: 12, name: "Stingray",       icon: "🌊", habitat: "#E7C486" },
  { level: 15, name: "Dolphin",        icon: "🐬", habitat: "#5FD1E0" },
  { level: 18, name: "Shark",          icon: "🦈", habitat: "#1E6E82" },
  { level: 21, name: "Orca",           icon: "🐋", habitat: "#9FD8EA" },
  { level: 24, name: "Sailfish",       icon: "🌊", habitat: "#3FC7D9" },
  { level: 26, name: "Marlin",         icon: "🏆", habitat: "#F2C14E" },
  { level: 29, name: "Sea Lion",       icon: "🦭", habitat: "#C9A227" },
  { level: 32, name: "Octopus",        icon: "🐙", habitat: "#B5646F" },
  { level: 35, name: "Giant Squid",    icon: "🦑", habitat: "#6E5A8E" },
  { level: 38, name: "Humpback Whale", icon: "🐳", habitat: "#3C7E9C" },
  { level: 41, name: "Blue Whale",     icon: "🐋", habitat: "#2B5F86" },
  { level: 44, name: "Storm Rider",    icon: "🌩️", habitat: "#4C5C78" },
  { level: 47, name: "Ocean Guardian", icon: "🔱", habitat: "#1F8A70" },
  { level: 50, name: "Ocean Legend",   icon: "👑", habitat: "#F2A65A" }
];

/* The final rung — nothing above this level changes rank, so the UI can
   honestly say "you're at the summit" instead of teasing a next rank. */
export const MAX_LEVEL = LADDER[LADDER.length - 1].level;

// Each rank gets a rich story chapter + a swim tie-in + a real marine fact.
// Future ranks stay locked (mystery cards) so there's always something to discover.
export const RANK_LORE = {
  "Seahorse":   { chapter: "Chapter 1 · The Shallows", story: "Every champion starts here, in the warm, calm shallows. A seahorse can’t swim fast at all — but it never lets go. You’re learning the very first swimmer’s superpower: hold steady, stay patient, and don’t give up when it’s hard.", swim: "This is your body learning to hold a shape — the base of every streamline.", fact: "Seahorses wrap their tails around seagrass and hold on all day so the current can’t sweep them away. Tiny, but mighty holders!" },
  "Sea Turtle": { chapter: "Chapter 1 · The Shallows", story: "You’ve learned that slow and steady wins. A sea turtle doesn’t rush — it glides for miles with calm, patient strokes and saves its energy for the long journey ahead. You’re building endurance now: the power to keep going.", swim: "Long, unhurried strokes = the pacing you’ll use in distance sets.", fact: "Sea turtles can hold their breath for hours while they rest underwater, and they cross entire oceans to come home." },
  "Penguin":    { chapter: "Chapter 2 · The Open Water", story: "Out past the shallows, the water gets deeper and cooler. Penguins look clumsy on land — but underwater they turn into rockets, tidy and quick with no wasted splash. You’ve found your glide: clean, efficient, no fuss.", swim: "A quiet body with no wasted motion is exactly what makes a fast freestyle.", fact: "Penguins can’t fly in the sky, but they “fly” underwater at over 10 mph, flapping their wings just like flippers." },
  "Sea Otter":  { chapter: "Chapter 2 · The Open Water", story: "Core power unlocked! A sea otter is one of the strongest, bendiest swimmers in the sea — all the power comes from the middle of its body as it rolls and spins. Your core is your engine room now.", swim: "A strong, tight core is what connects your arm-pull to your kick.", fact: "Sea otters hold hands while they sleep so they don’t drift apart, and they keep their favourite rock in a little pocket of skin." },
  "Stingray":   { chapter: "Chapter 3 · The Deep Reef", story: "Now you glide with real power. A stingray moves by rippling its whole body like a slow, smooth wave — huge power, and almost no splash at all. Smooth IS strong: you’ve stopped fighting the water and started flowing with it.", swim: "That whole-body ripple is the exact feeling of a strong dolphin undulation.", fact: "Stingrays flap their “wings” like an underwater bird and can bury themselves in the sand with just their eyes peeking out." },
  "Dolphin":    { chapter: "Chapter 3 · The Deep Reef", story: "The most playful, powerful swimmer of the reef. Dolphins kick with their entire body in one smooth wave and love to practice the same jump over and over until it’s perfect. Speed AND joy — that’s the dolphin way.", swim: "Your dolphin kick comes straight from here: one wave, head to toe.", fact: "Dolphins call each other by name with special whistles, and they leap out of the water just for fun." },
  "Shark":      { chapter: "Chapter 4 · The Blue", story: "Deep in the open blue, the shark rules. Its secret is streamline: every part of its body is shaped to slide through water with zero drag, always moving forward. You’ve learned to make yourself long, tight, and unstoppable.", swim: "Perfect streamline off every wall is your free speed — no strokes needed.", fact: "Many sharks have to keep swimming to breathe, so they never fully stop — for them, motion really is life." },
  "Orca":       { chapter: "Chapter 4 · The Blue", story: "The orca is the smartest hunter in the sea — and it never trains alone. Orca pods learn moves from each other and practice them together for years. You’re strong on your own now, but you’ve learned you’re even stronger with your team.", swim: "Training with your squad and racing relays — strong alone, stronger together.", fact: "Orcas are actually the largest kind of dolphin, and each family has its own set of calls, like a secret language." },
  "Sailfish":   { chapter: "Chapter 5 · The Championship Current", story: "You’re almost at the top. The sailfish is pure, blazing speed — but it’s fast because its form is flawless, folding its huge sail away to become a perfect arrow. Speed with perfect shape: the champion’s combination.", swim: "Full power with zero wasted motion — racing speed, held together.", fact: "Sailfish are the fastest fish in the ocean, hitting bursts up to 68 mph — faster than a car on the motorway!" },
  "Marlin":     { chapter: "Chapter 5 · The Championship Current", story: "Marli’s crown — the legend of the whole ocean. The marlin is the ruler of the open sea: fast, fearless, and unbeatable, because it did the work every single day. You made it to the top of the ocean class — and past it, the water gets deeper still.", swim: "Everything you built — hold, glide, core, streamline, speed — all in one swimmer.", fact: "Marlins can outswim almost anything in the sea and use their long bill to slice through the water like a sword." },
  "Sea Lion":       { chapter: "Chapter 6 · Past the Blue", story: "Out past the championship current, the water gets colder and the swimmers get tougher. A sea lion plays in surf that would knock anyone else over — not because it’s fearless, but because it has practised in rough water so many times that rough water feels like home. You’ve started training on the days that aren’t fun.", swim: "Turning up on the tired days is its own skill, and it’s the one that separates swimmers.", fact: "Sea lions can hold their breath for about 10 minutes and dive deeper than 270 m — and they steer with their front flippers like wings." },
  "Octopus":        { chapter: "Chapter 6 · Past the Blue", story: "The cleverest problem-solver in the sea. An octopus doesn’t out-muscle anything — it studies the problem, tries something, and if that fails it tries a completely different way. That’s what you do now with a move that won’t click: you don’t quit, you change the plan.", swim: "Fixing your own stroke mid-set — noticing, adjusting, re-testing — is coaching yourself.", fact: "An octopus has three hearts, blue blood, and can unscrew a jar lid from the inside to get at the snack in it." },
  "Giant Squid":    { chapter: "Chapter 6 · Past the Blue", story: "Down where the sunlight gives up, the giant squid keeps going. Almost nobody has ever seen one train — it does the work in the dark, unwatched, for years. This rank belongs to the swimmer who does the session when no one is clapping.", swim: "Quiet weekday drylands nobody sees are what makes race day loud.", fact: "The giant squid has the largest eyes of any animal on Earth — about the size of a dinner plate — to catch the tiniest glimmer of light in the deep." },
  "Humpback Whale": { chapter: "Chapter 7 · The Long Migration", story: "The humpback swims further than almost anything alive — thousands of kilometres, every year, without ever making a fuss about it. It doesn’t sprint. It just never stops. You’ve built the rarest thing in sport: a habit that outlasts moods.", swim: "Season-long endurance — the base that makes every hard set possible.", fact: "Humpbacks migrate up to 8,000 km each year, and the males sing long songs that whole ocean populations learn and change together." },
  "Blue Whale":     { chapter: "Chapter 7 · The Long Migration", story: "The biggest animal that has ever lived — bigger than any dinosaur — and it got that way one quiet mouthful at a time. Nothing about a blue whale happened fast. Everything about it happened relentlessly. That’s your training log now: enormous, built out of ordinary days.", swim: "Power that comes from volume — months of work stacked into one body.", fact: "A blue whale’s heart is about the size of a small car, and its call is louder than a jet engine and can carry for hundreds of kilometres." },
  "Storm Rider":    { chapter: "Chapter 8 · The Summit Current", story: "Some swimmers wait for calm water. You stopped waiting. A storm rider reads the swell, picks the line, and uses the rough water to go faster — hard practices, tough meets, bad days all become fuel instead of excuses.", swim: "Racing well when conditions are wrong: cold pool, early heat, tired legs, no problem.", fact: "The Gulf Stream carries more water than every river on Earth combined, and swimmers and sailors have used its push for centuries." },
  "Ocean Guardian": { chapter: "Chapter 8 · The Summit Current", story: "At this height the ocean stops being something you conquer and becomes something you look after. A guardian is the swimmer younger kids copy — first in, encouraging in the next lane, honest about form. You’re not just strong now. You’re the reason someone else keeps going.", swim: "Leading a warm-up, spotting a teammate’s catch, setting the tone on the deck.", fact: "The ocean makes more than half of the oxygen we breathe — most of it from plankton too small to see." },
  "Ocean Legend":   { chapter: "Chapter 9 · The Summit", story: "You reached the top of the ladder — and here’s the secret it was keeping: the ocean never actually ends. There’s no rank above this one because there’s nothing left to unlock. From here it isn’t about earning anything. It’s just you, the water, and the swimmer you decided to become. Go swim for the love of it.", swim: "Nothing left to prove on this ladder. Every session from here is yours to spend how you like.", fact: "More than 80% of the ocean has never been mapped or explored — even at the summit, most of it is still waiting." }
};
export const RANK_TEASE = {
  "Sea Turtle": "A patient traveller waits ahead…", "Penguin": "Something quick and tidy is coming…",
  "Sea Otter": "A strong, bendy friend is near…", "Stingray": "A smooth glider hides in the reef…",
  "Dolphin": "A playful speedster is coming…", "Shark": "A powerful ruler waits in the blue…",
  "Orca": "A clever team-hunter lies ahead…", "Sailfish": "Pure speed is almost within reach…",
  "Marlin": "The ruler of the open sea waits at the top of the ocean class…",
  "Sea Lion": "Something that plays in rough water is waiting past the blue…",
  "Octopus": "The cleverest problem-solver in the sea is out there…",
  "Giant Squid": "Something enormous trains in the dark where nobody watches…",
  "Humpback Whale": "A traveller who never stops is somewhere ahead…",
  "Blue Whale": "The biggest heart in the ocean is still out of sight…",
  "Storm Rider": "Something that races the storm instead of hiding from it…",
  "Ocean Guardian": "The one the whole ocean looks up to is nearly here…",
  "Ocean Legend": "The very summit. No one has told you what’s up there yet…"
};

// Level-up prize pool — a grown-up curates this in Settings.
// Default rewards lean on experiences, privileges, and autonomy rather than food
// or screen time — linking a child's training to food ("earn dessert") or iPad
// bargaining is a pattern child-sport psychologists caution against. Grown-ups
// can still add whatever they like in Settings; this is only the starting pool.
export const PRIZE_POOL = [
  { icon: "🎡", label: "Plan a weekend outing" },
  { icon: "✨", label: "Skip one chore" },
  { icon: "⚽", label: "+30 min play time" },
  { icon: "🎬", label: "Family movie pick" },
  { icon: "🛌", label: "Stay up 20 min later" },
  { icon: "🎯", label: "Choose the next family activity" },
  { icon: "🏊", label: "Pick a fun game at practice" },
  { icon: "🎨", label: "One-on-one time with a grown-up" }
];

/* Rank for a given level — highest ladder entry at or below the level. */

/* ------------------------------------------------------------
   KID COACHING — the watch-out and the fix, in her words.

   The Quiz Deck asks "what should you watch out for?" and "if this feels wrong,
   what's the fix?" and used to answer from `parentWatch` and `redFlag` — notes
   written for a grown-up watching from the side. Two problems came out of that.

   The wrong answers on a card are drawn from OTHER moves' text, and the grown-up
   fixes are nearly all the same sentence: "Smaller range.", "Reach shorter, slow
   down.", "Slow down, reduce reach.", "Slow down, level the pelvis." Three of
   those on one card is a coin flip, not a question — and since more than one is
   genuinely right, a right answer could be marked wrong.

   Every line here names the move's OWN body part and shape, so no two of them
   can be mistaken for each other, and reads as something a coach would say to an
   eleven-year-old rather than about her. `parentWatch` / `redFlag` stay exactly
   as they are for the grown-up's Form Check tab — this is the kid-facing pair.
   ------------------------------------------------------------ */
export const KID_COACHING = {
  /* Round 16 (Rev 8): the short card form of a long tip from the plan file;
     the session screen shows the full tip. */
  "90/90 Hip Switch (hands on the floor)": { cue: "Drop both knees to the other side; tall chest." },
  /* P-B (16 Dec 2026): the round tip made these tips long; the card keeps a
     short form (the session screen shows the full tip). */
  "90/90 Hip Switch (no hands)": { cue: "Tall chest, knees drop together" },
  "90/90 Hip Switch (lean forward)": { cue: "Tall chest, knees drop together" },
  "90/90 Hip Switch with Knee Turn-In": { cue: "Tall chest, knees drop together" },
  "90/90 Hip Switch to Stand (no hands)": { cue: "Tall chest, knees drop together" },
  "Pull-Ups": { cue: "Overhand grip from a dead hang; chin over the bar, no swing." },
  "Dead Bug Hold with a Ball Squeeze": { cue: "Hold still; squeeze the ball hard; no arm or leg moves." },
  "Kneeling Side Plank": { cue: "Hips in a straight line; bottle on the top hip." },
  "Half-Kneeling Pallof Press": { cue: "Push the hands out and hold; hands on the tape line." },
  "Glute Bridge Hold": { cue: "Mini band stays tight; hips up in a straight line." },
  "Lateral Band Walk (Band Toe Walk Sideways)": { cue: "Band just above the ankles; toes forward." },
  "Lateral Lunge (hands on a box in front)": { cue: "Sit back into one side; knee over the 2nd toe." },
  "Single-Leg Calf Raise (slow)": { cue: "Heel below the step; up 3 s, hold 3 s, down." },
  "Superman Hold (arms by the sides)": { cue: "Bottles in the hands; the ball must not drop." },
  "Nordic Hamstring Lower": { cue: "A parent holds the ankles; lower slowly." },
  "Middle Split": { cue: "Legs straight out to the sides; stay at 6–7 out of 10." },
  "Frog Stretch": { cue: "Knees on the tape line; rock the hips back." },
  "Band Shoulder Dislocates": { cue: "Arms straight, slow; narrow the grip as it gets easier." },
  "Seated Shoulder Extension Stretch": { cue: "Fingers point back; slide the hips forward." },
  "Band Shoulder External Rotation": { cue: "Elbow tucked at the side; turn the hand out slowly." },
  "Band Shoulder Internal Rotation": { cue: "Elbow tucked at the side; turn the hand in slowly." },
  "Scapular Wall Walk": { cue: "Push out against the band; walk up, down, across." },
  "Split-Stance Pallof Press (figure 8)": { cue: "Draw a big 8 with the hands; shoulders level." },
  "Streamline Vertical Jump (Streamline Jumps)": { cue: "Arms locked overhead; stop at a loud landing." },
  "Squat Jumps": { cue: "Jump straight up, land soft." },
  "Sleeper Stretch at Wall (standing)": { cue: "Side to the wall; push the forearm down gently." },
  "Half-Kneeling Hip Flexor Stretch": { cue: "Tuck the bottom in; push the hips forward." },
  "Hollow Tuck Flutter": { watch: "Your ribs popping up off the floor while your legs are going",
                           fix: "Breathe out loud and press your low back flat before the legs move" },
  "Clean Pull-Ups":      { watch: "Your legs swinging to help your arms get you up",
                           fix: "The set is over the moment a swing starts — hang still, try again next round" },
  "Dead Bug":            { watch: "Your low back peeling up off the floor as you reach out",
                           fix: "Reach a shorter way out, until your low back stays glued down" },
  "Glute Bridge March":  { cue: "Hips up and level; one knee at a time.", watch: "One hip dropping every time the other knee lifts",
                           fix: "Lift a smaller knee and keep both hip bones exactly level" },
  "Single-Leg Balance Reach": { cue: "Quiet foot, knee over toe.",
                           watch: "Your standing knee sliding inward toward your big toe",
                           fix: "Reach a shorter way and push that knee back out over your toe" },
  "Band Row":            { watch: "Your shoulders climbing up toward your ears",
                           fix: "Start the pull by sliding your shoulder blades together, then bend your elbows" },
  "Bird Dog":            { watch: "Your hips rolling open toward the leg you lifted",
                           fix: "Keep both hip bones pointing at the floor and reach less far" },
  "Hip Hinge":           { watch: "Your back rounding over as your hips travel back",
                           fix: "Send your hips further back and keep your chest flat like a tabletop" },
  "Pallof Press":        { watch: "Your body turning toward the band as your arms press out",
                           fix: "Use less band and keep both hips facing straight ahead" },
  "Side Plank Reach":    { watch: "Your bottom hip sagging down toward the floor",
                           fix: "Push your bottom hip up to the ceiling and reach less far" },
  "Superman":            { watch: "Your neck craning up and your arms flapping fast",
                           fix: "Lift lower, look at the floor, and hold the shape still" },
  "Drop-and-Stick":      { watch: "Both knees falling in toward each other when you land",
                           fix: "Stop, set your feet hip-width, and land slower with each knee over its toe" },
  "Single-Arm Band Row": { watch: "Your chest turning to follow the arm that's pulling",
                           fix: "Use less band and widen your feet so your chest stays square" },
  "Band External Rotation": { watch: "Your elbow floating away from your ribs",
                           fix: "Pin your elbow to your ribs and turn slower" },
  "Side-Lying ER":       { watch: "Rushing the turn, or using a weight you have to throw",
                           fix: "Go lighter and take two whole seconds each way" },
  "Partner Ball Toss":   { watch: "Throwing with all arms, so your hips never load",
                           fix: "Sink into your hip first, then throw from the legs up" },
  "Half-Kneeling Chop/Lift": { watch: "Twisting from your low back instead of your hips",
                           fix: "Turn from your hip and ribs, and slow the whole path down" },

  /* Moves the grown-up notes never covered, so the deck could never ask about
     them. A watch-out and a fix each is what makes them askable at all. */
  /* Short cue forms for the quiz card only — see movePool in core/store.js. */
  "Side-Lying Breath Rehearsal": { cue: "Hum face-down, rotate, quick sip." },
  "A-Skip":              { cue: "Same as A-March, with a skip rhythm." },

  "Streamline Hold":     { watch: "Your ribs flaring and your arms drifting apart above your head",
                           fix: "Squeeze your arms behind your ears and pull your ribs down" },
  "Scap Pull-Up + Dead Hang": { watch: "Bending your elbows instead of sliding your shoulders down",
                           fix: "Keep your arms dead straight and move only your shoulder blades" },
  "Chair High-Elbow Catch": { cue: "Forearm turns IN, elbow stays HIGH.",
                           watch: "Your elbow dropping so the whole arm pulls straight back",
                           fix: "Turn your forearm in first and keep your elbow high and still" },
  "Wall Slides":         { watch: "Your low back arching off the wall as your arms go up",
                           fix: "Press your ribs to the wall and go only as high as they stay there" },
  "Knee-to-Wall Ankle":  { watch: "Your heel lifting as your knee reaches for the wall",
                           fix: "Move closer only while your heel stays stuck to the floor" },
  "Short-Foot":          { watch: "Curling your toes under instead of lifting your arch",
                           fix: "Keep your toes long and flat and draw the ball of your foot toward your heel" },
  "Forearm Plank Dolphin Undulation": { watch: "The wave starting at your knees instead of your middle",
                           fix: "Start the wave at your ribs and keep your legs long" },
  "Long-Axis Rotation Roll": { cue: "Roll as one unit, driven from the hip.",
                           watch: "Your head rolling along with your body",
                           fix: "Keep your head still and roll from your hips and ribs" },
  "Jump Rope":           { watch: "Loud, flat landings on your whole foot",
                           fix: "Stay on the balls of your feet and make every landing quiet" },
  "Cat-Camel":           { watch: "Moving your whole back at once instead of bit by bit",
                           fix: "Move one part of your spine at a time, slowly" },
  "Band Pass-Through":   { watch: "Your shoulders shrugging up to get the band over",
                           fix: "Widen your hands and keep your shoulders down the whole way round" },
  "90/90 Hip Switch":    { watch: "Slumping backwards as your knees swap over",
                           fix: "Sit tall, lean on your hands less, and let your knees lead the switch" },
  "A-March":             { watch: "Your foot landing out in front of your body",
                           fix: "Put your foot down underneath your hip, toe pulled up" },
  "Carioca":             { watch: "Your shoulders turning along with your hips",
                           fix: "Keep your chest facing forward and turn only your hips" },
  "Breaststroke Kick Shape": { watch: "Your knees swinging wide apart",
                           fix: "Keep your knees inside your hips and turn your feet out instead" },
  "Towel-Band Catch Pull": { watch: "Your elbow leading the pull instead of your hand anchoring it",
                           fix: "Hold the elbow high and pull your body past your hand" },
  "Open-Book / T-Rotation": { watch: "Your knees falling apart as your top arm opens",
                           fix: "Keep your knees stacked and stop where they start to lift" },
  "Superman Hold (streamline arms, small kicks)": { cue: "Arms in streamline; small quick kicks; no ball." },
  "Side Plank (top hand holds a bottle up)": { cue: "Top arm up with the bottle; hips stay up." },
  "Dead Bug Single-Arm Reach": { cue: "Legs still; one arm reaches back slowly; back flat." },
  "Dead Bug Reach with 0.5 L Bottle": { cue: "Opposite arm and leg reach out slowly; back flat." },
  "Dead Bug (1 L bottle overhead, legs take turns)": { cue: "Bottle stays still; legs take turns; back flat." },
  "Side Plank with Band (top-leg lift)": { cue: "Hips up; lift the top leg slowly." },
  "Standing Pallof Press": { cue: "Push out and hold still; hands on the tape line." },
  "Pallof Press (out then up)": { cue: "Out, up, down, in; chest keeps facing forward." },
  "Single-Leg Glute Bridge": { cue: "One leg; hips up and down slowly, level." },
  "Single-Leg Bridge (feet on a step)": { cue: "Heel on the step; hips up and down, level." },
  "Single-Leg Hip Thrust (shoulders on the couch, 2-s hold)": { cue: "Hips up, hold 2 s at the top, then down." },
  "Single-Leg Drop Landing": { cue: "Land quietly on one foot; hold 2 s." },
  "Drop Jump (Drop Landing and Rebound)": { cue: "Land and jump straight up at once." },
  "Single-Leg Pogo Hops": { cue: "Stiff ankle; 5 on each foot." },
  "Superman Flutter Kicks (streamline arch)": { cue: "Small fast kicks from the hips; arms in streamline." },
};

/* ------------------------------------------------------------
   TRAINING PRINCIPLES — attitude, efficiency, and why it works.

   Everything else the app asks about is a move or a rank: what a cue is, which
   chapter taught what. Nothing ever asked her about training itself — whether a
   bad-sleep day is worth training, whether ten sloppy reps beat six clean ones,
   or why the same moves keep coming back week after week.

   That last one is the point of this set. Results come from repeating the SAME
   movement, not a similar one. A different exercise that works the same muscles
   builds a different skill, and swapping it in restarts the learning — which is
   the single thing a kid bored of week six most needs to hear, and the single
   thing she is most likely to get wrong on her own.

   Authored, not generated: a principle has no sibling move to borrow a wrong
   answer from. Every wrong option here is something an eleven-year-old actually
   believes, so the card cannot be solved by spotting the silly one.

   `tier: 2` waits until the `after` question is mastered — see questionPrereq
   in core/store.js.
   ------------------------------------------------------------ */
export const TRAINING_QS = [
  { id: "honest", kind: "attitude", tier: 1,
    q: "You slept badly and you feel flat. What does the Body Check want to hear?",
    why: "Honest answers are the only thing Coach can pick a day from. A smaller day done properly still builds you — a big day faked doesn't.",
    opts: [
      { t: "The truth — then train the day Coach gives me", ok: true },
      { t: "That I feel great, so I still get the full session", ok: false },
      { t: "Nothing — skip today and do double tomorrow", ok: false } ] },

  { id: "wrongrep", kind: "attitude", tier: 2, after: "honest",
    q: "You marked a set wobbly and the app wrote it down. What is that worth?",
    why: "A rep you got wrong and noticed is worth more than one you got right by luck — it tells you exactly what to fix next time.",
    opts: [
      { t: "It tells me which part to fix next time", ok: true },
      { t: "Nothing — wobbly sets don't count", ok: false },
      { t: "It cancels out the sets I did clean", ok: false } ] },

  { id: "showup", kind: "attitude", tier: 1,
    q: "Which week makes a faster swimmer?",
    why: "Four ordinary sessions beat one heroic one. Your body changes from what you do most weeks, not from your best day.",
    opts: [
      { t: "Four ordinary sessions I actually finished", ok: true },
      { t: "One huge session and three days off", ok: false },
      { t: "Whichever week felt hardest", ok: false } ] },

  { id: "clean6", kind: "efficiency", tier: 1,
    q: "Ten sloppy reps or six clean ones — which one makes you faster?",
    why: "Your body learns the shape you repeat. Sloppy reps are still practice; they just teach the sloppy shape.",
    opts: [
      { t: "Six clean ones", ok: true },
      { t: "Ten sloppy ones — more reps is more work", ok: false },
      { t: "Neither — only swimming makes you faster", ok: false } ] },

  { id: "rest", kind: "efficiency", tier: 2, after: "clean6",
    q: "Why is the rest between rounds part of the workout?",
    why: "Rest is what buys the next round its quality. Skip it and round three teaches your body a tired, messy shape.",
    opts: [
      { t: "It's what lets the next round be as clean as the first", ok: true },
      { t: "It's a break so the session isn't boring", ok: false },
      { t: "It's there to stretch the session out to 30 minutes", ok: false } ] },

  { id: "rushing", kind: "efficiency", tier: 2, after: "clean6",
    q: "You're racing the timer to squeeze the last reps in. What does that cost you?",
    why: "The timer is a fence, not a race. Reps crammed in at the end are the ones your body remembers worst.",
    opts: [
      { t: "The last reps are the sloppiest, so they teach the worst shape", ok: true },
      { t: "Nothing — finishing the set is what matters", ok: false },
      { t: "Only time, and I get to finish sooner", ok: false } ] },

  { id: "sameagain", kind: "results", tier: 1,
    q: "Why do the same moves keep coming back every week?",
    why: "A movement only becomes automatic when you repeat THE SAME movement. Variety feels fun; repetition is what actually changes you.",
    opts: [
      { t: "Repeating the same movement is what makes it automatic", ok: true },
      { t: "So the app doesn't have to think up new ones", ok: false },
      { t: "Because they're the easiest ones to set up at home", ok: false } ] },

  { id: "swapit", kind: "results", tier: 2, after: "sameagain",
    q: "A different exercise works the same muscles. Can you swap it in?",
    why: "Your body learns the exact movement you practise, not the muscle group. A similar exercise builds a similar skill — not the same one — and the swap starts the learning over.",
    opts: [
      { t: "No — a similar movement builds a similar skill, not the same one", ok: true },
      { t: "Yes — same muscles means the same result", ok: false },
      { t: "Yes, as long as the new one is harder", ok: false } ] },

  { id: "comeback", kind: "attitude", tier: 1,
    q: "You missed two sessions because you were sick. What happens now?",
    why: "Missed days are gone, not owed. Picking up at the day your body is on today is what gets you back fastest — doubling up just buys a worse week.",
    opts: [
      { t: "Pick up at the day Coach gives me today", ok: true },
      { t: "Add the two I missed on top of this week", ok: false },
      { t: "Start the whole plan again from week one", ok: false } ] },

  { id: "helpask", kind: "attitude", tier: 2, after: "honest",
    q: "Something hurts and you can't tell whether it's the bad kind. What's the rule?",
    why: "Sore that settles in a minute is training. Anything that changes how you move is a grown-up's call, not yours — that's the whole point of the Body Check.",
    opts: [
      { t: "Tell a grown-up before I train it — they decide, not me", ok: true },
      { t: "Train around it and see whether it goes away", ok: false },
      { t: "Stop training altogether until it's completely gone", ok: false } ] },

  { id: "compare", kind: "attitude", tier: 1,
    q: "Someone in your squad is faster than you this month. What should that change about your training?",
    why: "Your plan is built on what your body can do now. Copying someone else's week is how you end up doing their training badly instead of yours well.",
    opts: [
      { t: "Nothing — my plan is built on what my body can do now", ok: true },
      { t: "I should copy whatever they're doing", ok: false },
      { t: "I should push harder than my plan says", ok: false } ] },

  { id: "warmup", kind: "efficiency", tier: 1,
    q: "Why does every session start with the same warm-up?",
    why: "The warm-up isn't filler before the real work — it's what makes the real work worth doing. Cold, your shapes are worse, so you'd be practising worse shapes.",
    opts: [
      { t: "It gets me ready to make good shapes, so the main set counts", ok: true },
      { t: "It uses up time before the hard part starts", ok: false },
      { t: "It's the part that actually makes me stronger", ok: false } ] },

  { id: "halfrange", kind: "efficiency", tier: 2, after: "clean6",
    q: "You can do a move properly for 6 reps, but the plan says 10. What do you do?",
    why: "Quality sets the number. Four rough reps on the end don't add four reps of training — they add four reps of the wrong shape.",
    opts: [
      { t: "Do the ones I can do properly and say so honestly", ok: true },
      { t: "Do all 10, however they come out", ok: false },
      { t: "Do 6 and tell the app it was 10", ok: false } ] },

  { id: "tempo", kind: "efficiency", tier: 2, after: "clean6",
    q: "Why does Coach count the seconds instead of letting you go at your own speed?",
    why: "The speed IS part of the movement. A slow lower and a fast lower are two different exercises, so rushing it means practising something the plan never asked for.",
    opts: [
      { t: "The speed is part of the exercise — faster is a different exercise", ok: true },
      { t: "So the session always finishes at the same time", ok: false },
      { t: "To make it harder than it really needs to be", ok: false } ] },

  { id: "missweek", kind: "results", tier: 1,
    q: "You skip a whole week. What does that actually cost?",
    why: "A movement fades when you stop repeating it. Missing one rep costs a rep; missing a week costs some of what the weeks before it built.",
    opts: [
      { t: "Some of what the repeating had already built", ok: true },
      { t: "Nothing, as long as I train twice as hard afterwards", ok: false },
      { t: "Only the XP I would have earned that week", ok: false } ] },

  { id: "automatic", kind: "results", tier: 2, after: "sameagain",
    q: "How do you know a movement has actually become automatic?",
    why: "Automatic is about attention, not effort. When the shape holds while you're thinking about something else, it's yours.",
    opts: [
      { t: "I can do it right without thinking about the cue", ok: true },
      { t: "It doesn't feel hard any more", ok: false },
      { t: "I can do more reps than I used to", ok: false } ] },

  { id: "harder", kind: "results", tier: 2, after: "sameagain",
    q: "You want to make a move harder. Which one is still the SAME movement?",
    why: "Same shape, more challenge — that's progress. Change the shape and you haven't made it harder, you've started a different skill.",
    opts: [
      { t: "The same shape, done slower and with more weight", ok: true },
      { t: "A new exercise that works the same muscles", ok: false },
      { t: "The same muscles, but on a machine instead", ok: false } ] },

  { id: "gotboring", kind: "results", tier: 2, after: "sameagain",
    q: "Six weeks of Glute Bridge March and it feels easy now. What should change?",
    why: "Same movement, more challenge — slower, longer, heavier. Trading it for a new exercise throws away six weeks of learning and starts a different skill from zero.",
    opts: [
      { t: "Keep the same move and make it harder — slower, longer, more load", ok: true },
      { t: "Swap it for a new exercise so it stays interesting", ok: false },
      { t: "Drop it — easy means I've finished learning it", ok: false } ] }
];

/* ------------------------------------------------------------
   READINESS CHECK (4-Q + body map) — from the Assessment prototype.
   ------------------------------------------------------------ */
/* The pain question is LAST, and that ordering is load-bearing.

   It used to be first, and answering "a bit sore" jumped straight to the body
   map — so on a sore morning the other three were never asked, and the general
   readiness score was never computed at all. The body map's severity then
   produced the light on its own: three negative answers plus a merely tired
   shoulder ran a Yellow day. Asking pain last costs no extra taps and means both
   signals always exist, so the light can be the more cautious of the two.
   Nothing reads this list positionally — every consumer is by `id`. */
export const READINESS_QS = [
  { id: "q_sleep", text: "How well did you sleep last night?", yesLabel: "😴 Good", noLabel: "🥱 Not great" },
  { id: "q_light", text: "How do your muscles feel from your last swim?", yesLabel: "💪 Fresh", noLabel: "😮‍💨 Tired" },
  { id: "q_ready", text: "What's your energy like right now?", yesLabel: "⚡️ Full", noLabel: "💤 Low" },
  { id: "q_pain",  text: "Any aches or sore spots today?", isPain: true, yesLabel: "😊 All good", noLabel: "😣 A bit sore" }
];

// Anatomically distinct front vs. back regions — only true shared joints
// (head/neck, shoulders, arms, knees) carry one zone number across both views.
export const BODY_ZONES = [
  { n: 1,  label: "Head",         group: "shared" },
  { n: 17, label: "Neck",         group: "shared" },
  { n: 2,  label: "Shoulders",    group: "shared" },
  { n: 3,  label: "Arms",         group: "shared" },
  { n: 4,  label: "Knees",        group: "shared" },
  { n: 5,  label: "Chest / Ribs", group: "front" },
  { n: 6,  label: "Abs / Core",   group: "front" },
  { n: 7,  label: "Hip / Groin",  group: "front" },
  { n: 8,  label: "Quads (Front Thigh)", group: "front" },
  { n: 9,  label: "Shin",         group: "front" },
  { n: 10, label: "Ankle / Foot", group: "front" },
  { n: 11, label: "Upper Back",   group: "back" },
  { n: 12, label: "Lower Back",   group: "back" },
  { n: 13, label: "Glutes",       group: "back" },
  { n: 14, label: "Hamstrings (Back Thigh)", group: "back" },
  { n: 15, label: "Calf",         group: "back" },
  { n: 16, label: "Achilles / Heel", group: "back" }
];

export const SEVERITY_LEVELS = [
  { level: 1, emoji: "🙂", label: "OK",                   color: "var(--mint)",  desc: "Moved normally. Both sides feel similar." },
  { level: 2, emoji: "😐", label: "Tired but controlled", color: "var(--sun)",   desc: "Tired or shaky, but still controlled. Better after 1–2 min rest." },
  { level: 3, emoji: "😟", label: "Changed movement",     color: "var(--coral)", desc: "Limp, lean, twist, shake, or less range. Tell coach or parent." },
  { level: 4, emoji: "🥺", label: "Pain / Stop",          color: "var(--stop)",  desc: "Pain, sharp pain, swelling, numbness, tingling, or affects normal activity. Stop now." }
];

// Unified colored-circle icon set (🟢🟡🔴🟣) instead of the old mixed
// hearts/circle/ice. The CTA now carries the light's OWN color — a red-light day
// shows a warm caution button, not the same yellow as a green day — so the
// safety signal survives all the way to the action.
export const LIGHT_META = {
  green:    { emoji: "🟢", color: "var(--mint)",  titleInk: "var(--mint-ink)",  btnColor: "var(--btn-go-bg)",  btnDeep: "var(--btn-go-edge)",  btnText: "var(--btn-go-text)", btnIcon: "💪", label: "Green Light — Full power!",  btnLabel: "Start training", desc: "You're good to go! Full 3 rounds. Focus on quality." },
  yellow:   { emoji: "🟡", color: "var(--sun)",   titleInk: "var(--sun-ink)",   btnColor: "var(--sun)",   btnDeep: "var(--sun-deep)",   btnText: "var(--sun-ink)", btnIcon: "🌊", label: "Yellow Light — Go easy",     btnLabel: "Start training", desc: "2 rounds max, and we skip the extras. Listen to your body — clean form over effort." },
  red:      { emoji: "🔴", color: "var(--stop)",  titleInk: "var(--stop-ink)",  btnColor: "var(--coral)", btnDeep: "var(--coral-deep)", btnText: "var(--text-on-coral)", btnIcon: "💙", label: "Red Light — Light day",      btnLabel: "Start easy day",  desc: "1 round, warm-up and Swim-Skill only. Something feels off — take it easy today." },
  recovery: { emoji: "🟣", color: "var(--grape)", titleInk: "var(--grape-ink)", btnColor: "var(--btn-grape-bg)", btnDeep: "var(--grape-ink)", btnText: "#fff",           btnIcon: "🧊", label: "Recovery — Rest is training", btnLabel: "Start recovery",  desc: "Rest day. Tell a grown-up, then stretch and hydrate." }
};

export const BODY_RESULTS = {
  1: { emoji: "✅", color: "var(--mint)",  desc: "You are OK. Keep moving with control.",          cta: "Start training",    ctaIcon: "💪", ctaColor: "var(--btn-go-bg)", ctaDeep: "var(--btn-go-edge)", ctaText: "var(--btn-go-text)", action: "continue" },
  2: { emoji: "⏱️", color: "var(--sun)",   desc: "Take 1–2 min rest, then go easy — 2 rounds max, clean form.", cta: "Start easy — yellow light", ctaIcon: "💛", ctaColor: "var(--sun)", ctaDeep: "var(--sun-deep)", ctaText: "var(--sun-ink)", action: "continue", secondary: "retry", secondaryLabel: "Rest 1–2 min, then re-check" },
  3: { emoji: "🗣️", color: "var(--coral)", desc: "Tell your coach or parent first. If they say OK — light day only, 1 easy round.", cta: "Start light day — red light", ctaIcon: "💙", ctaColor: "var(--coral)", ctaDeep: "var(--coral-deep)", ctaText: "var(--text-on-coral)", action: "continue", secondary: "back", secondaryLabel: "Stop — back to Today", needsGrownup: true },
  4: { emoji: "🛑", color: "var(--stop)",  desc: "Stop now. Tell your coach or parent right away.",   cta: "Stop — back to Today",    ctaIcon: "🛑", ctaColor: "var(--btn-stop-bg)", ctaDeep: "var(--btn-stop-edge)", ctaText: "#fff", action: "back" }
};

/* Per-day mascot greeting rotates through the pose set. */
export const POSES = {
  welcome: "assets/poses/welcome.png",
  greatwork: "assets/poses/greatwork.png",
  celebrate: "assets/poses/celebrate.png",
  keepgoing: "assets/poses/keepgoing.png",
  breath: "assets/poses/breath.png",
  think: "assets/poses/think.png",
  seeyou: "assets/poses/seeyou.png",
  remember: "assets/poses/remember.png"
};

/* Coach's Quiz — the questions the finish screen asks, connecting today's
   land work to the sport. Rotated by core/vm/session.js sessionQuizFor(). */
/* ------------------------------------------------------------
   THE COACH'S QUIZ — one card at the end of every session.

   This bank had six questions and every wrong answer was a joke: "Comfier
   goggles", "Louder splashing", "It keeps your socks on". The right answer was
   always the only real coaching sentence, so she could score six out of six
   knowing nothing at all — which is exactly why the quiz stopped meaning
   anything to her. A wrong answer here is now something TRUE of a different
   move, or something a swimmer her age genuinely believes. You have to know
   which one applies.

   Eighteen of them now, not six, so the end-of-session card stops coming back
   round every few days.

   `tier: 2` questions are application — you felt this, so what do you change —
   and stay closed until the `after` question is mastered. Ids are the XP ledger
   keys ("coach|<id>"), so the original six keep theirs and nothing she has
   already learned gets charged for twice.
   ------------------------------------------------------------ */
export const SESSION_QUIZ = [
  { id: "superman", tier: 1, q: "Superman Hold (streamline arms) — small ball between the ankles. Why do we practise it on land?", why: "A long, still streamline on land is the one you push off every wall with.", opts: [
    { t: "To build a long streamline with high hips", ok: true },
    { t: "To make the catch at the front of the stroke stronger", ok: false },
    { t: "To keep the hips level while one leg is working", ok: false } ] },

  { id: "squat", tier: 1, q: "Squat Jumps make your legs springy. Where does that power show up in the pool?", why: "Every start and turn is a jump — leg power is push-off speed.", opts: [
    { t: "Faster starts and turns off the block and wall", ok: true },
    { t: "A longer, straighter body line down the pool", ok: false },
    { t: "More push per kick from the ankles", ok: false } ] },

  { id: "clean", tier: 1, q: "Why does Coach say \u201cslow and clean beats fast and sloppy\u201d?", why: "Your body learns the shape you practise — so practise the good one.", opts: [
    { t: "Clean shapes on land become clean strokes in the water", ok: true },
    { t: "Slow reps use up more energy, so they count for more", ok: false },
    { t: "Going slowly is how you avoid getting out of breath", ok: false } ] },

  { id: "core", tier: 1, q: "Why do we brace our core (like a strong tube) during land work?", why: "A braced core stops your middle from bending, so your push and pull don't leak power.", opts: [
    { t: "A stiff middle sends leg and arm power straight down the pool", ok: true },
    { t: "It opens the shoulders so the catch can go deeper", ok: false },
    { t: "It trains you to hold your breath longer underwater", ok: false } ] },

  { id: "balance", tier: 1, q: "Balance moves (like Single-Leg Balance) — what do they build for swimming?", why: "Steady hips and ankles keep your body straight and long instead of wobbling and slowing down.", opts: [
    { t: "A stable, straight body line that glides instead of wobbles", ok: true },
    { t: "More power off the wall on every turn", ok: false },
    { t: "A higher elbow at the front of the stroke", ok: false } ] },

  { id: "toes", tier: 1, q: "Why do we point our toes in kicking-shape drills on land?", why: "Pointed toes make your foot a longer paddle, so each kick pushes more water.", opts: [
    { t: "Pointed feet act like paddles — more push per kick", ok: true },
    { t: "It stops the knees bending too much in the kick", ok: false },
    { t: "It keeps your ankles from getting sore", ok: false } ] },

  { id: "hollow", tier: 1, q: "Hollow Body Hold with streamline arms and small kicks — low back flat on the paper. What is that teaching?", why: "A kick only travels if the middle stays still. A flat back is the line you kick from.", opts: [
    { t: "A flat body line while the legs kick underneath", ok: true },
    { t: "To breathe out slowly while your legs are working", ok: false },
    { t: "To make your stomach muscles bigger", ok: false } ] },

  { id: "turnout", tier: 1, q: "Band Shoulder External Rotation — elbow tucked at your side. Why do swimmers do it?", why: "Your arms turn over thousands of times a week. Turning out slow, elbow on your side, keeps the shoulder healthy for all of them.", opts: [
    { t: "Healthy shoulders for a long swim week", ok: true },
    { t: "Bigger arms so each pull is stronger", ok: false },
    { t: "Looser shoulders so you reach further", ok: false } ] },

  { id: "pullups", tier: 1, q: "Pull-Ups — full hang, chin over the bar, clean reps only. What does the “clean” part build?", why: "A pull you control is a pull that travels. A swing borrows from your legs and teaches your arms nothing.", opts: [
    { t: "The pulling shape your stroke actually starts from", ok: true },
    { t: "Grip strength for holding on to the wall", ok: false },
    { t: "Bigger arms, so the pull is stronger", ok: false } ] },

  { id: "pallof", tier: 1, q: "Half-Kneeling Pallof Press — the band pulls and your hands stay on the tape line. What is that for?", why: "One arm pulls at a time. Anti-twist is what stops your whole body snaking after it.", opts: [
    { t: "Staying straight in the water while one arm pulls", ok: true },
    { t: "Making your flip turn spin faster", ok: false },
    { t: "Making one side of your arms stronger than the other", ok: false } ] },

  { id: "landing", tier: 1, q: "Drop Landing — land and hold 2 seconds. Why does Coach want it QUIET?", why: "Quiet is soft and strong. The same legs push you off every start and turn.", opts: [
    { t: "Quiet means soft, strong legs, not a crash", ok: true },
    { t: "Quiet means you're landing flat, so your legs get a rest", ok: false },
    { t: "Quiet means you're going slowly enough to stay in control", ok: false } ] },

  { id: "nordic", tier: 1, q: "Nordic Hamstring Lower — lower slowly in one straight line. What is that protecting?", why: "Strong hamstrings guard the knees. The slow lower is where they get strong.", opts: [
    { t: "Your knees — strong hamstrings guard them", ok: true },
    { t: "Your ankles, by keeping them stiff", ok: false },
    { t: "Your shoulders, by keeping them pulled down", ok: false } ] },

  { id: "fixstreamline", tier: 2, after: "superman", q: "Your streamline keeps coming apart off the wall. Which land move goes after that?", why: "Fix the shape where you can hold it still, then take it to the wall.", opts: [
    { t: "Superman Hold (streamline arms) — the very same long shape", ok: true },
    { t: "Squat Jumps — you need a harder push off the wall", ok: false },
    { t: "Band Shoulder External Rotation — your shoulders need work", ok: false } ] },

  { id: "busykick", tier: 2, after: "toes", q: "Your kick feels busy but you aren't going anywhere. What's the most likely reason?", why: "A kick from the knee with a loose ankle is a lot of splashing and no push. It starts at the hip and finishes through a long, pointed foot.", opts: [
    { t: "It's coming from the knee, with the ankle flopping", ok: true },
    { t: "You simply aren't kicking hard enough yet", ok: false },
    { t: "Your arms are pulling too early in the stroke", ok: false } ] },

  { id: "roundthree", tier: 2, after: "clean", q: "Round three, and your form has gone. What's the right call?", why: "The shape is the point of the round. A round trained sloppy is practice at being sloppy.", opts: [
    { t: "Slow down and hold the shape — a clean round is what counts", ok: true },
    { t: "Push harder, the last round is where the gains are", ok: false },
    { t: "Skip ahead and come back to it at the end", ok: false } ] },

  { id: "archdrop", tier: 2, after: "balance", q: "Single-Leg Balance — your arch keeps dropping and the foot rolls in. What do you change?", why: "Arch lifted is the whole move. If it drops, make it easier until it stays up.", opts: [
    { t: "Open your eyes, or go one step down", ok: true },
    { t: "Nothing — ankles are what balance is for", ok: false },
    { t: "Move up to the eyes-closed version", ok: false } ] },

  { id: "bracewhen", tier: 2, after: "core", q: "Why brace your middle BEFORE the hard part, not during it?", why: "A middle braced late has already bent, and the power leaked out through the bend.", opts: [
    { t: "Brace late and it has already bent — the power leaked", ok: true },
    { t: "Bracing after means you get one more breath in first", ok: false },
    { t: "It makes no difference as long as you brace at some point", ok: false } ] },

  { id: "deadbugback", tier: 2, after: "hollow", q: "Dead Bug Single-Arm Reach — your low back keeps lifting off the paper. What do you change?", why: "Go one step down and reach slower. The range you can hold flat is the range that's training you.", opts: [
    { t: "Go one step down and reach slower", ok: true },
    { t: "Press harder into the floor with your arms", ok: false },
    { t: "Speed up, so the back has no time to lift", ok: false } ] }
];
