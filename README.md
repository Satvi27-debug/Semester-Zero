<div align="center">

# 🎮 SEMESTER ZERO
### *FINISH YOUR TASKS · BEAT THE CLOCK*

**A retro top-down campus survival RPG about surviving college life by solving timed puzzles before time runs out.**

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/Vanilla_JS-F7DF1E?style=for-the-badge&logo=javascript&logoColor=111)
![Canvas](https://img.shields.io/badge/Pixel_Canvas-171a2b?style=for-the-badge)
![Storage](https://img.shields.io/badge/LocalStorage-Auto_Save-4ade80?style=for-the-badge)

*No backend · No paid APIs · Zero external dependencies · Built for **Larpathon 2026***

<br/>

<img src="screenshots/title.png" alt="SEMESTER ZERO Title Screen" width="88%"/>

</div>

---

## 📸 Screenshots

<div align="center">

| 🗺️ Campus Exploration | 📋 Mission Briefing |
| :---: | :---: |
| <img src="screenshots/campus.png" alt="Campus Map" width="100%"/> | <img src="screenshots/mission.png" alt="Mission Briefing" width="100%"/> |
| *Walk around 4 pixel-art campus buildings & pick your next objective* | *Clear 5-task briefing with timer, attempts & pass target* |

<br/>

<img src="screenshots/puzzle.png" alt="Timed Puzzle Challenge" width="76%"/>
<br/>
<sub><i>Timed interactive puzzles — solve math checks, ordering tasks, decision challenges, word scrambles, memory sequences &amp; patterns</i></sub>

</div>

---

## 🕹️ How to Play

1. **Launch & Create** — Click **NEW GAME**, customize your student, and pick an unlocked level.
2. **Read the Briefing** — Every level gives you **5 clear tasks**, which building to visit, the timer per attempt, and the pass requirement.
3. **Explore the Campus** — Walk up to a building door and press `E` (or simply click the building).
4. **Beat the Clock** — Solve timed interactive puzzles to complete each task.
5. **Pass & Unlock** — Reach the level's pass target to unlock the next semester level and earn points!

> **Task Rules:**
> - **3 attempts per task** — a passed task stays passed; after 3 failed attempts it locks as failed.
> - **Play all 5 tasks** — you can keep solving remaining tasks even after hitting the pass target (unless the target becomes impossible).
> - **Dynamic puzzles** — puzzle types vary across tasks and retries so every attempt stays fresh.

---

## ⏱️ Level Progression

Only **Level 1** is unlocked at the start. Clear a level to unlock the next one.

| # | Level Name | Difficulty | Time / Attempt | Pass Target |
| :-: | :--- | :---: | :---: | :---: |
| **1** | Freshman Survival | Easy | `60s` | **3 / 5** |
| **2** | Academic Pressure | Normal | `45s` | **4 / 5** |
| **3** | The Breaking Point | Hard | `30s` | **5 / 5** |
| **4** | Final Year Chaos | Expert | `30s` | **5 / 5** |
| **5** | Ultimate Semester | Master | `30s` | **5 / 5** |

---

## 🏫 Campus Buildings

| Building | Focus | Activities |
| :--- | :--- | :--- |
| 📘 **Classroom** | Academics | Attend lecture, review notes, exam prep, ask professor |
| 📚 **Library** | Deep Work | Deep study, write assignment, work on project, quiet reading |
| 🛏️ **Hostel** | Recovery | Sleep, call home, plan week, snack &amp; chat |
| 🎭 **Club Room** | Campus Life | Club practice, team sync, placement prep, hangout |

---

## 🧩 Puzzle Types

- **Quick Math** — solve 4 rapid arithmetic problems before time expires
- **Step Ordering** — arrange college workflow steps in the right sequence
- **Decision Challenges** — pick the smartest move under pressure
- **Word Scrambles** — unscramble campus &amp; study terms
- **Memory Sequences** — remember and repeat short sequences
- **Number / Letter Patterns** — spot the next item in the pattern

---

## 🎮 Controls

| Action | Desktop | Mobile |
| :--- | :--- | :--- |
| **Move** | `W` `A` `S` `D` or Arrow Keys | On-screen D-Pad |
| **Interact** | `E` near a door / Click a building | `INTERACT` button |
| **Menu / Save** | Top-right `MENU` button | Top-right `MENU` button |

---

## 📊 Stats & Scoring

Track your student's 5 core stats right in the HUD:

`⚡ Energy` · `✦ Focus` · `♥ Wellbeing` · `★ Academic` · `◆ Project`

- Cumulative **points** are shown in the level HUD and results screen.
- Passing higher levels and solving tasks in fewer attempts awards more points.
- Failing a level deducts points (your total never drops below `0`).
- Progress **autosaves** in browser `LocalStorage` (same browser/device).

---

## 🚀 Run Locally

No build step or package manager required. Serve the folder with any local static server:

```bash
git clone https://github.com/Satvi27-debug/Semester-Zero.git
cd Semester-Zero
python -m http.server 8000
```

Then open **`http://localhost:8000`** in your browser.

---

## 🗂️ Project Structure

```text
Semester-Zero/
├── index.html          # Main game entry & UI screens
├── styles.css          # Retro pixel-art styling, HUD & responsive layout
├── screenshots/        # Game screenshots used in this README
└── js/
    ├── config.js       # Core constants & configuration
    ├── levels.js       # 5 semester levels & task definitions
    ├── puzzles.js      # Deterministic timed puzzle generators
    ├── activities.js   # Building activities & rewards
    ├── events.js       # Campus events
    ├── schedule.js     # Time / day flow
    ├── boss.js         # Boss / challenge logic
    ├── state.js        # Save/load & LocalStorage state management
    ├── renderer.js     # Pixel-art HTML5 Canvas campus renderer
    ├── audio.js        # Retro sound effects
    ├── ui.js           # Modals, HUD, puzzles & results UI
    └── game.js         # Main game loop & input controller
```

---

<div align="center">

**Built for Larpathon 2026** · Survive the semester, one puzzle at a time.

</div>
