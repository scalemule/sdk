interface DailyAppPick {
    day: string;
    picks_enabled: boolean;
    listing_id: string | null;
    can_save: boolean;
}

export type { DailyAppPick as D };
