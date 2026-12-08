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
  createCategory,
  errorText,
  formatTimestamp,
  listCategories,
  toListParams,
  updateCategory,
  type Category,
} from "@/lib/api/master-data";
import { useSessionStore } from "@/stores/session-store";

export function CategoryScreen() {
  const search = useMasterSearch();
  const state = search.list();
  const canWrite = useSessionStore((session) => session.permissions.includes("categories:write"));
  const list = usePagedResource(toListParams(state), listCategories);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const status = useStatusChange(
    (row: Category) => updateCategory(row.id, { isActive: !row.isActive }),
    list.reload,
  );

  const openCreate = () => {
    setEditing(null);
    setCode("");
    setName("");
    setDescription("");
    setFormError(null);
    setOpen(true);
  };

  const openEdit = (row: Category) => {
    setEditing(row);
    setCode(row.code);
    setName(row.name);
    setDescription(row.description ?? "");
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
    const nextDescription = description.trim();
    setPending(true);
    const request = editing
      ? updateCategory(editing.id, {
          name: nextName,
          description: nextDescription ? nextDescription : null,
        })
      : createCategory({
          code: code.trim(),
          name: nextName,
          ...(nextDescription ? { description: nextDescription } : {}),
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
        title="Categories"
        subtitle="Organize SKUs into product categories. Read for all roles; Manager or Admin can create or update."
        action={canWrite ? <PrimaryButton onClick={openCreate}>New category</PrimaryButton> : undefined}
        searchPlaceholder="Code or name"
        query={state}
        onQueryChange={(next) => search.setList("", next)}
        meta={list.meta}
        loadState={list.loadState}
        errorMessage={list.errorMessage}
        rows={list.rows}
        rowKey={(row) => row.id}
        emptyLabel="No categories yet."
        columns={[
          { key: "code", header: "Code", render: (row) => <span className="font-mono text-mono-sm">{row.code}</span> },
          { key: "name", header: "Category name", render: (row) => row.name },
          { key: "status", header: "Status", render: (row) => <ActiveBadge active={row.isActive} /> },
          { key: "created", header: "Created at", render: (row) => formatTimestamp(row.createdAt) },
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
        title={editing ? `Edit ${editing.code}` : "New category"}
        saveLabel="Save category"
        pending={pending}
        error={formError}
        onClose={() => setOpen(false)}
        onSubmit={save}
      >
        <TextField id="category-code" label="Category code" value={code} onChange={setCode} disabled={Boolean(editing)} />
        <TextField id="category-name" label="Category name" value={name} onChange={setName} />
        <TextArea id="category-description" label="Description" value={description} onChange={setDescription} />
      </RecordDrawer>
      <StatusDialog
        open={Boolean(status.row)}
        noun="category"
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
