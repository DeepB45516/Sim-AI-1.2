# Test report — Cyber Crisis: Identify & Defend

Date: 9 Dec 2026 · Node + Vite 6 + vitest 3 · Windows 11

## 1. Automated checks

| Command | Result |
|---------|--------|
| `npm install` | OK |
| `npm test` | **34 / 34 tests passed** (3 files) |
| `npm run build` (`tsc --noEmit` strict + `vite build`) | **OK, no type errors**. JS 405 kB (130 kB gzip), CSS 21 kB |
| Original templates unchanged | SHA-256 of the three root templates equals the `public/templates/original/` copies |
| Dev handle `window.__cy` absent from the production bundle | Confirmed |

### Test suites

**`tests/missions.test.ts`: engine-level playthroughs**

*Mission 1*
- Optimal play contains the incident and scores 100.
- Removing malware before revoking access fails.
- Paying the ransom and clearing logs are penalised.
- Restoring the infected backup is penalised.
- Ransomware spreads only when timers are on.
- Deleting the VPN log in the PC file system adds a penalty, and restoring the file removes it.

*Mission 2*
- A fair investigation scores 100.
- Early restriction, punishing the false positive and the public announcement are penalised.
- Escalation without evidence is refused.
- Team-chat gossip can be answered confidentially.

*Mission 3*
- Targeted containment keeps the grid online and scores 100.
- "Cyber warfare" gets 6/15 with an espionage explanation.
- Isolating the grid, shutting everything down, the fake hotfix and hack-back are penalised.
- Declined and unanswered calls create a missed call and a callback.

*Game flow*
- m1 → m2 → m3 → final report in sequence.
- The clock does not advance before the game starts.

**`tests/security.test.ts`**
- Bridge validation rejects:
  - the wrong source window;
  - a wrong session id;
  - unknown types;
  - bad payloads;
  - non-objects.
- Every message type the bridges send has a schema.
- Evidence can't be collected:
  - on the wrong computer;
  - from another mission;
  - when it is made up;
  - twice.
- Actions from computers without access are refused.
- Reports drop uncollected evidence and unknown measures and reject unknown options.
- Malformed file systems are rejected.
- Phone text is HTML-escaped.
- Tablet and smartphone share one phone state.
- Save validation and rank thresholds work.

**`tests/world.test.ts`**
- The spawn point is free.
- All rooms are reachable.
- Every NPC, computer and panel can be reached *and* selected with Interact (flood fill + `nearestInteract`).
- Wall collision and sliding work.
- Restart mission keeps earlier results.
- Saves survive a JSON round-trip, and corrupted saves are rejected.
- Guided flow: every mission step targets something that exists, with a clear walkable route from the entrance.
- The flow moves welcome → mission steps → review in order.

## 2. Manual browser verification (in-app Chromium pane)

| Area | Checked | Result |
|------|---------|--------|
| Title → New game → intro (skippable) → Alex's welcome line → free exploration | ✔ | OK |
| Movement, collisions, room labels, mini-map, Interact prompt with context label | ✔ | OK |
| M1 auto-starts about 15 s after the welcome: banner, WhatsApp notification, phone badges | ✔ | OK |
| Phone, tablet layout (desktop): synced WhatsApp chats, attachment saved as evidence, quick replies | ✔ | OK |
| David's dialogue: choices, witness statement collected | ✔ | OK |
| Server control PC: Security Centre live data; Network Monitor isolate → status "Isolated" + notification | ✔ | OK |
| Files → Documents → FIN-SRV-01 → `VPN_Access_Log.txt` in Notepad → *Collect evidence* → "Collected", evidence in state | ✔ | OK |
| SOC workstation Incident Report: auto-logged actions, form, confirm dialog, submit → score shown | ✔ | OK (87/100 with one deliberately wrong answer) |
| Alex review: score ring, breakdown, partial credit, feedback, inspiration, sections 1.2.1–1.2.5 | ✔ | OK |
| M3 incoming call from James: HUD banner, 25 s ring timeout → missed call + "call me back" | ✔ | OK |
| Callback from Phone → Recents → captioned call script | ✔ | OK |
| Mobile viewport (375×812): smartphone template, joystick, compact HUD, Answer → captioned call | ✔ | OK |
| Final performance report: totals / 300, rank, per-mission table, strengths / to-improve | ✔ | OK |
| Character voices: Marcus spoke with a male voice (Microsoft David), Sarah with a female voice (Microsoft Zira) | ✔ | OK |
| Old saves: new settings get defaults; a player saved inside moved furniture resumes at the entrance | ✔ | OK |
| New 11-room map: every room reachable; route drawn from the lobby to each objective | ✔ | OK |
| Guided flow: tracker shows step N of 9 and advances as steps complete; route recalculates | ✔ | OK |
| Hint coach: hidden on a new step, hint at 30 s, step-by-step at 75 s, dismiss works, H key | ✔ | OK |
| Phone viewport: coach, edge pointer and floor arrows readable | ✔ | OK |
| Production build (`vite preview`): new game, intro, dialogue, tablet template, synced chats | ✔ | OK |

## 3. Defects found and fixed during testing

| # | Defect | Fix |
|---|--------|-----|
| 1 | Template iframes blocked in the embedded browser (`ERR_BLOCKED_BY_CLIENT` for opaque-origin sandboxed frames) | Automatic fallback to `allow-scripts allow-same-origin` if `DEVICE_READY` does not arrive within 3.5 s; sid, source and schema checks still apply |
| 2 | Phone showed the template's demo data under React StrictMode (bridge listener removed by effect cleanup) | Bridge now uses an idempotent `start()` / `stop()` lifecycle |
| 3 | HUD room label went stale | Room is tracked in UI state from the canvas loop |
| 4 | NPCs stood on PC interaction spots; grid panel unreachable | Repositioned; now covered by the reachability test |
| 5 | M2 / M3 escalation required *every* piece of evidence (`has(...ids)` means "all") | M2 accepts any exfiltration evidence; M3 requires at least two indicators |
| 6 | M1 "isolate" goal scored 0 when isolation happened at clock 0 (falsy timestamp) | Presence check and a non-zero timestamp |
| 7 | Feedback lines showed duplicated ✓ / ✗ glyphs | Glyphs now come only from the UI |
| 8 | Final report listed correct skills under "To improve" when some missions were incomplete | Strengths are computed from completed missions only |
| 9 | On phones the incoming-call banner covered the objective panel | Notifications are anchored bottom-right on narrow screens |

## 4. Known limitations

- **Embedded browsers:** in browsers that block opaque-origin frames, the first 3.5 s after a device opens are spent
  on the sandbox fallback. A tap during that window can be lost. Normal desktop and mobile browsers load the strict
  sandbox directly.
- **Audio:** sound is procedural Web Audio and starts only after the first user gesture, as browsers require.
- **Coverage:** the full three-mission flow was exercised through the engine in tests. In the browser, Missions 2 and 3
  were spot-checked (calls and phone) rather than played through manually from start to finish.
