import { describe, expect, it } from "bun:test";
import { healthPayload } from "../src/routes/health";

describe("health payload", () => {
  it("returns service status and an ISO timestamp", () => {
    const payload = healthPayload();
    expect(payload.status).toBe("ok");
    expect(Number.isNaN(Date.parse(payload.timestamp))).toBe(false);
    expect(typeof payload.version).toBe("string");
  });
});
