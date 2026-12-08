/**
 * GYM 360 — Automated Unit & Business-Logic Integration Tests
 * Run with Node.js: node tests/unit-tests.mjs
 */
import assert from 'node:assert/strict';

// Polyfill minimal browser storage for Node execution
const memStore = new Map();
globalThis.sessionStorage = {
  getItem: (k) => memStore.get(k) ?? null,
  setItem: (k, v) => memStore.set(k, String(v)),
  removeItem: (k) => memStore.delete(k)
};
globalThis.localStorage = globalThis.sessionStorage;
globalThis.window = {
  __GYM360_ENV__: {},
  dispatchEvent: () => {},
  addEventListener: () => {},
  removeEventListener: () => {}
};
globalThis.CustomEvent = class CustomEvent { constructor(type, init) { this.type = type; this.detail = init?.detail; } };

const { esc, toPaise, fromPaise, addMoney, calcGstBreakdown, generateQRSvg, generateBarcodeSvg } = await import('../assets/js/export-utils.js');
const { readSandbox, resetSandbox, setSandboxSession, clearSandboxSession } = await import('../assets/js/supabase-client.js');
const { checkInMember, placeProductOrder, bookServiceSlot, convertLeadToMember, filterTenantRows } = await import('../modules/api.js');
const { scheduleDate, weeklySchedule, submitWebsiteRequest } = await import('../modules/website.js');

let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    console.log(`PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`FAIL: ${name} -> ${err.message}`);
    failed++;
  }
}

await test('1. Decimal-safe financial math avoids IEEE-754 drift', () => {
  assert.equal(addMoney(0.1, 0.2), 0.3);
  assert.equal(toPaise(1499.99), 149999);
  assert.equal(fromPaise(149999), 1499.99);
  const gst = calcGstBreakdown(1000, 18);
  assert.equal(gst.taxable, 1000);
  assert.equal(gst.gst, 180);
  assert.equal(gst.cgst + gst.sgst, 180);
  assert.equal(gst.total, 1180);
});

await test('2. XSS escaping sanitizes dangerous HTML payloads', () => {
  const out = esc(`<script>alert("xss")</script>'`);
  assert.equal(out.includes('<script>'), false);
  assert.equal(out, '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;&#39;');
});

await test('3. Strict tenant isolation hides other gyms records', () => {
  resetSandbox();
  const db = readSandbox();
  const gym1Session = { role: 'gym_admin', gym_id: 'gym-1', branch_id: null };
  const visible = filterTenantRows(db.members, gym1Session, '');
  assert.equal(visible.some((m) => m.gym_id === 'gym-2'), false);
  assert.equal(visible.length, 3);
});

await test('4. Atomic product purchase decrements stock and blocks negative stock', async () => {
  resetSandbox();
  // Protein bar starts with 30 stock
  const res = await placeProductOrder({
    gymId: 'gym-1', branchId: 'br-1', customerName: 'Test Buyer',
    channel: 'pos', fulfillment: 'pickup', paymentMethod: 'upi',
    items: [{ product_id: 'pr-1', qty: 5 }]
  });
  assert.equal(res.order.items[0].qty, 5);
  assert.equal(readSandbox().products.find((p) => p.id === 'pr-1').stock, 25);

  await assert.rejects(
    () => placeProductOrder({
      gymId: 'gym-1', branchId: 'br-1', customerName: 'Oversell Buyer',
      channel: 'online', fulfillment: 'pickup', paymentMethod: 'upi',
      items: [{ product_id: 'pr-1', qty: 999 }]
    }),
    /Insufficient stock/
  );
  // Stock remains 25 after failed purchase
  assert.equal(readSandbox().products.find((p) => p.id === 'pr-1').stock, 25);
});

await test('5. Atomic service booking blocks duplicates and waitlists at capacity', async () => {
  resetSandbox();
  // Personal Training (srv-8) has capacity 1
  const b1 = await bookServiceSlot({
    gymId: 'gym-1', branchId: 'br-1', serviceId: 'srv-8',
    customerName: 'Alice', customerEmail: 'alice@example.com', date: '2026-12-10', slotTime: '09:00'
  });
  assert.equal(b1.booking.status, 'confirmed');

  // Same user duplicate blocked
  await assert.rejects(
    () => bookServiceSlot({
      gymId: 'gym-1', branchId: 'br-1', serviceId: 'srv-8',
      customerName: 'Alice', customerEmail: 'alice@example.com', date: '2026-12-10', slotTime: '09:00'
    }),
    /Duplicate booking/
  );

  // Different user when capacity=1 gets waitlisted (no overflow)
  const b2 = await bookServiceSlot({
    gymId: 'gym-1', branchId: 'br-1', serviceId: 'srv-8',
    customerName: 'Bob', customerEmail: 'bob@example.com', date: '2026-12-10', slotTime: '09:00'
  });
  assert.equal(b2.booking.status, 'waitlisted');
});

await test('6. Check-in enforces active membership and prevents duplicate active check-ins', async () => {
  resetSandbox();
  // GYM001 checked_out earlier, can check in now
  const r1 = await checkInMember({ gymId: 'gym-1', branchId: 'br-1', identifier: 'GYM001', method: 'qr' });
  assert.equal(r1.allowed, true);

  // Second immediate check-in blocked until check-out
  const r2 = await checkInMember({ gymId: 'gym-1', branchId: 'br-1', identifier: 'GYM001', method: 'qr' });
  assert.equal(r2.allowed, false);
  assert.match(r2.reason, /Duplicate check-in/);

  // GYM003 has expired membership -> denied
  const r3 = await checkInMember({ gymId: 'gym-1', branchId: 'br-2', identifier: 'GYM003', method: 'member_code' });
  assert.equal(r3.allowed, false);
  assert.match(r3.reason, /expired/i);
});

await test('7. CRM lead conversion creates member once and prevents duplicates', async () => {
  resetSandbox();
  const c1 = await convertLeadToMember('ld-1', 'gym-1');
  assert.equal(c1.reused, false);
  const c2 = await convertLeadToMember('ld-1', 'gym-1');
  assert.equal(c2.reused, true);
});

await test('8. QR Code and Barcode SVG generators produce valid SVG markup', () => {
  const qr = generateQRSvg('GYM360:GYM001', 100);
  const bc = generateBarcodeSvg('FD-BAR-01', 140, 40);
  assert.ok(qr.startsWith('<svg') && qr.includes('<rect'));
  assert.ok(bc.startsWith('<svg') && bc.includes('FD-BAR-01'));
});

await test('9. Schedule dates follow the selected day and India calendar at midnight/year boundaries', () => {
  assert.equal(scheduleDate('MON', new Date('2026-12-05T12:00:00Z')), '2026-12-07');
  assert.equal(scheduleDate('SAT', new Date('2026-12-05T12:00:00Z')), '2026-12-05');
  assert.equal(scheduleDate('SAT', new Date('2026-12-05T18:45:00Z')), '2026-12-12');
  assert.equal(scheduleDate('MON', new Date('2026-12-31T12:00:00Z')), '2027-01-04');
});

await test('10. Weekly booking survives reload, blocks duplicates, cancels storage, and keeps Saturday time', async () => {
  resetSandbox();
  await weeklySchedule('book', 'MON');
  await weeklySchedule('book', 'MON');
  assert.equal((await weeklySchedule()).length, 1);
  assert.equal(readSandbox().bookings.filter((b) => b.schedule_day === 'MON').length, 1);
  assert.equal((await weeklySchedule())[0].date, scheduleDate('MON'));
  await weeklySchedule('cancel', 'MON');
  assert.equal((await weeklySchedule()).length, 0);
  assert.equal(readSandbox().bookings.find((b) => b.schedule_day === 'MON').status, 'cancelled');
  await weeklySchedule('book', 'MON');
  assert.equal((await weeklySchedule()).length, 1);
  await weeklySchedule('book', 'SAT');
  assert.equal(readSandbox().bookings.find((b) => b.schedule_day === 'SAT').slot_time, '08:00');
  await assert.rejects(() => weeklySchedule('book', 'SUN'), /Monday to Saturday/);
});

await test('11. Registration saves member and lead once and rejects normalized duplicate email or phone', async () => {
  resetSandbox();
  const request = { kind: 'registration', name: 'Jahan', email: ' Jahan@Example.com ', phone: '98765 43210', goal: 'General Fitness', consent: true };
  await submitWebsiteRequest(request);
  const db = readSandbox();
  const member = db.members.find((m) => m.email === 'jahan@example.com');
  assert.equal(member.status, 'pending');
  assert.equal(member.phone, '9876543210');
  assert.equal(db.leads.filter((l) => l.email === member.email).length, 1);
  await assert.rejects(() => submitWebsiteRequest({ ...request, phone: '9999999999' }), /already registered/);
  await assert.rejects(() => submitWebsiteRequest({ ...request, email: 'another@example.com' }), /already registered/);
  assert.equal(readSandbox().members.length, db.members.length);
  assert.equal(readSandbox().leads.length, db.leads.length);
});

await test('12. Invalid registration/enquiry does not save data, valid enquiry saves its message', async () => {
  resetSandbox();
  const before = readSandbox();
  await assert.rejects(() => submitWebsiteRequest({ kind: 'registration', name: 'Test', email: 'test@example.com', phone: '9876543210', consent: false }), /consent/);
  await assert.rejects(() => submitWebsiteRequest({ kind: 'registration', name: ' ', email: 'bad-email', phone: '12', consent: true }), /phone/);
  await assert.rejects(() => submitWebsiteRequest({ kind: 'enquiry', message: '   ' }), /enquiry/);
  assert.deepEqual(readSandbox(), before);
  await submitWebsiteRequest({ kind: 'enquiry', message: 'What are your timings?' });
  assert.equal(readSandbox().leads[0].notes, 'What are your timings?');
  assert.equal(readSandbox().leads[0].full_name, 'Website Visitor');
});

await test('13. Another sandbox account cannot view or cancel the first account weekly booking', async () => {
  resetSandbox();
  setSandboxSession('member', { id: 'first-user' });
  await weeklySchedule('book', 'MON');
  setSandboxSession('member', { id: 'second-user' });
  assert.equal((await weeklySchedule()).length, 0);
  await weeklySchedule('cancel', 'MON');
  setSandboxSession('member', { id: 'first-user' });
  assert.equal((await weeklySchedule()).length, 1);
  clearSandboxSession();
});

console.log(`\nSummary: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
