/**
 * Engagement Service Module
 *
 * What a person (or a pet they manage) has done and earned in an application: stamps, a weekly
 * streak, the week's picks, short quizzes and a private collection of saved things. Every part is
 * switched on per application; a part that is off answers `FEATURE_OFF` and should not be shown.
 * The same calls as the iOS SDK's `ScaleMuleEngagement`.
 *
 * Nothing sent from here is taken as proof of an activity: a quiz is finished by answering it, a
 * thing is saved by saving it, and everything else is reported by the service where it happened.
 *
 * Routes (signed in unless noted):
 *   GET    /switches                         → what is on (no account needed)
 *   GET    /picks/daily                     → the public app pick and save availability
 *   GET    /picks/current                    → the week's picks (no account needed)
 *   GET    /me?entities=                     → everything a home screen needs
 *   GET    /me/stamps, /me/streak
 *   GET    /entities/{id}/stamps             → a pet the caller owns or manages
 *   POST   /stamps/seen
 *   GET    /quizzes/{id}                     POST /quizzes/{id}/answers
 *   GET    /me/collection?kind=              PUT, DELETE /me/collection/{kind}/{ref_id}
 */

import type { DailyAppPick } from '../engagement/pick';
export type { DailyAppPick } from '../engagement/pick';
import { ServiceModule } from '../service';
import type { ApiError, ApiResponse, RequestOptions } from '../types';
import { pathSegment } from '../utils/path';

/** Pets one summary may ask about, and stamps one `markSeen` may name. */
export const ENGAGEMENT_MAX_ENTITIES = 10;
export const ENGAGEMENT_MAX_SEEN = 50;

export interface EngagementSwitches {
  awards: boolean;
  streaks: boolean;
  picks: boolean;
  quizzes: boolean;
  collections: boolean;
  sharing: boolean;
  reminders: boolean;
}

export interface EngagementStep {
  activity_key: string;
  title: string;
  done: boolean;
}

/** A stamp on a shelf: earned, or open with how far along it is. */
export interface EngagementStamp {
  key: string;
  subject_kind: 'user' | 'entity';
  subject_id: string;
  title: string;
  /** What it says once earned. */
  description: string;
  /** How to earn it. */
  hint: string;
  icon: string;
  category: string;
  earned: boolean;
  earned_at: string | null;
  /** On an earned stamp: what `markSeen` takes. */
  award_id: string | null;
  /** Earned, and not shown to this person yet. */
  is_new: boolean;
  have: number;
  need: number;
  /** For a stamp earned by doing some of several things. */
  steps: EngagementStep[];
}

export type EngagementWeekState = 'done' | 'protected' | 'missed' | 'open' | 'before';

export interface EngagementStreak {
  rule_key: string;
  title: string;
  current: number;
  longest: number;
  this_week_done: boolean;
  /** Monday, `YYYY-MM-DD`, in the application's time zone. */
  week_start: string;
  protected_left: number;
  protected_per_month: number;
  /** Oldest first; this week last. */
  weeks: { week_start: string; state: EngagementWeekState }[];
  /** Any one of these in a week keeps it. */
  keeps: { activity_key: string; title: string }[];
}

export interface EngagementPick {
  id: string;
  slot: 'discover' | 'learn' | 'play';
  /** What it opens: `place`, `event`, `quiz`, `contest`, `poll`. */
  kind: string;
  /** The id of that thing where it lives. */
  ref_id: string;
  title: string;
  body: string;
  minutes: number;
  action_label: string;
  /** Only the service says so: a thing saved in an earlier week is saved and not done. */
  done: boolean;
}

export interface EngagementPicks {
  week_start: string;
  week_end: string;
  picks: EngagementPick[];
  done_count: number;
}

export interface EngagementSummary {
  switches: EngagementSwitches;
  streak: EngagementStreak | null;
  stamps: EngagementStamp[];
  /** Earned and not shown yet: the person's, and those of the pets asked about. */
  new_stamps: EngagementStamp[];
  picks: EngagementPicks | null;
  saved_count: number;
}

export interface EngagementQuestion {
  position: number;
  prompt: string;
  choices: string[];
  /** Present once the caller has answered it. */
  chosen: number | null;
  correct_index: number | null;
  explanation: string | null;
}

export interface EngagementQuiz {
  id: string;
  slug: string;
  title: string;
  intro: string;
  question_count: number;
  questions: EngagementQuestion[];
  answered: number;
  correct_count: number;
  completed: boolean;
}

export interface EngagementAnswer {
  position: number;
  chosen: number;
  correct: boolean;
  correct_index: number;
  explanation: string;
  answered: number;
  correct_count: number;
  question_count: number;
  completed: boolean;
  new_stamps: EngagementStamp[];
}

export interface EngagementSavedItem {
  kind: string;
  ref_id: string;
  saved_at: string;
}

export interface EngagementCollection {
  items: EngagementSavedItem[];
  counts: Record<string, number>;
}

export interface EngagementSaveResult {
  kind: string;
  ref_id: string;
  saved: boolean;
  new_stamps: EngagementStamp[];
}

export type EngagementFailure =
  | { reason: 'not_signed_in' }
  /** The part is not switched on: hide it. */
  | { reason: 'off' }
  | { reason: 'gone' }
  | { reason: 'collection_full'; message: string }
  | { reason: 'answer_in_order' }
  | { reason: 'account_deleted' }
  /** Nothing is wrong with the request: ask again in a moment. */
  | { reason: 'try_again'; message: string }
  | { reason: 'other'; message: string };

/** What a failed call means for the page that made it. */
export function engagementFailure(error: Pick<ApiError, 'code' | 'message' | 'status'>): EngagementFailure {
  const code = String(error.code ?? '').toUpperCase();
  if (code === 'FEATURE_OFF') return { reason: 'off' };
  if (code === 'COLLECTION_FULL') return { reason: 'collection_full', message: error.message };
  if (code === 'ANSWER_IN_ORDER') return { reason: 'answer_in_order' };
  if (code === 'ACCOUNT_DELETED' || error.status === 410) return { reason: 'account_deleted' };
  if (error.status === 401) return { reason: 'not_signed_in' };
  if (error.status === 404) return { reason: 'gone' };
  if (!error.status || error.status === 429 || error.status >= 500)
    return { reason: 'try_again', message: error.message };
  return { reason: 'other', message: error.message };
}

const KIND = /^[a-z0-9._-]{1,32}$/;

/**
 * Whether a reference can be saved or named by a pick: 1 to 128 characters in any script, no
 * spaces or control characters and none of `/ \ ? # %`. The service holds to the same rule.
 */
export function isEngagementReference(value: string): boolean {
  if (!value || value === '.' || value === '..' || [...value].length > 128) return false;
  // Half of a surrogate pair cannot be sent in a path.
  if (/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/.test(value)) return false;
  // eslint-disable-next-line no-control-regex
  return !/[\s\u0000-\u001f\u007f-\u009f/\\?#%]/u.test(value);
}

export class EngagementService extends ServiceModule {
  protected basePath = '/v1/engagement';

  /** What is switched on. Needs no account. */
  async switches(options?: RequestOptions): Promise<ApiResponse<EngagementSwitches>> {
    return unwrap(await this._get<{ switches: EngagementSwitches }>('/switches', options), 'switches');
  }

  /** A listing reference, never a client-supplied redirect. */
  async dailyPick(locale = 'und', options?: RequestOptions): Promise<ApiResponse<DailyAppPick>> {
    return this._get<DailyAppPick>(this.withQuery('/picks/daily', { locale }), options);
  }

  /** The week's picks. Needs no account; signed in, the finished ones are marked. */
  async picks(options?: RequestOptions): Promise<ApiResponse<EngagementPicks | null>> {
    return unwrap(await this._get<{ picks: EngagementPicks | null }>('/picks/current', options), 'picks');
  }

  /** Streak, stamps, picks and what is new, in one read. `entityIds`: pets the person manages. */
  async summary(entityIds: string[] = [], options?: RequestOptions): Promise<ApiResponse<EngagementSummary>> {
    // Checked like a path segment; the query encodes each one once.
    const entities = [...new Set(entityIds)].slice(0, ENGAGEMENT_MAX_ENTITIES);
    entities.forEach((id) => pathSegment(id, 'entityId'));
    return this._get<EngagementSummary>(
      this.withQuery('/me', { entities: entities.length ? entities.join(',') : undefined }),
      options
    );
  }

  async stamps(options?: RequestOptions): Promise<ApiResponse<EngagementStamp[]>> {
    return unwrap(await this._get<{ stamps: EngagementStamp[] }>('/me/stamps', options), 'stamps');
  }

  async entityStamps(entityId: string, options?: RequestOptions): Promise<ApiResponse<EngagementStamp[]>> {
    return unwrap(
      await this._get<{ stamps: EngagementStamp[] }>(`/entities/${pathSegment(entityId, 'entityId')}/stamps`, options),
      'stamps'
    );
  }

  async streak(options?: RequestOptions): Promise<ApiResponse<EngagementStreak | null>> {
    return unwrap(await this._get<{ streak: EngagementStreak | null }>('/me/streak', options), 'streak');
  }

  /** These stamps were shown: they are not new again, on any device. */
  async markSeen(
    stamps: Pick<EngagementStamp, 'award_id'>[],
    options?: RequestOptions
  ): Promise<ApiResponse<{ marked: number }>> {
    const ids = [...new Set(stamps.map((stamp) => stamp.award_id).filter((id): id is string => Boolean(id)))];
    let marked = 0;
    for (let i = 0; i < ids.length; i += ENGAGEMENT_MAX_SEEN) {
      const answer = await this.post<{ marked: number }>(
        '/stamps/seen',
        { award_ids: ids.slice(i, i + ENGAGEMENT_MAX_SEEN) },
        options
      );
      if (answer.error) return answer;
      marked += answer.data?.marked ?? 0;
    }
    return { data: { marked }, error: null };
  }

  async quiz(id: string, options?: RequestOptions): Promise<ApiResponse<EngagementQuiz>> {
    return this._get<EngagementQuiz>(`/quizzes/${pathSegment(id, 'quizId')}`, options);
  }

  /**
   * Answer the next question (`position` from 1, `choice` from 0). Answering one again returns
   * what was stored for it: an answer cannot be changed.
   */
  async answer(
    quizId: string,
    position: number,
    choice: number,
    options?: RequestOptions
  ): Promise<ApiResponse<EngagementAnswer>> {
    return this.post<EngagementAnswer>(
      `/quizzes/${pathSegment(quizId, 'quizId')}/answers`,
      { position, choice },
      options
    );
  }

  /** What the person saved, newest first. Only they can read it. */
  async collection(kind?: string, options?: RequestOptions): Promise<ApiResponse<EngagementCollection>> {
    return this._get<EngagementCollection>(this.withQuery('/me/collection', { kind }), options);
  }

  async save(kind: string, refId: string, options?: RequestOptions): Promise<ApiResponse<EngagementSaveResult>> {
    const refused = this.refuse(kind, refId);
    return (
      refused ??
      this.put<EngagementSaveResult>(
        `/me/collection/${pathSegment(kind, 'kind')}/${pathSegment(refId, 'refId')}`,
        {},
        options
      )
    );
  }

  /** Take it out. What saving it counted for is taken back too. */
  async remove(kind: string, refId: string, options?: RequestOptions): Promise<ApiResponse<EngagementSaveResult>> {
    const refused = this.refuse(kind, refId);
    return (
      refused ??
      this.del<EngagementSaveResult>(
        `/me/collection/${pathSegment(kind, 'kind')}/${pathSegment(refId, 'refId')}`,
        options
      )
    );
  }

  private refuse(kind: string, refId: string): ApiResponse<never> | undefined {
    if (KIND.test(kind) && kind !== '.' && kind !== '..' && isEngagementReference(refId)) return undefined;
    return {
      data: null,
      error: { code: 'engagement_invalid_reference', message: 'This cannot be saved.', status: 400 }
    };
  }
}

function unwrap<K extends string, T>(answer: ApiResponse<Record<K, T>>, key: K): ApiResponse<T> {
  if (answer.error) return { data: null, error: answer.error };
  return { data: (answer.data?.[key] ?? null) as T, error: null };
}
