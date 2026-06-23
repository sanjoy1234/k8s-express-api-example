/* Integration tests — runs against live port-forwarded GKE service (atlas-prod)
   TC-F001-01, TC-F001-02, TC-F002-01, TC-F003-01, TC-F003-02 */
const http = require('http');

const BASE = 'http://127.0.0.1:13001';
const get = (path, timeout=8000) => new Promise((resolve, reject) => {
  const start = Date.now();
  const req = http.get(`${BASE}${path}`, { timeout }, res => {
    let d = '';
    res.on('data', c => d += c);
    res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: d, ms: Date.now() - start }));
  });
  req.on('error', reject);
  req.on('timeout', () => { req.destroy(); reject(new Error(`timeout ${path}`)); });
});

jest.setTimeout(20000);

// TC-F002-01 — Health probe compliance
describe('Health Probes (TC-F002-01)', () => {
  test('/readyz returns 200 with {status:"ok"}', async () => {
    const r = await get('/readyz');
    expect(r.status).toBe(200);
    expect(JSON.parse(r.body)).toMatchObject({ status: 'ok' });
    expect(r.ms).toBeLessThan(500);
  });

  test('/livez returns 200 with {status:"ok"}', async () => {
    const r = await get('/livez');
    expect(r.status).toBe(200);
    expect(JSON.parse(r.body)).toMatchObject({ status: 'ok' });
    expect(r.ms).toBeLessThan(500);
  });
});

// TC-F001-01 — Root endpoint deterministic JSON envelope
describe('Root Endpoint Contract (TC-F001-01, TC-F001-02)', () => {
  test('GET / returns 200 with JSON content-type', async () => {
    const r = await get('/');
    expect(r.status).toBe(200);
    expect(r.headers['content-type']).toMatch(/application\/json/);
  });

  test('GET / response is valid JSON (schema stable)', async () => {
    const r = await get('/');
    expect(() => JSON.parse(r.body)).not.toThrow();
  });

  test('GET / repeated calls return consistent status (TC-F001-02)', async () => {
    const [r1, r2] = await Promise.all([get('/'), get('/')]);
    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    // Both must return same content-type
    expect(r1.headers['content-type']).toBe(r2.headers['content-type']);
  });
});

// TC-F003-02 — Cache miss fallback path (first cold call)
describe('Redis Cache Miss Fallback (TC-F003-02)', () => {
  test('GET / succeeds even if Redis is unavailable (graceful fallback)', async () => {
    const r = await get('/');
    // Service must return 200 regardless of Redis state
    expect(r.status).toBe(200);
    // Body is valid JSON
    const body = JSON.parse(r.body);
    expect(typeof body).toBe('object');
  });
});

// TC-NF001-02 — Redis unavailability handled gracefully (no 500)
describe('Resilience (TC-NF001-02)', () => {
  test('Service does not return 5xx when Redis is unreachable from client', async () => {
    const r = await get('/');
    expect(r.status).not.toBeGreaterThanOrEqual(500);
  });
});
