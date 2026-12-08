import { describe, expect, it } from "vitest";
import { readListState, writeListState } from "@/lib/list-query";

describe("list query state", () => {
  it("reads a prefixed round trip and drops default values", () => {
    const params = new URLSearchParams("binSearch=bolt&binStatus=ACTIVE&binSort=code&binPage=3");
    expect(readListState(params, "bin")).toEqual({
      search: "bolt",
      status: "ACTIVE",
      sort: "code",
      page: 3,
    });

    writeListState(params, "bin", { search: "", status: "ALL", sort: "default", page: 1 });
    expect(params.toString()).toBe("");
  });

  it("falls back when status or page is not usable", () => {
    const params = new URLSearchParams("status=OPEN&page=0");
    expect(readListState(params)).toEqual({
      search: "",
      status: "ALL",
      sort: "default",
      page: 1,
    });
    expect(readListState(new URLSearchParams("page=1.5")).page).toBe(1);
    expect(readListState(new URLSearchParams("status=INACTIVE&page=2")).page).toBe(2);
  });

  it("writes only the values that differ from the defaults", () => {
    const params = new URLSearchParams();
    writeListState(params, "", {
      search: "nut",
      status: "INACTIVE",
      sort: "name",
      page: 4,
    });
    expect(params.get("search")).toBe("nut");
    expect(params.get("status")).toBe("INACTIVE");
    expect(params.get("sort")).toBe("name");
    expect(params.get("page")).toBe("4");
  });
});
