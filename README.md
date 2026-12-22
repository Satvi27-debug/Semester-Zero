# SEMESTER ZERO — Survive the Semester

A small browser game about surviving college life by making smart choices.

**Play style:** top-down campus (pixel-art canvas) + simple menu choices.  
**Tech:** HTML, CSS, Vanilla JavaScript, HTML Canvas, LocalStorage.  
**No backend. No paid APIs. No external dependencies.**

## How to play (simple)
1. Click **NEW GAME**.
2. Create your character.
3. Pick a level.
4. Each level gives you **5 tasks** to complete before your stats run out.
5. Move around campus and enter the 4 buildings to do actions.
   - You can do the **goal task** or any other action (your choice).
   - Every action changes your stats.
6. **Win:** finish all 5 tasks with stats left → next level unlocks.
7. **Lose:** a key stat hits 0 or you run out of turns → retry the level.

## Controls
- **Move:** WASD or Arrow Keys
- **Interact:** `E` near a building door, or click a building
- **Mobile:** on-screen D-pad + INTERACT button
- **Menu:** use on-screen buttons (Save/Menu)

## The 4 buildings
- **Classroom** — attend lecture, review notes, exam prep, ask professor
- **Library** — deep study, write assignment, work on project, quiet reading
- **Hostel** — sleep, call home, plan week, snack/chat
- **Club Room** — club practice, team sync, placement prep, hangout

## The 5 stats
- **Energy** (stamina)
- **Focus** (mental clarity)
- **Wellbeing** (mental health)
- **Academic** (study progress)
- **Project** (project/club/placement progress)

Actions cost some stats and give others. If Energy, Focus, or Wellbeing reaches 0, the run fails.

## Levels (5)
Each level has 5 clear objectives (one per task) spread across the 4 buildings.

1. **Freshman Survival** (Easy) — learn the basics
2. **Academic Pressure** (Normal) — balance classes and assignments
3. **The Breaking Point** (Hard) — tighter choices, keep energy up
4. **Final Year Chaos** (Expert) — projects + placement + exams
5. **Ultimate Semester** (Master) — final challenge

Only Level 1 is unlocked at the start. Clearing a level unlocks the next one.

## Save / Load
- The game autosaves to **LocalStorage** in your browser.
- You can also press **Save** from the menu.
- Refreshing the page keeps your progress (same browser/device).
- Clearing browser data removes saves.

## Run locally
Because the game uses scripts/assets and browser storage, run it with a local server:

```bash
# from the project folder
python -m http.server 8000
```

Then open: `http://localhost:8000`

## Notes / limitations
- This is a simple objective-based version (5 tasks per level). It is not a full semester calendar sim.
- No online leaderboard, no cloud save.
- Works best in a modern desktop/mobile browser.

## Project
- Repo: https://github.com/Satvi27-debug/Semester-Zero
- Built for Larpathon 2026
