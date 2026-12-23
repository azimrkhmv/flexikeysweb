import { describe, expect, it } from "vitest";
import { appVersion, updateState } from "./nativeApp";

const PHONE = "Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36 Chrome/143.0.0.0 Mobile Safari/537.36";

describe("the Android app (B213)", () => {
  it("knows the app by its name, and a normal browser is not the app", () => {
    expect(appVersion(`${PHONE} FlexiKeysApp/1.2.3`)).toBe("1.2.3");
    expect(appVersion(PHONE)).toBeNull();
    expect(appVersion("")).toBeNull();
  });

  it("asks for an update only when the version is too old or a newer one is out", () => {
    const config = { minAppVersion: "1.2.0", latestAppVersion: "1.10.0" };
    expect(updateState("1.1.9", config)).toBe("must");
    expect(updateState("1.2.0", config)).toBe("can");
    expect(updateState("1.9.0", config)).toBe("can"); // 9 is less than 10: numbers, not letters
    expect(updateState("1.10.0", config)).toBeNull();
    expect(updateState("2.0.0", config)).toBeNull();
    expect(updateState(null, config)).toBeNull();
  });
});
