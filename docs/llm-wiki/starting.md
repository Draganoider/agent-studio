# Starting with Windows

Written 2026-12-27. The code is in [`server/startup.ts`](../../server/startup.ts), [`scripts/start.mjs`](../../scripts/start.mjs)
and [`scripts/stop.mjs`](../../scripts/stop.mjs).

The switch on the settings page puts the shortcut `Agent Studio.lnk` into the user's Startup folder. The shortcut is the only
record: the server reads from its bytes whether it is there, whether it opens the page, and whether it belongs to this copy
of the studio. So deleting it by hand is fine, and moving the repository switches it off until it is chosen again.

The shortcut runs `node scripts/start.mjs --background`. That starts the real program without a window, writes its
output to `~/.agent-studio/studio.log` and ends. `npm stop` asks the server to end, because there is no window to close.

## What to know before changing it

- **Every program that the server starts needs `windowsHide: true`.** The server has no console of its own there, so Windows
  would open a black window for each `git` and `powershell` otherwise.
- **Not from inside the Claude desktop app.** On Windows it is a packaged app: what it and all programs started by it write
  to a new file in `%APPDATA%` lands in a private copy below `%LOCALAPPDATA%\Packages`, and Windows never sees it. The page
  then says that the studio starts with Windows, and it does not. Press the switch in a studio that was started from a normal
  terminal or by Windows.
- **Other ways, and why not.** A scheduled task at sign-in may need administrator rights. A VBScript file is the usual trick
  against the window, but Microsoft is removing VBScript from Windows. `conhost --headless` works, but malware uses it, so virus
  scanners look at it with suspicion.
- **Only for Windows so far.** On other systems `startup` in the state is null, and the page does not show the switch.
