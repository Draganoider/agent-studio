# Changelog

What changed in Agent Studio, newest first. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

## [0.1.3] - 2026-12-30

A full hall can show just what matters now. Nothing changes until you ask for it.

### Added

- A filter in the top strip that draws only what was active lately: in the last hour or 3 hours, today, or in the last 3 days,
  week, month or year. Other rooms pack themselves away and keep their spot, and the map still lists them. Agents that wait
  for an answer always stay. It starts with "Any time", which shows everything as before.
- A limit for the number of rooms, on the settings page. With more, those with the oldest work go onto the shelf until work
  starts there again. Pinned rooms and rooms where an agent works stay. There is no limit until you set one.

## [0.1.2] - 2026-12-27

A room that an agent made for a project appears in the studio by itself.

### Changed

- A room that was made for a project puts itself into the studio. `kit.ts use <room> <project folder>` adds a project that the
  studio does not know yet, with a name, a free colour and the nearest free spot, and the open page shows it with its theme
  at once. Before, only a project that had been added by hand could get a room. It also works while the studio is off.
- `kit.ts shot` says so when no project has the room yet.

## [0.1.1] - 2026-12-27

Getting it and starting it is a download and a double-click now.

### Added

- `Start Agent Studio.cmd` starts the studio with a double-click on Windows, and says what to do when Node.js is missing or
  too old, or when the zip is not unpacked yet.
- A zip with the finished page for every release. It needs Node.js and nothing else.
- "See the demo" on the first screen, for a studio without rooms.

### Changed

- `npm start` gets the build tools by itself the first time, so `npm install` is not needed any more.
- The README has a download button, explains what the room kit is, that nobody needs it to use the studio, and how to get a
  room with it. Its pictures come from GitHub's download server, because the usual one often did not deliver them.

## [0.1.0] - 2026-12-27

The first release.

### Added

- The studio can start when you sign in to Windows, with or without opening the page. The switch is on the settings page.
- `npm start -- --background` goes on without a window, and `npm stop` ends the studio.
- Four more rooms in the repository, made with nothing but the kit's guides: a coral reef, a moon garden, a bakery and
  a radio station for owls. The demo shows them, and a room to try takes the place of its twin there.
- The README as a page for GitHub, with pictures of everything, and the MIT license as a file.
- The repository on GitHub, and the rule that agents push to it only when asked.
- `scripts/film.mjs`, which records the page as a short moving picture.
- `kit.ts shot`: a night picture of the largest size, `clean=1` for pictures without text, and views of your own beside
  `all`. `kit.ts list --public` leaves out the private rooms.
- The check finds flat decor that hangs over the edge of the platform.
- W, A, S and D move the camera, whatever language the keyboard is set to. After moving by hand the view stays
  where it is until you fly somewhere.
- A settings page behind the gear at the top: when agents go to the lounge and how long they stay there, when
  rooms are covered and moved to the shelf, and when there is a meeting.
- The studio itself: a hall on a honeycomb with a lounge, a meeting room, a visitors area and a room
  for every project, drawn with three.js. Agents sit, stand, walk along the carpets and use the
  things in their room. A small map, a big map to arrange the rooms, name signs and a panel.
- Agents who rest take a walk to a bench now and then, name signs hang on the front edge of their
  platform, and screens and faces turn towards the viewer, at the whiteboard and the cabinet too.
- An opening view that shows all rooms as large as possible, sun patches that wander over the floor by day,
  lamps that go on at dusk, and a shelf with books and toys until projects are archived.
- The page tries downloads again and says what is wrong when it cannot open.
- Clicks, the keyboard's place and half-filled forms survive redraws, a new project's folder is checked at once,
  and the buttons of a form are always in sight.
- Four looks for plain workers, and `workers` in `room.json` for rooms that want more than one.
- `npm run test:page`: drives the real page in a real browser against made-up sessions.
- A garden around the hall: a path with lanterns, two ponds, flowers, and shadows under the trees.
- Demo mode (`?demo`) with made-up projects and sessions.
- The background process: it follows the open Claude Code and Codex sessions with their helpers,
  counts commits, keeps the settings in `~/.agent-studio`, packs old rooms away and reports what
  was done for the meeting room.
- The room kit in `kit/`: guides for rooms and models, Blender helpers, a tool that builds, checks,
  photographs and previews rooms, and the chess room as a finished example.
- A second room in the repository, a model railway, made by an agent that knew nothing but the kit. What it
  missed there is in the kit now: a list of all functions with their defaults and costs, `kit.ts free` for
  the places where decor fits, and bigger rugs and rails, which nothing grows through.
- Slow turning parts in the kit (`spin_slow_`, `roll_slow_`) for statues and big wheels.
- One limit for what a room may cost: 150,000 triangles in one spot and 10 MB. The check warns above it.
- `npm start`, which builds the page when needed and opens it.
- The project skeleton: agent instructions, this changelog and the llm-wiki.
- Rules for ignored folders and for counting the commits of added projects.
- The main design document, `docs/DESIGN.md`. It replaces the design notes in the README.
- Wiki pages on where live Claude Code and Codex session data can be read, and on similar projects.

### Fixed

- It gets dark in the studio when it really does. The light followed the same hours all year, so the sun was still up long
  after a winter sunset. Now it follows the date and the time zone.
- `kit.ts shot` takes a picture again when the page was not ready in time. If that fails too, it names the picture and
  ends with an error, instead of saving a black one and calling it done.
- The picture of a quiet room no longer catches the sheets halfway down, and the check no longer calls decor that
  `room.json` lifts on purpose hovering.
- Blender files of the kit no longer hold the name of a folder on the computer that made them.
- The guides named the wrong side of a chair as the one that the viewer sees.
- Agents who walk to another place in their own room stay on its platform. Up to four in ten such walks led down into
  the hall and around the outside.
- The room kit's guides: the number of models, all kinds of effects, places for decor where no helper sits, what to do
  with the plain room's extra models, how to turn the camera, and `--out` for pictures of rooms that are not yours.
- The kit's picture `size-3` shows the whole room. Its front was cut off.
- `kit.ts free` and the check count every seat for helpers with its little desk, not only the first six
  seats of each floor plan.

[Unreleased]: https://github.com/Draganoider/agent-studio/compare/v0.1.3...HEAD
[0.1.3]: https://github.com/Draganoider/agent-studio/compare/v0.1.2...v0.1.3
[0.1.2]: https://github.com/Draganoider/agent-studio/compare/v0.1.1...v0.1.2
[0.1.1]: https://github.com/Draganoider/agent-studio/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/Draganoider/agent-studio/releases/tag/v0.1.0
