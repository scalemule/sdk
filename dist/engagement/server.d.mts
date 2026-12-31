import { D as DailyAppPick } from '../pick-Bu1cmYx-.mjs';

/** Server transport must carry both the current member session and this app's
 * server key. Never accept a customer-supplied account, amount or recipient. */
type GiftCommand = {
    action: 'catalog' | 'history' | 'permissions';
} | {
    action: 'preview' | 'revoke' | 'accept';
    permission: string;
} | {
    action: 'confirm';
    quote: string;
    request_key: string;
} | {
    action: 'status' | 'cancel';
    quote: string;
};
interface GiftPack {
    label: string;
    source_unit: string;
    target_unit: string;
    cost: number;
    quantity: number;
}
type GiftOffer = GiftPack & {
    permission: string;
};
type GiftReceipt = GiftPack & {
    id: string;
    expires: string;
    status: 'preview' | 'cancelled' | 'pending' | 'review' | 'delivered' | 'declined';
};
type GiftPermission = {
    permission: string;
    source: string;
    destination: string;
    side: 'source' | 'destination';
    accepted: boolean;
    active: boolean;
    expires: string;
};
type GiftCredit = {
    id: string;
    label: string;
    quantity: number;
    target_unit: string;
    settled_at: string;
};
type GiftResult = GiftReceipt | {
    orders: GiftReceipt[];
    received: GiftCredit[];
} | {
    offers: GiftOffer[];
} | {
    revoked: true;
} | {
    accepted: true;
} | {
    permissions: GiftPermission[];
};
/** Use the same request_key (the server-issued quote UUID is sufficient) on
 * retries. A timeout must be resolved with status, never another purchase. */
declare function marketplaceGifts(send: (path: string, body: GiftCommand) => Promise<unknown>): (input: GiftCommand) => Promise<GiftResult>;

/** Private daily reward status. The caller supplies an authenticated member
 * transport. Never accept a member ID, price, proof or result from a browser. */
type RewardSupportCommand = {
    action: 'recent';
    before?: string;
} | {
    action: 'report';
    event: string;
} | {
    action: 'appeal';
    event: string;
    reference: string;
};
interface RewardReview {
    event: string;
    kind: 'item' | 'win';
    units: number;
    revision: number;
    occurred_at: string;
    status: 'pending' | 'recorded' | 'review' | 'delivered' | 'cancelled';
    retry_at: string | null;
    reference: string | null;
    submitted_at: string | null;
    reviewed_at: string | null;
    appealed_at: string | null;
    closed_at: string | null;
    due_at: string | null;
}
interface RewardSupportPage {
    items: RewardReview[];
    more: boolean;
    reply_hours: number;
}
declare function rewardSupport(send: (path: string, body: RewardSupportCommand) => Promise<unknown>): (input: RewardSupportCommand) => Promise<RewardSupportPage>;

/**
 * Server-side Engagement integration. Supply an app-scoped transport returning
 * unwrapped data and throwing on failure. Never expose the transport, the
 * member UUID or the evidence to a browser. Replay with the same proof/time.
 */
interface DailyProgram {
    enabled: boolean;
    redeem_enabled: boolean;
    unit: string;
    amounts: number[];
    daily_amount: number;
    sku: string;
    price: number;
    revision: number;
}
interface RewardState {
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
        history: {
            receipt: string;
            delta: number;
            at: string;
        }[];
    } | null;
}
type DailyCommand = {
    action: 'program';
} | {
    action: 'wallet';
    user: string;
} | {
    action: 'win';
    user: string;
    proof: string;
    occurred_at: string;
    guest: boolean;
} | {
    action: 'redeem';
    user: string;
    sku: string;
    price: number;
};
/** Anonymous daily pick. Only resolve its ID through published Listings. */
declare function dailyAppPick(get: (path: string) => Promise<unknown>, locale?: string): Promise<DailyAppPick>;
/** Exclude pending credits. A reservation for a purchase does not affect progress.
 * The wire response caps pending operations at 30. Never infer a level from a truncated list. */
declare function confirmedDays(state: Pick<RewardState, 'days' | 'pending'>): number | null;
/** Thresholds are the cumulative days needed for levels 2 and above. */
declare function rewardLevel(days: number, thresholds: readonly number[]): {
    level: number;
    days: number;
    next: number | null;
    remaining: number;
};
declare function dailyRewards(send: (path: string, command: DailyCommand) => Promise<unknown>): {
    submit: (request: Exclude<DailyCommand, {
        action: "program";
    }>) => Promise<RewardState>;
    program(): Promise<DailyProgram | null>;
};
/** Supply a reviewed, shared campaign name and the provider's actual Apple
 * token from configuration. Never pass a user, session or advertising ID. */
declare function appStoreLink(appleId: string, attribution?: {
    consent: boolean;
    provider: string;
    campaign: string;
}): string;

export { type DailyCommand, type DailyProgram, type GiftCommand, type GiftCredit, type GiftOffer, type GiftPack, type GiftPermission, type GiftReceipt, type GiftResult, type RewardReview, type RewardState, type RewardSupportCommand, type RewardSupportPage, appStoreLink, confirmedDays, dailyAppPick, dailyRewards, marketplaceGifts, rewardLevel, rewardSupport };
