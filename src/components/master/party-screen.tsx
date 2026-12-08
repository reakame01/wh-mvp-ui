"use client";

import { useState } from "react";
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
  createCustomer,
  createSupplier,
  errorText,
  listCustomers,
  listSuppliers,
  toListParams,
  updateCustomer,
  updateSupplier,
  type Contact,
  type ListParams,
  type PagedResult,
} from "@/lib/api/master-data";
import { useSessionStore } from "@/stores/session-store";

type PartyKind = "supplier" | "customer";

const PARTY = {
  supplier: {
    title: "Suppliers",
    subtitle: "Manage inbound vendor records for purchase orders and goods receipts.",
    permission: "suppliers:write",
    codeLabel: "Supplier code",
    nameLabel: "Supplier name",
    addressLabel: "Address",
    newLabel: "New supplier",
    saveLabel: "Save supplier",
    noun: "supplier",
    empty: "No suppliers yet.",
    list: listSuppliers,
    create: createSupplier,
    update: updateSupplier,
  },
  customer: {
    title: "Customers",
    subtitle: "Manage B2B customer accounts for outbound sales orders and dispatch.",
    permission: "customers:write",
    codeLabel: "Customer code",
    nameLabel: "Customer name",
    addressLabel: "Shipping address",
    newLabel: "New customer",
    saveLabel: "Save customer",
    noun: "customer",
    empty: "No customers yet.",
    list: listCustomers,
    create: createCustomer,
    update: updateCustomer,
  },
} as const;

export function PartyScreen({ kind }: { kind: PartyKind }) {
  const config = PARTY[kind];
  const search = useMasterSearch();
  const state = search.list();
  const canWrite = useSessionStore((session) => session.permissions.includes(config.permission));
  const list = usePagedResource(
    toListParams(state),
    config.list as (params: ListParams) => Promise<PagedResult<Contact>>,
  );
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Contact | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const status = useStatusChange(
    (row: Contact) => config.update(row.id, { isActive: !row.isActive }),
    list.reload,
  );

  const openCreate = () => {
    setEditing(null);
    setCode("");
    setName("");
    setEmail("");
    setPhone("");
    setAddress("");
    setFormError(null);
    setOpen(true);
  };

  const openEdit = (row: Contact) => {
    setEditing(row);
    setCode(row.code);
    setName(row.name);
    setEmail(row.email ?? "");
    setPhone(row.phone ?? "");
    setAddress(row.address ?? "");
    setFormError(null);
    setOpen(true);
  };

  const save = () => {
    const nextName = name.trim();
    if (!editing && code.trim() === "") {
      setFormError("Enter a code");
      return;
    }
    if (nextName === "") {
      setFormError("Enter a name");
      return;
    }
    const optional = {
      email: email.trim(),
      phone: phone.trim(),
      address: address.trim(),
    };
    setPending(true);
    const request = editing
      ? config.update(editing.id, {
          name: nextName,
          email: optional.email ? optional.email : null,
          phone: optional.phone ? optional.phone : null,
          address: optional.address ? optional.address : null,
        })
      : config.create({
          code: code.trim(),
          name: nextName,
          ...(optional.email ? { email: optional.email } : {}),
          ...(optional.phone ? { phone: optional.phone } : {}),
          ...(optional.address ? { address: optional.address } : {}),
        });
    void request
      .then(() => {
        setOpen(false);
        if (!editing) {
          search.setList("", { ...state, sort: "default", page: 1 });
        }
        list.reload();
      })
      .catch((error: unknown) => {
        setFormError(errorText(error));
      })
      .finally(() => {
        setPending(false);
      });
  };

  return (
    <>
      <ListLayout
        title={config.title}
        subtitle={config.subtitle}
        action={canWrite ? <PrimaryButton onClick={openCreate}>{config.newLabel}</PrimaryButton> : undefined}
        searchPlaceholder="Code, name, or email"
        query={state}
        onQueryChange={(next) => search.setList("", next)}
        meta={list.meta}
        loadState={list.loadState}
        errorMessage={list.errorMessage}
        rows={list.rows}
        rowKey={(row) => row.id}
        emptyLabel={config.empty}
        columns={[
          { key: "code", header: "Code", render: (row) => <span className="font-mono text-mono-sm">{row.code}</span> },
          { key: "name", header: config.nameLabel, render: (row) => row.name },
          { key: "email", header: "Email", render: (row) => row.email ?? "—" },
          { key: "phone", header: "Phone", render: (row) => row.phone ?? "—" },
          { key: "address", header: "Address", render: (row) => row.address ?? "—" },
          { key: "status", header: "Status", render: (row) => <ActiveBadge active={row.isActive} /> },
          {
            key: "actions",
            header: "Actions",
            align: "right",
            render: (row) => (
              <RowActions
                canWrite={canWrite}
                active={row.isActive}
                onEdit={() => openEdit(row)}
                onToggle={() => status.ask(row)}
              />
            ),
          },
        ]}
      />
      <RecordDrawer
        open={open}
        title={editing ? `Edit ${editing.code}` : config.newLabel}
        saveLabel={config.saveLabel}
        pending={pending}
        error={formError}
        onClose={() => setOpen(false)}
        onSubmit={save}
      >
        <TextField id={`${kind}-code`} label={config.codeLabel} value={code} onChange={setCode} disabled={Boolean(editing)} />
        <TextField id={`${kind}-name`} label={config.nameLabel} value={name} onChange={setName} />
        <TextField id={`${kind}-email`} label="Email" value={email} onChange={setEmail} />
        <TextField id={`${kind}-phone`} label="Phone" value={phone} onChange={setPhone} />
        <TextArea id={`${kind}-address`} label={config.addressLabel} value={address} onChange={setAddress} />
      </RecordDrawer>
      <StatusDialog
        open={Boolean(status.row)}
        noun={config.noun}
        label={status.row?.code ?? ""}
        active={Boolean(status.row?.isActive)}
        pending={status.pending}
        error={status.error}
        onConfirm={status.confirm}
        onCancel={status.cancel}
      />
    </>
  );
}
