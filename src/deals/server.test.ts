import { expect, test } from 'vitest';
import { checkMerchantBasket, type BasketSnapshot } from './server';

test('the basket transport omits unrelated columns and rejects unbalanced or authorizing previews', async () => {
  const order = {
    click_id: crypto.randomUUID(),
    offer_id: crypto.randomUUID(),
    purchased_at: new Date().toISOString(),
    attribution_hours: 24,
    return_days: 10,
    attribution: 'pending',
    currency: 'USD',
    lines: [{ id: 1, amount_cents: 10, kind: 'eligible', note: 'stay local' }],
    refunds: [{ id: crypto.randomUUID(), line: 1, amount_cents: 5, note: 'stay local' }],
    note: 'stay local'
  } as const;
  const input = { ...order, lines: [...order.lines], refunds: [...order.refunds] };
  const refused = (extras: object) =>
    checkMerchantBasket(async (path, body: BasketSnapshot) => {
      expect(path).toBe('deals/basket/check');
      expect(JSON.stringify(body)).not.toContain('stay local');
      return {
        status: 'attribution_exception',
        attribution: 'pending',
        currency: 'USD',
        return_window_ends_at: order.purchased_at,
        gross_cents: 10,
        refunded_cents: 5,
        excluded_net_cents: 0,
        eligible_net_cents: 5,
        credit_authorized: false,
        ...extras
      };
    }, input);
  for (const extra of [
    { credit_authorized: true },
    { eligible_net_cents: 10 },
    { status: 'paid' },
    { refunded_cents: -1 },
    { currency: 'CAD' },
    { return_window_ends_at: null }
  ]) {
    await expect(refused(extra)).rejects.toThrow('Unexpected Deals basket preview');
  }
});
