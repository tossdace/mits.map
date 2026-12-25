import { mountSanta, unmountSanta } from './santa3d.js';

let cleanupSanta = null;
let mounting = null;
let lifecycle = 0;
let christmasEnabled = document.documentElement.dataset.christmas === 'true';

async function startSanta(audio, primingPromise, bellContext, bellResumePromise) {
  if (!christmasEnabled || cleanupSanta || mounting) return;

  const attempt = ++lifecycle;
  const request = mountSanta(audio, primingPromise, bellContext, bellResumePromise);
  const tracked = request
    .then((cleanup) => {
      if (!christmasEnabled || attempt !== lifecycle) {
        cleanup();
        const button = document.querySelector('.meet-santa-button');
        if (button) button.disabled = false;
        return;
      }
      cleanupSanta = cleanup;
    })
    .catch((error) => {
      console.error('Could not start the Christmas Santa animation.', error);
      const button = document.querySelector('.meet-santa-button');
      if (button) button.disabled = false;
    })
    .finally(() => {
      if (mounting === tracked) mounting = null;
    });
  mounting = tracked;
}

document.addEventListener('mits:meet-santa-request', (event) => {
  void startSanta(
    event.detail?.audio,
    event.detail?.primingPromise,
    event.detail?.bellContext,
    event.detail?.bellResumePromise,
  );
});

document.addEventListener('mits:christmas-mode-change', (event) => {
  christmasEnabled = event.detail.enabled;
  if (!christmasEnabled && mounting) {
    lifecycle++;
    unmountSanta();
    mounting = null;
    const button = document.querySelector('.meet-santa-button');
    if (button) button.disabled = false;
  }
});

document.addEventListener('mits:santa-finished', () => {
  cleanupSanta = null;
  const button = document.querySelector('.meet-santa-button');
  if (button) button.disabled = false;
});

window.addEventListener('pagehide', () => {
  lifecycle++;
  cleanupSanta?.();
  cleanupSanta = null;
  mounting = null;
  unmountSanta();
});

window.addEventListener('pageshow', () => {
  const button = document.querySelector('.meet-santa-button');
  if (button && !cleanupSanta && !mounting) button.disabled = false;
});
