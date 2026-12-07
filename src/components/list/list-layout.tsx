"use client";

import { FilterX, Search } from "lucide-react";
import { useState, type ReactNode } from "react";

export type ListColumn<Row> = {
  key: string;
  header: string;
  align?: "left" | "right";
  render: (row: Row) => ReactNode;
};

export function ListLayout<Row>({
  title,
  subtitle,
  action,
  columns,
  rows,
  rowKey,
  emptyLabel = "No records yet.",
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  columns: ListColumn<Row>[];
  rows: Row[];
  rowKey: (row: Row) => string;
  emptyLabel?: string;
}) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [sort, setSort] = useState("default");

  return (
    <section className="flex flex-col gap-5">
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

      <section
        aria-label="Filters"
        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-4 shadow-sm"
      >
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
          <div className="relative w-64">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-[18px] -translate-y-1/2 text-light-on-surface-variant"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search"
              aria-label={`Search ${title}`}
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest py-1.5 pr-3 pl-9 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-light-primary"
            />
          </div>
          <select
            aria-label="Filter by status"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            className="rounded border border-light-outline-variant bg-light-surface-container-lowest py-1.5 pr-8 pl-3 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
          >
            <option value="ALL">All statuses</option>
            <option value="ACTIVE">Active only</option>
            <option value="INACTIVE">Inactive only</option>
          </select>
          <select
            aria-label="Sort"
            value={sort}
            onChange={(event) => setSort(event.target.value)}
            className="rounded border border-light-outline-variant bg-light-surface-container-lowest py-1.5 pr-8 pl-3 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
          >
            <option value="default">Sort: Default</option>
            <option value="name">Sort: Name (A–Z)</option>
          </select>
        </div>
        <button
          type="button"
          onClick={() => {
            setSearch("");
            setStatus("ALL");
            setSort("default");
          }}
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
            {rows.length}
          </span>
        </div>
        {rows.length === 0 ? (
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
                {rows.map((row) => (
                  <tr key={rowKey(row)}>
                    {columns.map((column) => (
                      <td
                        key={column.key}
                        className={`px-4 py-3 font-body text-body-md text-light-on-surface ${column.align === "right" ? "text-right" : "text-left"}`}
                      >
                        {column.render(row)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex items-center justify-between gap-3 border-t border-light-outline-variant px-5 py-3">
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Page 1 of 1
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled
              className="rounded border border-light-outline-variant px-3 py-1.5 font-label text-label-md text-light-on-surface disabled:opacity-50"
            >
              Previous
            </button>
            <button
              type="button"
              disabled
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
