/* Accessibility & security header tests — TC-NF002-01, TC-NF002-02, TC-NF003-01 */
const http = require('http');

const BASE = 'http://127.0.0.1:13001';
const get = (path) => new Promise((resolve, reject) => {
  const req = http.get(`${BASE}${path}`, { timeout: 8000 }, res => {
    let d = '';
    res.on('data', c => d += c);
    res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: d }));
  });
  req.on('error', reject);
  req.on('timeout', () => { req.destroy(); reject(new Error('timeout')); });
});

jest.setTimeout(15000);

// TC-NF002-01 — Security headers present
describe('Security Headers (TC-NF002-01)', () => {
  test('X-Content-Type-Options header present (nosniff)', async () => {
    const r = await get('/');
    expect(r.headers['x-content-type-options']).toBe('nosniff');
  });

  test('X-Frame-Options header present', async () => {
    const r = await get('/');
    expect(r.headers['x-frame-options']).toBeTruthy();
  });

  test('Strict-Transport-Security header present', async () => {
    const r = await get('/');
    expect(r.headers['strict-transport-security']).toMatch(/max-age/);
  });

  test('Content-Security-Policy header present', async () => {
    const r = await get('/');
    expect(r.headers['content-security-policy']).toBeTruthy();
  });

  test('CORS access-control-allow-origin header present', async () => {
    const r = await get('/');
    expect(r.headers['access-control-allow-origin']).toBeTruthy();
  });
});

// TC-NF002-02 — Undefined paths not exposed
describe('Route Exposure (TC-NF002-02)', () => {
  test('Unknown route /admin returns 404 (not 200)', async () => {
    const r = await get('/admin');
    expect(r.status).toBe(404);
  });

  test('Unknown route /metrics returns 404', async () => {
    const r = await get('/metrics');
    expect(r.status).toBe(404);
  });
});

// TC-NF003-01 — RTM traceability (artifact check)
describe('Traceability (TC-NF003-01)', () => {
  const fs = require('fs');
  const base = '/Users/sanjoy.ghoshapexon.com/Downloads/ScotiaPOC';

  test('requirements/STORIES.json exists and has entries', () => {
    const stories = JSON.parse(fs.readFileSync(`${base}/requirements/STORIES.json`, 'utf8'));
    expect(stories.length).toBeGreaterThan(0);
  });

  test('requirement-traceability-matrix.csv exists and has data rows', () => {
    const rtm = fs.readFileSync(`${base}/requirements/requirement-traceability-matrix.csv`, 'utf8');
    const rows = rtm.trim().split('\n').slice(1).filter(r => r.trim());
    expect(rows.length).toBeGreaterThan(0);
  });

  test('test-cases/generated-test-cases.md contains TC- entries', () => {
    const tc = fs.readFileSync(`${base}/test-cases/generated-test-cases.md`, 'utf8');
    const matches = tc.match(/### TC-[A-Z0-9-]+/g) || [];
    expect(matches.length).toBeGreaterThanOrEqual(10);
  });
});
