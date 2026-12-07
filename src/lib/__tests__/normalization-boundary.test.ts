import { beforeEach, describe, expect, it, vi } from "vitest";
import { encodeBase32, normalizeOtpAlgorithm } from "@/lib/account-validation";
import { parseImportData } from "@/lib/data-transfer";
import { MAX_GROUP_NAME_LENGTH, normalizeGroups } from "@/lib/groups";
import { parseOtpAuthUri } from "@/lib/otp";
import type { PlatformAdapter } from "@/platform/types";
import { initPlatform, useAccounts } from "@/stores/useAccounts";

function makeAdapter(loadGroups: PlatformAdapter["loadGroups"]): PlatformAdapter {
  return {
    loadAccounts: vi.fn(() => []),
    saveAccounts: vi.fn(),
    loadGroups,
    saveGroups: vi.fn(),
    copyText: vi.fn(),
    readClipboardText: vi.fn(() => ""),
    readClipboardImage: vi.fn(() => null),
    captureScreen: vi.fn(async () => null),
    saveToFile: vi.fn(() => true),
    readFromFile: vi.fn(() => null),
    hideWindow: vi.fn(),
    showWindow: vi.fn(),
    showNotification: vi.fn(),
  };
}

describe("分组单一规范化边界", () => {
  beforeEach(() => {
    localStorage.clear();
    useAccounts.setState({
      accounts: [],
      trash: [],
      groups: [],
      selectedGroup: null,
      groupOrder: [],
      loadStatus: "idle",
      loadError: null,
      syncEnabled: false,
      syncPath: "",
      syncStatus: "idle",
      syncError: null,
    });
  });

  it("平台存储加载分组时与导入/同步使用同一套规范化规则", async () => {
    const dirtyGroups = [
      { id: "", name: "空ID", order: 0, createdAt: 1 },
      { id: "blank-name", name: "   ", order: 1, createdAt: 1 },
      { id: "work", name: `  工作   ${"组".repeat(30)}  `, order: Number.NaN, createdAt: Number.POSITIVE_INFINITY },
      { id: "work", name: "重复ID", order: 99, createdAt: 2 },
    ];
    initPlatform(makeAdapter(() => dirtyGroups as unknown as ReturnType<PlatformAdapter["loadGroups"]>));
    await useAccounts.getState().load();

    const loaded = useAccounts.getState().groups;
    expect(loaded).toHaveLength(1);
    expect(loaded[0]?.id).toBe("work");
    expect(loaded[0]?.name).toBe(`工作 ${"组".repeat(30)}`.slice(0, MAX_GROUP_NAME_LENGTH));
    expect(Number.isFinite(loaded[0]?.order)).toBe(true);
    expect(Number.isFinite(loaded[0]?.createdAt)).toBe(true);
  });
});

describe("不可信 JSON 导入适配器边界防护", () => {
  it("跳过数组中的 null/原始值元素并容忍非字符串字段，不因单条脏数据丢弃整份备份", () => {
    const secret = "JBSWY3DPEHPK3PXP";

    const andOtp = parseImportData(JSON.stringify([
      null,
      42,
      { secret, label: 12345, issuer: "GitHub", type: 99, algorithm: { bad: true } },
    ]));
    expect(andOtp).toHaveLength(1);
    expect(andOtp?.[0]?.secret).toBe(secret);
    expect(andOtp?.[0]?.algorithm).toBe("SHA-1");

    const raivo = parseImportData(JSON.stringify([
      null,
      { secret, issuer: "GitHub", account: "alice", kind: "TOTP", timer: 30, algorithm: "sha-256" },
    ]));
    expect(raivo).toHaveLength(1);
    expect(raivo?.[0]?.algorithm).toBe("SHA-256");

    const freeOtp = parseImportData(JSON.stringify([
      null,
      {
        issuerExt: "FreeOTP",
        label: "alice",
        secret: [72, 101, 108, 108, 111, 33, -34, -83, -66, -17],
        algo: "SHA512",
        type: "TOTP",
      },
    ]));
    expect(freeOtp).toHaveLength(1);
    expect(freeOtp?.[0]?.secret).toBe("JBSWY3DPEHPK3PXP");
    expect(freeOtp?.[0]?.algorithm).toBe("SHA-512");

    const twoFas = parseImportData(JSON.stringify({
      services: [
        null,
        "broken",
        { name: "GitHub", otp: { secret, account: "alice", algorithm: "SHA256" } },
      ],
    }));
    expect(twoFas).toHaveLength(1);
    expect(twoFas?.[0]?.algorithm).toBe("SHA-256");

    const aegis = parseImportData(JSON.stringify({
      version: 1,
      db: {
        entries: [
          null,
          { name: "alice", issuer: "Aegis", type: "totp", info: { secret, algo: "SHA1" } },
        ],
      },
    }));
    expect(aegis).toHaveLength(1);
    expect(aegis?.[0]?.secret).toBe(secret);
  });
});

describe("算法与 Base32 单一事实源", () => {
  it("统一规范化 OTP 算法并拒绝未知或非字符串算法", () => {
    expect(normalizeOtpAlgorithm(undefined)).toBe("SHA-1");
    expect(normalizeOtpAlgorithm("")).toBe("SHA-1");
    expect(normalizeOtpAlgorithm("sha1")).toBe("SHA-1");
    expect(normalizeOtpAlgorithm(" SHA256 ")).toBe("SHA-256");
    expect(normalizeOtpAlgorithm("sha-512")).toBe("SHA-512");
    expect(normalizeOtpAlgorithm("MD5")).toBeNull();
    expect(normalizeOtpAlgorithm(123)).toBeNull();

    expect(parseOtpAuthUri("otpauth://totp/GitHub:alice?secret=JBSWY3DPEHPK3PXP&algorithm=sha256")?.algorithm).toBe("SHA-256");
    expect(parseOtpAuthUri("otpauth://totp/GitHub:alice?secret=JBSWY3DPEHPK3PXP&algorithm=MD5")).toBeNull();
  });

  it("encodeBase32 同时兼容无符号 Uint8Array 与 FreeOTP 有符号字节数组", () => {
    const unsigned = new Uint8Array([0x48, 0x65, 0x6c, 0x6c, 0x6f, 0x21, 0xde, 0xad, 0xbe, 0xef]);
    const signed = [72, 101, 108, 108, 111, 33, -34, -83, -66, -17];
    expect(encodeBase32(unsigned)).toBe("JBSWY3DPEHPK3PXP");
    expect(encodeBase32(signed)).toBe("JBSWY3DPEHPK3PXP");
  });

  it("normalizeGroups 过滤非法条目、去重并裁切超长分组名", () => {
    const groups = normalizeGroups([
      null,
      [],
      { id: "  ", name: "空" },
      { id: "g1", name: "  A   B  ", order: 3, createdAt: 10 },
      { id: "g1", name: "重复" },
    ]);
    expect(groups).toEqual([{ id: "g1", name: "A B", order: 3, createdAt: 10 }]);
  });
});
