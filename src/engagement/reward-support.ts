/** Private daily reward status. The caller supplies an authenticated member
 * transport. Never accept a member ID, price, proof or result from a browser. */
export type RewardSupportCommand =
  | { action: 'recent'; before?: string }
  | { action: 'report'; event: string }
  | { action: 'appeal'; event: string; reference: string };

export interface RewardReview {
  event: string;
  kind: 'item' | 'win';
  units: number;
  revision: number;
  occurred_at: string;
  status: 'pending' | 'recorded' | 'review' | 'delivered' | 'cancelled';
  retry_at: string | null;
  reference: string | null;
  submitted_at: string | null;
  reviewed_at: string | null;
  appealed_at: string | null;
  closed_at: string | null;
  due_at: string | null;
}

export interface RewardSupportPage {
  items: RewardReview[];
  more: boolean;
  reply_hours: number;
}

function check(test: unknown): asserts test {
  if (!test) throw new TypeError('Invalid reward review');
}

function ref(value: unknown): string {
  check(
    typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
  );
  return value.toLowerCase();
}

function timestamp(value: unknown): string | null {
  if (value === null) return null;
  check(typeof value === 'string' && value.length <= 40 && Number.isFinite(Date.parse(value)));
  return value;
}

function review(item: RewardReview): RewardReview {
  const { kind, status, units, revision } = item;
  const event = ref(item.event);
  const reference = item.reference === null ? null : ref(item.reference);
  check(kind === 'win' || kind === 'item');
  check(['pending', 'recorded', 'review', 'delivered', 'cancelled'].includes(status));
  check(Number.isSafeInteger(units) && units >= 1 && units <= 1000000);
  check(Number.isSafeInteger(revision) && revision >= 1);
  const occurred_at = timestamp(item.occurred_at);
  check(occurred_at);
  const retry_at = timestamp(item.retry_at);
  const submitted_at = timestamp(item.submitted_at);
  const reviewed_at = timestamp(item.reviewed_at);
  const appealed_at = timestamp(item.appealed_at);
  const closed_at = timestamp(item.closed_at);
  const due_at = timestamp(item.due_at);
  check(Boolean(reference) === Boolean(submitted_at));
  check((!reviewed_at || submitted_at) && (!appealed_at || reviewed_at) && (!closed_at || appealed_at));
  check(Boolean(due_at) === !!(reference && (!reviewed_at || (appealed_at && !closed_at))));
  return {
    event,
    kind,
    units,
    revision,
    occurred_at,
    status,
    retry_at,
    reference,
    submitted_at,
    reviewed_at,
    appealed_at,
    closed_at,
    due_at
  };
}

export function rewardSupport(send: (path: string, body: RewardSupportCommand) => Promise<unknown>) {
  return async (input: RewardSupportCommand): Promise<RewardSupportPage> => {
    let body: RewardSupportCommand;
    switch (input.action) {
      case 'recent':
        body = input.before === undefined ? { action: 'recent' } : { action: 'recent', before: ref(input.before) };
        break;
      case 'report':
        body = { action: 'report', event: ref(input.event) };
        break;
      case 'appeal':
        body = { action: 'appeal', event: ref(input.event), reference: ref(input.reference) };
        break;
      default:
        throw new TypeError('Invalid reward support action');
    }
    const data = (await send('engagement/me/reward-support', body)) as RewardSupportPage;
    check(Array.isArray(data?.items) && data.items.length <= 20);
    const { more, reply_hours } = data;
    check(typeof more === 'boolean' && (!more || data.items.length === 20));
    check(Number.isSafeInteger(reply_hours) && reply_hours >= 0 && reply_hours <= 720);
    const items = data.items.map(review);
    check(new Set(items.map((item) => item.event)).size === items.length);
    if (body.action !== 'recent') {
      const item = items[0];
      check(items.length === 1 && item && item.event === body.event && item.reference);
      if (body.action === 'appeal') check(item.reference === body.reference && item.appealed_at);
    }
    return { items, more, reply_hours };
  };
}
