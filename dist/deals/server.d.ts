/** Server only. Supply an application-secret transport with no user or agent session. */
interface BasketSnapshot {
    click_id: string;
    offer_id: string;
    purchased_at: string;
    attribution_hours: number;
    return_days: number;
    attribution: 'pending' | 'matched' | 'other_channel' | 'excluded_code' | 'cancelled' | 'disputed';
    currency: 'USD';
    lines: Array<{
        id: number;
        amount_cents: number;
        kind: 'eligible' | 'excluded' | 'tax' | 'shipping' | 'gift_card';
    }>;
    refunds: Array<{
        id: string;
        line: number;
        amount_cents: number;
    }>;
}
declare const statuses: readonly ["before_click", "outside_attribution_window", "attribution_exception", "no_net_purchase", "return_window", "requires_verification"];
interface BasketPreview {
    status: (typeof statuses)[number];
    attribution: BasketSnapshot['attribution'];
    currency: 'USD';
    return_window_ends_at: string;
    gross_cents: number;
    refunded_cents: number;
    excluded_net_cents: number;
    eligible_net_cents: number;
    credit_authorized: false;
}
/** Pass a POST transport that returns unwrapped data. No shopper or payment details belong here.
 * Repeat the entire snapshot after a return. A preview never authorizes payment or credit. */
declare function checkMerchantBasket(post: (path: string, body: BasketSnapshot) => Promise<unknown>, input: BasketSnapshot): Promise<BasketPreview>;

export { type BasketPreview, type BasketSnapshot, checkMerchantBasket };
