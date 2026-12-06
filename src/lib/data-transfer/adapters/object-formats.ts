import type { NewAccountInput } from "../../types";
import { asText, isRecord, normalizeAlgorithm, normalizeType } from "../normalization";
import { parseAccountArray } from "./generic-accounts";

/** Our own goose-2fa backup */
export function tryGoose2fa(json: Record<string, unknown>): NewAccountInput[] | null {
  if (json.app === "goose-2fa" && Array.isArray(json.accounts)) {
    return parseAccountArray(json.accounts);
  }
  return null;
}

/** 2FAS Authenticator backup: { "services": [...], "updatedAt": ..., "schemaVersion": ... } */
export function try2FAS(json: Record<string, unknown>): NewAccountInput[] | null {
  if (!Array.isArray(json.services)) return null;
  const results: NewAccountInput[] = [];
  for (const svc of json.services) {
    if (!isRecord(svc)) continue;
    const otp = isRecord(svc.otp) ? svc.otp : undefined;
    const secret = asText(otp?.secret ?? svc.secret);
    if (!secret) continue;

    results.push({
      name: asText(otp?.account ?? otp?.label ?? svc.name) || "Unknown",
      issuer: asText(otp?.issuer ?? svc.name),
      secret: secret.replace(/\s/g, "").toUpperCase(),
      type: normalizeType(otp?.tokenType ?? otp?.type),
      digits: parseInt(String(otp?.digits ?? 6), 10) || 6,
      period: parseInt(String(otp?.period ?? 30), 10) || 30,
      counter: parseInt(String(otp?.counter ?? 0), 10) || 0,
      algorithm: normalizeAlgorithm(otp?.algorithm),
    });
  }
  return results.length > 0 ? results : null;
}

/** Aegis Authenticator backup: { "version": N, "db": { "entries": [...] } } */
export function tryAegis(json: Record<string, unknown>): NewAccountInput[] | null {
  const db = isRecord(json.db) ? json.db : undefined;
  if (!db || !Array.isArray(db.entries)) return null;
  const results: NewAccountInput[] = [];
  for (const entry of db.entries) {
    if (!isRecord(entry)) continue;
    const info = isRecord(entry.info) ? entry.info : undefined;
    const secret = asText(info?.secret ?? entry.secret);
    if (!secret) continue;

    results.push({
      name: asText(entry.name) || "Unknown",
      issuer: asText(entry.issuer),
      secret: secret.replace(/\s/g, "").toUpperCase(),
      type: normalizeType(entry.type),
      digits: parseInt(String(info?.digits ?? 6), 10) || 6,
      period: parseInt(String(info?.period ?? 30), 10) || 30,
      counter: parseInt(String(info?.counter ?? 0), 10) || 0,
      algorithm: normalizeAlgorithm(info?.algo ?? info?.algorithm),
    });
  }
  return results.length > 0 ? results : null;
}
