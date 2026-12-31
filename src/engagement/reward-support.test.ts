import { expect, test } from 'vitest';
import { rewardSupport } from './reward-support';

const event = '018f1111-1234-7962-8ab1-123456789012';
const reference = '018f1111-1234-7962-8ab1-123456789013';
const now = '2026-12-31T19:48:00Z';
const item = {
  event,
  kind: 'win',
  units: 10,
  revision: 1,
  occurred_at: now,
  status: 'pending',
  retry_at: now,
  reference,
  submitted_at: now,
  reviewed_at: null,
  appealed_at: null,
  closed_at: null,
  due_at: now
};
const page = { items: [item], more: false, reply_hours: 12 };
test('only member command inputs and public receipt fields cross the boundary', async () => {
  const run = rewardSupport(async (path, body) => {
    expect(path).toBe('engagement/me/reward-support');
    expect(body).toEqual({ action: 'report', event });
    return { ...page, member: 'not public', items: [{ ...item, proof: 'private', reviewed_by: reference }] };
  });
  const command = { action: 'report' as const, event, member: 'other', cost: 1 };
  expect(await run(command)).toEqual(page);
});
test('a report may not silently switch receipts or fabricate review state', async () => {
  for (const wrong of [
    { event: reference },
    { reference: null },
    { appealed_at: now },
    { status: 'issued' },
    { units: -1 },
    { due_at: null }
  ]) {
    const run = rewardSupport(async () => ({ ...page, items: [{ ...item, ...wrong }] }));
    await expect(run({ action: 'report', event })).rejects.toThrow();
  }
  const run = rewardSupport(async () => page);
  await expect(run({ action: 'appeal', event, reference })).rejects.toThrow();
  await expect(run({ action: 'recent', before: 'bad' })).rejects.toThrow();
});
test('an existing appeal remains visible after intake is paused', async () => {
  const result = {
    ...page,
    reply_hours: 0,
    items: [{ ...item, status: 'delivered', retry_at: null, reviewed_at: now, appealed_at: now }]
  };
  const run = rewardSupport(async () => result);
  expect(await run({ action: 'appeal', event, reference })).toEqual(result);
});
