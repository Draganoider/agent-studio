# Rooms and the kit

Written 2026-12-27. How to make a room is in [`kit/`](../../kit/README.md); this page is about how the
studio treats rooms and about what was learned while making the first ones.

## Where rooms come from

The server looks for a theme in `~/.agent-studio/rooms/<id>` first and then in the repository's `rooms/`.
A model that a room lacks is taken from `rooms/plain`. The state holds a version for each theme, made from
its files' dates, so an open page loads a room again when its models were built again.

A room gets into the hall with `kit.ts use` ([`kit/use.ts`](../../kit/use.ts)). It asks the running studio through the same
actions as the page, `add` or `update`. When no studio answers, it makes the same change itself, and a studio that does run
finds it, because it reads the settings file again whenever that changed.

`rooms/hall` is not a room: it holds the models of the hall, the lounge, the meeting room, the visitors
area and the things agents carry.

## What the checks cannot see

`kit.ts check` measures sizes, parts, triangles, footprints and the agents' pieces. It says nothing about
looks. What went wrong in rooms that passed it:

- A roof or a tall front hides the content, because the camera looks from above.
- A cape or hood hides the scarf, so that nobody can tell the tool.
- Desks are seen from the agent's right side. A hood, long hair or a beard on that side hides the face, and a
  monitor that looks straight at the agent shows the viewer its black edge. `to_viewer()` in the kit turns it.
- The agent at the machine stands behind the special place, so anything above 1.8 m there hides it.
- Lamps and glowing strips that look modest by day turn white at night. A glow of 0.4 to 1.2 is enough for
  most things.
- Bounding boxes call a small thing lying beside the prop a collision. The check therefore compares the
  floor squares that a model really covers between ankle and head height.

## Is the kit enough?

To find out, an agent that knew nothing about the studio got the kit and one sentence ("a model railway") and
built `rooms/trains`. All 23 models were built at the first try, and the room took three rounds of pictures.
It had to read the kit's source for the defaults of functions, which way `spin_` turns, how wide the free places
are and what a shape costs. The guide says all of that now. Nine more rooms were made the same way.

What builders reported again and again, in the order of how much time it cost: too many triangles in small round
parts, hats and hoods over faces, decor on seats or in ways, glow that turns white at night, and a dark, empty strip
where the cells of a bigger room meet.

An eleventh builder came with only the `agent-studio-room` skill and the kit, and found places where the guides were wrong.
One was worse than it looked. `kit.ts free` and the check counted only the first six helper seats of a plan, as if those
were used most. The studio really gives a helper the free seat nearest to its worker's desk (`helperSeat` in
`web/src/studio/director.ts`), so in `compact` the first helpers of desks 1 and 2 take seats 9 and 8. The little desk that
grows beside a seat was not counted either. Both count every seat with its desk now, and most of the rooms made before
that turned out to have decor on one.

Four more agents built `reef`, `moon`, `bakery` and `owl` at the same time from the guides alone, in 42 to 45 minutes each
and with three to eight rounds of pictures. All four rooms passed the check without a warning, and nothing had to be sent
back. What they found was mostly in the tool: on a busy computer `shot` saved black pictures and reported success. Their
explanations were not always right. One wrote that a mirrored `sheet` turns inside out, but a test in Blender showed
that the kit sorts the sides of curved and lying sheets by itself, and only a flat one that stands depends on the
direction of `u` and `v`. Test such a report before it goes into a guide.

## Costs

A finished room has 60,000 to 130,000 triangles and 3 to 5 MB of models, and is drawn with about 10 to 25
calls. See [`measurements.md`](measurements.md) for what the whole hall costs.
