import '@fontsource-variable/nunito';
import './studio.css';
import { Studio } from './studio/studio.ts';

declare const __BUILD__: string;

const q = new URLSearchParams(location.search);
const studio = new Studio({ query: q, build: __BUILD__, demo: q.has('demo') || location.protocol === 'file:' });
void studio.open();
Object.assign(window, { studio });
