# Agent Studio: design

The main design document: what we are building and what has been decided. When a decision changes,
change it here and say why. How things work under the hood goes in the
[llm-wiki](llm-wiki/README.md).

## The idea

One shared 3D place where every project has its own room and the AI agents working on it sit at
their desks like real employees. You open the page, see all your agents at once, and can tell what
each one is doing.

- **Only watch.** Nothing in the app can influence an agent.
- **Visuals first.** It is a nice place to look at. It does not replace Claude Code and does not
  notify anyone that their input is needed: no alerts, sounds or counters for that.
- **Everything at once.** You look at the place from above and at an angle. There is no walking
  around inside, because then you would only see one room at a time.
- **One place, not separate boxes.** All rooms are part of the same space, split so that it is
  always clear where one project ends and the next begins.

## How the whole place looks

One big studio hall with a lounge in the middle. Every project stands on its own six-sided
platform, slightly raised, with walkways between them.

![Concept picture: project platforms around a lounge in one big hall](images/platform-hall.jpg)

The picture sets the mood and is not an exact plan.

**Why this one:** platforms do not touch, so each can have its own size and change without
affecting its neighbours. Agents can walk to any room without crossing another project. No walls
stand between the platforms, and the hall's outer wall disappears on the side nearest the camera, so
the view stays clear when it rotates. A house with shared walls looked cosier but would have forced
similar room sizes. A terraced hall needed stairs everywhere and was hard to extend.

**The grid:** platforms sit on a honeycomb grid around the lounge. The first ring has 6 spots, the
second 12, the third 18. The visitors area and the meeting room each take a spot in the first ring.
When the outer ring fills up, the hall's wall moves out by one ring.

**Rooms never move by themselves,** so you learn where each project lives.

### Room sizes

A room covers one, two or three neighbouring spots, joined into one platform:

| Size | Spots | Desks, as a first guess |
|---|---|---|
| Small | 1 | up to 3 |
| Medium | 2 | up to 7 |
| Large | 3 | up to 12 |

- You choose the size when you add a project and can change it later.
- A room grows into a free spot next to it. If there is none, you can move it to a bigger place.
- Big projects are best placed in the outer rings, where there is more room to grow.
- When more sessions are open than there are desks, the extra agents get folding desks at the
  platform's edge. Nobody is ever left out of the picture.

## The place

| Part | What it is for |
|---|---|
| Project rooms | One per project you added |
| Lounge | The shared resting place for agents without work, still recognisable by their project's outfit |
| Meeting room | Agents present what happened since your last visit |
| Front door | Agents arrive when their session starts and leave when it ends, or after a long rest ([settings](#using-it)) |
| Visitors area | Plain desks behind the door for sessions whose project has not been added |
| Shelf in the lounge | Tiny models of archived projects |

**Desks:** one per session.

**The meeting room** has a big screen. When you open the page after a while, one agent from each
project that did something stands up and presents: how many sessions finished, how long they worked,
how many commits were made. It uses numbers and session titles, never chat text, and is worked out
from the timestamps in the session files, so it is right even if the app was off.

**Subagents** are helpers who sit at small desks next to their session's desk and leave when they
finish. Usually there are about 2 at a time and rarely more than 8, so a desk has room for 8 and
the rest are shown as a number.

## A project's life

1. **It appears.** Its agents sit in the visitors area under a sign with the folder name, so you
   see them working at once.
2. **You decide.** Add the project, ignore it, or do nothing. A session alone never creates a room,
   because most folders are one-offs. Asking an agent to make a room for a project is a decision too:
   the finished room adds the project by itself, with its theme, and you can change the rest later.
3. **You add it.** You choose its name, theme, size, spot and special place, and Claude builds its
   models ([Making a room](#making-a-room)). Until they are ready it uses a plain theme.
4. **It goes quiet.** After a week without work the lights go off and sheets cover the furniture.
   The room stays where it is.
5. **It is archived.** After 30 days without work the room packs itself into a tiny model on the
   shelf. You can pin a room so that it always stays, or archive one earlier. If you set a limit for the
   number of rooms, the one with the oldest work goes as soon as there is one too many.
6. **Work starts again.** The room unpacks by itself, in its old spot if that is still free.

Removing a project for good is always done by hand.

**Which project a session belongs to:** each project has one main folder, and its subfolders and
git worktrees count as part of it. If two projects match, the deeper folder wins. A session started
in a parent folder that holds many projects stays in the visitors area.

**Ignored folders:** the user can list folders that the app leaves alone completely, such as work
projects. It does not open their session files, and their agents are not shown, not even as
visitors.

**Settings** (projects, themes, spots, ignored folders) belong to the app and are kept outside the
repository, because they list private and work projects.

## Themes

A theme is a set of models for one project:

| Part | Example: the chess project |
|---|---|
| Floor and edge colour | A chessboard |
| Furniture style | Dark wood |
| One signature prop | Giant chess pieces |
| Agent outfits | Players in waistcoats, with helpers dressed as pawns |

Every room has the same five spots, whatever its theme: **desk, cabinet, machine, whiteboard and
sofa**. That way one set of animations works in every room, and a theme only changes how things
look. Bigger rooms have more desks and may repeat the other spots.

### Agents

Each project has its own agents: one model for the workers and one for their helpers.

**The style: floating hands.** An agent has no arms or legs. It is made of six solid pieces that
hover close together: a head, a body, two hands and two feet.

![Concept picture: eight agents built from floating pieces, and four of them at work](images/agent-style.jpg)

**Why this one:** nothing has to connect, so a body can have any shape and every project can look
unique: a knight is a barrel of armour, a robot a metal box, a helper a real chess pawn. Nothing
bends, so there is little that can go wrong when a new character is modelled, and one set of
animations fits everyone, because the hands go straight to the keyboard or the lever. Soft bodies
looked more natural but need careful bending work for each character. Jointed toy figures need
matching arm lengths, so they all end up with a similar body. Capsules look too much alike.

| Always the same | Free for each project |
|---|---|
| The six pieces and their names | Shape of the head and the body |
| Overall height, a smaller one for helpers, and hand size | Hair, hats, colours, capes, wings, tails |
| Simple dot eyes or a screen face | What they hold |
| Matte materials | Which effect they use, and its colour |

- **Effects** such as sparks, glow, smoke and floating symbols come from a set that the studio
  offers. A project picks one and colours it, so nobody builds a heavy effect of their own.
- **Sitting and lying down** need care, so that loose feet do not look odd.
- **Claude Code or Codex** shows as one accent that every outfit has, such as a scarf or a collar:
  orange for Claude Code, teal for Codex.
- **Visitors** wear the plain default outfit. A new project uses it too until its own is made.

## Making a room

The user asks Claude to build every model of a room in Blender, however they want it: the
furniture, the prop, the agents and the special place. This works from a session in the new project
itself, which knows best what the project is about, or from any other session.

- **A room kit** makes sure that every agent builds the same kind of rooms and models, wherever it
  works from: pictures of the style, a guide for the agent, a Blender file with the exact sizes, the
  shared skeleton and its animations, one finished example room, and a check that says what is wrong
  with a room before it is used.
- **A room is a folder** with GLB models and a small settings file. The studio picks it up without
  any change to its code.
- **Private by default.** Rooms are stored with the app's settings, outside this repository. Only
  the example and demo rooms are part of it.

## What agents do

| What the session is doing | What you see |
|---|---|
| Editing files | Types, code scrolling on the screen |
| Reading or searching | Digs through the filing cabinet |
| Running a command | Pulls the lever on the machine; if it takes long, waits with a coffee |
| Browsing the web | On the phone |
| Thinking | Paces at the whiteboard |
| Starting subagents | Helpers come in, take a folder and sit down |
| Running out of context | Packs papers into a box |
| A step failed | Smoke from the PC |
| Waiting for an answer | Holds up a "?" sign in its room, if the session files show it. Just one more pose |
| Idle | Rests on the room's sofa, then goes to the lounge for a nap, then goes home |

**Calm movement:** tools often change within seconds, so an agent walks to another spot only when
the activity lasts. Short ones are shown at the desk.

## Using it

- **At a glance:** a room's glowing edge has its project's colour, bright when someone works and dim
  when it is quiet.
- **Name signs** float above every room, always face the camera and stay readable at any zoom. Up
  close they add details, such as how many agents are working.
- **Top strip:** how many agents are working and how many are resting, of those that are shown.
- **Filter:** a list in the top strip draws only what was active lately: any time (the standard), the last hour,
  3 hours, today, or the last 3 days, week, month or year. The rest leaves the hall until the filter is changed
  or work starts again. It belongs to the page and not to the settings: every browser keeps its own choice.
- **Small map,** top right, shown only when zoomed in, because zoomed out you see everything anyway.
- **Big map:** opens from the small one. A flat honeycomb with names, status and search. Clicking a
  room jumps to it, and rooms are added, moved, resized, pinned and archived here.
- **Hover:** the session's title, what it is doing and for how long.
- **Click:** the camera moves in and a panel shows the helpers and recent steps, as short labels.
- **Camera:** drag to rotate, scroll to zoom, W, A, S and D to move, Esc to see everything again. Rotation and tilt have
  limits, so you cannot get lost or look from under the floor.
- **Settings page:** opens from the gear in the top strip and holds the times that are a matter of taste: when
  agents go to the lounge and how long they stay, when rooms go quiet and to the shelf, and when there is a
  meeting. It also has the limit for the number of rooms, which is off until somebody sets one. A change counts at once. The times named in this document are the standard ones. On Windows it also
  decides whether the studio starts when the user signs in, and whether it opens the page then.

## Look

Stylised low-poly 3D: chunky simple shapes, matte colours, warm light, and rounded characters with
big heads. We model everything ourselves in Blender; image generation is for concept pictures and
textures. It has to run all day next to real work, so it must be light on the graphics card.

The hall should feel warm: wooden or carpeted walkways and soft lamps rather than a dark, cold
floor. It follows the real time of day: sun through the windows by day, lamps at night. The sun rises and sets
as it does that day in the user's time zone, so a winter evening is dark early.

## How it is built

A local website that is always running on the user's own computer, so they can open it whenever
they want. For now it opens on that computer only. Phone access would need a login and is not
planned yet.

A small Node process reads the session files and pushes state changes to a page built with
TypeScript, Vite and three.js. Only that process runs all the time, so it has to stay tiny. The page
draws only while it is visible. Starting with the computer is something the user switches on. Where
the data comes from and which fields to trust is in [`session-data.md`](llm-wiki/session-data.md).

## Special places

A spot in a room that changes with the work done there, or anything else the user wants to have in
it, chosen when the project is added. A voxel house gets built block by block, a plant grows in the
lab, a sculpture is slowly carved out.

- **One model in stages.** Each special place is about five versions of a model, from empty to
  finished. The signature prop is a good first candidate, because it is already the biggest thing
  in the room.
- **What it counts** is chosen per project: commits, finished sessions or hours worked.
- **How it counts** is either in total, so it only ever grows, or per week, so it shows how busy the
  project is now.
- **The data:** commits come from the project's own git history. The app only reads it, only for
  projects that were added, and only the count reaches the page.

Rooms keep one place free for this from the start, so adding it later does not mean redoing them.

## Order of work

1. A rough hall with plain boxes and made-up sessions, to settle the sizes, the camera and the maps.
2. Live Claude Code sessions in it, then Codex.
3. The room kit and one finished room, to settle the skeleton, the animations and the style.
4. Rooms for the personal projects used in the past week, at least five of them in the first version.
   Work projects are left out.
5. The meeting room and special places.

Sizes and the skeleton come before the models, because changing them later means redoing every room.

## Before it goes public

Done:

- A demo mode with made-up projects, for screenshots, testing and an online demo.
- Hiding or renaming a project, so the screen can be shared.
- An MIT license, and only art we made or may redistribute.
- One command to start it.

Open:

- A final name. `agent-studio` was free on npm on 2026-12-27, but several GitHub projects already use it.
- A first try on macOS and on Linux.

## Guesses made while building the first version

Nobody could be asked while the first version was built, so these are guesses. Each can be changed
without touching the decisions above.

**The hall**

- The outline has twelve sides, because a honeycomb with its corners cut fits it with little waste.
- The hall has at least two rings and grows when a room goes further out, so that it never looks
  crowded or lost.
- Walls between the camera and the rooms fold down to a low edge, because rotating the hall would
  otherwise hide everything behind them.
- The meeting room is behind the lounge and the visitors area in front of it, near the door, because
  both are used from there.
- The lounge is round and not a six-sided platform, so that it is the one place that belongs to
  nobody.
- Free spots are shown as thin dashed outlines, so that you can see where a room could go. Most hold
  something that waits for the next room, such as rolled carpets, so that the hall does not look empty.
- Name signs hang on the front edge of their platform, below its middle, not above the room. Above it
  they covered the agents of the room behind, and after turning the hall it was unclear whose they were.
  Signs that would cover the room you look at are left out.
- The opening view shows every room as large as the window allows. The empty outer floor and the walls may
  run out of it, because agents were too small to read when the whole building was in view. Zooming out
  still shows all of it.
- By day the sun falls through the windows in patches that wander with the hours, and the street lamps are off.
- The shelf holds books, plants and toys until archived projects need the places.
- A platform's edge shines by day too when someone works there, and looks like paint when nobody does.

**Agents**

- Movements are calculated instead of made in Blender: there is nothing to bend, one set fits every
  outfit, and movements can follow the lever or the desk exactly.
- An agent walks to another spot when its activity has lasted 12 seconds, and stays at least 9, so
  that a series of short tools does not make it run around.
- A command is pulled at the machine; after 45 seconds the agent waits with a coffee.
- Without work, an agent stays at its desk for 20 seconds, then rests on its room's sofa. After 10
  minutes it goes to the lounge, 15 minutes later it sleeps, and after an hour there it goes home. If the
  sofa is taken, it goes to the lounge at once. The 10 minutes and the hour are on the settings page.
- Desks stand sideways, monitors are turned to the viewer and agents at desks turn their heads a
  little, so that you see faces and lit screens and not only the backs of heads. At the whiteboard and the
  cabinet an agent turns round to the viewer every few seconds, to think or to look at what it found.
- An agent that rests but is not sleepy takes a short walk to a bench every few minutes, so that the
  walkways are not always empty.
- The plain outfit has a hoodie in the project's colour, so that agents of rooms without their own
  models can still be told apart in the lounge.
- Plain workers come in four looks (hair and skin), so visitors and rooms without a design are not full of
  twins. A session keeps its look. A finished room may do the same with `workers` in its `room.json`.
- Eight helpers fit around a session; more are shown as "+3".
- When the settings file cannot be read, the studio shows nothing at all and says so. Without the ignore
  list it cannot know what to leave alone.
- One session that is open in two terminals is one agent.
- A helper that has written nothing for 15 minutes counts as finished, because some never say so.

**Sessions**

- A session that waits for its helpers in the background is shown as working with helpers.
- Claude Code says when a session waits for an answer, so the "?" sign works. Codex does not.
- A Codex session has no sign of being open. It stays after its last answer until its agent would go home, but
  never longer than a day, and one that a script started (`codex exec`) for a minute.
- Step labels are the tool and the name of a file, never a command, a path or a message.

**Rooms**

- A new room, and one that was just unpacked, counts as active for a week, so that it does not lie
  under sheets from the start.
- The plain theme shows the first letter of the project's name on toy blocks and uses its colour, so
  that two plain rooms can be told apart.
- Archived projects stand on the shelf as a tiny version of their signature prop.
- On both maps and in lists, a hexagon is a project, a pulsing dot is work and a moon is rest.
- The folder of a new project is checked before its form opens. A form with changes is still there when the
  map is closed and opened again; "All rooms" drops it. Esc is pressed too easily to lose work.
- In the big map a click on a room jumps to it. Changing it is behind its own button, so that nobody
  moves a room by accident.

**The filter**

- A session that works counts as active, however long its step takes. So does one that waits for an answer, because
  that is what the user has to see most. One that rests was last active when that began. A room was active when a
  session worked in it or something was committed.
- "Today" begins at midnight. All others count back from now, a month as 30 days and a year as 365.
- A hidden room keeps its spot: the floor there stays bare, without the dashed outline of a free one. The maps show it
  faded, and it can still be changed there.
- A room that was added or unpacked while a filter is on stays until another one is chosen, or nobody would see
  that it worked.
- The shelf and the meeting do not follow the filter. The first holds what has no room anyway, and the second has
  its own time: a project whose room is not drawn sends a speaker too.

**The limit for rooms**

- It is off, and then nothing changes: the hall grows with every room, up to 124 spots, and only time packs one away.
- Above it, the rooms with the oldest work go onto the shelf, as after 30 days. New work brings them back, and then
  another one has to go. Raising the limit or switching it off brings nobody back by itself.
- Pinned rooms and rooms where an agent works or waits for an answer never go, even if there are more of them
  than the limit allows.
- A room that comes in counts as used for a day, and the last one stays even when nobody else can go.
  Otherwise the new room of an old project would leave at once.
- It counts rooms and not spots, because "at most ten projects" is easier to think of than the size of the hall.

**The meeting**

- It begins by itself after more than 45 minutes away (on the settings page), and a card lists the same numbers. The camera
  goes there only when you ask for it.
- It looks back at most 14 days.
- Commits are those on the branch that is checked out in the project's main folder, in the special places too.
  Work in another worktree counts once it is merged. Counting all branches would count rebased commits twice.
- Hours of work leave out every pause of more than five minutes, waiting for the user included.

## Still to find out

- Whether the kit's limit for a room is right on a weak computer. Here, 36 finished rooms of about 100,000
  triangles still run at 230 frames per second ([measurements](llm-wiki/measurements.md)), so the check only
  warns above 150,000 in one spot or 10 MB, and nothing is refused.
- Whether three rings feel right. At 1366x768 a small room is still 105 to 151 pixels wide and its name is easy to
  read, but nobody has lived with so many real rooms yet.
- How to tell that a Codex session is still open. Until then it is a guess from its last answer.
