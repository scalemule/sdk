import { afterEach, describe, expect, it, vi } from 'vitest';
import { engagementFailure, isEngagementReference, ScaleMule } from './index';

const stamp = (n: number) => ({ award_id: `0199aa00-0000-7000-8000-${String(n).padStart(12, '0')}` });

function setup(answer: (url: string, init: RequestInit) => { status?: number; body: unknown }) {
  const calls: { url: URL; init: RequestInit }[] = [];
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    calls.push({ url: new URL(url), init });
    const { status = 200, body } = answer(url, init);
    return Response.json(body, { status });
  });
  const sm = new ScaleMule({
    apiKey: 'sm_pb_test',
    baseUrl: 'https://api.example.test',
    autoAnonymousId: false
  } as never);
  return { sm, calls };
}
const ok = (data: unknown) => ({ body: { success: true, data } });

afterEach(() => vi.unstubAllGlobals());

describe('engagement', () => {
  it('reads what is open to everyone', async () => {
    const { sm, calls } = setup((url) =>
      ok(url.endsWith('/switches') ? { switches: { picks: true } } : { picks: null })
    );
    expect((await sm.engagement.switches()).data).toEqual({ picks: true });
    expect(await sm.engagement.picks()).toEqual({ data: null, error: null });
    expect(calls.map((call) => call.url.pathname)).toEqual(['/v1/engagement/switches', '/v1/engagement/picks/current']);
  });

  it('asks about each pet once and at most ten', async () => {
    const { sm, calls } = setup(() => ok({ stamps: [] }));
    await sm.engagement.summary();
    await sm.engagement.summary(['a', 'a', ...Array.from({ length: 20 }, (_, i) => `pet-${i}`)]);
    expect(calls[0].url.search).toBe('');
    const asked = calls[1].url.searchParams.get('entities')?.split(',') ?? [];
    expect(asked).toHaveLength(10);
    expect(asked.slice(0, 2)).toEqual(['a', 'pet-0']);
    await expect(sm.engagement.summary(['../me'])).rejects.toThrow();
  });

  it('sends a reference once encoded, in any script, and refuses what the service would', async () => {
    const { sm, calls } = setup((_, init) =>
      ok({ kind: 'place', ref_id: 'парк-🐾', saved: init.method === 'PUT', new_stamps: [] })
    );
    expect((await sm.engagement.save('place', 'парк-🐾')).data?.saved).toBe(true);
    expect((await sm.engagement.remove('place', 'парк-🐾')).data?.saved).toBe(false);
    expect(calls.map((call) => [call.init.method, decodeURIComponent(call.url.pathname)])).toEqual([
      ['PUT', '/v1/engagement/me/collection/place/парк-🐾'],
      ['DELETE', '/v1/engagement/me/collection/place/парк-🐾']
    ]);
    expect(calls[0].url.pathname).not.toContain('%25');
    for (const [kind, ref] of [
      ['place', 'a b'],
      ['place', '../x'],
      ['place', '..'],
      ['Place', 'x'],
      ['place', ''],
      ['place', 'я'.repeat(129)]
    ]) {
      expect((await sm.engagement.save(kind, ref)).error?.code).toBe('engagement_invalid_reference');
    }
    expect(calls).toHaveLength(2);
    expect(isEngagementReference('🐾'.repeat(128))).toBe(true);
    expect(isEngagementReference('🐾'.repeat(129))).toBe(false);
    expect(isEngagementReference('a\ud800')).toBe(false);
    expect(isEngagementReference('\udc00a')).toBe(false);
  });

  it('marks stamps in groups, once each, and stops at the first refusal', async () => {
    const { sm, calls } = setup(() => ok({ marked: 1 }));
    const many = Array.from({ length: 120 }, (_, i) => stamp(i));
    expect((await sm.engagement.markSeen([...many, many[0], { award_id: null }])).data).toEqual({ marked: 3 });
    expect(calls.map((call) => JSON.parse(String(call.init.body)).award_ids.length)).toEqual([50, 50, 20]);
    const refused = setup(() => ({
      status: 401,
      body: { success: false, error: { code: 'UNAUTHORIZED', message: 'Sign in.' } }
    }));
    expect((await refused.sm.engagement.markSeen(many)).error?.status).toBe(401);
  });

  it('says what a failure means', () => {
    const error = (status: number, code = '') => ({ status, code, message: 'Because.' });
    expect(engagementFailure(error(404, 'feature_off'))).toEqual({ reason: 'off' });
    expect(engagementFailure(error(404, 'NOT_FOUND'))).toEqual({ reason: 'gone' });
    expect(engagementFailure(error(409, 'COLLECTION_FULL'))).toEqual({
      reason: 'collection_full',
      message: 'Because.'
    });
    expect(engagementFailure(error(409, 'answer_in_order'))).toEqual({ reason: 'answer_in_order' });
    expect(engagementFailure(error(410, 'ACCOUNT_DELETED'))).toEqual({ reason: 'account_deleted' });
    expect(engagementFailure(error(401))).toEqual({ reason: 'not_signed_in' });
    for (const status of [0, 429, 503]) expect(engagementFailure(error(status)).reason).toBe('try_again');
    expect(engagementFailure(error(400)).reason).toBe('other');
  });
});
