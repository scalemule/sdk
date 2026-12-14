import { isIP } from 'node:net';
import { describe, expect, it } from 'vitest';
import { buildClientContextHeaders, extractClientContext, validateIP } from './context';

describe('client address literals', () => {
  it('accepts every position and span of IPv6 zero compression', () => {
    const words = ['2001', 'db8', 'A', '0', '0012', '1234', 'ab', '1'];
    for (let first = 0; first < 8; first++) {
      for (let end = first + 1; end <= 8; end++) {
        const address = words.slice(0, first).join(':') + '::' + words.slice(end).join(':');
        expect(isIP(address)).toBe(6);
        expect(validateIP(address)).toBe(address);
      }
    }
  });

  it.each([
    '203.0.113.4',
    '::',
    '::1',
    '2001:db8::1',
    '2001:0DB8:0001:0002:0000:0000:0000:abcd',
    '2001:db8:1:2::3456',
    '::ffff:192.0.2.4',
    '2001:db8::192.0.2.4',
    '2001:0db8:ffff:ffff:ffff:ffff:255.255.255.255'
  ])('forwards an unambiguous address unchanged: %s', (address) => {
    expect(isIP(address)).toBeGreaterThan(0);
    expect(validateIP(' ' + address + ' ')).toBe(address);
    const context = extractClientContext({ headers: { 'x-real-ip': address } });
    expect(buildClientContextHeaders(context)['x-sm-forwarded-client-ip']).toBe(address);
  });

  it.each([
    undefined,
    null,
    '',
    'invalid',
    '💬',
    '网址',
    '192.0.2.1:80',
    '127.1',
    '192.0.02.01',
    '000.0.0.1',
    '256.0.0.1',
    '2001:db8::1, 203.0.113.1',
    'fe80::1%en0',
    '[2001:db8::1]:443',
    '[::1]',
    '2001:db8::1/64',
    ':',
    ':::',
    '2001:db8:::1',
    '1::2::3',
    '1:2:3:4:5:6:7:8::',
    '1:2:3:4:5:6:7',
    '1:2:3:4:5:6:7:8:9',
    '2001:db8::12345',
    '::ffff:192.0.2.256',
    '::ffff:192.0.02.1',
    '192.0.2.1::',
    '2001:db8:192.0.2.1::',
    '1:2:3:4:5:6::192.0.2.1',
    '1:2:3:4:5:6:7:192.0.2.1',
    '1'.repeat(4096)
  ])('rejects malformed and nonliteral addresses', (value) => {
    expect(validateIP(value)).toBeUndefined();
  });
});
