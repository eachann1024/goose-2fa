import { encodeBase32 } from "../../account-validation";
import type { NewAccountInput } from "../../types";
import { asText, isRecord, normalizeAlgorithm, normalizeType } from "../normalization";

/** andOTP backup: plain JSON array with { secret, issuer, label, type, algorithm, digits, period } */
export function tryAndOTP(arr: unknown[]): NewAccountInput[] | null {
  const first = arr.find(isRecord);
  if (!first || !("secret" in first)) return null;

  const results: NewAccountInput[] = [];
  for (const entry of arr) {
    if (!isRecord(entry)) continue;
    const secret = asText(entry.secret);
    if (!secret) continue;

    let name = asText(entry.label ?? entry.name ?? entry.account);
    let issuer = asText(entry.issuer ?? entry.issuerExt);

    // andOTP uses "Issuer:Account" format in label
    if (!issuer && name.includes(":")) {
      const idx = name.indexOf(":");
      issuer = name.slice(0, idx).trim();
      name = name.slice(idx + 1).trim();
    }

    results.push({
      name: name || issuer || "Unknown",
      issuer,
      secret: secret.replace(/\s/g, "").toUpperCase(),
      type: normalizeType(entry.type),
      digits: parseInt(String(entry.digits ?? 6), 10) || 6,
      period: parseInt(String(entry.period ?? entry.timer ?? 30), 10) || 30,
      counter: parseInt(String(entry.counter ?? 0), 10) || 0,
      algorithm: normalizeAlgorithm(entry.algorithm ?? entry.algo),
    });
  }
  return results.length > 0 ? results : null;
}

/** Raivo OTP backup: JSON array with { issuer, account, secret, algorithm, digits, kind, timer, counter } */
export function tryRaivo(arr: unknown[]): NewAccountInput[] | null {
  const first = arr.find(isRecord);
  if (!first || !("secret" in first) || !("kind" in first || "timer" in first)) return null;

  const results: NewAccountInput[] = [];
  for (const entry of arr) {
    if (!isRecord(entry)) continue;
    const secret = asText(entry.secret);
    if (!secret) continue;

    const issuer = asText(entry.issuer);
    results.push({
      name: asText(entry.account ?? entry.name ?? entry.label) || issuer || "Unknown",
      issuer,
      secret: secret.replace(/\s/g, "").toUpperCase(),
      type: normalizeType(entry.kind ?? entry.type),
      digits: parseInt(String(entry.digits ?? 6), 10) || 6,
      period: parseInt(String(entry.timer ?? entry.period ?? 30), 10) || 30,
      counter: parseInt(String(entry.counter ?? 0), 10) || 0,
      algorithm: normalizeAlgorithm(entry.algorithm),
    });
  }
  return results.length > 0 ? results : null;
}

/**
 * FreeOTP+ backup: JSON array with { issuerExt, label, secret (byte array or base32), algo, digits, period, type }
 * FreeOTP+ may encode secret as a JSON number array instead of base32 string.
 */
export function tryFreeOTP(arr: unknown[]): NewAccountInput[] | null {
  const first = arr.find(isRecord);
  if (!first || !("secret" in first) || !("issuerExt" in first || "issuerInt" in first)) return null;

  const results: NewAccountInput[] = [];
  for (const entry of arr) {
    if (!isRecord(entry)) continue;
    let secret = "";
    if (Array.isArray(entry.secret) && entry.secret.every((n): n is number => typeof n === "number" && Number.isFinite(n))) {
      secret = encodeBase32(entry.secret);
    } else if (typeof entry.secret === "string") {
      secret = entry.secret.replace(/\s/g, "").toUpperCase();
    }
    if (!secret) continue;

    const issuer = asText(entry.issuerExt ?? entry.issuerInt ?? entry.issuer);
    results.push({
      name: asText(entry.label ?? entry.name) || issuer || "Unknown",
      issuer,
      secret,
      type: normalizeType(entry.type),
      digits: parseInt(String(entry.digits ?? 6), 10) || 6,
      period: parseInt(String(entry.period ?? 30), 10) || 30,
      counter: parseInt(String(entry.counter ?? 0), 10) || 0,
      algorithm: normalizeAlgorithm(entry.algo ?? entry.algorithm),
    });
  }
  return results.length > 0 ? results : null;
}
