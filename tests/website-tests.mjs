// Run: node tests/website-tests.mjs
// Exercise the real handlers with a simulated DOM and Supabase transport.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { esc } from '../assets/js/export-utils.js';

const websiteSource = await readFile(new URL('../modules/website.js', import.meta.url), 'utf8');
const landingSource = await readFile(new URL('../assets/js/landing.js', import.meta.url), 'utf8');
const removeImports = (source) => source.replace(/^import .*;\r?\n/gm, '');
const calls = [];
let response = { data: null, error: null }, user = { id: 'signed-in-user' };
const env = { PUBLIC_GYM_ID: '11111111-1111-4111-8111-111111111111', PUBLIC_BRANCH_ID: '22222222-2222-4222-8222-222222222222' };
const transport = {
  auth: { getUser: async () => ({ data: { user }, error: null }) },
  rpc: async (name, payload) => { calls.push({ name, payload }); return response; }
};
const context = vm.createContext({
  ENV: env, isSupabaseConfigured: () => true, getSupabase: async () => transport,
  mutateSandbox: () => assert.fail('Live requests must never write sandbox data')
});
vm.runInContext(removeImports(websiteSource).replace(/^export /gm, '') + '\nglobalThis.api = { submitWebsiteRequest, weeklySchedule, scheduleDate, WEEKLY_CLASSES };', context);
const api = context.api;

await api.submitWebsiteRequest({ kind: 'registration', name: 'Jahan', email: ' JAHAN@example.com ', phone: '98765 43210', consent: true });
assert.equal(calls.at(-1).name, 'submit_website_request');
assert.equal(calls.at(-1).payload.p_gym_id, env.PUBLIC_GYM_ID);
assert.equal(calls.at(-1).payload.p_branch_id, env.PUBLIC_BRANCH_ID);
assert.equal(calls.at(-1).payload.p_email, 'jahan@example.com');
assert.equal(calls.at(-1).payload.p_phone, '9876543210');
response = { error: { message: 'Database unavailable' } };
await assert.rejects(() => api.submitWebsiteRequest({ kind: 'enquiry', message: 'Gym timings?' }), /Database unavailable/);
response = { data: [], error: null };
await api.weeklySchedule('book', 'SAT');
assert.equal(calls.at(-1).name, 'website_weekly_schedule');
assert.equal(calls.at(-1).payload.p_action, 'book');
assert.equal(calls.at(-1).payload.p_date, api.scheduleDate('SAT'));
await api.weeklySchedule('cancel', 'SAT');
assert.equal(calls.at(-1).payload.p_action, 'cancel');
user = null;
const count = calls.length;
assert.equal((await api.weeklySchedule()).length, 0);
await assert.rejects(() => api.weeklySchedule('book', 'MON'), /log in/);
assert.equal(calls.length, count);
env.PUBLIC_GYM_ID = '';
await assert.rejects(() => api.submitWebsiteRequest({ kind: 'enquiry', message: 'Test' }), /not configured/);
console.log('PASS: live RPC routing, normalization, error handling, login and configuration guards');

const elements = new Map();
function element(id) {
  if (!elements.has(id)) elements.set(id, {
    value: '', checked: false, disabled: false, innerHTML: '', textContent: '', style: {}, dataset: {},
    classList: { add() {}, remove() {}, toggle() {} }, querySelectorAll: () => []
  });
  return elements.get(id);
}
let failRequest = true, requestCount = 0, releaseRequest;
const messages = [];
const pageContext = vm.createContext({
  document: { getElementById: element, querySelectorAll: () => [], addEventListener() {} },
  window: { addEventListener() {} }, MotionStudioController: class {},
  getLang: () => 'en', setLang() {}, toggleTheme() {}, showToast: (message, type) => messages.push({ message, type }),
  WEEKLY_CLASSES: api.WEEKLY_CLASSES, scheduleDate: api.scheduleDate, isSupabaseConfigured: () => true,
  esc,
  submitWebsiteRequest: async () => {
    requestCount++;
    if (failRequest) throw new Error('Save failed');
    await new Promise((resolve) => { releaseRequest = resolve; });
    return { mode: 'supabase' };
  },
  weeklySchedule: async () => { throw new Error('Booking failed'); }
});
vm.runInContext(removeImports(landingSource.slice(0, landingSource.indexOf('async function boot()'))) + '\ninitEvents();', pageContext);
element('regName').value = 'Jahan'; element('regEmail').value = 'jahan@example.com';
element('regPhone').value = '9876543210'; element('regConsent').checked = true;
for (const formId of ['regForm', 'enqForm']) {
  const button = { disabled: false };
  let resets = 0;
  const form = { querySelector: () => button, reset: () => { resets++; } };
  const event = { target: form, preventDefault() {} };
  failRequest = true;
  await element(formId).onsubmit(event);
  assert.equal(resets, 0);
  assert.equal(button.disabled, false);
  assert.equal(messages.at(-1).type, 'error');
  failRequest = false;
  const before = requestCount;
  const pending = element(formId).onsubmit(event);
  assert.equal(button.disabled, true);
  await element(formId).onsubmit(event);
  assert.equal(requestCount, before + 1);
  releaseRequest(); await pending;
  assert.equal(resets, 1);
  assert.equal(button.disabled, false);
  assert.equal(messages.at(-1).type, 'success');
}
const scheduleButton = { dataset: { day: 'MON', action: 'book' } };
element('scheduleList').querySelectorAll = () => [scheduleButton];
vm.runInContext('renderSchedule();', pageContext);
await scheduleButton.onclick();
assert.equal(messages.at(-1).type, 'error');
assert.ok(!element('scheduleList').innerHTML.includes('✓ Booked'));
assert.ok(element('scheduleList').innerHTML.includes('Rest day'));
console.log('PASS: forms retain input on failure, reset on success, block double submit; failed booking stays unbooked');
