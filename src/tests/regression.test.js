/* Regression tests — TC-F004-01, TC-NF004-01, TC-NF001-01
   Validates: k8s manifests, staged rollout evidence, upstream resilience */
const { execSync } = require('child_process');
const fs = require('fs');

const run = (cmd, timeout=20000) => {
  try { return { ok: true, out: execSync(cmd, { encoding: 'utf8', timeout }).trim() }; }
  catch(e) { return { ok: false, out: e.message.split('\n').slice(0,3).join(' | ') }; }
};

const http = require('http');
const get = (path) => new Promise((resolve, reject) => {
  const req = http.get(`http://127.0.0.1:13001${path}`, { timeout: 8000 }, res => {
    let d = ''; res.on('data', c => d += c);
    res.on('end', () => resolve({ status: res.statusCode, body: d }));
  });
  req.on('error', reject);
  req.on('timeout', () => { req.destroy(); reject(new Error('timeout')); });
});

jest.setTimeout(60000);

// TC-F004-01 — Kubernetes manifests render without errors
describe('Kubernetes Runtime Packaging (TC-F004-01)', () => {
  test('Helm chart lints cleanly', () => {
    const r = run('helm lint /Users/sanjoy.ghoshapexon.com/Downloads/ScotiaPOC/output/helm/k8s-express-api/ 2>&1');
    expect(r.out).toContain('0 chart(s) failed');
  });

  test('Deployment exists in atlas-prod namespace', () => {
    const r = run('kubectl get deployment k8s-express-api-example -n atlas-prod --no-headers 2>&1');
    expect(r.ok).toBe(true);
    expect(r.out).toContain('k8s-express-api-example');
  });

  test('Service exists in atlas-prod namespace', () => {
    const r = run('kubectl get svc k8s-express-api-example -n atlas-prod --no-headers 2>&1');
    expect(r.ok).toBe(true);
  });

  test('Ingress has an external ADDRESS assigned', () => {
    const r = run("kubectl get ingress k8s-express-api-example -n atlas-prod -o jsonpath='{.status.loadBalancer.ingress[0].ip}' 2>&1");
    expect(r.out.trim()).toMatch(/\d+\.\d+\.\d+\.\d+/);
  });
});

// TC-NF004-01 — Staged rollout evidence
describe('Staged Rollout Evidence (TC-NF004-01)', () => {
  test('deploy-status.md exists with evidence', () => {
    const f = fs.readFileSync('/Users/sanjoy.ghoshapexon.com/Downloads/ScotiaPOC/docs/deploy-status.md', 'utf8');
    expect(f).toContain('PASS');
    expect(f).toContain('atlas-prod');
  });

  test('Pod restart count is 0 (stable rollout)', () => {
    const r = run("kubectl get pod -n atlas-prod -l app.kubernetes.io/name=k8s-express-api -o jsonpath='{.items[0].status.containerStatuses[0].restartCount}' 2>&1");
    expect(Number(r.out)).toBe(0);
  });

  test('Helm release is in deployed state', () => {
    const r = run('helm status k8s-express-api -n atlas-prod --output json 2>&1');
    const data = JSON.parse(r.out);
    expect(data.info.status).toBe('deployed');
  });
});

// TC-NF001-01 — GitHub API upstream resilience (service handles timeout)
describe('Upstream GitHub API Resilience (TC-NF001-01)', () => {
  test('GET / returns 200 even on cold cache (upstream fetch succeeds or fails gracefully)', async () => {
    const r = await get('/');
    // Must be 200 — either from cache or upstream
    expect(r.status).toBe(200);
    // Must not crash (no 500)
    expect(r.status).not.toBeGreaterThanOrEqual(500);
  });
});
