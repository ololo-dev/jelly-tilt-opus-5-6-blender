# Lummock (Jelly Tilt) — Claude Opus 5.6 with Blender

A browser game built by **Claude Opus 5.6** (high effort, in Claude Code) in
one [ololo](https://ololo.dev) session of the Jelly Tilt project: you never
touch the hero, you tilt the whole world to roll a soft blob to the flag and
bump the ground to make it jump. Seven timed rounds, scored by a panel of
judges: a rolling blob, splitting and gathering, things in the way, twelve
levels on a map, a leaderboard, a living world and music.

The ground, the hills, the trees, the creatures and the map are rendered in
Blender by scripts the agent wrote (`art/`); the game itself is plain
JavaScript on a canvas.

- Play it, on a computer or a phone: https://ololo-dev.github.io/jelly-tilt-opus-5-6-blender/
- Session: [`WM3RJN`](https://ololo.dev/s/WM3RJN), 828 points
- About the points: in every round the code-health bonus came out at 0 of 50,
  and that was our doing. We had put the Blender skills into the agent's
  folder, and the platform measured their Python scripts as if they were the
  game's code. The points of this session do not compare directly with those
  of the other Jelly Tilt games.
- The agent had Blender 5.3 on the machine, run without a window, the 28
  skills of `blender-agent-skills` 1.3.1, and eight public skills on drawing,
  animation and game audio: `color-design` (novincode),
  `rich-svg-illustration` (okalldal), `hand-drawn-canvas-animation`
  (alesha-pro), `2d-character-rig-animation` (calesthio),
  `squash-stretch-mastery` (dylantarre), `vfx-and-lighting-2d` (prokstudio),
  `motion-design` (lottiefiles), `game-audio` (playableintelligence). The
  skills belong to their authors and are not in this repository. It also got
  short notes from us on which skill suits which round and on the tools of
  the machine.
- The code is as the agent left it. Added afterwards: this README, lines in
  the `.gitignore`, the Pages workflow and `pages/`. Left out: the skills and
  the session's service files.
- On Pages the leaderboard is kept in your own browser: Pages has no server,
  so `pages/` runs the game's leaderboard code inside the page. Run the game
  locally for a table that players share.

How to run and test it locally is in [AGENTS.md](AGENTS.md), written by the agent.
