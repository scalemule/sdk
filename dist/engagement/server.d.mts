import { D as DailyAppPick } from '../pick-Bu1cmYx-.mjs';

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

export { type DailyCommand, type DailyProgram, type RewardState, appStoreLink, confirmedDays, dailyAppPick, dailyRewards, rewardLevel };
