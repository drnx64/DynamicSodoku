# **≡ CHANGELOG**

---

## [ v0.7.11g ]

---

## [ v0.7.11f ]

**⬩ bug fixes**

- prevent narrow-screen pages overflowing right edge

---

## [ v0.7.11 ]

**⬩ whats new**

- add zen, hardcore, blitz, and rush modes with boss levels every 10 levels
- upgrade stats page with activity heatmap, time-of-day, funnel, and records
- add mobile drag-to-place, long-press notes, and swipe gestures
- add funnel insights, level labels, and offline queue with retry
- make main menu interactive with ripple, tilt, quick play, and live pills

**⬩ bug fixes**

- preserve player progress across releases with storage schema migration

**⬩ why**

- make progression more engaging and track player levels and funnel events

---

## [ v0.7.10d ]

**⬩ refactor**

- rename daily activity and level progress helpers
- align comments and webhook labels with usage insights

---

## [ v0.7.9f ]

**⬩ whats new**

- jigsaw 9x9 shapes
- storage schema migration with legacy save fallback
- discord level and daily active user telemetry

**⬩ bug fixes**

- version bumps no longer reset saved progress

**⬩ why**

- preserve player levels across releases and track activity

---

## [ v0.7.8 ]

**⬩ ui**

- enlarge board coordinate labels and gutters

---

## [ v0.7.7 ]

**⬩ ui**

- theme-aware board coordinate visibility

---

## [ v0.7.6d ]

**⬩ whats new**

- send telemetry for every visitor

**⬩ bug fixes**

- fix challenge win crash
- harden service worker cache handling

---

## [ v0.7.5d ]

**⬩ bug fixes**

- fix tier-three generation failures
- handle rejected thumbnail promises

---

## [ v0.7.4f ]

**⬩ bug fixes**

- fix achievement and data logic bugs

**⬩ ui**

- remove redo button from game controls

---

## [ v0.7.3 ]

**⬩ ui**

- redesign stats, leaderboard, achievements, and docs pages
- add install banner and refreshed game layout

---

## [ v0.7.2 ]

**⬩ whats new**

- low-power mode for low-end phones
- clearer discord error report formatting

---

## [ v0.7.1b ]

**⬩ bug fixes**

- redo and daily leaderboard logic fixes
- analyzer gate, stats, and accessibility corrections
- css and layout issue cleanup

---

## [ v0.7.0b ]

**⬩ bug fixes**

- fix difficulty page responsive layout
- correct discord reports and stream feedback
- refresh service worker cache handling

---

## [ v0.6.9 ]

**⬩ whats new**

- parametrized six-by-six board support
- size-aware interface and saved progress

---

## [ v0.6.8 ]

**⬩ whats new**

- stream console command for random profile

---

## [ v0.6.7 ]

**⬩ whats new**

- pwa offline support with service worker
- install prompt and real app icons

---

## [ v0.6.6 ]

**⬩ whats new**

- full progress backup and restore
- export and import via file or clipboard

---

## [ v0.6.5 ]

**⬩ ui**

- replace gear sliders snowflake icon sprites

---

## [ v0.6.4 ]

**⬩ whats new**

- custom difficulty tier and clue range dialog

---

## [ v0.6.3 ]

**⬩ whats new**

- schedule configurable daily reminder notifications
- add reminder toggle and time settings
- reschedule reminders after permission grant

---

## [ v0.6.2 ]

**⬩ whats new**

- streak freeze earning and shop purchase
- auto-consume freeze to preserve streak
- add freeze count and snowflake menu badge

---

## [ v0.6.1 ]

**⬩ ui**

- polish win modal and action layout

---

## [ v0.6.0 ]

**⬩ whats new**

- one-time referral reward for new visitors
- grant fifty xp and a free hint

---

## [ v0.5.9 ]

**⬩ whats new**

- seed-based beat-my-time challenge links
- replayable seed generation for all modes
- challenge mode with resume and custom win flow

---

## [ v0.5.8 ]

**⬩ whats new**

- add google search console verification

---

## [ v0.5.7 ]

**⬩ whats new**

- social meta tags open graph and json-ld
- pwa manifest and og image assets
- search and cache configuration files

---

## [ v0.5.6 ]

**⬩ whats new**

- utm source tracking and share menu
- platform-specific utm share tags

---

## [ v0.5.5f ]

**⬩ bug fixes**

- enforce first-referrer-wins and single credit per user

---

## [ v0.5.5 ]

**⬩ whats new**

- carry display name through address bar param
- show full uuid and display name in discord

---

## [ v0.5.4f ]

**⬩ bug fixes**

- show full visitor id and hex tag

---

## [ v0.5.4 ]

**⬩ whats new**

- readable visitor ids with hex tags
- show only display name in discord alerts

---

## [ v0.5.3 ]

**⬩ whats new**

- use human names for visitor ids

---

## [ v0.5.2d ]

**⬩ bug fixes**

- separate new visitor alerts from referral credit
- block bot traffic from referral tracking

---

## [ v0.5.1d ]

**⬩ whats new**

- track new visitors through discord notifications

**⬩ refactor**

- remove umami analytics integration

---

## [ v0.5.0f ]

**⬩ bug fixes**

- skip self-referral notifications when ids match

---

## [ v0.5.0 ]

**⬩ refactor**

- embed webhooks as base64 and drop env dependency

---

## [ v0.4.11f ]

**⬩ bug fixes**

- send referral notifications through discord webhook

---

## [ v0.4.11 ]

**⬩ whats new**

- truncated referral link with full url copy

---

## [ v0.4.10 ]

**⬩ whats new**

- viral referral link tracking system

---

## [ v0.4.9d ]

**⬩ refactor**

- remove service worker caching layer

**⬩ perf**

- virtual dom rendering and async puzzle worker

**⬩ ui**

- skeleton spinner loading feedback

---

## [ v0.4.8 ]

**⬩ whats new**

- add skeleton loading screen while js loads

---

## [ v0.4.7 ]

**⬩ whats new**

- add umami analytics script

---

## [ v0.4.6 ]

**⬩ whats new**

- redirect github pages visitors to vercel app

---

## [ v0.4.5 ]

**⬩ whats new**

- finish ascendoku branding in docs and bot names

---

## [ v0.4.4 ]

**⬩ whats new**

- rebrand app as ascendoku

---

## [ v0.4.3 ]

**⬩ whats new**

- puzzle analyzer unlocked with xp
- detect in-app browsers and guide users
- redesign daily task interface
- developer console command helpers

---

## [ v0.4.2f ]

**⬩ whats new**

- highlight wrong cells and completed houses
- animate completed rows, columns, and boxes
- restore completed house state when loading games

**⬩ bug fixes**

- keep completed-house animation timing consistent

---

## [ v0.4.1d ]

**⬩ refactor**

- update rank icon references across views

**⬩ ui**

- owl-to-dragon rank mascot svg set

---

## [ v0.4.0d ]

**⬩ whats new**

- animated xp bar with live values
- randomized xp by difficulty and rank-up overlay
- developer console tools and rank-up preview
- bottom xp labels with rank icons

**⬩ bug fixes**

- encodevault strips vault keys and comparison loops
- initialize last rank name for menu badge

**⬩ why**

- surface xp progress and rank-up feedback clearly

---

## [ v0.3.10 ]

**⬩ whats new**

- amplified mistake sound and seven-step haptic feedback

**⬩ ui**

- white flash, x slam, and violent shake effects

---

## [ v0.3.9 ]

**⬩ perf**

- remove radial gradient flash and extra drop shadows
- simplify scale rings with contain strict
- shorten animation durations and keyframes

---

## [ v0.3.8 ]

**⬩ ui**

- move back button to page header top-left
- place share and settings top right
- remove old game header back button

---

## [ v0.3.7d ]

**⬩ bug fixes**

- fix coordinate nine-column grid alignment
- move back button and header controls

**⬩ ui**

- responsive svg icon sizing

---

## [ v0.3.6f ]

**⬩ whats new**

- auto-candidates info modal with xp cost

**⬩ bug fixes**

- align coordinates with board padding

---

## [ v0.3.5 ]

**⬩ whats new**

- theme and sound selectors in in-game settings

**⬩ ui**

- responsive coordinate font sizing
- widen settings card layout

---

## [ v0.3.4 ]

**⬩ ui**

- move coordinates outside board border
- purple column headers and gold row numbers
- prevent coordinate horizontal scrolling

---

## [ v0.3.3 ]

**⬩ whats new**

- board coordinates with visibility toggle
- in-game settings overlay

---

## [ v0.3.2 ]

**⬩ whats new**

- roman numeral daily calendar display

**⬩ ui**

- mistake overlay with x slam animation
- shockwave rings and body shake effects

---

## [ v0.3.1 ]

**⬩ whats new**

- xor encode all localstorage blobs

---

## [ v0.3.0 ]

**⬩ whats new**

- xor encode saved game fields

---

## [ v0.2.15d ]

**⬩ whats new**

- protect all storage items with integrity vault

**⬩ refactor**

- dual-pass per-type encoding across storage

---

## [ v0.2.14 ]

**⬩ whats new**

- undo now costs five xp
- xp integrity checks every thirty seconds

**⬩ ui**

- remove redo action and refresh eraser icon

---

## [ v0.2.13 ]

**⬩ whats new**

- pwa offline support with service worker and manifest
- combo milestone sound effects

---

## [ v0.2.12 ]

**⬩ whats new**

- add sitemap and robots for indexing

---

## [ v0.2.11a ]

**⬩ why**

- release metadata version bump

---

## [ v0.2.11 ]

**⬩ whats new**

- one-click hint reveal

**⬩ ui**

- remove hint toast

---

## [ v0.2.10 ]

**⬩ whats new**

- second-chance shop and rank-down notification
- pause guard and countdown timer

**⬩ ui**

- refined svg icon set

---

## [ v0.2.9 ]

**⬩ whats new**

- add erase button to keypad

**⬩ ui**

- remove numpad glow effect

---

## [ v0.2.8 ]

**⬩ ui**

- use 2.8s ease-out combo float

---

## [ v0.2.7 ]

**⬩ ui**

- set linear four-second combo float ascent

---

## [ v0.2.6 ]

**⬩ ui**

- slow combo float to 2.8s

---

## [ v0.2.5 ]

**⬩ ui**

- refine combo float easing

---

## [ v0.2.4 ]

**⬩ ui**

- smooth upward combo float with fade

---

## [ v0.2.3 ]

**⬩ ui**

- combo floater fire icon and label

---

## [ v0.2.2f ]

**⬩ bug fixes**

- anchor combo floater to board wrap

---

## [ v0.2.2 ]

**⬩ whats new**

- floating combo text animation

---

## [ v0.2.1 ]

**⬩ whats new**

- combo system with streak feedback

**⬩ ui**

- super explosion effect
- visible numpad glow

---

## [ v0.2.0 ]

**⬩ ui**

- four spectacular level animations

---

## [ v0.1.10 ]

**⬩ whats new**

- level persistence and deterministic leaderboard

**⬩ ui**

- spectacular level animation redesign
- remove pause blur effect

---

## [ v0.1.9b ]

**⬩ bug fixes**

- mistake system and generator fallback bugs
- scoring and pause overlay bugs
- bonus position and favicon fixes

---

## [ v0.1.8d ]

**⬩ whats new**

- pause overlay with glassmorphism styling

**⬩ bug fixes**

- level animation timing and blur fix
- board wrap and game header selectors

---

## [ v0.1.7 ]

**⬩ bug fixes**

- clear saved game on abandon for fresh next game

---

## [ v0.1.6f ]

**⬩ bug fixes**

- blur board and numpad on pause

---

## [ v0.1.6b ]

**⬩ bug fixes**

- toast no longer reveals correct answer
- timer starts after level animation
- fix update timer icon crash

**⬩ ui**

- game enter slide-up animation

---

## [ v0.1.5f ]

**⬩ whats new**

- player name setting
- timer pause icon and auto-pause navigation
- confirm before leaving a game

**⬩ bug fixes**

- confetti overflow clipping fix

---

## [ v0.1.4d ]

**⬩ whats new**

- fallback generator validation
- client error logging
- escape key and accessibility improvements
- performance cache for repeated work

**⬩ refactor**

- rank system refactor and css cleanup

---

## [ v0.1.3d ]

**⬩ bug fixes**

- reveal correct answer on wrong placement
- remove mistake penalty for wrong placement

---

## [ v0.1.2g ]

**⬩ bug fixes**

- show wrong placement in toast

---

## [ v0.1.2f ]

**⬩ whats new**

- client error reporting module

**⬩ bug fixes**

- prevent unsolvable generator boards
- improve mistake feedback and centering
- resolve twenty-seven additional gameplay bugs

**⬩ refactor**

- remove leftover monolithic style sheet

---

## [ v0.1.1a ]

**⬩ why**

- keep local agent files out of git

---

## [ v0.1.1 ]

**⬩ whats new**

- generation screen blur and level animation

**⬩ bug fixes**

- achievement tabs visibility and layout
- bonus circle vertical position

**⬩ refactor**

- replace mrv solver with bitmask row-major backtracking
- split style.css into seven modular css files
- rewrite seven-day bonus challenge system
- remove old daily bonus system and dead code

**⬩ ui**

- random cell flashes while generating

---

## [ v0.1.0 ]

**⬩ whats new**

- session persistence across reloads
- mistake counter tracking

**⬩ ui**

- streak fire icon levels
- rank-up animation polish

---

## [ v0.0.5f ]

**⬩ whats new**

- daily streak reward tracking
- same-puzzle daily challenge mode
- leaderboard with dicebear avatars

**⬩ bug fixes**

- refresh restore and achievement page split

---

## [ v0.0.4f ]

**⬩ whats new**

- achievements system with unlock tracking
- export and import player progress
- auto dark mode and mute toggle
- keyboard shortcuts setting and haptic feedback

**⬩ bug fixes**

- xp rebalance and cache fix

**⬩ ui**

- decorative rank svgs and interface polish

---

## [ v0.0.3 ]

**⬩ ui**

- detailed unique tier icons for all ranks

---

## [ v0.0.2 ]

**⬩ whats new**

- rank journey and streak modal flows
- backward ranking and best times tracking

**⬩ ui**

- loading screen, confetti, and interface polish
- new rank tier icon assets

---

## [ v0.0.1 ]

**⬩ whats new**

- complete dynamic sudoku web app
- sudoku engine, generator, grader, and rng
- responsive board, keypad, and controls
- xp, rank, settings, sound, and storage
- menu, navigation, win flow, and init
