"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/engagement/server.ts
var server_exports = {};
__export(server_exports, {
  appStoreLink: () => appStoreLink,
  confirmedDays: () => confirmedDays,
  dailyAppPick: () => dailyAppPick,
  dailyRewards: () => dailyRewards,
  marketplaceGifts: () => marketplaceGifts,
  rewardLevel: () => rewardLevel,
  rewardSupport: () => rewardSupport
});
module.exports = __toCommonJS(server_exports);

// src/engagement/gifts.ts
function permission(v) {
  const { source, destination, side, accepted, active, expires } = v;
  check(
    [source, destination].every(
      (x) => typeof x === "string" && x.trim() && Array.from(x).length <= 65 && !/\p{C}/u.test(x)
    )
  );
  check(
    (side === "source" || side === "destination") && typeof accepted === "boolean" && typeof active === "boolean" && (!active || accepted)
  );
  check(typeof expires === "string" && Number.isFinite(Date.parse(expires)));
  return { source, destination, side, accepted, active, expires, permission: ref(v.permission) };
}
function credit(v) {
  const { label, quantity, target_unit, settled_at } = v;
  check(typeof label === "string" && label.trim() && Array.from(label).length <= 65 && !/\p{C}/u.test(label));
  check(
    Number.isSafeInteger(quantity) && quantity > 0 && quantity <= 1e6 && typeof target_unit === "string" && /^[A-Z]{3,20}$/.test(target_unit)
  );
  check(typeof settled_at === "string" && Number.isFinite(Date.parse(settled_at)));
  return { id: ref(v.id), label, quantity, target_unit, settled_at };
}
function check(ok) {
  if (!ok) throw new Error("Invalid marketplace gift");
}
function ref(id) {
  check(typeof id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id));
  return id.toLowerCase();
}
function pack(v) {
  const { label, source_unit, target_unit, cost, quantity } = v;
  check(typeof label === "string" && label.trim() && Array.from(label).length <= 80 && !/\p{C}/u.test(label));
  for (const s of [source_unit, target_unit]) check(typeof s === "string" && /^[A-Z]{3,20}$/.test(s));
  for (const n of [cost, quantity]) check(Number.isSafeInteger(n) && n > 0 && n <= 1e6);
  return { label, source_unit, target_unit, cost, quantity };
}
function order(v) {
  const { status, expires } = v;
  check(["preview", "cancelled", "pending", "review", "delivered", "declined"].includes(status));
  check(typeof expires === "string" && Number.isFinite(Date.parse(expires)));
  return { ...pack(v), id: ref(v.id), status, expires };
}
function command(v) {
  const { action } = v;
  switch (action) {
    case "catalog":
    case "history":
    case "permissions":
      return { action };
    case "accept":
    case "preview":
    case "revoke":
      return { action, permission: ref(v.permission) };
    case "status":
    case "cancel":
      return { action, quote: ref(v.quote) };
    case "confirm":
      return { action, quote: ref(v.quote), request_key: ref(v.request_key) };
    default:
      throw new Error("Unknown gift command");
  }
}
function marketplaceGifts(send) {
  return async (input) => {
    const body = command(input);
    const data = await send("engagement/me/gifts", body);
    switch (body.action) {
      case "catalog":
        check("offers" in data && Array.isArray(data.offers) && data.offers.length <= 8);
        return { offers: data.offers.map((v) => ({ ...pack(v), permission: ref(v.permission) })) };
      case "history":
        check("orders" in data && Array.isArray(data.orders) && data.orders.length <= 30);
        check(Array.isArray(data.received) && data.received.length <= 30);
        return { orders: data.orders.map(order), received: data.received.map(credit) };
      case "permissions":
        check("permissions" in data && Array.isArray(data.permissions) && data.permissions.length <= 30);
        return { permissions: data.permissions.map(permission) };
      case "accept":
        check("accepted" in data && data.accepted === true);
        return { accepted: true };
      case "revoke":
        check("revoked" in data && data.revoked === true);
        return { revoked: true };
      default: {
        check("id" in data);
        const receipt = order(data);
        if ("quote" in body) check(receipt.id === body.quote);
        if (body.action === "preview") check(receipt.status === "preview");
        return receipt;
      }
    }
  };
}

// src/engagement/reward-support.ts
function check2(test) {
  if (!test) throw new TypeError("Invalid reward review");
}
function ref2(value) {
  check2(
    typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
  );
  return value.toLowerCase();
}
function timestamp(value) {
  if (value === null) return null;
  check2(typeof value === "string" && value.length <= 40 && Number.isFinite(Date.parse(value)));
  return value;
}
function review(item) {
  const { kind, status, units, revision } = item;
  const event = ref2(item.event);
  const reference = item.reference === null ? null : ref2(item.reference);
  check2(kind === "win" || kind === "item");
  check2(["pending", "recorded", "review", "delivered", "cancelled"].includes(status));
  check2(Number.isSafeInteger(units) && units >= 1 && units <= 1e6);
  check2(Number.isSafeInteger(revision) && revision >= 1);
  const occurred_at = timestamp(item.occurred_at);
  check2(occurred_at);
  const retry_at = timestamp(item.retry_at);
  const submitted_at = timestamp(item.submitted_at);
  const reviewed_at = timestamp(item.reviewed_at);
  const appealed_at = timestamp(item.appealed_at);
  const closed_at = timestamp(item.closed_at);
  const due_at = timestamp(item.due_at);
  check2(Boolean(reference) === Boolean(submitted_at));
  check2((!reviewed_at || submitted_at) && (!appealed_at || reviewed_at) && (!closed_at || appealed_at));
  check2(Boolean(due_at) === !!(reference && (!reviewed_at || appealed_at && !closed_at)));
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
function rewardSupport(send) {
  return async (input) => {
    let body;
    switch (input.action) {
      case "recent":
        body = input.before === void 0 ? { action: "recent" } : { action: "recent", before: ref2(input.before) };
        break;
      case "report":
        body = { action: "report", event: ref2(input.event) };
        break;
      case "appeal":
        body = { action: "appeal", event: ref2(input.event), reference: ref2(input.reference) };
        break;
      default:
        throw new TypeError("Invalid reward support action");
    }
    const data = await send("engagement/me/reward-support", body);
    check2(Array.isArray(data?.items) && data.items.length <= 20);
    const { more, reply_hours } = data;
    check2(typeof more === "boolean" && (!more || data.items.length === 20));
    check2(Number.isSafeInteger(reply_hours) && reply_hours >= 0 && reply_hours <= 720);
    const items = data.items.map(review);
    check2(new Set(items.map((item) => item.event)).size === items.length);
    if (body.action !== "recent") {
      const item = items[0];
      check2(items.length === 1 && item && item.event === body.event && item.reference);
      if (body.action === "appeal") check2(item.reference === body.reference && item.appealed_at);
    }
    return { items, more, reply_hours };
  };
}

// src/engagement/server.ts
var count = (n) => Number.isSafeInteger(n) && n >= 0;
var positive = (n) => count(n) && n > 0;
var uuid = (v) => typeof v === "string" && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v) && /[1-9a-f]/i.test(v);
async function dailyAppPick(get, locale = "und") {
  const tag = typeof locale === "string" && locale.length <= 35 && /^[A-Za-z]{2,8}(-[A-Za-z0-9]{1,8})*$/.test(locale) ? locale : "und";
  const pick = await get("engagement/picks/daily?locale=" + tag);
  if (!pick || typeof pick.picks_enabled !== "boolean" || typeof pick.can_save !== "boolean" || !/^\d{4}-\d{2}-\d{2}$/.test(pick.day) || !Number.isFinite(Date.parse(pick.day)) || new Date(pick.day).toISOString().slice(0, 10) !== pick.day || pick.listing_id !== null && !uuid(pick.listing_id))
    throw Error("Invalid daily pick");
  return {
    day: pick.day,
    picks_enabled: pick.picks_enabled,
    can_save: pick.can_save,
    listing_id: pick.picks_enabled ? pick.listing_id : null
  };
}
function isProgram(value) {
  const p = value;
  return !!p && typeof p.enabled === "boolean" && typeof p.redeem_enabled === "boolean" && typeof p.unit === "string" && !!p.unit && typeof p.sku === "string" && !!p.sku && positive(p.price) && positive(p.revision) && positive(p.daily_amount) && Array.isArray(p.amounts) && p.amounts.length === 7 && p.amounts.every(positive);
}
function confirmedDays(state) {
  if (!count(state.days) || !Array.isArray(state.pending) || state.pending.length >= 30) return null;
  let days = state.days;
  for (const entry of state.pending) {
    if (!Array.isArray(entry) || !positive(entry[0]) || typeof entry[2] !== "string" || !entry[2]) return null;
    if (entry[1] === null) days--;
    else if (typeof entry[1] !== "string" || !entry[1]) return null;
  }
  return count(days) ? days : null;
}
function rewardLevel(days, thresholds) {
  if (!count(days) || !thresholds.every((n, i2) => positive(n) && n > (thresholds[i2 - 1] ?? 0))) {
    throw new RangeError("Expected confirmed days and ascending level thresholds");
  }
  const i = thresholds.findIndex((n) => days < n);
  const next = thresholds[i] ?? null;
  return { level: i < 0 ? thresholds.length + 1 : i + 1, days, next, remaining: next === null ? 0 : next - days };
}
function dailyRewards(send) {
  const path = "engagement/daily-rewards";
  async function submit(request) {
    const { user } = request;
    if (!uuid(user)) throw new TypeError("Expected an app member UUID");
    let body;
    switch (request.action) {
      case "win": {
        const { proof, occurred_at, guest } = request;
        if (typeof proof !== "string" || !/^[a-f0-9]{64}$/.test(proof) || typeof occurred_at !== "string" || !Number.isFinite(Date.parse(occurred_at)) || new Date(occurred_at).toISOString() !== occurred_at || typeof guest !== "boolean")
          throw new TypeError("Expected a verified win and canonical UTC timestamp");
        body = { action: "win", user, proof, occurred_at, guest };
        break;
      }
      case "wallet":
        body = { action: "wallet", user };
        break;
      case "redeem": {
        const { sku, price } = request;
        if (typeof sku !== "string" || !sku || !positive(price))
          throw new TypeError("Expected a published item and price");
        body = { action: "redeem", user, sku, price };
        break;
      }
      default:
        throw new TypeError("Unknown reward command");
    }
    const s = await send(path, body);
    if (!isProgram(s?.program) || !count(s.days) || !count(s.streak) || s.streak > s.days || s.today !== null && !positive(s.today) || !Array.isArray(s.pending) || typeof s.owned !== "boolean" || !/^\d{4}-\d{2}-\d{2}$/.test(s.reset) || s.wallet !== null && (s.wallet?.unit !== s.program.unit || !count(s.wallet.available) || !count(s.wallet.reserved) || !Array.isArray(s.wallet.history) || !s.wallet.history.every(
      (h) => h && typeof h.receipt === "string" && !!h.receipt && Number.isSafeInteger(h.delta) && typeof h.at === "string" && Number.isFinite(Date.parse(h.at))
    ))) {
      throw new Error("Daily reward state unavailable");
    }
    return s;
  }
  return {
    submit,
    async program() {
      const response = await send(path, { action: "program" });
      if (isProgram(response)) return response;
      if (response?.enabled === false) return null;
      throw new Error("Invalid reward program");
    }
  };
}
function appStoreLink(appleId, attribution) {
  if (typeof appleId !== "string" || !/^[1-9][0-9]{0,19}$/.test(appleId)) throw new TypeError("Invalid Apple ID");
  const root = "https://apps.apple.com/app/";
  if (attribution?.consent !== true) return root + "id" + appleId;
  const { provider, campaign } = attribution;
  if (typeof provider !== "string" || !/^[1-9][0-9]{0,19}$/.test(provider) || typeof campaign !== "string" || !/^[a-zA-Z0-9_-]{1,40}$/.test(campaign))
    throw new TypeError("Invalid App Store campaign");
  return root + "apple-store/id" + appleId + "?pt=" + provider + "&ct=" + campaign + "&mt=8";
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  appStoreLink,
  confirmedDays,
  dailyAppPick,
  dailyRewards,
  marketplaceGifts,
  rewardLevel,
  rewardSupport
});
