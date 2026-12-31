/** The settings page: how long agents rest, when rooms are packed away and how many there may be, when there is a meeting, and whether the studio starts with Windows. */
import { CHOICES, STANDARD, type Options } from '../../../shared/options.ts';
import type { ActionResult, Startup } from '../../../shared/types.ts';
import { el, plural } from './words.ts';

interface Row {
  name: keyof Options;
  label: string;
  hint: string;
  /** What to call it when it is switched off. */
  never?: string;
}

const PARTS: { title: string; rows: Row[] }[] = [
  {
    title: 'Agents without work',
    rows: [
      { name: 'loungeAfter', label: 'Go to the lounge after', hint: 'Until then they rest in their own room.' },
      {
        name: 'loungeFor', label: 'Stay in the lounge for', never: 'No limit',
        hint: 'Then they go home until their session goes on. Codex agents go after a day at the latest, because Codex does not tell when a session is closed.',
      },
    ],
  },
  {
    title: 'Rooms without work',
    rows: [
      { name: 'quietAfter', label: 'Lights off and sheets on after', never: 'Never', hint: 'The room stays where it is.' },
      { name: 'shelfAfter', label: 'Onto the shelf after', never: 'Never', hint: 'New work brings a room back, and so does “Unpack” on the map. Pinned rooms always stay.' },
    ],
  },
  {
    title: 'Space in the hall',
    rows: [{ name: 'maxRooms', label: 'Rooms at the same time', never: 'No limit', hint: 'With more, those with the oldest work go onto the shelf. Pinned rooms and rooms where an agent works always stay.' }],
  },
  {
    title: 'When you come back',
    rows: [{ name: 'meetingAfter', label: 'Hold a meeting if you were away for', never: 'Never hold one', hint: 'Agents tell what was done in the meantime.' }],
  },
];

const STARTS: [Startup, string][] = [['off', 'Do nothing'], ['quiet', 'Start the studio'], ['page', 'Start and open it']];

export class SettingsPage {
  isOpen = false;
  private fields = new Map<keyof Options, HTMLSelectElement>();
  private error = el('p.error', { role: 'alert', hidden: true });
  private standard = el('button', { type: 'button', onclick: () => void this.send(STANDARD) }, 'Back to the standard');
  private options = STANDARD;
  private startup: Startup | null = null;
  private start = el('select', { id: 'setting-startup', name: 'startup', 'aria-describedby': 'setting-startup-hint' }, ...STARTS.map(([value, words]) => el('option', { value }, words)));
  private starting = el(
    'section',
    { hidden: true },
    el('h3', {}, 'This computer'),
    el('div.setting', {}, el('label', { htmlFor: 'setting-startup' }, 'When you sign in to Windows'), this.start, el('p.hint', { id: 'setting-startup-hint' }, 'It then runs without a window. “npm stop” in its folder ends it.')),
  );
  private box = el(
    'div.box',
    { tabIndex: -1 },
    el('h2', {}, 'Settings'),
    el('div.scroll', {}, ...PARTS.map((p) => el('section', {}, el('h3', {}, p.title), ...p.rows.map((r) => this.row(r)))), this.starting),
    el('div.foot', {}, this.error, el('div.actions', {}, this.standard)),
    el('button.close', { type: 'button', ariaLabel: 'Close the settings', onclick: () => this.close() }, '×'),
  );
  readonly root = el('div.settings', { role: 'dialog', ariaLabel: 'Settings' }, this.box);

  constructor(
    private save: (o: Partial<Options>) => Promise<ActionResult>,
    private saveStartup: (s: Startup) => Promise<ActionResult>,
  ) {
    this.start.addEventListener('change', () => void this.sendStartup(this.start.value as Startup));
    this.root.addEventListener('pointerdown', (e) => {
      if (e.target === this.root) this.close();
    });
  }

  open() {
    this.isOpen = true;
    this.say('');
    this.root.classList.add('on');
    this.box.focus();
  }

  close() {
    this.isOpen = false;
    this.root.classList.remove('on');
    if (this.root.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
  }

  /** Shows what is saved. An open list is left alone as long as its value is still right. */
  update(options: Options, startup: Startup | null) {
    this.options = options;
    this.startup = startup;
    this.starting.hidden = !startup;
    // While Windows writes the shortcut, the old answer must not jump back into the list.
    if (startup && !this.start.disabled) this.start.value = startup;
    for (const [name, field] of this.fields) {
      const value = String(options[name]);
      if (field.value === value) continue;
      // Somebody wrote a value into the file that is not in the list.
      if (![...field.options].some((o) => o.value === value)) field.prepend(option(name, options[name]));
      field.value = value;
    }
    this.standard.disabled = (Object.keys(STANDARD) as (keyof Options)[]).every((k) => options[k] === STANDARD[k]);
  }

  private row({ name, label, hint, never }: Row): HTMLElement {
    const { values } = CHOICES[name];
    const id = `setting-${name}`;
    const field = el('select', { id, name, 'aria-describedby': `${id}-hint` }, ...values.map((v) => option(name, v)), never && option(name, null, never));
    field.value = String(STANDARD[name]);
    field.addEventListener('change', () => void this.send({ [name]: field.value === 'null' ? null : Number(field.value) }));
    this.fields.set(name, field);
    return el('div.setting', {}, el('label', { htmlFor: id }, label), field, el('p.hint', { id: `${id}-hint` }, hint));
  }

  private async send(changes: Partial<Options>) {
    const r = await this.save(changes);
    this.say(r.ok ? '' : (r.error ?? 'That did not work.'));
    // What was refused must not stay in the list as if it was saved.
    if (!r.ok) this.update(this.options, this.startup);
  }

  private async sendStartup(value: Startup) {
    this.start.disabled = true;
    const r = await this.saveStartup(value);
    this.start.disabled = false;
    this.say(r.ok ? '' : (r.error ?? 'That did not work.'));
    this.update(this.options, r.ok ? value : this.startup);
  }

  private say(text: string) {
    this.error.textContent = text;
    this.error.hidden = !text;
  }
}

function option(name: keyof Options, value: number | null, never = 'Never'): HTMLOptionElement {
  return el('option', { value: String(value) }, value === null ? never : time(value, CHOICES[name].unit));
}

function time(n: number, unit: 'minute' | 'day' | 'room'): string {
  if (unit === 'minute' && n > 90 && n % 60 === 0) return plural(n / 60, 'hour');
  if (unit === 'minute' && n === 60) return '1 hour';
  return plural(n, unit);
}
