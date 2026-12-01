/**
 * Leaderboard Service Module
 *
 * Boards, scores and the name a player is shown with (ScaleMule Leaderboard),
 * call for call the same as the iOS SDK's `ScaleMuleLeaderboard`.
 *
 * A board has periods (none, a day, a week or a month): a score belongs to one
 * period and nothing is reset when the next one starts. Each app sets its
 * boards' rules in ScaleMule: which score is kept (`keep`), the bounds a score
 * must be within, whether players may send their own score (`user_writes`),
 * and whether the board can be read with no one signed in (`public_read`).
 *
 * Reading a board, its rankings, team standings and records needs no sign-in
 * when the board allows it. `myStanding`, `submitScore`, `player` and
 * `savePlayer` are always the signed-in player's own; with no one signed in
 * they fail at once with `leaderboard_not_signed_in`, before anything is sent.
 *
 * Routes (gateway prefix `/v1/leaderboard`):
 *   POST   /                                 create a board (app team)
 *   GET    /by-name/{name}                   a board and its settings
 *   PATCH  /{boardId}                        change a board's settings (app team)
 *   GET    /{boardId}/rankings               one page of a period, best first
 *   GET    /{boardId}/me                     the signed-in player's place
 *   GET    /{boardId}/teams                  team standings of a period
 *   GET    /{boardId}/records                each player's best ever
 *   POST   /{boardId}/scores                 send a score
 *   PATCH  /{boardId}/scores/{userId}        change a kept score (app team)
 *   DELETE /{boardId}/scores/{userId}        remove a kept score (app team)
 *   GET    /{boardId}/users/{userId}/rank    a player's place
 *   GET    /{boardId}/users/{userId}/history a player's scores
 *   GET    /players/me                       the signed-in player's name and team
 *   PUT    /players/me                       save them
 */

import { ServiceModule } from '../service';
import type { ApiError, ApiResponse, RequestOptions } from '../types';
import { pathSegment } from '../utils/path';

// ============================================================================
// Types (the service's own field names)
// ============================================================================

export type LeaderboardScoreType = 'highest' | 'lowest';
export type LeaderboardPeriodKind = 'none' | 'daily' | 'weekly' | 'monthly';
export type LeaderboardKeepRule = 'last' | 'best' | 'first';

export interface Leaderboard {
  id: string;
  leaderboard_name: string;
  /** Whether a higher or a lower score ranks first. */
  score_type: LeaderboardScoreType;
  period: LeaderboardPeriodKind;
  keep: LeaderboardKeepRule;
  /** Whether a signed-in player may send their own score. */
  user_writes: boolean;
  min_score: number | null;
  max_score: number | null;
  /** Whether the board, its rankings, teams and records can be read with no one signed in. */
  public_read: boolean;
  /** A team's score is the average of its best `team_top_n` scores... */
  team_top_n: number;
  /** ...once at least `team_min_players` of its players have a score. */
  team_min_players: number;
  created_at?: string;
}

export interface LeaderboardEntry {
  rank: number;
  user_id: string;
  display_name: string | null;
  team: string | null;
  score: number;
  achieved_at?: string | null;
  /** The period the score belongs to (on records: the one it was set in). */
  period?: string | null;
  metadata?: Record<string, unknown> | null;
}

export interface LeaderboardRankings {
  period: string;
  rankings: LeaderboardEntry[];
}

export interface LeaderboardStanding {
  period: string;
  /** Null when the player has no score in this period. */
  entry: LeaderboardEntry | null;
  surrounding: LeaderboardEntry[];
}

export interface LeaderboardTeamEntry {
  rank: number;
  team: string;
  score: number;
  players_counted: number;
}

export interface LeaderboardTeamStandings {
  period: string;
  teams: LeaderboardTeamEntry[];
}

export interface LeaderboardScoreResult {
  user_id: string;
  period: string;
  /** The score the board keeps now. */
  score: number;
  /** False when the board kept an earlier (first or better) score; still a success. */
  accepted: boolean;
  rank?: number | null;
  metadata?: Record<string, unknown> | null;
}

export interface LeaderboardPlayer {
  display_name: string | null;
  team: string | null;
  /** When the player may move to another team; null when they may now. */
  can_change_team_at: string | null;
}

export interface UserRank {
  rank: number;
  score: number;
  [key: string]: unknown;
}

export interface CreateLeaderboardInput {
  name: string;
  score_type?: LeaderboardScoreType;
  period?: LeaderboardPeriodKind;
  keep?: LeaderboardKeepRule;
  user_writes?: boolean;
  min_score?: number;
  max_score?: number;
  public_read?: boolean;
  team_top_n?: number;
  team_min_players?: number;
}

export interface UpdateLeaderboardInput {
  keep?: LeaderboardKeepRule;
  user_writes?: boolean;
  /** null removes the bound. */
  min_score?: number | null;
  max_score?: number | null;
  public_read?: boolean;
  team_top_n?: number;
  team_min_players?: number;
}

/** `code` of the refusal made here when an own-player call has no one signed in. */
export const LEADERBOARD_NOT_SIGNED_IN = 'leaderboard_not_signed_in';
/** The server's code for a team change less than 7 days after the last. */
export const LEADERBOARD_TEAM_CHANGE_TOO_SOON = 'TEAM_CHANGE_TOO_SOON';

/** Name and team lengths the service accepts, in characters, once trimmed. */
export const LEADERBOARD_DISPLAY_NAME_LENGTH = { min: 2, max: 24 } as const;
export const LEADERBOARD_TEAM_LENGTH = { min: 2, max: 40 } as const;

/** Why a leaderboard call failed, read from its `ApiError` (as the iOS SDK's `LeaderboardError`). */
export type LeaderboardFailure =
  | { kind: 'not_signed_in' }
  | { kind: 'invalid'; field: string | null; message: string }
  | { kind: 'team_change_too_soon'; daysLeft: number | null; message: string }
  | { kind: 'not_found' }
  | { kind: 'not_allowed'; message: string }
  | { kind: 'other' };

/** The service's sentence ends with the days to wait, as the whole number after the last colon. */
function daysLeft(error: ApiError): number | null {
  const tail = (error.message ?? '').split(':').pop() ?? '';
  const match = /\d+/.exec(tail);
  return match ? Number(match[0]) : null;
}

export function leaderboardFailure(error: ApiError): LeaderboardFailure {
  const code = (error.code ?? '').toString();
  const upper = code.toUpperCase();
  const message = error.message || 'The board cannot be reached just now.';
  if (
    code === LEADERBOARD_NOT_SIGNED_IN ||
    error.status === 401 ||
    upper === 'UNAUTHORIZED' ||
    upper === 'SESSION_EXPIRED'
  ) {
    return { kind: 'not_signed_in' };
  }
  if (upper === LEADERBOARD_TEAM_CHANGE_TOO_SOON || error.status === 409) {
    return { kind: 'team_change_too_soon', daysLeft: daysLeft(error), message };
  }
  if (error.status === 400 || error.status === 422) return { kind: 'invalid', field: error.field ?? null, message };
  if (error.status === 404) return { kind: 'not_found' };
  if (error.status === 403) return { kind: 'not_allowed', message };
  return { kind: 'other' };
}

/**
 * The key of a period as the service writes it, for the calendar day (or week
 * or month) in `timeZone` (default: where the code runs). Daily "2026-11-30",
 * weekly ISO "2026-W49", monthly "2026-11"; all time has no key ("").
 */
export function leaderboardPeriodKey(kind: LeaderboardPeriodKind, date: Date = new Date(), timeZone?: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(date)
    .reduce<Record<string, string>>((all, part) => ({ ...all, [part.type]: part.value }), {});
  const year = Number(parts.year);
  const month = Number(parts.month);
  const day = Number(parts.day);
  const pad = (n: number) => String(n).padStart(2, '0');
  switch (kind) {
    case 'none':
      return '';
    case 'monthly':
      return `${year}-${pad(month)}`;
    case 'weekly': {
      const local = new Date(Date.UTC(year, month - 1, day));
      const weekday = local.getUTCDay() || 7;
      local.setUTCDate(local.getUTCDate() + 4 - weekday);
      const isoYear = local.getUTCFullYear();
      const week = Math.ceil(((local.getTime() - Date.UTC(isoYear, 0, 1)) / 86_400_000 + 1) / 7);
      return `${isoYear}-W${pad(week)}`;
    }
    default:
      return `${year}-${pad(month)}-${pad(day)}`;
  }
}

// ============================================================================
// Leaderboard Service
// ============================================================================

export class LeaderboardService extends ServiceModule {
  protected basePath = '/v1/leaderboard';

  // --- Boards ---------------------------------------------------------------

  /**
   * The board with this name, with its settings. A board that does not exist
   * and one that cannot be read without signing in both answer 404.
   */
  async board(name: string, options?: RequestOptions): Promise<ApiResponse<Leaderboard>> {
    return this._get<Leaderboard>(`/by-name/${pathSegment(name.trim(), 'name')}`, options);
  }

  /**
   * One page of a board's rankings, best first. `period` is the key of the
   * period to read (see `leaderboardPeriodKey`); without it the server reads
   * the current one by the UTC date. `team` keeps only that team's players.
   * `limit` is capped at 100.
   */
  async rankings(
    boardId: string,
    query?: { period?: string; team?: string; limit?: number; page?: number },
    options?: RequestOptions
  ): Promise<ApiResponse<LeaderboardRankings>> {
    return this._get<LeaderboardRankings>(
      this.withQuery(`/${pathSegment(boardId, 'boardId')}/rankings`, {
        limit: clamp(query?.limit ?? 10, 1, 100),
        page: Math.max(query?.page ?? 1, 1),
        period: filled(query?.period),
        team: filled(query?.team)
      }),
      options
    );
  }

  /**
   * The signed-in player's own place in a period, with up to `around` rows on
   * each side (5 at most). `entry` is null when they have no score in it.
   */
  async myStanding(
    boardId: string,
    query?: { period?: string; around?: number },
    options?: RequestOptions
  ): Promise<ApiResponse<LeaderboardStanding>> {
    const refusal = this.notSignedIn<LeaderboardStanding>();
    if (refusal) return refusal;
    return this._get<LeaderboardStanding>(
      this.withQuery(`/${pathSegment(boardId, 'boardId')}/me`, {
        around: clamp(query?.around ?? 2, 0, 5),
        period: filled(query?.period)
      }),
      options
    );
  }

  /** The board's team standings for a period, best first. */
  async teamStandings(
    boardId: string,
    query?: { period?: string; limit?: number },
    options?: RequestOptions
  ): Promise<ApiResponse<LeaderboardTeamStandings>> {
    return this._get<LeaderboardTeamStandings>(
      this.withQuery(`/${pathSegment(boardId, 'boardId')}/teams`, {
        period: filled(query?.period),
        limit: query?.limit === undefined ? undefined : clamp(query.limit, 1, 100)
      }),
      options
    );
  }

  /**
   * The best score each player has ever kept on the board, across all
   * periods, best first; each row says which period it was set in.
   */
  async records(
    boardId: string,
    query?: { limit?: number },
    options?: RequestOptions
  ): Promise<ApiResponse<LeaderboardEntry[]>> {
    const result = await this._get<{ records?: LeaderboardEntry[] }>(
      this.withQuery(`/${pathSegment(boardId, 'boardId')}/records`, { limit: clamp(query?.limit ?? 100, 1, 100) }),
      options
    );
    if (result.error) return { data: null, error: result.error };
    return { data: result.data?.records ?? [], error: null };
  }

  /** Create a board. The app's team only (a secret key or a member). */
  async create(input: CreateLeaderboardInput, options?: RequestOptions): Promise<ApiResponse<Leaderboard>> {
    return this.post<Leaderboard>('', input, options);
  }

  /** Change a board's settings. The app's team only. */
  async update(
    boardId: string,
    changes: UpdateLeaderboardInput,
    options?: RequestOptions
  ): Promise<ApiResponse<Leaderboard>> {
    return this.patch<Leaderboard>(`/${pathSegment(boardId, 'boardId')}`, changes, options);
  }

  // --- Scores ---------------------------------------------------------------

  /**
   * Send the signed-in player's score. On a daily board pass the day where
   * the person is as `period`; the server refuses a day that is not "today"
   * anywhere on Earth. A board that keeps the first or the best score answers
   * `accepted: false` with the kept score, and that is a success. Sending the
   * same score again is safe. The app's team may name `user_id`.
   */
  async submitScore(
    boardId: string,
    input: { score: number; period?: string; metadata?: Record<string, unknown>; user_id?: string },
    options?: RequestOptions
  ): Promise<ApiResponse<LeaderboardScoreResult>> {
    if (!input.user_id) {
      const refusal = this.notSignedIn<LeaderboardScoreResult>();
      if (refusal) return refusal;
    }
    const body: Record<string, unknown> = { score: input.score };
    const period = filled(input.period);
    if (period) body.period = period;
    if (input.metadata) body.metadata = input.metadata;
    if (input.user_id) body.user_id = input.user_id;
    return this.post<LeaderboardScoreResult>(`/${pathSegment(boardId, 'boardId')}/scores`, body, options);
  }

  /** Change a kept score. The app's team only. */
  async updateScore(
    boardId: string,
    userId: string,
    input: { score: number; period?: string },
    options?: RequestOptions
  ): Promise<ApiResponse<LeaderboardScoreResult>> {
    return this.patch<LeaderboardScoreResult>(
      `/${pathSegment(boardId, 'boardId')}/scores/${pathSegment(userId, 'userId')}`,
      input,
      options
    );
  }

  /** Remove a kept score. The app's team only. */
  async deleteScore(
    boardId: string,
    userId: string,
    options?: RequestOptions
  ): Promise<ApiResponse<{ deleted: boolean }>> {
    return this.del<{ deleted: boolean }>(
      `/${pathSegment(boardId, 'boardId')}/scores/${pathSegment(userId, 'userId')}`,
      options
    );
  }

  async getUserRank(boardId: string, userId: string, options?: RequestOptions): Promise<ApiResponse<UserRank>> {
    return this._get<UserRank>(
      `/${pathSegment(boardId, 'boardId')}/users/${pathSegment(userId, 'userId')}/rank`,
      options
    );
  }

  async getUserHistory(
    boardId: string,
    userId: string,
    options?: RequestOptions
  ): Promise<ApiResponse<LeaderboardEntry[]>> {
    return this._get<LeaderboardEntry[]>(
      `/${pathSegment(boardId, 'boardId')}/users/${pathSegment(userId, 'userId')}/history`,
      options
    );
  }

  // --- Player ---------------------------------------------------------------

  /** The name and team the signed-in player is shown with; both null until they choose. */
  async player(options?: RequestOptions): Promise<ApiResponse<LeaderboardPlayer>> {
    const refusal = this.notSignedIn<LeaderboardPlayer>();
    if (refusal) return refusal;
    return this._get<LeaderboardPlayer>('/players/me', options);
  }

  /**
   * Save the name and team the signed-in player is shown with on every board
   * of the app. `team` is what the player has after the call: pass their
   * current team to keep it, null or blank to take it off. Moving to another
   * team is allowed once in 7 days (`TEAM_CHANGE_TOO_SOON`, 409).
   */
  async savePlayer(
    input: { display_name: string; team?: string | null },
    options?: RequestOptions
  ): Promise<ApiResponse<LeaderboardPlayer>> {
    const refusal = this.notSignedIn<LeaderboardPlayer>();
    if (refusal) return refusal;
    const name = filled(input.display_name);
    if (!name) {
      return {
        data: null,
        error: {
          code: 'validation_error',
          message: 'Enter the name to show on boards.',
          status: 400,
          field: 'display_name'
        }
      };
    }
    return this.put<LeaderboardPlayer>(
      '/players/me',
      { display_name: name, team: filled(input.team ?? undefined) ?? null },
      options
    );
  }

  // --- Private --------------------------------------------------------------

  private notSignedIn<T>(): ApiResponse<T> | null {
    if (this.client.getSessionToken()) return null;
    return { data: null, error: { code: LEADERBOARD_NOT_SIGNED_IN, message: 'Sign in to do this.', status: 401 } };
  }
}

function filled(text: string | null | undefined): string | undefined {
  const trimmed = text?.trim();
  return trimmed ? trimmed : undefined;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(Math.trunc(value), min), max);
}
