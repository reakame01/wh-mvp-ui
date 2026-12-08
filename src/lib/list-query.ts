import type { ListQueryState } from "@/lib/api/master-data";

function listField(prefix: string, name: string): string {
  if (!prefix) {
    return name;
  }
  return `${prefix}${name.charAt(0).toUpperCase()}${name.slice(1)}`;
}

export function readListState(params: URLSearchParams, prefix = ""): ListQueryState {
  const status = params.get(listField(prefix, "status"));
  const page = Number(params.get(listField(prefix, "page")));
  return {
    search: params.get(listField(prefix, "search")) ?? "",
    status: status === "ACTIVE" || status === "INACTIVE" ? status : "ALL",
    sort: params.get(listField(prefix, "sort")) ?? "default",
    page: Number.isInteger(page) && page >= 1 ? page : 1,
  };
}

export function writeListState(
  params: URLSearchParams,
  prefix: string,
  state: ListQueryState,
): void {
  const set = (name: string, value: string | null) => {
    const key = listField(prefix, name);
    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }
  };
  set("search", state.search || null);
  set("status", state.status === "ALL" ? null : state.status);
  set("sort", state.sort === "default" ? null : state.sort);
  set("page", state.page > 1 ? String(state.page) : null);
}
