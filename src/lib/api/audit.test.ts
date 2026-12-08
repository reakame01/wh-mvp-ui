import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ACTOR_ID_MESSAGE,
  AUDIT_ACTIONS,
  ENTITY_ID_MESSAGE,
  RANGE_MESSAGE,
  REQUEST_ID_MESSAGE,
  actionsFor,
  actorLabel,
  auditListIssue,
  getAuditLog,
  listAuditLogs,
} from "@/lib/api/audit";

const sixtyFive = "a".repeat(65);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("audit filters", () => {
  it("uses the API messages for a bad request id, a long id, and a reversed range", () => {
    expect(auditListIssue({ requestId: "bad id" })).toBe(REQUEST_ID_MESSAGE);
    expect(auditListIssue({ entityId: sixtyFive })).toBe(ENTITY_ID_MESSAGE);
    expect(auditListIssue({ actorUserId: ` ${sixtyFive} ` })).toBe(ACTOR_ID_MESSAGE);
    expect(auditListIssue({ from: "2026-12-09", to: "2026-12-08" })).toBe(RANGE_MESSAGE);
    expect(auditListIssue({ from: "2026-12-08", to: "2026-12-08" })).toBeNull();
    expect(auditListIssue({ from: "not-a-day" })).toBeNull();
  });

  it("limits actions to the entity type and labels the actor", () => {
    expect(actionsFor("USER")).toEqual(["USER_CREATED"]);
    expect(actionsFor("NOPE")).toEqual(AUDIT_ACTIONS);
    expect(actorLabel(null)).toBe("Unknown actor");
    expect(actorLabel({ userId: "u", email: "ada@warehouse.local", role: "Admin" })).toBe(
      "ada@warehouse.local · Admin",
    );
  });

  it("does not call the API for a bad filter, and codes only a bad range", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(listAuditLogs({ requestId: "bad id" })).rejects.toMatchObject({
      status: 400,
      code: undefined,
      message: REQUEST_ID_MESSAGE,
    });
    await expect(listAuditLogs({ from: "2026-12-09", to: "2026-12-08" })).rejects.toMatchObject({
      status: 400,
      code: "AUDIT_INVALID_FILTER",
      message: RANGE_MESSAGE,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends a valid filter and the exclusive end of the to day", async () => {
    const seen: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        seen.push(String(url));
        return new Response(JSON.stringify({ id: "log", data: [], meta: {} }), { status: 200 });
      }),
    );
    await listAuditLogs({
      entityType: "USER",
      action: "USER_CREATED",
      actorUserId: "user-1",
      entityId: "entity-1",
      requestId: "req.1",
      from: "2026-12-08",
      to: "2026-12-08",
      sort: "occurredAt:asc",
    });
    await listAuditLogs({
      entityType: "NOPE",
      action: "NOPE",
      sort: "default",
      actorUserId: " ",
      from: "not-a-day",
    });
    await getAuditLog("log/1");

    expect(seen[0]).toContain("entityType=USER");
    expect(seen[0]).toContain("action=USER_CREATED");
    expect(seen[0]).toContain("from=2026-12-08T00%3A00%3A00.000Z");
    expect(seen[0]).toContain("to=2026-12-09T00%3A00%3A00.000Z");
    expect(seen[0]).toContain("sort=occurredAt%3Aasc");
    expect(seen[1]).not.toContain("entityType=");
    expect(seen[1]).not.toContain("action=");
    expect(seen[1]).not.toContain("sort=");
    expect(seen[2]).toBe("/backend/audit-logs/log%2F1");
  });

  it("accepts ids at the length limit and rejects a request id past 128 characters", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ data: [], meta: {} }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const limit = "a".repeat(64);
    await listAuditLogs({ entityId: limit, actorUserId: limit, requestId: "a".repeat(128) });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(auditListIssue({ requestId: "a".repeat(129) })).toBe(REQUEST_ID_MESSAGE);
    expect(auditListIssue({ entityId: limit })).toBeNull();
  });
});
