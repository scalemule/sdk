import { expect, test } from 'vitest';
import { createServer } from 'node:http';
import { ScaleMule } from '../index';
import { localHouseRequest, type OfferChange } from './ads';

test('web house plans pin the property, request no tracking and exclude caller overrides', () => {
  const placement = {
    propertyId: crypto.randomUUID(),
    host: 'offers.example',
    key: 'discovery',
    preview_token: 'ignored',
    local_house_only: false,
    reader: { tier: 'advertising' }
  };
  const req = localHouseRequest(placement);
  expect(req.property).toEqual({ id: placement.propertyId, host: placement.host });
  expect(req.reader.tier).toBe('cookieless');
  expect(req.local_house_only).toBe(true);
  expect(req.placements).toEqual(['discovery']);
  expect(req).not.toHaveProperty('preview_token');
});

test('private proposals keep scope, cursor, revisions and replay keys across SDK calls', async () => {
  const calls: Array<{ path?: string; auth?: string; body: unknown }> = [];
  const server = createServer(async (request, response) => {
    let text = '';
    for await (const part of request) text += part.toString();
    calls.push({ path: request.url, auth: request.headers.authorization, body: text ? JSON.parse(text) : null });
    response.writeHead(409, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify({ error: { code: 'CONFLICT', message: 'Reload the proposal.' } }));
  });
  try {
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Expected a local TCP address');
    const sdk = new ScaleMule({
      apiKey: crypto.randomUUID(),
      baseUrl: 'http://127.0.0.1:' + address.port,
      autoAnonymousId: false
    });
    const headers = { authorization: 'Bearer ' + crypto.randomUUID() };
    const team = crypto.randomUUID();
    const id = crypto.randomUUID();
    const change: OfferChange = { operation_key: crypto.randomUUID(), id, revision: 2, pause: true };
    const scenario = { id, revision: 2, events: [], elapsed_hours: 1 };
    await sdk.ads.offerProposals({ team, before: id }, { headers });
    await sdk.ads.offerProposals({ team, id, revision: 2 }, { headers });
    const result = await sdk.ads.saveOfferProposal(change, team, { headers });
    expect(result.error).not.toBeNull();
    await sdk.ads.saveOfferProposal(change, team, { headers });
    await sdk.ads.checkOfferProposal(scenario, team, { headers });
    expect(calls.map((c) => c.path)).toEqual([
      '/v1/ads/self-serve/offer-proposals?team=' + team + '&before=' + id,
      '/v1/ads/self-serve/offer-proposals?team=' + team + '&id=' + id + '&revision=2',
      '/v1/ads/self-serve/offer-proposals?team=' + team,
      '/v1/ads/self-serve/offer-proposals?team=' + team,
      '/v1/ads/self-serve/offer-proposals/check?team=' + team
    ]);
    expect(calls.every((c) => c.auth === headers.authorization)).toBe(true);
    expect(calls.map((c) => c.body)).toEqual([null, null, change, change, scenario]);
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
