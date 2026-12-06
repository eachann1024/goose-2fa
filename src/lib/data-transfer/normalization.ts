import { normalizeBase32Secret, normalizeNewAccountInput, normalizeOtpAlgorithm } from "../account-validation";
import type { NewAccountInput, OtpAlgorithm } from "../types";
export { normalizeGroups } from "../groups";

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function asText(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export function normalizeAlgorithm(alg: unknown): OtpAlgorithm {
  return normalizeOtpAlgorithm(alg) ?? "SHA-1";
}

export function normalizeType(t: unknown): "totp" | "hotp" {
  return typeof t === "string" && t.trim().toLowerCase() === "hotp" ? "hotp" : "totp";
}

export function isBase32Secret(text: string): boolean {
  return normalizeBase32Secret(text) !== null;
}

export function normalizeAccounts(values: unknown): NewAccountInput[] {
  if (!Array.isArray(values)) return [];
  return values
    .map(normalizeNewAccountInput)
    .filter((account): account is NewAccountInput => account !== null);
}
