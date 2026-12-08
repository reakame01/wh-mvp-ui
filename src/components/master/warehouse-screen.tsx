"use client";

import { useCallback, useEffect, useState } from "react";
import { SearchablePicker } from "@/components/forms/searchable-picker";
import { ListLayout, useMasterSearch, usePagedResource } from "@/components/list/list-layout";
import {
  ActiveBadge,
  PrimaryButton,
  RecordDrawer,
  RowActions,
  StatusDialog,
  TextArea,
  TextField,
  useStatusChange,
} from "@/components/master/record-drawer";
import {
  PICKER_PAGE_SIZE,
  createLocation,
  createWarehouse,
  errorText,
  formatTimestamp,
  getWarehouse,
  listEveryPage,
  listWarehouseLocations,
  listWarehouses,
  toListParams,
  updateLocation,
  updateWarehouse,
  type ListParams,
  type Location,
  type Warehouse,
} from "@/lib/api/master-data";
import { useSessionStore } from "@/stores/session-store";

export function WarehouseScreen() {
  const search = useMasterSearch();
  const { setParam } = search;
  const state = search.list();
  const binState = search.list("bin");
  const selectedId = search.param("warehouse");
  const permissions = useSessionStore((session) => session.permissions);
  const canWriteWarehouse = permissions.includes("warehouses:write");
  const canWriteLocation = permissions.includes("locations:write");
  const warehouses = usePagedResource(toListParams(state), listWarehouses);
  const loadBins = useCallback(
    (params: ListParams) => listWarehouseLocations(selectedId, params),
    [selectedId],
  );
  const bins = usePagedResource(selectedId ? toListParams(binState) : null, loadBins, selectedId);
  const [tab, setTab] = useState<"bins" | "details">("bins");
  const [detail, setDetail] = useState<Warehouse | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [detailToken, setDetailToken] = useState(0);
  const [parents, setParents] = useState<Location[]>([]);
  const [parentToken, setParentToken] = useState(0);

  const [warehouseOpen, setWarehouseOpen] = useState(false);
  const [editingWarehouse, setEditingWarehouse] = useState<Warehouse | null>(null);
  const [warehouseCode, setWarehouseCode] = useState("");
  const [warehouseName, setWarehouseName] = useState("");
  const [warehouseAddress, setWarehouseAddress] = useState("");
  const [warehouseError, setWarehouseError] = useState<string | null>(null);
  const [warehousePending, setWarehousePending] = useState(false);

  const [binOpen, setBinOpen] = useState(false);
  const [editingBin, setEditingBin] = useState<Location | null>(null);
  const [binCode, setBinCode] = useState("");
  const [binName, setBinName] = useState("");
  const [parentId, setParentId] = useState("");
  const [binError, setBinError] = useState<string | null>(null);
  const [binPending, setBinPending] = useState(false);

  const warehouseStatus = useStatusChange(
    (row: Warehouse) => updateWarehouse(row.id, { isActive: !row.isActive }),
    () => {
      warehouses.reload();
      setDetailToken((token) => token + 1);
    },
  );
  const binStatus = useStatusChange(
    (row: Location) => updateLocation(row.id, { isActive: !row.isActive }),
    () => {
      bins.reload();
      setParentToken((token) => token + 1);
    },
  );

  useEffect(() => {
    if (warehouses.loadState !== "ready" || selectedId || warehouses.rows.length === 0) {
      return;
    }
    setParam("warehouse", warehouses.rows[0].id);
  }, [setParam, selectedId, warehouses.loadState, warehouses.rows]);

  useEffect(() => {
    if (!selectedId) {
      return;
    }
    let cancelled = false;
    void getWarehouse(selectedId)
      .then((warehouse) => {
        if (!cancelled) {
          setDetail(warehouse);
          setDetailError(null);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setDetail(null);
          setDetailError(errorText(error));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [detailToken, selectedId]);

  useEffect(() => {
    if (!selectedId) {
      return;
    }
    let cancelled = false;
    void listEveryPage((page) =>
      listWarehouseLocations(selectedId, { page, pageSize: PICKER_PAGE_SIZE }),
    )
      .then((rows) => {
        if (!cancelled) {
          setParents(rows);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setParents([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [parentToken, selectedId]);

  const openWarehouse = (row: Warehouse | null) => {
    setEditingWarehouse(row);
    setWarehouseCode(row?.code ?? "");
    setWarehouseName(row?.name ?? "");
    setWarehouseAddress(row?.address ?? "");
    setWarehouseError(null);
    setWarehouseOpen(true);
  };

  const saveWarehouse = () => {
    const nextName = warehouseName.trim();
    if (!editingWarehouse && warehouseCode.trim() === "") {
      setWarehouseError("Enter a code");
      return;
    }
    if (nextName === "") {
      setWarehouseError("Enter a name");
      return;
    }
    const nextAddress = warehouseAddress.trim();
    setWarehousePending(true);
    const request = editingWarehouse
      ? updateWarehouse(editingWarehouse.id, {
          name: nextName,
          address: nextAddress ? nextAddress : null,
        })
      : createWarehouse({
          code: warehouseCode.trim(),
          name: nextName,
          ...(nextAddress ? { address: nextAddress } : {}),
        });
    void request
      .then((warehouse) => {
        setWarehouseOpen(false);
        if (!editingWarehouse) {
          search.update((params) => {
            params.set("warehouse", warehouse.id);
            params.delete("page");
            params.delete("sort");
          });
        }
        warehouses.reload();
        setDetailToken((token) => token + 1);
      })
      .catch((error: unknown) => setWarehouseError(errorText(error)))
      .finally(() => setWarehousePending(false));
  };

  const openBin = (row: Location | null) => {
    setEditingBin(row);
    setBinCode(row?.code ?? "");
    setBinName(row?.name ?? "");
    setParentId(row?.parentLocationId ?? "");
    setBinError(null);
    setBinOpen(true);
  };

  const saveBin = () => {
    const nextName = binName.trim();
    if (!editingBin && binCode.trim() === "") {
      setBinError("Enter a code");
      return;
    }
    if (nextName === "") {
      setBinError("Enter a name");
      return;
    }
    setBinPending(true);
    const request = editingBin
      ? updateLocation(editingBin.id, {
          name: nextName,
          parentLocationId: parentId ? parentId : null,
        })
      : createLocation({
          warehouseId: selectedId,
          code: binCode.trim(),
          name: nextName,
          ...(parentId ? { parentLocationId: parentId } : {}),
        });
    void request
      .then(() => {
        setBinOpen(false);
        if (!editingBin) {
          search.setList("bin", { ...binState, sort: "default", page: 1 });
        }
        bins.reload();
        setParentToken((token) => token + 1);
      })
      .catch((error: unknown) => setBinError(errorText(error)))
      .finally(() => setBinPending(false));
  };

  const parentOptions = [
    { value: "", label: "No parent" },
    ...parents
      .filter((location) => location.id !== editingBin?.id)
      .map((location) => ({ value: location.id, label: `${location.code} · ${location.name}` })),
  ];

  return (
    <>
      <ListLayout
        title="Warehouses & bins"
        subtitle="Manage facility master data and bin hierarchies. Select a warehouse to inspect or add bins."
        action={
          canWriteWarehouse ? (
            <PrimaryButton onClick={() => openWarehouse(null)}>New warehouse</PrimaryButton>
          ) : undefined
        }
        searchPlaceholder="Code, name, or address"
        query={state}
        onQueryChange={(next) => search.setList("", next)}
        meta={warehouses.meta}
        loadState={warehouses.loadState}
        errorMessage={warehouses.errorMessage}
        rows={warehouses.rows}
        rowKey={(row) => row.id}
        selectedKey={selectedId}
        onRowClick={(row) => search.setParam("warehouse", row.id)}
        emptyLabel="No warehouses yet."
        columns={[
          { key: "code", header: "Code", render: (row) => <span className="font-mono text-mono-sm">{row.code}</span> },
          { key: "name", header: "Warehouse name", render: (row) => row.name },
          { key: "address", header: "Address", render: (row) => row.address ?? "—" },
          { key: "status", header: "Status", render: (row) => <ActiveBadge active={row.isActive} /> },
          {
            key: "actions",
            header: "Action",
            align: "right",
            render: (row) => (
              <RowActions
                canWrite={canWriteWarehouse}
                active={row.isActive}
                onEdit={() => openWarehouse(row)}
                onToggle={() => warehouseStatus.ask(row)}
              />
            ),
          },
        ]}
      />

      {selectedId ? (
        <section className="mt-5 overflow-hidden rounded-lg border border-light-outline-variant bg-light-surface-container-lowest shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-light-outline-variant px-6 py-4">
            <div>
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                {detail ? `${detail.code} · ${detail.name}` : "Warehouse"}
              </h2>
              {detail?.address ? (
                <p className="mt-0.5 font-body text-body-sm text-light-on-surface-variant">{detail.address}</p>
              ) : null}
            </div>
            {detail && canWriteWarehouse ? (
              <button
                type="button"
                onClick={() => openWarehouse(detail)}
                className="rounded border border-light-outline-variant px-3 py-1.5 font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low"
              >
                Edit warehouse
              </button>
            ) : null}
          </div>
          {detailError ? (
            <p role="alert" className="px-6 py-8 text-center font-body text-body-md text-light-error">
              {detailError}
            </p>
          ) : (
            <>
              <div className="flex gap-6 border-b border-light-outline-variant bg-light-surface-container-low px-6" role="tablist">
                <button type="button" role="tab" aria-selected={tab === "bins"} onClick={() => setTab("bins")} className={`border-b-2 py-3 font-label text-label-lg ${tab === "bins" ? "border-light-primary text-light-primary" : "border-transparent text-light-on-surface-variant"}`}>
                  Bins
                </button>
                <button type="button" role="tab" aria-selected={tab === "details"} onClick={() => setTab("details")} className={`border-b-2 py-3 font-label text-label-lg ${tab === "details" ? "border-light-primary text-light-primary" : "border-transparent text-light-on-surface-variant"}`}>
                  Details
                </button>
              </div>
              {tab === "bins" ? (
                <div className="p-4">
                  <ListLayout
                    embedded
                    title="Bins"
                    searchPlaceholder="Bin code or name"
                    action={
                      canWriteLocation ? <PrimaryButton onClick={() => openBin(null)}>New bin</PrimaryButton> : undefined
                    }
                    query={binState}
                    onQueryChange={(next) => search.setList("bin", next)}
                    meta={bins.meta}
                    loadState={bins.loadState}
                    errorMessage={bins.errorMessage}
                    rows={bins.rows}
                    rowKey={(row) => row.id}
                    emptyLabel="No bins yet."
                    columns={[
                      { key: "code", header: "Bin code", render: (row) => <span className="font-mono text-mono-sm">{row.code}</span> },
                      { key: "name", header: "Location name", render: (row) => row.name },
                      {
                        key: "parent",
                        header: "Parent location",
                        render: (row) => parents.find((parent) => parent.id === row.parentLocationId)?.code ?? "—",
                      },
                      { key: "status", header: "Status", render: (row) => <ActiveBadge active={row.isActive} /> },
                      {
                        key: "actions",
                        header: "Actions",
                        align: "right",
                        render: (row) => (
                          <RowActions
                            canWrite={canWriteLocation}
                            active={row.isActive}
                            onEdit={() => openBin(row)}
                            onToggle={() => binStatus.ask(row)}
                          />
                        ),
                      },
                    ]}
                  />
                </div>
              ) : detail ? (
                <dl className="grid gap-6 p-6 sm:grid-cols-3">
                  <div>
                    <dt className="font-label text-label-sm text-light-on-surface-variant uppercase">Warehouse code</dt>
                    <dd className="mt-1 font-mono text-mono-md text-light-on-surface">{detail.code}</dd>
                  </div>
                  <div>
                    <dt className="font-label text-label-sm text-light-on-surface-variant uppercase">Warehouse name</dt>
                    <dd className="mt-1 font-body text-body-md text-light-on-surface">{detail.name}</dd>
                  </div>
                  <div>
                    <dt className="font-label text-label-sm text-light-on-surface-variant uppercase">Created at</dt>
                    <dd className="mt-1 font-mono text-mono-sm text-light-on-surface">{formatTimestamp(detail.createdAt)}</dd>
                  </div>
                  <div className="sm:col-span-3">
                    <dt className="font-label text-label-sm text-light-on-surface-variant uppercase">Street address</dt>
                    <dd className="mt-1 font-body text-body-md text-light-on-surface">{detail.address ?? "—"}</dd>
                  </div>
                </dl>
              ) : (
                <p className="px-6 py-8 text-center font-body text-body-md text-light-on-surface-variant">Loading…</p>
              )}
            </>
          )}
        </section>
      ) : null}

      <RecordDrawer
        open={warehouseOpen}
        title={editingWarehouse ? `Edit ${editingWarehouse.code}` : "New warehouse"}
        saveLabel="Save warehouse"
        pending={warehousePending}
        error={warehouseError}
        onClose={() => setWarehouseOpen(false)}
        onSubmit={saveWarehouse}
      >
        <TextField id="warehouse-code" label="Warehouse code" value={warehouseCode} onChange={setWarehouseCode} disabled={Boolean(editingWarehouse)} />
        <TextField id="warehouse-name" label="Warehouse name" value={warehouseName} onChange={setWarehouseName} />
        <TextArea id="warehouse-address" label="Street address" value={warehouseAddress} onChange={setWarehouseAddress} />
      </RecordDrawer>
      <RecordDrawer
        open={binOpen}
        title={editingBin ? `Edit ${editingBin.code}` : "New bin"}
        saveLabel="Save bin"
        pending={binPending}
        error={binError}
        onClose={() => setBinOpen(false)}
        onSubmit={saveBin}
      >
        <TextField id="bin-code" label="Bin code" value={binCode} onChange={setBinCode} disabled={Boolean(editingBin)} />
        <TextField id="bin-name" label="Location name" value={binName} onChange={setBinName} />
        <SearchablePicker label="Parent location" options={parentOptions} value={parentId} onChange={setParentId} placeholder="No parent" />
      </RecordDrawer>
      <StatusDialog
        open={Boolean(warehouseStatus.row)}
        noun="warehouse"
        label={warehouseStatus.row?.code ?? ""}
        active={Boolean(warehouseStatus.row?.isActive)}
        pending={warehouseStatus.pending}
        error={warehouseStatus.error}
        onConfirm={warehouseStatus.confirm}
        onCancel={warehouseStatus.cancel}
      />
      <StatusDialog
        open={Boolean(binStatus.row)}
        noun="bin"
        label={binStatus.row?.code ?? ""}
        active={Boolean(binStatus.row?.isActive)}
        pending={binStatus.pending}
        error={binStatus.error}
        onConfirm={binStatus.confirm}
        onCancel={binStatus.cancel}
      />
    </>
  );
}
