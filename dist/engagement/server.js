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
  rewardLevel: () => rewardLevel
});
module.exports = __toCommonJS(server_exports);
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
  rewardLevel
});
