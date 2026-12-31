// src/deals/server.ts
var statuses = [
  "before_click",
  "outside_attribution_window",
  "attribution_exception",
  "no_net_purchase",
  "return_window",
  "requires_verification"
];
async function checkMerchantBasket(post, input) {
  const { click_id, offer_id, purchased_at, attribution_hours, return_days, attribution, currency, lines, refunds } = input;
  const result = await post("deals/basket/check", {
    click_id,
    offer_id,
    purchased_at,
    attribution_hours,
    return_days,
    attribution,
    currency,
    lines: lines.map(({ id, amount_cents, kind }) => ({ id, amount_cents, kind })),
    refunds: refunds.map(({ id, line, amount_cents }) => ({ id, line, amount_cents }))
  });
  if (!result || result.credit_authorized !== false || result.attribution !== attribution || result.currency !== "USD" || !statuses.includes(result.status) || typeof result.return_window_ends_at !== "string" || !Number.isFinite(Date.parse(result.return_window_ends_at)) || ![result.gross_cents, result.refunded_cents, result.excluded_net_cents, result.eligible_net_cents].every(
    (n) => Number.isSafeInteger(n) && n >= 0
  ) || result.gross_cents - result.refunded_cents !== result.excluded_net_cents + result.eligible_net_cents) {
    throw new Error("Unexpected Deals basket preview");
  }
  return result;
}
export {
  checkMerchantBasket
};
