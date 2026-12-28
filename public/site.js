// Starts the assistant in the page. The door works without it.
const status = document.getElementById('assistant-status'), base = new URL('./', import.meta.url).href;
const HELLO = 'Paste what is waiting for you, with any deadlines, and I’ll take it to the door. You can also ask me why something did or didn’t knock.';

try {
  const { boot } = await import('./runtime/index.js');
  const { engine } = await boot('#agent-app', { originUrl: base, sandboxWorkerUrl: new URL('runtime/sandbox-worker.js', base).href });
  const needsKey = !engine.mockLLM && !engine.publisherFundedLLM && (!engine.byokKey || engine.byokKey === 'demo');
  status.textContent = needsKey ? 'To use the assistant, add your AI key under “AI model settings”. Everything else on this page works without one.' : 'The assistant is ready.';
  const first = document.querySelector('#ns-msgs .ns-msg.bot');
  if (!needsKey && first) first.textContent = HELLO;
} catch (error) {
  status.textContent = 'The assistant could not load. The door still works without it.';
  console.error('The assistant could not start', error);
}
