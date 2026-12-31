import { expect, test } from 'vitest';
import { createServer } from 'node:http';
import { ScaleMule } from '../index';
import type { MediationScenario, OfferScenario } from '../index';

test('additional diagnostics require an affirmative read in the same account', async () => {
  const routes: Array<[string | undefined, string | undefined, string | undefined]> = [];
  const server = createServer(async (request, response) => {
    routes.push([request.method, request.url, request.headers.authorization]);
    for await (const part of request) void part;
    response.writeHead(200, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify({ data: { items: [], more: false } }));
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
    const team = crypto.randomUUID();
    const id = crypto.randomUUID();
    const options = { headers: { authorization: 'Bearer ' + crypto.randomUUID() } };
    const screening: OfferScenario = {
      id,
      revision: 1,
      elapsed_hours: 1,
      events: [],
      screening: {
        event: 'survey',
        outcome: 'screened_out',
        expected_minutes: 4,
        remaining_minutes: 0,
        review_hours: 6
      }
    };
    const mediation: MediationScenario = {
      id,
      revision: 1,
      basis: 'cpm',
      floor_micros: 1,
      budget_ms: 10,
      placement: {
        format: 'native_card',
        slot: 'inline',
        enabled: false,
        foreground: false,
        consent: false,
        rewarded: false,
        accessible: false,
        close_available: false,
        limit: 1,
        shown: 0,
        cooldown_seconds: 10
      },
      auction: [],
      waterfall: []
    };
    const results = await Promise.all([
      sdk.ads.checkOfferProposal(screening, team, options),
      sdk.ads.checkOfferMediation(mediation, team, options)
    ]);
    for (const result of results) expect(result.error?.code).toBe('unsupported_diagnostic');
    const expected = [
      'GET',
      '/v1/ads/self-serve/offer-proposals?team=' + team + '&id=' + id,
      options.headers.authorization
    ];
    expect(routes).toEqual([expected, expected]);
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
