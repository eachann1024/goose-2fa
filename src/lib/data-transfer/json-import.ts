import type { NewAccountInput } from "../types";
import { tryGoose2fa, try2FAS, tryAegis } from "./adapters/object-formats";
import { tryAndOTP, tryRaivo, tryFreeOTP } from "./adapters/array-formats";
import { parseAccountArray } from "./adapters/generic-accounts";
import { isRecord } from "./normalization";

export function parseJsonAccounts(trimmed: string): NewAccountInput[] | null {
  try {
    const json: unknown = JSON.parse(trimmed);

    if (isRecord(json)) {
      const goose = tryGoose2fa(json);
      if (goose && goose.length > 0) return goose;

      const twofas = try2FAS(json);
      if (twofas && twofas.length > 0) return twofas;

      const aegis = tryAegis(json);
      if (aegis && aegis.length > 0) return aegis;

      const arr = json.accounts ?? json.entries ?? json.otp_parameters;
      if (Array.isArray(arr)) {
        const generic = parseAccountArray(arr);
        if (generic.length > 0) return generic;
      }
    }

    if (Array.isArray(json) && json.length > 0) {
      const andotp = tryAndOTP(json);
      if (andotp && andotp.length > 0) return andotp;

      const raivo = tryRaivo(json);
      if (raivo && raivo.length > 0) return raivo;

      const freeotp = tryFreeOTP(json);
      if (freeotp && freeotp.length > 0) return freeotp;

      const generic = parseAccountArray(json);
      if (generic.length > 0) return generic;
    }
  } catch {
    return null;
  }

  return null;
}
