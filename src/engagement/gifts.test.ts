import { describe, it, expect } from 'vitest';
import { marketplaceGifts, type GiftCommand } from './gifts';
const quote = '01933165-a66a-7b95-b284-0a223a0f5d6d';
const receipt = {
  id: quote,
  status: 'pending',
  label: 'Club 東京 🎁',
  source_unit: 'EARN',
  target_unit: 'GEM',
  cost: 10,
  quantity: 25,
  expires: '2026-12-31T04:00:00Z'
};
describe('marketplace gift contract', () => {
  it('keeps only the scoped command and public fields', async () => {
    const send = marketplaceGifts(async (path, body) => {
      expect(path).toBe('engagement/me/gifts');
      expect(body).toEqual({ action: 'confirm', quote, request_key: quote });
      return { ...receipt, issuer_user: quote };
    });
    const input = { action: 'confirm', quote, request_key: quote, cost: 1, user: quote } as GiftCommand;
    expect(await send(input)).toEqual(receipt);
  });
  it('restricts a permission to its local view and verifies the approval state', async () => {
    const view = {
      permission: quote,
      source: 'Daily',
      destination: 'Garden',
      side: 'source',
      expires: receipt.expires,
      accepted: false,
      active: false
    };
    const run = marketplaceGifts(async () => ({ permissions: [{ ...view, issuer_user: quote }] }));
    expect(await run({ action: 'permissions' })).toEqual({ permissions: [view] });
    view.active = true;
    await expect(run({ action: 'permissions' })).rejects.toThrow();
  });
  it('rejects ambiguous status, malformed quantities and a different receipt', async () => {
    for (const patch of [
      { status: 'ok' },
      { quantity: -1 },
      { cost: 1.5 },
      { id: '01933165-a66a-7b95-b284-0a223a0f5d6e' }
    ]) {
      await expect(
        marketplaceGifts(async () => ({ ...receipt, ...patch }))({ action: 'status', quote })
      ).rejects.toThrow();
    }
  });
});
