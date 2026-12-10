import { useEffect, useMemo, useState } from "react";
import { generateHOTP, generateTOTP } from "@/lib/otp";
import type { AccountData } from "@/lib/types";
import { useOtpStep } from "./otp-clock";

const MAX_CODE_CACHE = 256;
const codeCache = new Map<string, string>();

function readCachedCode(key: string): string | undefined {
  const value = codeCache.get(key);
  if (value === undefined) return undefined;
  codeCache.delete(key);
  codeCache.set(key, value);
  return value;
}

function writeCachedCode(key: string, code: string) {
  if (codeCache.has(key)) codeCache.delete(key);
  codeCache.set(key, code);
  if (codeCache.size > MAX_CODE_CACHE) {
    const oldest = codeCache.keys().next().value;
    if (oldest !== undefined) codeCache.delete(oldest);
  }
}

export function useOtpCode({ type, secret, counter, period, digits, algorithm }: AccountData): string {
  const timeBased = type === "totp";
  const interval = period || 30;
  const step = useOtpStep(interval, timeBased, counter);
  const cacheKey = `${timeBased ? "t" : "h"}\0${secret}\0${algorithm}\0${digits}\0${interval}\0${step}`;
  const cached = readCachedCode(cacheKey);
  const [result, setResult] = useState<{ key: string; code: string } | null>(null);
  const request = useMemo(
    () => ({ cacheKey, secret, digits, algorithm, step, interval, timeBased }),
    [cacheKey, secret, digits, algorithm, step, interval, timeBased],
  );

  useEffect(() => {
    if (readCachedCode(request.cacheKey) !== undefined) return;
    let active = true;
    const { cacheKey: key, secret, digits, algorithm, step, interval, timeBased } = request;
    const generate = async () => {
      try {
        const code = timeBased
          ? (await generateTOTP(secret, interval, digits, algorithm, step * interval)).code
          : await generateHOTP(secret, step, digits, algorithm);
        writeCachedCode(key, code);
        if (active) setResult({ key, code });
      } catch {
        if (active) setResult({ key, code: "ERROR" });
      }
    };
    void generate();
    return () => { active = false; };
  }, [request]);

  if (cached !== undefined) return cached;
  return result?.key === cacheKey ? result.code : "------";
}
