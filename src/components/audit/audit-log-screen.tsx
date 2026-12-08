"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ListLayout,
  SEARCH_COMMIT_MS,
  useMasterSearch,
  usePagedResource,
  writeListState,
  type SortOption,
} from "@/components/list/list-layout";
import { PAGE_COPY } from "@/components/shell/navigation";
import { errorText, formatTimestamp } from "@/lib/api/master-data";
import {
  AUDIT_ACTIONS,
  AUDIT_ENTITY_TYPES,
  AUDIT_PAGE_SIZE,
  actionsFor,
  actorLabel,
  auditListIssue,
  getAuditLog,
  listAuditLogs,
  type AuditEntityType,
  type AuditLog,
} from "@/lib/api/audit";

const SORT_OPTIONS: SortOption[] = [
  { value: "default", label: "Sort: Occurred (Newest)" },
  { value: "occurredAt:asc", label: "Sort: Occurred (Oldest)" },
];

const FIELD =
  "rounded border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-1.5 font-mono text-mono-sm text-light-on-surface focus:border-light-primary focus:ring-light-primary";

const FILTER_KEYS = ["entityType", "action", "actorUserId", "entityId", "requestId", "from", "to"];

export function AuditLogScreen() {
  const search = useMasterSearch();
  const listState = search.list();
  const entityType = search.param("entityType");
  const action = search.param("action");
  const actorUserId = search.param("actorUserId");
  const entityId = search.param("entityId");
  const requestId = search.param("requestId");
  const from = search.param("from");
  const to = search.param("to");
  const entry = search.param("entry");
  const detailToken = useRef(0);
  const openedEntry = useRef("");
  const [detail, setDetail] = useState<AuditLog | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [detailPending, setDetailPending] = useState(false);
  const query = {
    page: listState.page,
    pageSize: AUDIT_PAGE_SIZE,
    sort: listState.sort,
    entityType,
    action,
    actorUserId,
    entityId,
    requestId,
    from,
    to,
  };
  const issue = auditListIssue(query);
  const logs = usePagedResource(issue ? null : query, listAuditLogs);
  const actionOptions = entityType ? actionsFor(entityType) : AUDIT_ACTIONS;
  const selectedAction = actionOptions.includes(action) ? action : "";

  const setFilter = (key: string, value: string) => {
    search.update((params) => {
      writeListState(params, "", { ...listState, page: 1 });
      if (value) {
        params.set(key, value);
      } else {
        params.delete(key);
      }
    });
  };
  const actorField = useDebouncedParam(actorUserId, (value) => setFilter("actorUserId", value));
  const entityField = useDebouncedParam(entityId, (value) => setFilter("entityId", value));
  const requestField = useDebouncedParam(requestId, (value) => setFilter("requestId", value));

  const openEntry = (id: string) => {
    const token = detailToken.current + 1;
    detailToken.current = token;
    setDetailError(null);
    setDetailPending(true);
    setDetail(null);
    void getAuditLog(id)
      .then((row) => {
        if (detailToken.current === token) {
          setDetail(row);
        }
      })
      .catch((error: unknown) => {
        if (detailToken.current === token) {
          setDetail(null);
          setDetailError(errorText(error));
        }
      })
      .finally(() => {
        if (detailToken.current === token) {
          setDetailPending(false);
        }
      });
  };

  useEffect(() => {
    if (!entry) {
      openedEntry.current = "";
      return;
    }
    if (openedEntry.current === entry) {
      return;
    }
    openedEntry.current = entry;
    openEntry(entry);
  }, [entry]);

  const closeEntry = () => {
    detailToken.current += 1;
    openedEntry.current = entry;
    setDetail(null);
    setDetailError(null);
    setDetailPending(false);
    if (entry) {
      search.update((params) => {
        params.delete("entry");
      });
    }
  };

  const setEntityType = (value: string) => {
    search.update((params) => {
      writeListState(params, "", { ...listState, page: 1 });
      if (value) {
        params.set("entityType", value);
      } else {
        params.delete("entityType");
      }
      const current = params.get("action");
      if (current && value && !actionsFor(value).includes(current)) {
        params.delete("action");
      }
    });
  };

  const balances = balanceEffects(detail?.metadata ?? null);
  const movementIds = movementIdList(detail?.metadata ?? null);

  return (
    <>
    <ListLayout
      title="Audit log"
      subtitle={PAGE_COPY["/audit-log"].description}
      showSearch={false}
      showStatus={false}
      sortOptions={SORT_OPTIONS}
      query={listState}
      onQueryChange={(next) => search.setList("", next)}
      onClear={() => {
        actorField.reset();
        entityField.reset();
        requestField.reset();
        search.update((params) => {
          writeListState(params, "", { search: "", status: "ALL", sort: "default", page: 1 });
          for (const key of FILTER_KEYS) {
            params.delete(key);
          }
        });
      }}
      extraFilters={
        <>
          <select
            aria-label="Filter by entity type"
            className={FIELD}
            value={AUDIT_ENTITY_TYPES.includes(entityType as AuditEntityType) ? entityType : ""}
            onChange={(event) => setEntityType(event.target.value)}
          >
            <option value="">All entity types</option>
            {AUDIT_ENTITY_TYPES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by action"
            className={FIELD}
            value={selectedAction}
            onChange={(event) => setFilter("action", event.target.value)}
          >
            <option value="">All actions</option>
            {actionOptions.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
          <input
            aria-label="Actor user id"
            value={actorField.draft}
            onChange={(event) => actorField.setDraft(event.target.value)}
            placeholder="Actor user id"
            className={FIELD}
          />
          <input
            aria-label="Entity id"
            value={entityField.draft}
            onChange={(event) => entityField.setDraft(event.target.value)}
            placeholder="Entity id"
            className={FIELD}
          />
          <input
            aria-label="Request id"
            value={requestField.draft}
            onChange={(event) => requestField.setDraft(event.target.value)}
            placeholder="Request id"
            className={FIELD}
          />
          <input
            type="date"
            aria-label="From date"
            value={from}
            onChange={(event) => setFilter("from", event.target.value)}
            className={FIELD}
          />
          <input
            type="date"
            aria-label="To date"
            value={to}
            onChange={(event) => setFilter("to", event.target.value)}
            className={FIELD}
          />
        </>
      }
      meta={logs.meta}
      loadState={issue ? "error" : logs.loadState}
      errorMessage={issue ?? logs.errorMessage}
      rows={issue ? [] : logs.rows}
      rowKey={(row) => row.id}
      emptyLabel="No audit log entries match these filters."
      selectedKey={entry}
      onRowClick={(row) => {
        search.update((params) => {
          params.set("entry", row.id);
        });
      }}
      columns={[
        { key: "time", header: "Time", render: (row) => formatTimestamp(row.occurredAt) },
        { key: "actor", header: "Actor", render: (row) => actorLabel(row.actor) },
        {
          key: "action",
          header: "Action",
          render: (row) => <span className="font-mono text-mono-sm">{row.action}</span>,
        },
        {
          key: "entityType",
          header: "Entity type",
          render: (row) => <span className="font-mono text-mono-sm">{row.entityType}</span>,
        },
        {
          key: "entityId",
          header: "Entity id",
          render: (row) => <span className="font-mono text-mono-sm">{row.entityId ?? "—"}</span>,
        },
        {
          key: "requestId",
          header: "Request id",
          render: (row) => <span className="font-mono text-mono-sm">{row.requestId ?? "—"}</span>,
        },
      ]}
    />
    <AuditDrawer
      open={detail !== null || detailError !== null || detailPending}
      title={detail?.action ?? "Audit entry"}
      subtitle={detail ? formatTimestamp(detail.occurredAt) : undefined}
      onClose={closeEntry}
    >
      {detailPending ? <p className="font-body text-body-md text-light-on-surface-variant">Loading…</p> : null}
      {detailError ? (
        <p role="alert" className="font-body text-body-md text-light-error">
          {detailError}
        </p>
      ) : null}
      {detail ? (
        <div className="flex flex-col gap-4">
          <dl className="grid grid-cols-2 gap-4">
            <DrawerField label="Actor">{actorLabel(detail.actor)}</DrawerField>
            <DrawerField label="Action">
              <span className="font-mono text-mono-sm">{detail.action}</span>
            </DrawerField>
            <DrawerField label="Entity">
              <span className="font-mono text-mono-sm">
                {detail.entityType}
                {detail.entityId ? ` · ${detail.entityId}` : ""}
              </span>
            </DrawerField>
            <DrawerField label="Request id">
              <span className="font-mono text-mono-sm">{detail.requestId ?? "—"}</span>
            </DrawerField>
          </dl>
          <div className="grid gap-4 md:grid-cols-2">
            <JsonBlock label="Before" value={detail.before} />
            <JsonBlock label="After" value={detail.after} />
          </div>
          {balances ? (
            <div className="flex flex-col gap-2">
              <h3 className="font-label text-label-sm text-light-on-surface-variant uppercase">Stock effects</h3>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-light-outline-variant">
                      {["Product", "Bin", "On hand before", "Reserved before", "On hand after", "Reserved after"].map(
                        (header) => (
                          <th
                            key={header}
                            scope="col"
                            className="px-2 py-1.5 font-label text-label-sm text-light-on-surface-variant"
                          >
                            {header}
                          </th>
                        ),
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {balances.map((row, index) => (
                      <tr key={`${row.productId}-${row.locationId}-${index}`} className="border-b border-light-outline-variant">
                        <td className="px-2 py-1.5 font-mono text-mono-sm">{row.productId}</td>
                        <td className="px-2 py-1.5 font-mono text-mono-sm">{row.locationId}</td>
                        <td className="px-2 py-1.5 font-mono text-mono-sm">{row.beforeOnHand}</td>
                        <td className="px-2 py-1.5 font-mono text-mono-sm">{row.beforeReserved}</td>
                        <td className="px-2 py-1.5 font-mono text-mono-sm">{row.afterOnHand}</td>
                        <td className="px-2 py-1.5 font-mono text-mono-sm">{row.afterReserved}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {movementIds ? (
                <p className="font-mono text-mono-sm text-light-on-surface">
                  Movements: {movementIds.join(", ")}
                </p>
              ) : null}
            </div>
          ) : null}
          {detail.metadata ? <JsonBlock label="Metadata" value={detail.metadata} /> : null}
        </div>
      ) : null}
    </AuditDrawer>
    </>
  );
}

function useDebouncedParam(urlValue: string, commit: (value: string) => void) {
  const [draft, setDraft] = useState(urlValue);
  const [seen, setSeen] = useState(urlValue);
  const [pending, setPending] = useState(urlValue);
  const commitRef = useRef(commit);
  useEffect(() => {
    commitRef.current = commit;
  });
  if (seen !== urlValue) {
    setSeen(urlValue);
    if (pending !== urlValue) {
      setPending(urlValue);
      setDraft(urlValue);
    }
  }
  useEffect(() => {
    if (draft === urlValue) {
      return;
    }
    const timer = window.setTimeout(() => {
      setPending(draft);
      commitRef.current(draft);
    }, SEARCH_COMMIT_MS);
    return () => window.clearTimeout(timer);
  }, [draft, urlValue]);
  const reset = () => {
    setPending("");
    setDraft("");
  };
  return { draft, setDraft, reset };
}

function AuditDrawer({
  open,
  title,
  subtitle,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  if (!open) {
    return null;
  }
  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-light-on-surface/40" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="audit-drawer-title"
        className="flex h-full w-full max-w-4xl flex-col border-l border-light-outline-variant bg-light-surface-container-lowest shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-light-outline-variant px-6 py-4">
          <div>
            <h2 id="audit-drawer-title" className="font-headline text-headline-sm text-light-on-surface">
              {title}
            </h2>
            {subtitle ? (
              <p className="mt-0.5 font-body text-body-sm text-light-on-surface-variant">{subtitle}</p>
            ) : null}
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="rounded px-2 py-1 font-label text-label-md text-light-on-surface-variant hover:bg-light-surface-container-low"
          >
            Close
          </button>
        </div>
        <div className="flex flex-1 flex-col gap-4 overflow-auto p-6">{children}</div>
      </div>
    </div>
  );
}

function DrawerField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="font-label text-label-sm text-light-on-surface-variant uppercase">{label}</dt>
      <dd className="mt-0.5 font-body text-body-md text-light-on-surface">{children}</dd>
    </div>
  );
}

function JsonBlock({ label, value }: { label: string; value: unknown }) {
  return (
    <section className="flex min-w-0 flex-col gap-1">
      <h3 className="font-label text-label-sm text-light-on-surface-variant uppercase">{label}</h3>
      <pre className="overflow-auto rounded border border-light-outline-variant bg-light-surface-container-low p-3 font-mono text-mono-sm text-light-on-surface">
        {JSON.stringify(value, null, 2)}
      </pre>
    </section>
  );
}

type BalanceRow = {
  productId: string;
  locationId: string;
  beforeOnHand: string;
  beforeReserved: string;
  afterOnHand: string;
  afterReserved: string;
};

function balanceEffects(metadata: Record<string, unknown> | null): BalanceRow[] | null {
  if (!metadata || !Array.isArray(metadata.balances)) {
    return null;
  }
  return metadata.balances.map((item) => {
    const row = recordOf(item);
    const before = recordOf(row?.before);
    const after = recordOf(row?.after);
    return {
      productId: textOf(row?.productId),
      locationId: textOf(row?.locationId),
      beforeOnHand: textOf(before?.onHand),
      beforeReserved: textOf(before?.reserved),
      afterOnHand: textOf(after?.onHand),
      afterReserved: textOf(after?.reserved),
    };
  });
}

function movementIdList(metadata: Record<string, unknown> | null): string[] | null {
  if (!metadata || !Array.isArray(metadata.movementIds)) {
    return null;
  }
  const ids = metadata.movementIds.filter((item): item is string => typeof item === "string");
  return ids.length > 0 ? ids : null;
}

function recordOf(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

function textOf(value: unknown): string {
  return typeof value === "string" && value ? value : "—";
}
