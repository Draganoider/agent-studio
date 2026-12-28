# The room kit

Everything you need to make a room for Agent Studio: a 3D hall where every project has its own room and
the AI agents working on it sit at their desks. You do not need to know the rest of the repository.

A room is a theme: a platform with furniture, one kind of worker, one kind of helper, a big prop that
says what the project is about, and a special place that grows with the project's commits. It is a
folder with one settings file, the models (GLB files) and the Blender script that makes them.

## What is here

| | |
|---|---|
| [`guide/ROOMS.md`](guide/ROOMS.md) | From a project to a finished room, step by step. **Start here.** |
| [`guide/MODELS.md`](guide/MODELS.md) | How to build workers, helpers, furniture and props in the studio's style. |
| [`guide/FUNCTIONS.md`](guide/FUNCTIONS.md) | Every function of the kit with its defaults, and what shapes cost. |
| [`kit.ts`](kit.ts) | The tool: `new`, `build`, `check`, `free`, `shot`, `preview`, `use`, `list`, `blend`. |
| [`blender/studio_kit.py`](blender/studio_kit.py) | The shapes, materials, agent parts and marks for your script. |
| [`blender/base.blend`](blender/base.blend) | The plain room's models in Blender, one collection each, for modelling by hand. |
| [`spec.json`](spec.json) | The exact sizes, part names and limits. The check reads the same file. |
| [`floor-plans.json`](floor-plans.json) | Where everything stands, for each size of room. |
| [`../rooms/chess/`](../rooms/chess/) | A finished room with its script. Read it before you write yours. |
| [`../rooms/`](../rooms/) | Five more, made with nothing but this kit: `trains`, `reef`, `moon`, `bakery` and `owl`. |

## Quick start

You need Node 24 or newer, `npm install` run once in the repository, Blender 4.2 or newer, and Chrome
or Edge for the pictures. Run from the repository's root:

```
node kit/kit.ts new space-garden --name="Space garden"   a working copy of the plain room
node kit/kit.ts build space-garden                       runs its Blender script (5 to 60 seconds)
node kit/kit.ts check space-garden                       what is wrong, and how to fix it
node kit/kit.ts shot space-garden                        pictures: the room, day, night, close, the hall
node kit/kit.ts use space-garden my-project              gives it to a project in the running studio
```

New rooms are made in `~/.agent-studio/rooms/`, which is private: they often show what a project is
about. `--public` makes them in the repository's `rooms/` instead.

The pictures use orange as the project's colour. `--color=#5f9dea` shows another one. They go into the room's `shots/`
folder; `--out=<folder>` puts them somewhere else, which is a must for pictures of rooms that are not yours.

If Blender is not found, set the `BLENDER` variable to its program file.
