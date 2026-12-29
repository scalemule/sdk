import { expect, test } from 'vitest';
import { localHouseRequest } from './ads';

test('web house plans pin the property, request no tracking and exclude caller overrides', () => {
  const placement = { propertyId: crypto.randomUUID(), host: 'offers.example', key: 'discovery',
    preview_token: 'ignored', local_house_only: false, reader: { tier: 'advertising' } };
  const req = localHouseRequest(placement);
  expect(req.property).toEqual({ id: placement.propertyId, host: placement.host });
  expect(req.reader.tier).toBe('cookieless');
  expect(req.local_house_only).toBe(true);
  expect(req.placements).toEqual(['discovery']);
  expect(req).not.toHaveProperty('preview_token');
});
