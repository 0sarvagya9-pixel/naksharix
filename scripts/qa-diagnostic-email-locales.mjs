import assert from 'node:assert/strict';
import { readFileSync, existsSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

// Run the real route, saved-cookie selector, category copy, API receipt reader
// and Resend serializer. Only identity, persistence and outbound HTTP are
// intercepted. No accounts, messages or real provider records are created.
const require = createRequire(import.meta.url), ts = require('typescript'), cache = new Map();
const env = {
  EMAIL_PROVIDER: 'smtp', SMTP_HOST: 'smtp.resend.com', SMTP_USER: 'resend',
  SMTP_PASS: 'synthetic-private-not-sent', SMTP_FROM: 'NAKSHARIX <sender@example.invalid>',
  ADMIN_EMAIL: 'admin@example.invalid', EMAIL_QA_RECIPIENT: 'acceptance@example.invalid'
};
let admin = { id: 'synthetic-admin' }, quota = 0, locks = 0;
const calls = [], audit = [], results = [];
const record = async input => { audit.push(input.data); return input.data; };
const transaction = { $queryRaw: async () => { locks++; return []; }, adminActionLog: { count: async () => quota, create: record } };
const overrides = {
  'server-only': {}, '@/lib/env': { env },
  '@/lib/auth/roles': { getAdminApiUser: async () => admin },
  '@/lib/db': { prisma: { $transaction: async fn => fn(transaction), adminActionLog: { create: record } } },
  '@/lib/monitoring/logger': { logger: { warn() {}, error() {}, info() {} } }
};
function load(file) {
  file = path.resolve(file);
  if (cache.has(file)) return cache.get(file).exports;
  const mod = { exports: {} };
  cache.set(file, mod);
  const source = ts.transpileModule(readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true }
  }).outputText;
  const localRequire = name => {
    if (Object.hasOwn(overrides, name)) return overrides[name];
    if (name.startsWith('@/') || name.startsWith('.')) {
      const base = name.startsWith('@/') ? path.resolve(name.slice(2)) : path.resolve(path.dirname(file), name);
      const target = [base, base + '.ts', base + '/index.ts'].find(p => existsSync(p) && /\.(?:ts|mjs)$/.test(p));
      if (!target) throw Error('Unconfigured actual source ' + name);
      return load(target);
    }
    return require(name);
  };
  new Function('require', 'module', 'exports', source)(localRequire, mod, mod.exports);
  return mod.exports;
}
const originalFetch = globalThis.fetch, originalTimeout = globalThis.setTimeout;
globalThis.fetch = async (url, init) => {
  assert.equal(url, 'https://api.resend.com/emails');
  assert.equal(init.method, 'POST');
  calls.push({ payload: JSON.parse(init.body), headers: new Headers(init.headers) });
  return new Response(JSON.stringify({ id: 'synthetic-localized-receipt-' + calls.length }), {
    status: 200, headers: { 'content-type': 'application/json' }
  });
};
globalThis.setTimeout = (fn, ms, ...args) => originalTimeout(fn, ms === 650 ? 0 : ms, ...args);
const route = load('app/api/admin/email-test/route.ts');
const reader = load('lib/admin/operations-control-client.ts');
const expected = {
  en: {
    singleSubject: 'NAKSHARIX admin email delivery verification',
    singleBoundary: 'This message does not confirm a booking, payment or order.',
    suiteNoAction: 'No real OTP, order, Puja, appointment, report, payment or customer action occurred.',
    suiteBoundary: 'Provider acceptance is not proof of inbox delivery.',
    firstCategory: 'Account verification (no OTP issued)',
    reportCategory: 'Personalized report ready (no PDF generated)'
  },
  hi: {
    singleSubject: 'NAKSHARIX एडमिन ईमेल डिलीवरी जाँच',
    singleBoundary: 'यह संदेश किसी बुकिंग, भुगतान या ऑर्डर की पुष्टि नहीं करता।',
    suiteNoAction: 'कोई वास्तविक OTP जारी नहीं हुआ और कोई ऑर्डर, पूजा, अपॉइंटमेंट, रिपोर्ट, भुगतान या ग्राहक कार्रवाई नहीं हुई।',
    suiteBoundary: 'प्रदाता की स्वीकृति इनबॉक्स में संदेश पहुँचने का प्रमाण नहीं है।',
    firstCategory: 'खाता सत्यापन (OTP जारी नहीं)',
    reportCategory: 'व्यक्तिगत रिपोर्ट तैयार (PDF नहीं बनी)'
  },
  hinglish: {
    singleSubject: 'NAKSHARIX admin email delivery ki jaanch',
    singleBoundary: 'Yeh message kisi booking, payment ya order ki pushti nahi karta.',
    suiteNoAction: 'Koi real OTP issue nahi hua aur koi order, Puja, appointment, report, payment ya customer action nahi hua.',
    suiteBoundary: 'Provider acceptance inbox mein message pahunchne ka proof nahi hai.',
    firstCategory: 'Account verification (OTP issue nahi)',
    reportCategory: 'Personalized report ready (PDF nahi bani)'
  }
};
const request = (body, cookie) => new Request('https://naksharix.acceptance.test/api/admin/email-test', {
  method: 'POST', headers: { 'content-type': 'application/json', ...(cookie === undefined ? {} : { cookie }) },
  body: JSON.stringify(body)
});
function reset() { calls.length = 0; audit.length = 0; locks = 0; quota = 0; admin = { id: 'synthetic-admin' }; }
async function check(name, run) {
  try { reset(); await run(); results.push({ name, pass: true }); }
  catch (error) { results.push({ name, pass: false, error: error.message }); }
}
const suiteKeys = new Map();
try {
  for (const locale of ['en', 'hi', 'hinglish']) {
    const cookie = 'unrelated=1; naksharix-language=' + locale, c = expected[locale];
    await check(locale + ' actual single-message payload and truthful receipt', async () => {
      const response = await route.POST(request({ mode: 'single' }, cookie));
      const data = (await response.json()).data;
      assert.equal(response.status, 200);
      assert.equal(locks, 1);
      assert.equal(calls.length, 1);
      assert.deepEqual(calls[0].payload.to, [env.ADMIN_EMAIL]);
      assert.equal(calls[0].payload.subject, c.singleSubject);
      assert.ok(calls[0].payload.text.includes(c.singleBoundary));
      for (const token of ['SPF', 'DKIM', 'DMARC']) assert.ok(calls[0].payload.text.includes(token));
      assert.ok(reader.emailTestResult(data, 'single'));
      assert.equal(audit.at(-1).metadata.language, locale);
      assert.equal(audit.at(-1).metadata.inboxVerified, false);
    });
    await check(locale + ' actual eleven-message suite retains category, recipient, idempotency and disclaimer contracts', async () => {
      const response = await route.POST(request({ mode: 'suite' }, cookie));
      const data = (await response.json()).data;
      assert.equal(response.status, 200);
      assert.equal(locks, 1);
      assert.equal(calls.length, 11);
      assert.ok(reader.emailTestResult(data, 'suite'));
      assert.equal(data.outcomes[0].category, 'Account verification (no OTP issued)');
      assert.equal(data.outcomes[8].category, 'Personalized report ready (no PDF generated)');
      assert.equal(calls[0].payload.subject, '[NAKSHARIX REAL EMAIL TEST 1/11] ' + c.firstCategory);
      assert.equal(calls[8].payload.subject, '[NAKSHARIX REAL EMAIL TEST 9/11] ' + c.reportCategory);
      for (const [i, call] of calls.entries()) {
        assert.deepEqual(call.payload.to, [env.EMAIL_QA_RECIPIENT]);
        assert.ok(call.payload.subject.startsWith(`[NAKSHARIX REAL EMAIL TEST ${i + 1}/11] `));
        assert.ok(call.payload.text.includes(c.suiteNoAction));
        assert.ok(call.payload.text.endsWith(c.suiteBoundary));
        assert.ok(call.payload.text.includes(call.payload.subject.split('] ')[1]));
        for (const token of ['SPF', 'DKIM', 'DMARC']) assert.ok(call.payload.text.includes(token));
        assert.equal(call.payload.html, undefined);
        assert.equal(call.payload.text.includes('\uFFFD'), false);
      }
      const keys = calls.map(call => call.headers.get('Idempotency-Key'));
      assert.equal(new Set(keys).size, 11);
      assert.ok(keys.every((key, i) => /^naksharix\/admin-acceptance\/\d{4}-\d{2}-\d{2}\/\d+$/.test(key) && key.endsWith('/' + (i + 1))));
      suiteKeys.set(locale, keys);
      const messageAudits = audit.filter(row => row.action === 'email.smoke.suite.message.outcome');
      assert.equal(messageAudits.length, 11);
      assert.ok(messageAudits.every(row => row.metadata.language === locale && row.metadata.inboxVerified === false));
      assert.equal(audit.at(-1).metadata.inboxVerified, false);
    });
    await check(locale + ' cookie cannot bypass suite quota or admin authorization', async () => {
      quota = 1;
      assert.equal((await route.POST(request({ mode: 'suite' }, cookie))).status, 429);
      assert.equal(calls.length, 0);
      admin = null;
      assert.equal((await route.POST(request({ mode: 'suite' }, cookie))).status, 404);
      assert.equal(calls.length, 0);
    });
  }
  await check('changing language does not create a new suite idempotency namespace', async () => {
    assert.deepEqual(suiteKeys.get('hi'), suiteKeys.get('en'));
    assert.deepEqual(suiteKeys.get('hinglish'), suiteKeys.get('en'));
  });
  for (const cookie of [undefined, 'naksharix-language=unknown', 'naksharix-language=HI', 'naksharix-language=%E0%A4%A', 'naksharix-language=%3Cscript%3Einjected%3C%2Fscript%3E']) {
    await check('unsupported or malformed preference safely falls back: ' + String(cookie), async () => {
      const response = await route.POST(request({ mode: 'single' }, cookie));
      assert.equal(response.status, 200);
      assert.equal(calls.length, 1);
      assert.equal(calls[0].payload.subject, expected.en.singleSubject);
      assert.equal(calls[0].payload.text.includes('injected'), false);
      assert.equal(audit.at(-1).metadata.language, 'en');
    });
  }
  await check('encoded saved preference follows the existing request-language convention', async () => {
    assert.equal((await route.POST(request({ mode: 'single' }, 'naksharix-language=%68%69'))).status, 200);
    assert.equal(calls[0].payload.subject, expected.hi.singleSubject);
    assert.equal(audit.at(-1).metadata.language, 'hi');
  });
  for (const extra of [{ locale: 'hi' }, { recipient: 'arbitrary@example.invalid' }, { subject: 'arbitrary subject' }, { text: 'arbitrary content' }]) {
    await check('strict request schema still refuses caller-controlled extra fields: ' + Object.keys(extra)[0], async () => {
      assert.equal((await route.POST(request({ mode: 'suite', ...extra }, 'naksharix-language=hi'))).status, 400);
      assert.equal(calls.length, 0);
      assert.equal(locks, 0);
    });
  }
} finally {
  globalThis.fetch = originalFetch;
  globalThis.setTimeout = originalTimeout;
}
const failed = results.filter(row => !row.pass);
const evidence = {
  cases: results.length, passed: results.length - failed.length, failed: failed.length,
  localizedCorePayloads: 36, locales: 3, externalRequests: 0, casesDetail: results,
  scope: 'Actual admin diagnostic route, saved-cookie locale selector, category copy, receipt reader and Resend serialization; intercepted identity/database/provider HTTP. No actual email, mailbox acceptance, commercial acceptance or independent native-language sign-off.'
};
if (process.env.DIAGNOSTIC_EMAIL_LOCALE_EVIDENCE) writeFileSync(process.env.DIAGNOSTIC_EMAIL_LOCALE_EVIDENCE, JSON.stringify(evidence, null, 2) + '\n');
for (const failure of failed) console.error('FAILED ' + JSON.stringify(failure));
console.log('DIAGNOSTIC_EMAIL_LOCALES_' + (failed.length ? 'FAIL' : 'PASS') + ' ' + JSON.stringify({ ...evidence, casesDetail: undefined }));
if (failed.length) process.exitCode = 1;
