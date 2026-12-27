# Measurements

All taken on 2026-12-27 on the owner's computer (GeForce RTX 5080, Windows 11, Chrome) unless a line says
otherwise. Take them again with the same method after a change that could make the page heavier.

## Speed of the page

Uncapped frames per second at 2560x1440, eleven made-up projects, 24 sessions plus 18 extra, 66 agents on
screen (`?demo&more=18`):

| View | Frames per second | Slowest 1% | Script time per frame |
|---|---|---|---|
| Whole hall, evening | 384 | 4.1 ms | 2.2 ms |
| Whole hall, day | 390 | 4.2 ms | 2.2 ms |
| Inside a room, night | 513 | 3.1 ms | 1.6 ms |

- 60 frames per second need 16.7 ms, so the whole hall uses about a sixth of the time there is.
- The whole hall is 250 draw calls and 1.3 million triangles, and twice that in a frame that also draws the
  shadows.
- The page draws about 60 pictures a second when the camera is still, and none while it is hidden
  (0 frames in 1.5 seconds, checked by counting).

The owner's real hall, with ten finished rooms and 38 made-up sessions (60 agents), measured the same way:

| View | Frames per second | Slowest 1% |
|---|---|---|
| Whole hall, evening | 313 | 5.2 ms |
| Whole hall, day | 311 | 5.2 ms |
| Inside a room, night | 320 | 5.1 ms |
| Two rooms from close up | 300 | 23 ms (once; 5.5 ms in the run before) |

With the normal limit switched on the page draws about 70 pictures a second here. The screen gets 4.3 million
triangles in 471 draw calls when the shadows are drawn too.

## How big a room is on the screen

Width in pixels of the platform of a small room in the opening view, from the back of the hall to the front:

| Screen | Two rings | Three rings |
|---|---|---|
| 2560x1440 | 319 to 424 | 214 to 319 |
| 1920x1080 | 232 to 305 | 156 to 229 |
| 1366x768 | 156 to 202 | 105 to 151 |

The names and the shapes of the rooms are still readable in the smallest of these. What an agent does is not: for
that you fly to the room. After a room moved across the whole hall, its agents walked for up to 28 seconds until
the last of them was back at work.

## What a finished room costs

The heaviest finished rooms (90,000 to 130,000 triangles and 4 to 7 MB each), every one with its own copy of
the models, uncapped at 2560x1440 in the evening:

| Rooms | Frames per second | Slowest 1% | Draw calls | Memory of the page | First load |
|---|---|---|---|---|---|
| 10 | 451 | 17 ms (other programs were busy) | 145 | 216 MB | 5.0 s |
| 20 | 318 | 4.5 ms | 423 | 381 MB | 2.3 s |
| 36 | 232 | 6.5 ms | 424 | 518 MB | 3.4 s |

So on this computer 36 rooms still leave three quarters of the time for 60 frames per second free. What grows
first is memory: about 12 MB for each different finished room.

**Suggested limit:** 150,000 triangles in one spot and 10 MB for a room. The check warns above that and refuses
nothing: here even three times as much would be fine, but a laptop may think otherwise, and a room that needs more
usually spends it on details nobody can see. All twelve rooms made so far stay below 131,000 and 7.5 MB.

## The background process

| | |
|---|---|
| First look at 15 open sessions, with a history of 14 days | 2.6 s |
| Every later look | 3 to 5 ms |
| Size of the state sent to the page | 16 KB |
| Memory | about 80 MB |
| Processor, nobody watching | 0.3% of one core |
| Processor, page open | about 2% of one core |

It looks once a second while a page is open and once a minute otherwise.

## Does the studio say the truth?

All 14 Claude Code sessions that were open at one moment were compared with the last lines of their own
files: the project, working or resting, the kind of tool and the time since the last answer were right for
every one of them, and the one session with subagents had the right number of helpers. A Codex run started
by a script appeared and left again after its last answer.
