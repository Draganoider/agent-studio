/** Starting together with Windows: a shortcut in the user's Startup folder. The switch is on the settings page. */
import { execFile } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { ActionResult, Startup } from '../shared/types.ts';

/** The words come in through the environment, so that no path has to be quoted for PowerShell. */
const MAKE = `$ErrorActionPreference = 'Stop'
$s = (New-Object -ComObject WScript.Shell).CreateShortcut($env:STUDIO_LINK)
$s.TargetPath = $env:STUDIO_NODE; $s.Arguments = $env:STUDIO_ARGUMENTS; $s.WorkingDirectory = $env:STUDIO_FOLDER
$s.WindowStyle = 7; $s.Description = 'Starts Agent Studio in the background'; $s.Save()`;

export class StartupLink {
  private file: string | null;
  private repo: string;
  private script: string;

  /** Without a folder this computer has no such place, and the page does not offer the switch. */
  constructor(folder: string | null | undefined, repo: string) {
    this.file = folder ? join(folder, 'Agent Studio.lnk') : null;
    this.repo = repo;
    this.script = `"${join(repo, 'scripts', 'start.mjs')}" --background`;
  }

  /** Read from the shortcut itself, because the user can delete it by hand too. One of another copy of the studio does not count. */
  get value(): Startup | null {
    if (!this.file) return null;
    try {
      const link = readFileSync(this.file);
      const has = (words: string) => link.includes(Buffer.from(words, 'utf16le'));
      return !has(this.script) ? 'off' : has('--no-open') ? 'quiet' : 'page';
    } catch {
      return 'off';
    }
  }

  async set(value: Startup): Promise<ActionResult> {
    if (!this.file || !['off', 'quiet', 'page'].includes(value)) return { ok: false, error: 'This cannot be used here.' };
    if (value === 'off') await rm(this.file, { force: true }).catch(() => {});
    else {
      mkdirSync(dirname(this.file), { recursive: true });
      const env = { ...process.env, STUDIO_LINK: this.file, STUDIO_NODE: process.execPath, STUDIO_ARGUMENTS: this.script + (value === 'quiet' ? ' --no-open' : ''), STUDIO_FOLDER: this.repo };
      await new Promise<void>((done) => execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', MAKE], { env, windowsHide: true, timeout: 20_000 }, () => done()));
    }
    return this.value === value ? { ok: true } : { ok: false, error: `Windows did not accept the change. Look at ${this.file}` };
  }
}
