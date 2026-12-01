import { describe, it, expect, vi } from 'vitest';
import {
  LeaderboardService,
  leaderboardFailure,
  leaderboardPeriodKey,
  LEADERBOARD_NOT_SIGNED_IN
} from './services/leaderboard';
import type { ScaleMuleClient } from './client';

function fakeClient(session: string | null, answer: unknown = { ok: true }) {
  const calls: { method: string; path: string; body?: unknown }[] = [];
  const record = (method: string) =>
    vi.fn(async (path: string, bodyOrOptions?: unknown) => {
      calls.push({ method, path, body: method === 'GET' || method === 'DELETE' ? undefined : bodyOrOptions });
      return { data: answer, error: null };
    });
  const client = {
    get: record('GET'),
    post: record('POST'),
    put: record('PUT'),
    patch: record('PATCH'),
    del: record('DELETE'),
    delete: record('DELETE'),
    getSessionToken: () => session
  } as unknown as ScaleMuleClient;
  return { client, calls };
}

describe('LeaderboardService', () => {
  it('reads a board by name and its period pages on the service routes', async () => {
    const { client, calls } = fakeClient(null);
    const boards = new LeaderboardService(client);
    await boards.board(' daily-slider ');
    await boards.rankings('b1', { period: '2026-11-30', limit: 500, team: ' Walnut Creek ' });
    await boards.teamStandings('b1', { period: '2026-11-30', limit: 50 });
    expect(calls.map((c) => c.path)).toEqual([
      '/v1/leaderboard/by-name/daily-slider',
      '/v1/leaderboard/b1/rankings?limit=100&page=1&period=2026-11-30&team=Walnut%20Creek',
      '/v1/leaderboard/b1/teams?period=2026-11-30&limit=50'
    ]);
  });

  it('unwraps records', async () => {
    const { client } = fakeClient(null, { records: [{ rank: 1, user_id: 'u', score: 9, display_name: 'Ana', team: null }] });
    const result = await new LeaderboardService(client).records('b1');
    expect(result.data?.[0].display_name).toBe('Ana');
  });

  it('refuses own-player calls with no session before sending anything', async () => {
    const { client, calls } = fakeClient(null);
    const boards = new LeaderboardService(client);
    for (const result of [
      await boards.myStanding('b1'),
      await boards.submitScore('b1', { score: 3 }),
      await boards.player(),
      await boards.savePlayer({ display_name: 'Ana' })
    ]) {
      expect(result.error?.code).toBe(LEADERBOARD_NOT_SIGNED_IN);
    }
    expect(calls).toEqual([]);
  });

  it('sends the signed-in player’s own score, place and name', async () => {
    const { client, calls } = fakeClient('session');
    const boards = new LeaderboardService(client);
    await boards.submitScore('b1', { score: 41_250, period: '2026-11-30', metadata: { moves: 24 } });
    await boards.myStanding('b1', { period: '2026-11-30', around: 9 });
    await boards.savePlayer({ display_name: '  Иван 🧩 ', team: '  ' });
    expect(calls).toEqual([
      { method: 'POST', path: '/v1/leaderboard/b1/scores', body: { score: 41_250, period: '2026-11-30', metadata: { moves: 24 } } },
      { method: 'GET', path: '/v1/leaderboard/b1/me?around=5&period=2026-11-30', body: undefined },
      { method: 'PUT', path: '/v1/leaderboard/players/me', body: { display_name: 'Иван 🧩', team: null } }
    ]);
  });

  it('refuses a board id that is not one path segment', async () => {
    const { client } = fakeClient('session');
    await expect(new LeaderboardService(client).rankings('../auth')).rejects.toThrow();
  });
});

describe('leaderboardFailure', () => {
  it('says what kind of refusal it was', () => {
    expect(leaderboardFailure({ code: 'leaderboard_not_signed_in', message: '', status: 401 })).toEqual({ kind: 'not_signed_in' });
    expect(
      leaderboardFailure({
        code: 'TEAM_CHANGE_TOO_SOON',
        message: 'You can change team once every 7 days. Days left to wait: 3.',
        status: 409
      })
    ).toEqual({ kind: 'team_change_too_soon', daysLeft: 3, message: 'You can change team once every 7 days. Days left to wait: 3.' });
    expect(leaderboardFailure({ code: 'validation_error', message: 'Too short.', status: 400, field: 'display_name' })).toEqual({
      kind: 'invalid',
      field: 'display_name',
      message: 'Too short.'
    });
    expect(leaderboardFailure({ code: 'not_found', message: '', status: 404 })).toEqual({ kind: 'not_found' });
    expect(leaderboardFailure({ code: 'network', message: '', status: 0 })).toEqual({ kind: 'other' });
  });
});

describe('leaderboardPeriodKey', () => {
  it('writes the service’s keys for the day where the person is', () => {
    // 06:24 UTC on Dec 1 is still Nov 30 in California.
    const at = new Date('2026-12-01T06:24:00Z');
    expect(leaderboardPeriodKey('daily', at, 'America/Los_Angeles')).toBe('2026-11-30');
    expect(leaderboardPeriodKey('daily', at, 'UTC')).toBe('2026-12-01');
    expect(leaderboardPeriodKey('monthly', at, 'America/Los_Angeles')).toBe('2026-11');
    expect(leaderboardPeriodKey('weekly', new Date('2027-01-01T12:00:00Z'), 'UTC')).toBe('2026-W53');
    expect(leaderboardPeriodKey('none', at)).toBe('');
  });
});
