"use client";

import { FilterX, Search } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  errorText,
  type ListQueryState,
  type ListStatusFilter,
  type PageMeta,
  type PagedResult,
} from "@/lib/api/master-data";

export type { ListQueryState, ListStatusFilter, PageMeta };

export type ListColumn<Row> = {
  key: string;
  header: string;
  align?: "left" | "right";
  render: (row: Row) => ReactNode;
};

export type SortOption = {
  value: string;
  label: string;
};

export type ListLoadState = "loading" | "error" | "ready";

const CODE_SORT_OPTIONS: SortOption[] = [
  { value: "default", label: "Sort: Created (Newest)" },
  { value: "name", label: "Sort: Name (A–Z)" },
  { value: "code", label: "Sort: Code (A–Z)" },
];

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

export function useMasterSearch() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const commit = useCallback(
    (next: URLSearchParams) => {
      const text = next.toString();
      router.replace(text ? `${pathname}?${text}` : pathname, { scroll: false });
    },
    [pathname, router],
  );
  const setList = useCallback(
    (prefix: string, next: ListQueryState) => {
      const merged = new URLSearchParams(params.toString());
      writeListState(merged, prefix, next);
      commit(merged);
    },
    [commit, params],
  );
  const setParam = useCallback(
    (key: string, value: string) => {
      const merged = new URLSearchParams(params.toString());
      if (value) {
        merged.set(key, value);
      } else {
        merged.delete(key);
      }
      commit(merged);
    },
    [commit, params],
  );
  const update = useCallback(
    (change: (params: URLSearchParams) => void) => {
      const merged = new URLSearchParams(params.toString());
      change(merged);
      commit(merged);
    },
    [commit, params],
  );

  return {
    list: (prefix = "") => readListState(params, prefix),
    param: (key: string) => params.get(key) ?? "",
    setList,
    setParam,
    update,
  };
}

const EMPTY_META: PageMeta = { page: 1, pageSize: 20, total: 0, totalPages: 0 };
export const SEARCH_COMMIT_MS = 300;

function pageMeta(params: object | null): PageMeta {
  if (!params) {
    return EMPTY_META;
  }
  const value = params as { page?: number; pageSize?: number };
  return {
    page: value.page ?? 1,
    pageSize: value.pageSize ?? 20,
    total: 0,
    totalPages: 0,
  };
}

export function usePagedResource<T, P extends object>(
  params: P | null,
  load: (params: P) => Promise<PagedResult<T>>,
  scopeKey = "",
) {
  const key = params ? JSON.stringify(params) : "";
  const [reloadToken, setReloadToken] = useState(0);
  const requestId = key ? `${scopeKey}|${key}#${reloadToken}` : "";
  const [snapshot, setSnapshot] = useState<{
    requestId: string;
    rows: T[];
    meta: PageMeta;
    loadState: ListLoadState;
    errorMessage: string | null;
  }>({
    requestId: "",
    rows: [],
    meta: EMPTY_META,
    loadState: "ready",
    errorMessage: null,
  });

  if (snapshot.requestId !== requestId) {
    setSnapshot({
      requestId,
      rows: [],
      meta: pageMeta(params),
      loadState: requestId ? "loading" : "ready",
      errorMessage: null,
    });
  }

  useEffect(() => {
    if (!key) {
      return;
    }
    let cancelled = false;
    void load(JSON.parse(key) as P)
      .then((page) => {
        if (cancelled) {
          return;
        }
        setSnapshot({
          requestId,
          rows: page.data,
          meta: page.meta,
          loadState: "ready",
          errorMessage: null,
        });
      })
      .catch((error: unknown) => {
        if (cancelled) {
          return;
        }
        setSnapshot({
          requestId,
          rows: [],
          meta: EMPTY_META,
          loadState: "error",
          errorMessage: errorText(error),
        });
      });
    return () => {
      cancelled = true;
    };
  }, [key, load, reloadToken, requestId]);

  return {
    rows: snapshot.rows,
    meta: snapshot.meta,
    loadState: snapshot.loadState,
    errorMessage: snapshot.errorMessage,
    reload: () => setReloadToken((token) => token + 1),
  };
}

export function ListLayout<Row>({
  title,
  subtitle,
  action,
  columns,
  rows,
  rowKey,
  emptyLabel = "No records yet.",
  query,
  onQueryChange,
  meta,
  loadState,
  errorMessage,
  searchPlaceholder = "Search",
  sortOptions = CODE_SORT_OPTIONS,
  extraFilters,
  onClear,
  onRowClick,
  selectedKey,
  embedded = false,
  showSearch = true,
  showStatus = true,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  columns: ListColumn<Row>[];
  rows: Row[];
  rowKey: (row: Row) => string;
  emptyLabel?: string;
  query: ListQueryState;
  onQueryChange: (next: ListQueryState) => void;
  meta: PageMeta;
  loadState: ListLoadState;
  errorMessage?: string | null;
  searchPlaceholder?: string;
  sortOptions?: SortOption[];
  extraFilters?: ReactNode;
  onClear?: () => void;
  onRowClick?: (row: Row) => void;
  selectedKey?: string | null;
  embedded?: boolean;
  showSearch?: boolean;
  showStatus?: boolean;
}) {
  const [draftSearch, setDraftSearch] = useState(query.search);
  const [seenUrlSearch, setSeenUrlSearch] = useState(query.search);
  const [pendingSearch, setPendingSearch] = useState(query.search);
  const queryRef = useRef(query);
  const onQueryChangeRef = useRef(onQueryChange);
  if (seenUrlSearch !== query.search) {
    setSeenUrlSearch(query.search);
    if (pendingSearch !== query.search) {
      setPendingSearch(query.search);
      setDraftSearch(query.search);
    }
  }
  useEffect(() => {
    queryRef.current = query;
    onQueryChangeRef.current = onQueryChange;
  });
  const update = (patch: Partial<ListQueryState>, resetPage: boolean) => {
    onQueryChange({
      ...query,
      ...patch,
      page: resetPage ? 1 : (patch.page ?? query.page),
    });
  };
  const clear = () => {
    setPendingSearch("");
    setDraftSearch("");
    if (onClear) {
      onClear();
      return;
    }
    update({ search: "", status: "ALL", sort: "default" }, true);
  };
  useEffect(() => {
    if (draftSearch === query.search) {
      return;
    }
    const timer = window.setTimeout(() => {
      setPendingSearch(draftSearch);
      onQueryChangeRef.current({
        ...queryRef.current,
        search: draftSearch,
        page: 1,
      });
    }, SEARCH_COMMIT_MS);
    return () => window.clearTimeout(timer);
  }, [draftSearch, query.search]);
  const page = meta.page || query.page || 1;
  const totalPages = meta.totalPages || 0;

  return (
    <section className="flex flex-col gap-5">
      {embedded ? null : (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-headline text-headline-md text-light-on-surface">{title}</h1>
            {subtitle ? (
              <p className="mt-0.5 font-body text-body-md text-light-on-surface-variant">
                {subtitle}
              </p>
            ) : null}
          </div>
          {action}
        </div>
      )}

      <section
        aria-label={embedded ? `${title} filters` : "Filters"}
        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-4 shadow-sm"
      >
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
          {showSearch ? (
            <div className="relative w-64">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-[18px] -translate-y-1/2 text-light-on-surface-variant"
                aria-hidden="true"
              />
              <input
                type="search"
                value={draftSearch}
                onChange={(event) => {
                  setPendingSearch(event.target.value);
                  setDraftSearch(event.target.value);
                }}
                placeholder={searchPlaceholder}
                aria-label={`Search ${title}`}
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest py-1.5 pr-3 pl-9 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-light-primary"
              />
            </div>
          ) : null}
          {showStatus ? (
            <select
              aria-label={`Filter ${title} by status`}
              value={query.status}
              onChange={(event) =>
                update({ status: event.target.value as ListStatusFilter }, true)
              }
              className="rounded border border-light-outline-variant bg-light-surface-container-lowest py-1.5 pr-8 pl-3 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
            >
              <option value="ALL">All statuses</option>
              <option value="ACTIVE">Active only</option>
              <option value="INACTIVE">Inactive only</option>
            </select>
          ) : null}
          <select
            aria-label={`Sort ${title}`}
            value={query.sort}
            onChange={(event) => update({ sort: event.target.value }, true)}
            className="rounded border border-light-outline-variant bg-light-surface-container-lowest py-1.5 pr-8 pl-3 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
          >
            {sortOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          {extraFilters}
          {embedded ? action : null}
        </div>
        <button
          type="button"
          onClick={clear}
          className="inline-flex items-center gap-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low"
        >
          <FilterX className="size-4" aria-hidden="true" />
          Clear filters
        </button>
      </section>

      <section className="flex flex-col overflow-hidden rounded-lg border border-light-outline-variant bg-light-surface-container-lowest shadow-sm">
        <div className="flex items-center justify-between gap-4 border-b border-light-outline-variant px-5 py-3.5">
          <h2 className="font-title text-title-md text-light-on-surface">{title}</h2>
          <span className="font-mono text-mono-sm text-light-on-surface-variant">
            {loadState === "ready" ? meta.total : "—"}
          </span>
        </div>
        {loadState === "loading" ? (
          <p className="px-5 py-10 text-center font-body text-body-md text-light-on-surface-variant">
            Loading…
          </p>
        ) : loadState === "error" ? (
          <p
            role="alert"
            className="px-5 py-10 text-center font-body text-body-md text-light-error"
          >
            {errorMessage ?? "Request failed"}
          </p>
        ) : rows.length === 0 ? (
          <p className="px-5 py-10 text-center font-body text-body-md text-light-on-surface-variant">
            {emptyLabel}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
                  {columns.map((column) => (
                    <th
                      key={column.key}
                      scope="col"
                      className={`px-4 py-2.5 font-label text-label-sm text-light-on-surface-variant uppercase ${column.align === "right" ? "text-right" : "text-left"}`}
                    >
                      {column.header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {rows.map((row) => {
                  const key = rowKey(row);
                  const selected = selectedKey === key;
                  return (
                    <tr
                      key={key}
                      className={selected ? "bg-light-primary-tint" : undefined}
                      onClick={onRowClick ? () => onRowClick(row) : undefined}
                    >
                      {columns.map((column) => (
                        <td
                          key={column.key}
                          className={`px-4 py-3 font-body text-body-md text-light-on-surface ${column.align === "right" ? "text-right" : "text-left"} ${onRowClick ? "cursor-pointer" : ""}`}
                        >
                          {column.render(row)}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex items-center justify-between gap-3 border-t border-light-outline-variant px-5 py-3">
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Page {page} of {Math.max(totalPages, 1)}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={loadState === "loading" || page <= 1}
              onClick={() => update({ page: page - 1 }, false)}
              className="rounded border border-light-outline-variant px-3 py-1.5 font-label text-label-md text-light-on-surface disabled:opacity-50"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={loadState === "loading" || page >= totalPages}
              onClick={() => update({ page: page + 1 }, false)}
              className="rounded border border-light-outline-variant px-3 py-1.5 font-label text-label-md text-light-on-surface disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      </section>
    </section>
  );
}
