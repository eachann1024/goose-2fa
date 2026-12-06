import type { NewAccountInput } from "../../types";
import { asText, isRecord, normalizeAlgorithm, normalizeType } from "../normalization";

/** Generic fallback: any JSON array or object with accounts that have a "secret" field */
export function parseAccountArray(arr: unknown[]): NewAccountInput[] {
  const results: NewAccountInput[] = [];
  for (const entry of arr) {
    if (!isRecord(entry)) continue;
    const secret = asText(entry.secret);
    if (!secret) continue;

    let name = asText(entry.name ?? entry.label ?? entry.account);
    let issuer = asText(entry.issuer ?? entry.issuerExt);

    if (!issuer && name.includes(":")) {
      const idx = name.indexOf(":");
      issuer = name.slice(0, idx).trim();
      name = name.slice(idx + 1).trim();
    }

    results.push({
      name: name || issuer || "Unknown",
      issuer,
      secret: secret.replace(/\s/g, "").toUpperCase(),
      type: normalizeType(entry.type ?? entry.tokenType ?? entry.kind),
      digits: parseInt(String(entry.digits ?? 6), 10) || 6,
      period: parseInt(String(entry.period ?? entry.timer ?? 30), 10) || 30,
      counter: parseInt(String(entry.counter ?? 0), 10) || 0,
      algorithm: normalizeAlgorithm(entry.algorithm ?? entry.algo),
    });
  }
  return results;
}
