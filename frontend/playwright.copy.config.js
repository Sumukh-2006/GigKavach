import base from './playwright.config.js';

// The tests that press every button. They change data, so they run on a separate copy: scripts/test-buttons.sh
export default { ...base, testDir: 'e2e/copy', testIgnore: [], timeout: 120000, workers: 1, fullyParallel: false, use: { ...base.use, baseURL: 'http://localhost:8090' } };
