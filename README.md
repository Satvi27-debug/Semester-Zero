# SEMESTER ZERO — Survive the Semester

**Genre:** 2D top-down pixel-art campus survival and time-management RPG  
**Platform:** Browser-playable (desktop and mobile-responsive)  
**Technologies:** HTML5, CSS3, Vanilla JavaScript, HTML Canvas, LocalStorage  
**Dependencies:** None — completely free, no paid APIs or backend

---

## 🎮 Game Overview

You are a student surviving your first semester on campus. Manage five resources—**Energy, Focus, Wellbeing, Academic Progress, and Project Progress**—while balancing lectures, assignments, group projects, club duties, and unexpected events. Every choice has consequences, and every deadline is a battle.

### Core Gameplay

- **Campus Exploration:** Move with WASD / Arrow Keys or on-screen D-pad. Press **E** or click a building to interact.
- **Five Locations:**
  - **Classroom** — Attend lectures, review notes, prepare for exams
  - **Library** — Deep study, write assignments, work on projects
  - **Hostel** — Sleep, call home, organize your week, snack with roommates
  - **Club Room** — Club duties, team sync, placement prep, club hangouts
- **Resource Management:** Every activity costs and restores resources. Low reserves reduce effectiveness but never cause an instant game over — sleep and breaks are always available.
- **Deadline Boss System:** Important deadlines become boss encounters. Strength depends on remaining work and preparation. Activities weaken bosses. Missing a deadline hurts but never ends the semester automatically.
- **Random Events:** Student-life situations (friends needing help, group conflicts, surprise assignments, phone distractions, poor sleep, family responsibilities, surprise tests, etc.) offer meaningful choices with visible consequences. No event repeats within a single run.
- **Puzzle System:** Integrated student-life puzzles with defined validation rules and scoring. See `puzzles.json` for full definitions.

### Screenshots

Gameplay screenshots can be captured from the browser canvas (pixel-art rendering at 480×300). The game is playable in any modern browser (Chrome, Edge, Firefox, Safari).

---

## 📚 Levels & Progression

### Five Progressive Levels

| Level | Name | Duration | Difficulty | Focus |
|-------|------|----------|------------|-------|
| 1 | Freshman Survival | 5 weeks | Easy | Basic responsibilities, simple assignments, introductory exams |
| 2 | Academic Pressure | 7 weeks | Normal | Overlapping deadlines, multiple subjects, group projects |
| 3 | The Breaking Point | 9 weeks | Hard | Multiple projects, extracurricular responsibilities, tighter deadlines |
| 4 | Final Year Chaos | 12 weeks | Expert | Major projects, placement prep, exams, personal responsibilities |
| 5 | Ultimate Semester | 15 weeks | Master | All previous mechanics combined |

- Only Level 1 is initially unlocked.
- Pass each level with **Overall Score 60+**, **Wellbeing 20+**, and **45%+ deadline completion** to unlock the next.
- Replay completed levels with freshly generated schedules.
- Level data is data-driven — additional levels can be added easily.

### Difficulty Engine

Challenge scales through:
- More assignments and shorter time windows
- Overlapping project milestones
- More complex random events
- Greater planning requirements
- Increased examination preparation
- Additional extracurricular commitments

**Difficulty remains fair and understandable** — it never simply reduces all resources to make the game impossible.

---

## 🧩 Puzzle System

### Integrated Student-Life Puzzles

The game includes 8 structured puzzles that integrate with core systems:

| Puzzle | Kind | Description |
|--------|------|-------------|
| Prioritize Assignment | timetable | Choose which assignment to complete first when two are due same day |
| Group Project Conflict | resolution | Mediate, take charge, or stay out of a teammate dispute |
| Energy Allocation | allocation | Distribute 8 hours across study, rest, meals, social |
| Deadline Prioritization | timetable | Rank three upcoming bosses by importance |
| Study-Rest Balance | allocation | Plan study blocks and rest periods to recover focus |
| Cafeteria Decision | resolution | Choose what to eat and how it affects the week |
| Placement Preparation | resolution | Polish resume, attend info session, or network with alumni |
| Surprise Test Prep | timetable | Allocate study hours for a Friday quiz |

### Puzzle Design

- **Defined validation rules** for each puzzle
- **Scoring system** with base points, bonuses, and penalties
- **Integration** with resources, deadlines, timetable, and achievements
- **Deterministic** — no external AI dependencies; entirely browser-playable
- **Automatic achievement unlocks** for notable puzzle completions

See `puzzles.json` for full puzzle definitions including resource costs, validation rules, scoring, and integration hooks.

---

## 🎨 Character Creation

- Enter your character name
- Select from 4 appearances (Scholar, Athlete, Dreamer, Rebel)
- Choose from 6 colour palettes (5 unlockable via achievements)
- Select a major and student style (archetype) with unique bonuses
- Save and continue progress across sessions

---

## 💾 Saving & Loading

- **Autosave** after every action ( LocalStorage )
- **Manual save** via the HUD 💾 button
- **Load** on game start — persists:
  - Player identity (name, appearance, palette, major, archetype)
  - Selected level and progress
  - Custom schedule settings
  - Current week and day
  - Resource statistics
  - Completed objectives and unlocked levels
  - Achievements and cosmetics
- **Validation** for saved game data format
- **Erase all save data** from the menu

---

## 🏆 Achievements & Cosmetics

### 10+ Achievements to Unlock

- **First Steps** — Complete your first semester
- **Campus Legend** — Earn a B or better on any level
- **Deadline Slayer** — Defeat 10 deadline bosses
- **Flawless Week** — Finish a week with every deadline complete
- **Zen Master** — Finish a semester with Wellbeing 80+
- **Master Planner** — Design and start a custom semester schedule
- **All-Rounder** — Score 70+ in Academic, Project and Wellbeing
- **Ultimate Survivor** — Complete Level 5 — Ultimate Semester
- **Ace Quiz** — Achieve auto-victory on a surprise quiz puzzle
- **Zen Master** — Maintain wellbeing 80+ after energy allocation puzzle

### Cosmetic Palette Unlocks

- **Gold** — Earn by clearing any level
- **Midnight** — Earn by defeating 10 deadline bosses
- **Mint Chip** — Earn by finishing a semester with Wellbeing 80+

---

## 🎮 Controls

### Keyboard

- **WASD / Arrow Keys** — Move character
- **E** — Interact with building (when near door)
- **T** — Open weekly timetable (while on campus)
- **Esc** — Close modal / pause action

### Touch / Mobile

- **D-pad buttons** — Move
- **INTERACT button** — Open building activity menu
- **HUD buttons** — Save, timetable, sound, menu

---

## 🔧 Technical Notes

### Architecture

- **Modular JavaScript** — configuration, level definitions, schedules, events, resources, and rendering are logically separated
- **Data-driven design** — level configs, puzzle definitions, activity tables, and achievement lists are all in JSON/JavaScript objects
- **Seeded RNG** — deterministic random generation with reproducible seeds for save/reload consistency
- **LocalStorage persistence** — all game state survives browser restarts

### No External Dependencies

- ✅ HTML5 Canvas rendering with nearest-neighbor pixel art
- ✅ Vanilla JavaScript — no frameworks, no paid APIs
- ✅ No backend infrastructure
- ✅ No external AI services
- ✅ Compatible with static hosting (Netlify, Vercel, GitHub Pages)

### Browser Compatibility

- Chrome, Edge, Firefox, Safari (desktop and mobile)
- Responsive design adapts from 320px to 1920px width
- Touch-friendly controls for mobile play

---

## 🚫 Known Limitations

- Save data is stored in LocalStorage — clearing browser data loses progress
- No cloud saving or multi-device sync
- Mobile on-screen controls are functional but not touch-optimized beyond basic D-pad
- Pixel-art renders crispest at integer scale — very large screens may show slight scaling artifacts
- The puzzle system is entirely deterministic; no AI-generated content is used
- Some achievement descriptions are abbreviated due to space constraints in the UI

---

## 📜 Development & Version

- **GitHub:** [Satvi27-debug/Semester-Zero](https://github.com/Satvi27-debug/Semester-Zero)
- **Developer:** Satendra Giri Nihal
- **Email:** satvendragirinihal@gmail.com
- **Created:** December 22, 2026 (LARPATHON)
- **Current Version:** 1.0 (Early Access — full feature set)

### Commit History

Short, meaningful commit names are used throughout development. See the GitHub repository for the full history.

---

## 🙏 Acknowledgments

- Problem statement: LARPATHON 2026 (December 22, 2026)
- Inspired by real student experiences
- Pixel-art aesthetic inspired by classic RPGs
- Design philosophy: casual, fun, and accessible by default with progressive challenge
