/** Stops the studio. One that Windows started has no window to close: npm stop */
const port = Number(process.env.AGENT_STUDIO_PORT ?? 4820);
const at = (path, method) => fetch(`http://127.0.0.1:${port}/api/${path}`, { method, signal: AbortSignal.timeout(3000) }).catch(() => null);

const app = await at('health', 'GET').then((r) => r?.json()).catch(() => null);
if (app?.app !== 'agent-studio') console.log(`Agent Studio is not running on port ${port}.`);
else if ((await at('stop', 'POST'))?.ok) console.log('Agent Studio has stopped.');
else {
  console.error('Agent Studio did not stop. Close the window that it was started in.');
  process.exitCode = 1;
}
