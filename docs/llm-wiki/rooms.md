# Rooms and the kit

Written 2026-12-27. How to make a room is in [`kit/`](../../kit/README.md); this page is about how the
studio treats rooms and about what was learned while making the first ones.

## Where rooms come from

The server looks for a theme in `~/.agent-studio/rooms/<id>` first and then in the repository's `rooms/`.
A model that a room lacks is taken from `rooms/plain`. The state holds a version for each theme, made from
its files' dates, so an open page loads a room again when its models were built again.

`rooms/hall` is not a room: it holds the models of the hall, the lounge, the meeting room, the visitors
area and the things agents carry.

## What the checks cannot see

`kit.ts check` measures sizes, parts, triangles, footprints and the agents' pieces. It says nothing about
looks. What went wrong in rooms that passed it:

- A roof or a tall front hides the content, because the camera looks from above.
- A cape or hood hides the scarf, so that nobody can tell the tool.
- Bounding boxes call a small thing lying beside the prop a collision. The check therefore compares the
  floor squares that a model really covers between ankle and head height.

## Costs

A finished room has 60,000 to 130,000 triangles and 3 to 5 MB of models, and is drawn with about 10 to 25
calls. See [`measurements.md`](measurements.md) for what the whole hall costs.
