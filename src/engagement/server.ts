import type { DailyAppPick } from './pick';

/**
 * Server-side Engagement integration. Supply an app-scoped transport returning
 * unwrapped data and throwing on failure. Never expose the transport, the
 * member UUID or the evidence to a browser. Replay with the same proof/time.
 */
export interface DailyProgram {
  enabled: boolean;
  redeem_enabled: boolean;
  unit: string;
  amounts: number[];
  daily_amount: number;
  sku: string;
  price: number;
  revision: number;
}
export interface RewardState {
  program: DailyProgram;
  days: number;
  streak: number;
  today: number | null;
  pending: [number, string | null, string][];
  owned: boolean;
  reset: string;
  wallet: {
    unit: string;
    available: number;
    reserved: number;
    history: { receipt: string; delta: number; at: string }[];
  } | null;
}

export type DailyCommand =
  | { action: 'program' }
  | { action: 'wallet'; user: string }
  | { action: 'win'; user: string; proof: string; occurred_at: string; guest: boolean }
  | { action: 'redeem'; user: string; sku: string; price: number };

const count = (n: number) => Number.isSafeInteger(n) && n >= 0;
const positive = (n: number) => count(n) && n > 0;
const uuid = (v: unknown): v is string =>
  typeof v === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v) && /[1-9a-f]/i.test(v);

/** Anonymous daily pick. Only resolve its ID through published Listings. */
export async function dailyAppPick(get: (path: string) => Promise<unknown>, locale = 'und'): Promise<DailyAppPick> {
  const tag =
    typeof locale === 'string' && locale.length <= 35 && /^[A-Za-z]{2,8}(-[A-Za-z0-9]{1,8})*$/.test(locale)
      ? locale
      : 'und';
  const pick = (await get('engagement/picks/daily?locale=' + tag)) as DailyAppPick;
  if (
    !pick ||
    typeof pick.picks_enabled !== 'boolean' ||
    typeof pick.can_save !== 'boolean' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(pick.day) ||
    !Number.isFinite(Date.parse(pick.day)) ||
    new Date(pick.day).toISOString().slice(0, 10) !== pick.day ||
    (pick.listing_id !== null && !uuid(pick.listing_id))
  )
    throw Error('Invalid daily pick');
  return {
    day: pick.day,
    picks_enabled: pick.picks_enabled,
    can_save: pick.can_save,
    listing_id: pick.picks_enabled ? pick.listing_id : null
  };
}

function isProgram(value: unknown): value is DailyProgram {
  const p = value as DailyProgram | null;
  return (
    !!p &&
    typeof p.enabled === 'boolean' &&
    typeof p.redeem_enabled === 'boolean' &&
    typeof p.unit === 'string' &&
    !!p.unit &&
    typeof p.sku === 'string' &&
    !!p.sku &&
    positive(p.price) &&
    positive(p.revision) &&
    positive(p.daily_amount) &&
    Array.isArray(p.amounts) &&
    p.amounts.length === 7 &&
    p.amounts.every(positive)
  );
}

/** Exclude pending credits. A reservation for a purchase does not affect progress.
 * The wire response caps pending operations at 30. Never infer a level from a truncated list. */
export function confirmedDays(state: Pick<RewardState, 'days' | 'pending'>): number | null {
  if (!count(state.days) || !Array.isArray(state.pending) || state.pending.length >= 30) return null;
  let days = state.days;
  for (const entry of state.pending) {
    if (!Array.isArray(entry) || !positive(entry[0]) || typeof entry[2] !== 'string' || !entry[2]) return null;
    if (entry[1] === null) days--;
    else if (typeof entry[1] !== 'string' || !entry[1]) return null;
  }
  return count(days) ? days : null;
}

/** Thresholds are the cumulative days needed for levels 2 and above. */
export function rewardLevel(days: number, thresholds: readonly number[]) {
  if (!count(days) || !thresholds.every((n, i) => positive(n) && n > (thresholds[i - 1] ?? 0))) {
    throw new RangeError('Expected confirmed days and ascending level thresholds');
  }
  const i = thresholds.findIndex((n) => days < n);
  const next = thresholds[i] ?? null;
  return { level: i < 0 ? thresholds.length + 1 : i + 1, days, next, remaining: next === null ? 0 : next - days };
}

export function dailyRewards(send: (path: string, command: DailyCommand) => Promise<unknown>) {
  const path = 'engagement/daily-rewards';
  async function submit(request: Exclude<DailyCommand, { action: 'program' }>): Promise<RewardState> {
    const { user } = request;
    if (!uuid(user)) throw new TypeError('Expected an app member UUID');
    let body: DailyCommand;
    switch (request.action) {
      case 'win': {
        const { proof, occurred_at, guest } = request;
        if (
          typeof proof !== 'string' ||
          !/^[a-f0-9]{64}$/.test(proof) ||
          typeof occurred_at !== 'string' ||
          !Number.isFinite(Date.parse(occurred_at)) ||
          new Date(occurred_at).toISOString() !== occurred_at ||
          typeof guest !== 'boolean'
        )
          throw new TypeError('Expected a verified win and canonical UTC timestamp');
        body = { action: 'win', user, proof, occurred_at, guest };
        break;
      }
      case 'wallet':
        body = { action: 'wallet', user };
        break;
      case 'redeem': {
        const { sku, price } = request;
        if (typeof sku !== 'string' || !sku || !positive(price))
          throw new TypeError('Expected a published item and price');
        body = { action: 'redeem', user, sku, price };
        break;
      }
      default:
        throw new TypeError('Unknown reward command');
    }
    const s = (await send(path, body)) as RewardState;
    if (
      !isProgram(s?.program) ||
      !count(s.days) ||
      !count(s.streak) ||
      s.streak > s.days ||
      (s.today !== null && !positive(s.today)) ||
      !Array.isArray(s.pending) ||
      typeof s.owned !== 'boolean' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(s.reset) ||
      (s.wallet !== null &&
        (s.wallet?.unit !== s.program.unit ||
          !count(s.wallet.available) ||
          !count(s.wallet.reserved) ||
          !Array.isArray(s.wallet.history) ||
          !s.wallet.history.every(
            (h) =>
              h &&
              typeof h.receipt === 'string' &&
              !!h.receipt &&
              Number.isSafeInteger(h.delta) &&
              typeof h.at === 'string' &&
              Number.isFinite(Date.parse(h.at))
          )))
    ) {
      throw new Error('Daily reward state unavailable');
    }
    return s;
  }
  return {
    submit,
    async program(): Promise<DailyProgram | null> {
      const response = await send(path, { action: 'program' });
      if (isProgram(response)) return response;
      if ((response as { enabled?: boolean } | null)?.enabled === false) return null;
      throw new Error('Invalid reward program');
    }
  };
}

/** Supply a reviewed, shared campaign name and the provider's actual Apple
 * token from configuration. Never pass a user, session or advertising ID. */
export function appStoreLink(
  appleId: string,
  attribution?: { consent: boolean; provider: string; campaign: string }
): string {
  if (typeof appleId !== 'string' || !/^[1-9][0-9]{0,19}$/.test(appleId)) throw new TypeError('Invalid Apple ID');
  const root = 'https://apps.apple.com/app/';
  if (attribution?.consent !== true) return root + 'id' + appleId;
  const { provider, campaign } = attribution;
  if (
    typeof provider !== 'string' ||
    !/^[1-9][0-9]{0,19}$/.test(provider) ||
    typeof campaign !== 'string' ||
    !/^[a-zA-Z0-9_-]{1,40}$/.test(campaign)
  )
    throw new TypeError('Invalid App Store campaign');
  return root + 'apple-store/id' + appleId + '?pt=' + provider + '&ct=' + campaign + '&mt=8';
}

export * from './gifts';

export * from './reward-support';
