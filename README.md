# Cybodude — Cyber Crisis: Identify & Defend

A browser-based cybersecurity investigation RPG for the Cybodude platform (Adult Intermediate track).
The player is the new cybersecurity officer of the fictional **Nexus Energy & Infrastructure Corporation**
and works through three incidents inspired by real events:

| # | Mission | Inspired by | Correct conclusion |
|---|---------|-------------|--------------------|
| 1 | Digital Hostage | Colonial Pipeline ransomware (2021) | Organized cybercriminals · financial gain · cybercrime · stolen VPN credentials · ransomware |
| 2 | The Hidden Betrayal | NSA disclosures (2013) | Malicious insider · ideological · unauthorized insider disclosure · misuse of legitimate access · insider threat (includes a false positive) |
| 3 | The Silent Enemy | SolarWinds supply-chain compromise (2020) | Nation-state · espionage · **cyber espionage, not warfare** · trojanized vendor update · supply-chain attack |

Everything is fictional and simulated. No real malware, encryption, scanning, phishing, credential handling,
calls, messages or network changes exist anywhere in the code. There is no backend and there are no paid or AI APIs.

## Quick start

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit + full mission playthrough tests (vitest)
npm run build      # type-check + production build into dist/
npm run preview    # serve dist/ locally
```

Node 18 or newer. `dev`, `build` and `test` first run `scripts/build-templates.mjs`, which writes the integrated device templates.

### Deploying

`dist/` is a static site with relative paths (`base: './'`), so it can be dropped into any folder of the
Cybodude platform, for example `simulation/Adult Intermediate/Sim AI 1.2/dist/`.

| Variable | Default | Purpose |
|----------|---------|---------|
| `VITE_PLATFORM_URL` | `../../../../pages/dashboard.html` | "Back to Cybodude platform" link on the title screen and final report |

Set it at build time, for example `VITE_PLATFORM_URL=/pages/dashboard.html npm run build`.

## Controls

| Action | Keyboard | Touch |
|--------|----------|-------|
| Move | WASD / arrow keys | Virtual joystick |
| Interact / next line | E (Enter/Space in dialogue, 1–4 for choices) | Interact button |
| Phone | P | Phone button |
| Map | M | Mini-map |
| Hint (press again for step-by-step) | H | 💡 Need a hint? |
| Evidence | Tab | Evidence button |
| Pause / close overlay | Esc | ⏸ button / Close |

## Architecture

```
src/
  App.tsx                  screens, game clock, keyboard, dialogue flow
  main.tsx                 bootstraps React; exposes window.__cy in dev builds only
  types.ts                 GameState, evidence, phone, scoring types
  store/gameStore.ts       tiny external store (useSyncExternalStore), act(draft, events) mutations,
                           UI state, toasts/captions/SFX dispatch, autosave
  game/                    canvas world: map + collision, character art, renderer, movement/camera,
                           guide.ts (current step, target, path finding for the guide arrows)
  missions/                one file per mission + shared options; index.ts registers them
  services/
    missionEngine.ts       the authoritative rules engine (timeline, actions, evidence, phone, reports,
                           view models for the PC and phone templates)
    scoringEngine.ts       per-mission scoring (100) and ranks (300)
    saveManager.ts         versioned localStorage saves, validation, migration, restart mission
    deviceBridge.ts        validated postMessage bridge to the template iframes
    audio.ts               procedural Web Audio music + SFX with captions
    voice.ts               male and female character voices (browser speech synthesis, no paid API)
    device.ts              phone/tablet auto-detection and touch detection
  components/              HUD, dialogue, evidence inventory, device overlays, menus, reports, intro, joystick
public/templates/
  original/                byte-for-byte copies of the three supplied templates (never edited)
  bridge/                  scripts/styles injected into the copies (PC apps, phone sync)
  integrated/              generated: pc.html, mobile.html, ipad.html
scripts/build-templates.mjs  builds integrated/ from original/ + bridge/
tests/                     vitest suites
```

### Game state and authority

`missionEngine.ts` owns every rule. Components and iframes only send **intents**, such as "isolate FIN-SRV-01",
"collect evidence e1-vpnlog" or "submit this report". The engine checks each intent:

- the evidence must exist on that computer and belong to the current mission;
- the computer must have access to the incident;
- report options must come from the allowed lists;
- attached evidence must already have been collected.

The engine then returns the result and emits events (toasts, SFX, effects). Iframes are re-rendered from view models
(`pcViewModel`, `phoneViewModel`), so they never hold authoritative state. Phone text is HTML-escaped because
the phone templates insert raw HTML.

Game time runs on a pausable clock (`tick`, every 250 ms). It stops during dialogue, menus, reviews and the map.
Incident escalation (the ransomware spreading to FILE-SRV-02 if FIN-SRV-01 is left connected) only happens while
*Settings → Incident timers* is on. Story beats such as follow-up messages and the fake "hotfix" email always arrive.

### Device templates and the iframe bridge

The three uploaded templates are kept unchanged in the project root and in `public/templates/original/`.
`build-templates.mjs` makes patched copies by adding `bridge-common.js` plus a device bridge script.

- **PC** (`pc.html`): every computer in the office. `LOAD_DEVICE_PROFILE` swaps the file system, apps and pages
  (Server Control, Employee PCs, Government Terminal, SOC workstation). Added apps include Security Centre,
  Network Monitor, Access Records, Backup Manager, Software Inventory, Threat Intelligence and Incident Report.
  Notepad and the image viewer get a *Collect evidence* button.
- **Phone**: `mobile.html` on phones and `ipad.html` on desktop. You can override this in Settings → Phone display.
  Both render the same engine phone state (SMS, WhatsApp, calls, notes), so switching never loses anything.

Message envelope: `{ __cybodude: 1, sid, type, payload }`.

- The parent puts a random session id in the iframe URL hash.
- Inbound messages are accepted only if `event.source` is that iframe's window, the sid matches, the type is
  on the allowlist and the payload passes that type's schema (`validateInbound`, unit-tested).
- Outbound messages go only to that iframe's `contentWindow`.

**Sandbox:** iframes start as `sandbox="allow-scripts"`, which gives them an opaque origin. Some embedded
browsers and ad/tracker blockers refuse to load opaque-origin frames. If a device has not sent `DEVICE_READY`
within 3.5 s, the game reloads it with `allow-scripts allow-same-origin` for the rest of the session. The
same-origin fallback is still isolated by the sid/source/schema checks.

### Map and guided flow

Nexus HQ is a 64 × 44 tile building with 11 rooms joined by looping corridors:
- **Mission rooms:** Security Operations, Server Room, Employee Office and Government Data Centre.
- **Other rooms:** the Main Lobby, Cafeteria, Boardroom, Comms Room, Storage & Archive, HR Office and the Power & UPS Room.

Every room can be reached by more than one route. Floors differ by room: wood, carpet, cafeteria tile, marble, concrete and metal plates.

The game plays as one continuous flow, from the welcome through each mission's steps to the review, the next incident and the final report.

- **Steps:** each mission defines `steps` in its file. A step has an objective, a hint, a step-by-step `how`, a target (`npc:…`, `pc:…`, `panel:…` or `phone`) and a `done` check. The first unfinished step is the current objective, and the tracker shows "step N of M" with a progress bar.
- **Guide path:** animated yellow arrows on the floor lead to the target along a real walkable route (breadth-first search on the tile grid, then smoothed). The route also appears on the mini-map and full map. When the target is off screen, an arrow at the screen edge points to it. When the next step is a phone call, the Phone button pulses. *Settings → Guide path* turns it off.
- **Hint coach:** after 30 s of game time on one step, Alex offers the hint (spoken if voices are on). After 75 s she gives step-by-step instructions and the guide path gets stronger. H or the hint button asks for help at any time. The timer pauses in menus and dialogue. *Settings → Hints* turns the automatic coach off.

### Scoring

| Part | Points |
|------|--------|
| Threat actor | 15 |
| Motivation | 15 |
| Classification | 15 |
| Attack vector | 15 |
| Threat trend | 10 |
| Defensive response: mission goals (16) + recommended prevention (4) | 20 |
| Evidence quality: coverage of key findings, minus unrelated attachments | 10 |
| Deductions: harmful actions, no evidence preserved (−3), reporting while the incident is active (−5) | − |

Close-but-wrong answers can earn partial credit with an explanation, for example "cyber warfare" in Mission 3.
The final report totals 300 and assigns a rank:

| Rank | Score |
|------|-------|
| Elite Cyber Defender | ≥ 90% |
| Cyber Defender | ≥ 75% |
| Junior Security Analyst | ≥ 60% |
| Cybersecurity Trainee | below 60% |

Feedback links every mission to sections 1.2.1–1.2.5 and to its real-world inspiration.
Answer keys live only in mission files and are never sent to an iframe or shown before submission.

### Saves

Saves use localStorage keys `cybodude.cybercrisis.save` (game) and `cybodude.cybercrisis.settings`.

- Saves carry `version` (currently 3) and are validated on load; corrupted or old saves are discarded.
- The game saves on every state change (debounced), on `beforeunload` and when the tab is hidden.
- The pause menu offers **Restart mission** (keeps earlier missions' results) and **Restart all**.

## Adding a mission

1. Create `src/missions/myMission.ts` exporting a `MissionDef` (see `src/missions/types.ts`):
   - **Content:** evidence (with `relevance`), key evidence groups, answers, partial credit and explanations,
     prevention measures, and defence goals (each with a `done(state, runtime)` function returning 0–1).
   - **Lifecycle:** `start(ctx)` sends opening messages and schedules timeline events with `ctx.schedule(id, delayMs)`;
     `event(ctx, id)` handles them.
   - **Actions:** `action(ctx, action, target, profile)` returns `{ ok, tone, title, message }` or `null` to fall back
     to generic handling. Use `ctx.penalty(...)` for harmful choices and `ctx.log(...)` for the action history.
   - **Views:** `controls`, `records`, `alerts` (and optional `backups` / `software`) feed the PC apps.
   - **Dialogue and phone:** `dialogue` / `choose` for NPCs, `reply` for phone quick replies, `call` for scripted calls.
2. If it needs its own computer, add a `PcProfileDef` (file system, `fileEvidence` path→id map, pages, apps).
3. Register it in `src/missions/index.ts` (`MISSIONS`, `MISSION_ORDER`, profiles), add its id to `MissionId` in
   `src/types.ts` and its devices to the initial state in `missionEngine.ts`.
4. Bump `SAVE_VERSION` if the state shape changed.
5. Add a playthrough test to `tests/missions.test.ts` showing that good play scores 100 and harmful play is penalised.

## Accessibility

- Captions for sounds and calls.
- Spoken character voices for dialogue and phone calls. Alex and Sarah use a female voice; David, Ryan, Marcus
  and James use a male voice, each with its own pitch and pace. *Settings* turns voices off and picks the player's
  own voice (female or male). Voices come from the operating system, so they sound different on each device.
- A text label next to every status colour.
- Reduced motion, which follows the OS setting and can be overridden.
- Keyboard-only play, focusable controls, ARIA labels and dialog roles.
- Separate music and SFX volume, plus mute.
- Optional hints, and incident timers can be switched off for players who need more time.

## Ethics notes built into the game

- Mission 2 contains a false positive (Ryan's approved transfer). Penalties apply for:
  - restricting someone without evidence;
  - public announcements or accusations;
  - punishing everyone.
- The insider's reasoning is presented fairly; the player learns about protected speak-up channels.
  Whistleblowing in general is not portrayed as malicious.
- Mission 3 rewards targeted containment that keeps the power grid online. It penalises:
  - "hack back";
  - premature public attribution;
  - shutting everything down.
