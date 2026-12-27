import '@fontsource-variable/nunito';
import './studio.css';
import { Studio } from './studio/studio.ts';

declare const __BUILD__: string;

const say = (text: string) => (document.querySelector('#cover span')!.textContent = text);

async function open() {
  const q = new URLSearchParams(location.search);
  let studio: Studio;
  try {
    studio = new Studio({ query: q, build: __BUILD__, demo: q.has('demo') || location.protocol === 'file:' });
  } catch (e) {
    console.error(e);
    return say('This browser cannot draw the studio. Is its graphics acceleration switched on?');
  }
  Object.assign(window, { studio });
  try {
    await studio.open();
  } catch (e) {
    console.error(e);
    say('The studio could not open. Trying again…');
    setTimeout(() => location.reload(), 5000);
  }
}

void open();
