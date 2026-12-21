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
 *   GET    /picks/current                    → the week's picks (no account needed)
 *   GET    /me?entities=                     → everything a home screen needs
 *   GET    /me/stamps, /me/streak
 *   GET    /entities/{id}/stamps             → a pet the caller owns or manages
 *   POST   /stamps/seen
 *   GET    /quizzes/{id}                     POST /quizzes/{id}/answers
 *   GET    /me/collection?kind=              PUT, DELETE /me/collection/{kind}/{ref_id}
 *   GET    /challenges, /areas               → no account needed; PUT /me/area
 *   GET    /public/shares/{token}            → what a shared link shows (no account needed)
 *   POST   /shares, /shares/{id}/approve     DELETE /shares/{id}; GET /me/shares, /entities/{id}/shares
 *   GET    /me/recap, /entities/{id}/recap   GET, PUT /me/reminder; POST /quizzes/{id}/again
 *   GET    /me/rewards                       GET, POST /me/rewards/{key}
 *   GET, POST /entities/{id}/friends         /friendships/{id}: DELETE, /approve, /compare
 */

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
  /** Absent on a service older than these parts: read it as off. */
  challenges?: boolean;
  recaps?: boolean;
  comparisons?: boolean;
  /** Perks a stamp opens. */
  rewards?: boolean;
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
  /** Open challenges, and those that ended in the last week. */
  challenges?: EngagementChallenge[];
  /** Pets asked about that are not this person's to manage, or could not be checked just now. */
  entities_skipped?: string[];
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
  /** `personality`: no right answers, and an outcome at the end. */
  kind?: 'quiz' | 'personality';
  outcome?: EngagementOutcome | null;
}

export interface EngagementOutcome {
  title: string;
  body: string;
  icon: string;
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
  outcome?: EngagementOutcome | null;
}

export interface EngagementChallenge {
  key: string;
  /** A goal of one's own, one total for everyone, or one total shown by town too. */
  kind: 'personal' | 'together' | 'towns';
  title: string;
  body: string;
  icon: string;
  activity_key: string;
  activity_title: string;
  starts_on: string;
  /** The last day that counts. */
  ends_on: string;
  days_left: number;
  ended: boolean;
  goal: number;
  mine: number;
  total: number | null;
  people: number | null;
  done: boolean;
  reached: boolean;
  /** Towns with enough people in it that nobody can be picked out, most first. */
  towns: { area_key: string; name: string; amount: number; people: number; mine: boolean }[];
}

export interface EngagementAreas {
  areas: { area_key: string; name: string }[];
  /** The town the person counts for. Nobody else is told. */
  mine: string | null;
}

export interface EngagementReminder {
  on: boolean;
  /** 1 Monday to 7 Sunday. */
  weekday: number;
  /** 0 to 23, in the application's time zone. */
  hour: number;
}

export interface EngagementRecap {
  year: number;
  subject_kind: 'user' | 'entity';
  so_far: boolean;
  activities: { activity_key: string; title: string; count: number }[];
  weeks_active: number;
  best_run: number;
  places: number;
  towns: number;
  stamps: { key: string; title: string; icon: string; earned_at: string }[];
}

/** Something shown by a link. A pet's waits until every owner agreed; the token is null until then. */
export interface EngagementShare {
  id: string;
  state: 'waiting' | 'on' | 'off';
  token: string | null;
  subject_kind: 'user' | 'entity';
  subject_id: string;
  item: 'stamp' | 'recap';
  item_ref: string;
  agreed: number;
  needed: number;
  agreed_by_me: boolean;
}

/**
 * What a shared link shows to anyone: never a name. A year is the card as it was when it was
 * shared (`as_of`); a correction after that shows only once the year is shared again.
 */
export type EngagementPublicShare = (
  | {
      item: 'stamp';
      subject_kind: 'user' | 'entity';
      card: { title: string; description: string; icon: string; earned_at: string | null };
    }
  | {
      item: 'recap';
      subject_kind: 'user' | 'entity';
      card: {
        year: number;
        weeks_active: number;
        best_run: number;
        places: number;
        towns: number;
        activities: { title: string; count: number }[];
        stamps: { title: string; icon: string }[];
      };
    }
) & {
  /** When it was shared. */
  as_of?: string;
  shown_at?: string;
};

export interface EngagementFriendship {
  id: string;
  entity_id: string;
  friend_id: string;
  /** Told to who was asked, and to who asked once everyone agreed. */
  friend_name: string | null;
  state: 'waiting' | 'on' | 'ended';
  asked_by_us: boolean;
  agreed: number;
  needed: number;
  agreed_by_me: boolean;
}

export interface EngagementComparison {
  pets: {
    entity_id: string;
    name: string | null;
    stamps: { key: string; title: string; icon: string }[];
    done: { title: string; count: number }[];
  }[];
  both: string[];
}

/** Something a partner gives to who holds a stamp. The code is there only once it was asked for. */
export interface EngagementReward {
  key: string;
  title: string;
  body: string;
  terms: string;
  stamp_key: string;
  stamp_title: string;
  state: 'locked' | 'open' | 'yours' | 'used' | 'expired' | 'gone';
  code?: string | null;
  expires_at?: string | null;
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
  // eslint-disable-next-line no-control-regex
  return !/[\s\u0000-\u001f\u007f-\u009f/\\?#%]/u.test(value);
}

export class EngagementService extends ServiceModule {
  protected basePath = '/v1/engagement';

  /** What is switched on. Needs no account. */
  async switches(options?: RequestOptions): Promise<ApiResponse<EngagementSwitches>> {
    return unwrap(await this._get<{ switches: EngagementSwitches }>('/switches', options), 'switches');
  }

  /** The week's picks. Needs no account; signed in, the finished ones are marked. */
  async picks(options?: RequestOptions): Promise<ApiResponse<EngagementPicks | null>> {
    return unwrap(await this._get<{ picks: EngagementPicks | null }>('/picks/current', options), 'picks');
  }

  /** Streak, stamps, picks and what is new, in one read. `entityIds`: pets the person manages. */
  async summary(entityIds: string[] = [], options?: RequestOptions): Promise<ApiResponse<EngagementSummary>> {
    const entities = [...new Set(entityIds)].slice(0, ENGAGEMENT_MAX_ENTITIES).map((id) => pathSegment(id, 'entityId'));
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

  /** Needs no account; signed in, what the person added is filled in. */
  async challenges(options?: RequestOptions): Promise<ApiResponse<EngagementChallenge[]>> {
    return unwrap(await this._get<{ challenges: EngagementChallenge[] }>('/challenges', options), 'challenges');
  }

  async areas(options?: RequestOptions): Promise<ApiResponse<EngagementAreas>> {
    return this._get<EngagementAreas>('/areas', options);
  }

  /** Count for this town, or for none. What the person already added moves with them. */
  async setArea(areaKey: string | null, options?: RequestOptions): Promise<ApiResponse<{ mine: string | null }>> {
    return this.put<{ mine: string | null }>('/me/area', { area_key: areaKey ?? '' }, options);
  }

  /** Take a personality game from the start. It counts once, however often it is taken. */
  async takeAgain(quizId: string, options?: RequestOptions): Promise<ApiResponse<EngagementQuiz>> {
    return this.post<EngagementQuiz>(`/quizzes/${pathSegment(quizId, 'quizId')}/again`, {}, options);
  }

  async reminder(options?: RequestOptions): Promise<ApiResponse<EngagementReminder>> {
    return this._get<EngagementReminder>('/me/reminder', options);
  }

  async setReminder(reminder: EngagementReminder, options?: RequestOptions): Promise<ApiResponse<EngagementReminder>> {
    const { on, weekday, hour } = reminder;
    return this.put<EngagementReminder>('/me/reminder', { on, weekday, hour }, options);
  }

  /** The person's year, or with `entityId` that of a pet they own or manage. */
  async recap(
    params: { year?: number; entityId?: string } = {},
    options?: RequestOptions
  ): Promise<ApiResponse<EngagementRecap>> {
    const path = params.entityId ? `/entities/${pathSegment(params.entityId, 'entityId')}/recap` : '/me/recap';
    return this._get<EngagementRecap>(this.withQuery(path, { year: params.year }), options);
  }

  /** Show an earned stamp, or a year, by a link. */
  async share(
    item: { awardId: string } | { year: number; entityId?: string },
    options?: RequestOptions
  ): Promise<ApiResponse<EngagementShare>> {
    const body = 'awardId' in item ? { award_id: item.awardId } : { year: item.year, entity_id: item.entityId };
    return this.post<EngagementShare>('/shares', body, options);
  }

  async shares(entityId?: string, options?: RequestOptions): Promise<ApiResponse<EngagementShare[]>> {
    const path = entityId ? `/entities/${pathSegment(entityId, 'entityId')}/shares` : '/me/shares';
    return unwrap(await this._get<{ shares: EngagementShare[] }>(path, options), 'shares');
  }

  async approveShare(id: string, options?: RequestOptions): Promise<ApiResponse<EngagementShare>> {
    return this.post<EngagementShare>(`/shares/${pathSegment(id, 'shareId')}/approve`, {}, options);
  }

  /** Take it down. The link shows nothing from then on. */
  async withdrawShare(id: string, options?: RequestOptions): Promise<ApiResponse<{ state: string }>> {
    return this.del<{ state: string }>(`/shares/${pathSegment(id, 'shareId')}`, options);
  }

  /** What a shared link shows, to anyone. A failure with reason `gone` means it is not shown any more. */
  async publicShare(token: string, options?: RequestOptions): Promise<ApiResponse<EngagementPublicShare>> {
    return this._get<EngagementPublicShare>(`/public/shares/${pathSegment(token, 'token')}`, options);
  }

  async friends(entityId: string, options?: RequestOptions): Promise<ApiResponse<EngagementFriendship[]>> {
    const path = `/entities/${pathSegment(entityId, 'entityId')}/friends`;
    return unwrap(await this._get<{ friends: EngagementFriendship[] }>(path, options), 'friends');
  }

  /** Ask the people of another pet to compare. It starts once every owner on both sides agreed. */
  async askToCompare(
    entityId: string,
    friendId: string,
    options?: RequestOptions
  ): Promise<ApiResponse<EngagementFriendship>> {
    return this.post<EngagementFriendship>(
      `/entities/${pathSegment(entityId, 'entityId')}/friends`,
      { entity_id: friendId },
      options
    );
  }

  async approveFriendship(
    id: string,
    entityId: string,
    options?: RequestOptions
  ): Promise<ApiResponse<EngagementFriendship>> {
    return this.post<EngagementFriendship>(
      `/friendships/${pathSegment(id, 'friendshipId')}/approve`,
      { entity_id: entityId },
      options
    );
  }

  async endFriendship(id: string, options?: RequestOptions): Promise<ApiResponse<{ state: string }>> {
    return this.del<{ state: string }>(`/friendships/${pathSegment(id, 'friendshipId')}`, options);
  }

  async compare(friendshipId: string, options?: RequestOptions): Promise<ApiResponse<EngagementComparison>> {
    return this._get<EngagementComparison>(
      `/friendships/${pathSegment(friendshipId, 'friendshipId')}/compare`,
      options
    );
  }

  /** The perks there are, and where the person stands with each. Without codes. */
  async rewards(options?: RequestOptions): Promise<ApiResponse<EngagementReward[]>> {
    return unwrap(await this._get<{ rewards: EngagementReward[] }>('/me/rewards', options), 'rewards');
  }

  /** One the person asked for, with its code as it stands now. */
  async reward(key: string, options?: RequestOptions): Promise<ApiResponse<EngagementReward>> {
    return this._get<EngagementReward>(`/me/rewards/${pathSegment(key, 'rewardKey')}`, options);
  }

  /** Ask for it. The same code however often it is asked. */
  async claimReward(key: string, options?: RequestOptions): Promise<ApiResponse<EngagementReward>> {
    return this.post<EngagementReward>(`/me/rewards/${pathSegment(key, 'rewardKey')}`, {}, options);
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
