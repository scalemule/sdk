/** Server only. Supply an application-secret transport with no user or agent session. */
export interface BasketSnapshot {
  click_id: string;
  offer_id: string;
  purchased_at: string;
  attribution_hours: number;
  return_days: number;
  attribution: 'pending' | 'matched' | 'other_channel' | 'excluded_code' | 'cancelled' | 'disputed';
  currency: 'USD';
  lines: Array<{ id: number; amount_cents: number; kind: 'eligible' | 'excluded' | 'tax' | 'shipping' | 'gift_card' }>;
  refunds: Array<{ id: string; line: number; amount_cents: number }>;
}

const statuses = [
  'before_click',
  'outside_attribution_window',
  'attribution_exception',
  'no_net_purchase',
  'return_window',
  'requires_verification'
] as const;

export interface BasketPreview {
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
export async function checkMerchantBasket(
  post: (path: string, body: BasketSnapshot) => Promise<unknown>,
  input: BasketSnapshot
): Promise<BasketPreview> {
  const { click_id, offer_id, purchased_at, attribution_hours, return_days, attribution, currency, lines, refunds } =
    input;
  const result = (await post('deals/basket/check', {
    click_id,
    offer_id,
    purchased_at,
    attribution_hours,
    return_days,
    attribution,
    currency,
    lines: lines.map(({ id, amount_cents, kind }) => ({ id, amount_cents, kind })),
    refunds: refunds.map(({ id, line, amount_cents }) => ({ id, line, amount_cents }))
  })) as BasketPreview | null;
  if (
    !result ||
    result.credit_authorized !== false ||
    result.attribution !== attribution ||
    result.currency !== 'USD' ||
    !statuses.includes(result.status) ||
    typeof result.return_window_ends_at !== 'string' ||
    !Number.isFinite(Date.parse(result.return_window_ends_at)) ||
    ![result.gross_cents, result.refunded_cents, result.excluded_net_cents, result.eligible_net_cents].every(
      (n) => Number.isSafeInteger(n) && n >= 0
    ) ||
    result.gross_cents - result.refunded_cents !== result.excluded_net_cents + result.eligible_net_cents
  ) {
    throw new Error('Unexpected Deals basket preview');
  }
  return result;
}
