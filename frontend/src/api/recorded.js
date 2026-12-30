/**
 * The recorded run: real answers saved from the running system by scripts/record-demo.mjs.
 * It keeps the public site useful while the server is switched off.
 */
let data = null;
let stormStarted = 0;

class NotRecorded extends Error {}

export const recording = {
  isOn: () => data !== null,
  recordedAt: () => data?.recorded_at,
  stop: () => { data = null; },
  async start() {
    const response = await fetch(new URL('/recorded.json', window.location.origin));
    if (!response.ok) throw new Error('The recording could not be loaded.');
    data = await response.json();
  },
  async answer(method, path) {
    if (method === 'POST' && path === '/demo/storm') { stormStarted = Date.now(); return { id: 'recorded' }; }
    if (path === '/demo/storm/recorded') {
      const elapsed = Date.now() - stormStarted;
      return data.storm.findLast((frame) => frame.ms <= elapsed)?.body ?? data.storm[0].body;
    }
    if (method === 'GET' && path in data.get) return data.get[path];
    throw new NotRecorded(method === 'GET' ? "This part isn't in the recording. It works when the live server is on." : "This is a recording, so nothing can be changed. It works when the live server is on.");
  },
};
