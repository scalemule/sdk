/** Server transport must carry both the current member session and this app's
 * server key. Never accept a customer-supplied account, amount or recipient. */
export type GiftCommand =
  | { action: 'catalog' | 'history' | 'permissions' }
  | { action: 'preview' | 'revoke' | 'accept'; permission: string }
  | { action: 'confirm'; quote: string; request_key: string }
  | { action: 'status' | 'cancel'; quote: string };

export interface GiftPack {
  label: string;
  source_unit: string;
  target_unit: string;
  cost: number;
  quantity: number;
}
export type GiftOffer = GiftPack & { permission: string };
export type GiftReceipt = GiftPack & {
  id: string;
  expires: string;
  status: 'preview' | 'cancelled' | 'pending' | 'review' | 'delivered' | 'declined';
};
export type GiftPermission = {
  permission: string;
  source: string;
  destination: string;
  side: 'source' | 'destination';
  accepted: boolean;
  active: boolean;
  expires: string;
};
export type GiftCredit = { id: string; label: string; quantity: number; target_unit: string; settled_at: string };
export type GiftResult =
  | GiftReceipt
  | { orders: GiftReceipt[]; received: GiftCredit[] }
  | { offers: GiftOffer[] }
  | { revoked: true }
  | { accepted: true }
  | { permissions: GiftPermission[] };
function permission(v: GiftPermission): GiftPermission {
  const { source, destination, side, accepted, active, expires } = v;
  check(
    [source, destination].every(
      (x) => typeof x === 'string' && x.trim() && Array.from(x).length <= 65 && !/\p{C}/u.test(x)
    )
  );
  check(
    (side === 'source' || side === 'destination') &&
      typeof accepted === 'boolean' &&
      typeof active === 'boolean' &&
      (!active || accepted)
  );
  check(typeof expires === 'string' && Number.isFinite(Date.parse(expires)));
  return { source, destination, side, accepted, active, expires, permission: ref(v.permission) };
}
function credit(v: GiftCredit): GiftCredit {
  const { label, quantity, target_unit, settled_at } = v;
  check(typeof label === 'string' && label.trim() && Array.from(label).length <= 65 && !/\p{C}/u.test(label));
  check(
    Number.isSafeInteger(quantity) &&
      quantity > 0 &&
      quantity <= 1000000 &&
      typeof target_unit === 'string' &&
      /^[A-Z]{3,20}$/.test(target_unit)
  );
  check(typeof settled_at === 'string' && Number.isFinite(Date.parse(settled_at)));
  return { id: ref(v.id), label, quantity, target_unit, settled_at };
}

function check(ok: unknown): asserts ok {
  if (!ok) throw new Error('Invalid marketplace gift');
}
function ref(id: unknown): string {
  check(typeof id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id));
  return id.toLowerCase();
}
function pack(v: GiftPack): GiftPack {
  const { label, source_unit, target_unit, cost, quantity } = v;
  check(typeof label === 'string' && label.trim() && Array.from(label).length <= 80 && !/\p{C}/u.test(label));
  for (const s of [source_unit, target_unit]) check(typeof s === 'string' && /^[A-Z]{3,20}$/.test(s));
  for (const n of [cost, quantity]) check(Number.isSafeInteger(n) && n > 0 && n <= 1000000);
  return { label, source_unit, target_unit, cost, quantity };
}
function order(v: GiftReceipt): GiftReceipt {
  const { status, expires } = v;
  check(['preview', 'cancelled', 'pending', 'review', 'delivered', 'declined'].includes(status));
  check(typeof expires === 'string' && Number.isFinite(Date.parse(expires)));
  return { ...pack(v), id: ref(v.id), status, expires };
}
function command(v: GiftCommand): GiftCommand {
  const { action } = v;
  switch (action) {
    case 'catalog':
    case 'history':
    case 'permissions':
      return { action };
    case 'accept':
    case 'preview':
    case 'revoke':
      return { action, permission: ref(v.permission) };
    case 'status':
    case 'cancel':
      return { action, quote: ref(v.quote) };
    case 'confirm':
      return { action, quote: ref(v.quote), request_key: ref(v.request_key) };
    default:
      throw new Error('Unknown gift command');
  }
}

/** Use the same request_key (the server-issued quote UUID is sufficient) on
 * retries. A timeout must be resolved with status, never another purchase. */
export function marketplaceGifts(send: (path: string, body: GiftCommand) => Promise<unknown>) {
  return async (input: GiftCommand): Promise<GiftResult> => {
    const body = command(input);
    const data = (await send('engagement/me/gifts', body)) as GiftResult;
    switch (body.action) {
      case 'catalog':
        check('offers' in data && Array.isArray(data.offers) && data.offers.length <= 8);
        return { offers: data.offers.map((v) => ({ ...pack(v), permission: ref(v.permission) })) };
      case 'history':
        check('orders' in data && Array.isArray(data.orders) && data.orders.length <= 30);
        check(Array.isArray(data.received) && data.received.length <= 30);
        return { orders: data.orders.map(order), received: data.received.map(credit) };
      case 'permissions':
        check('permissions' in data && Array.isArray(data.permissions) && data.permissions.length <= 30);
        return { permissions: data.permissions.map(permission) };
      case 'accept':
        check('accepted' in data && data.accepted === true);
        return { accepted: true };
      case 'revoke':
        check('revoked' in data && data.revoked === true);
        return { revoked: true };
      default: {
        check('id' in data);
        const receipt = order(data);
        if ('quote' in body) check(receipt.id === body.quote);
        if (body.action === 'preview') check(receipt.status === 'preview');
        return receipt;
      }
    }
  };
}
