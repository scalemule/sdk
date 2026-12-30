import { describe, it, expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import { appStoreLink, confirmedDays, rewardLevel, dailyRewards, dailyAppPick } from './server';
describe('daily engagement', () => {
  it('rejects invalid daily picks and keeps user input out of the query', async () => {
    const pick = { day: '2026-12-30', picks_enabled: true, listing_id: randomUUID(), can_save: true };
    const read = async (path: string) => {
      expect(path).toBe('engagement/picks/daily?locale=und');
      return pick;
    };
    expect(await dailyAppPick(read, 'en&other=true')).toEqual(pick);
    await expect(dailyAppPick(async () => ({ ...pick, day: '2026-02-29' }))).rejects.toThrow();
    expect((await dailyAppPick(async () => ({ ...pick, picks_enabled: false }))).listing_id).toBeNull();
  });
  it('strips extra wallet parameters and refuses incomplete replies', async () => {
    const user = randomUUID();
    const sent: unknown[] = [];
    const client = dailyRewards(async (path, command) => {
      sent.push([path, command]);
      return null;
    });
    const input = { action: 'wallet' as const, user, level: 3, price: 0 };
    await expect(client.submit(input)).rejects.toThrow('unavailable');
    expect(sent).toEqual([['engagement/daily-rewards', { action: 'wallet', user }]]);
  });
  it('counts only confirmed awards, independently of spending', () => {
    const id = randomUUID();
    expect(confirmedDays({ days: 3, pending: [[5, null, id]] })).toBe(2);
    expect(confirmedDays({ days: 3, pending: [[10, 'frame', id]] })).toBe(3);
    expect(confirmedDays({ days: 0, pending: [[10, null, id]] })).toBeNull();
    expect(confirmedDays({ days: 32, pending: Array(30).fill([5, null, id]) })).toBeNull();
    expect([0, 1, 2, 3, 6, 7, 70].map((d) => rewardLevel(d, [3, 7]).level)).toEqual([1, 1, 1, 2, 2, 3, 3]);
    expect(rewardLevel(3, [3, 7]).remaining).toBe(4);
    expect(() => rewardLevel(0, [7, 3])).toThrow();
  });
  it('rejects malformed proofs before transport', async () => {
    const client = dailyRewards(async () => {
      throw Error('unexpected transport');
    });
    await expect(
      client.submit({
        action: 'win',
        user: randomUUID(),
        proof: 'tap',
        occurred_at: new Date().toISOString(),
        guest: true
      })
    ).rejects.toThrow(TypeError);
  });
  it('keeps attribution opt-in and the store destination fixed', () => {
    const config = { provider: '128069768', campaign: 'offerwal-paw', consent: false };
    expect(appStoreLink('6839501145', config)).toBe('https://apps.apple.com/app/id6839501145');
    expect(new URL(appStoreLink('6839501145', { ...config, consent: true })).search).toBe(
      '?pt=128069768&ct=offerwal-paw&mt=8'
    );
    expect(() => appStoreLink('6839501145', { ...config, consent: true, campaign: 'sale&user=1' })).toThrow();
    expect(() => appStoreLink('123?x=1')).toThrow();
  });
});
