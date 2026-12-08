"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { DecimalField } from "@/components/forms/decimal-field";
import { SearchablePicker } from "@/components/forms/searchable-picker";
import {
  ListLayout,
  useMasterSearch,
  usePagedResource,
  writeListState,
  type SortOption,
} from "@/components/list/list-layout";
import {
  ActiveBadge,
  PrimaryButton,
  RecordDrawer,
  RowActions,
  StatusDialog,
  TextField,
  useStatusChange,
} from "@/components/master/record-drawer";
import {
  PICKER_PAGE_SIZE,
  createProduct,
  errorText,
  formatTimestamp,
  listCategories,
  listEveryPage,
  listProducts,
  toListParams,
  updateProduct,
  type Category,
  type Product,
} from "@/lib/api/master-data";
import { useSessionStore } from "@/stores/session-store";

const DECIMAL = /^\d+(\.\d{1,4})?$/;

const PRODUCT_SORT: SortOption[] = [
  { value: "default", label: "Sort: Created (Newest)" },
  { value: "name", label: "Sort: Name (A–Z)" },
  { value: "sku", label: "Sort: SKU (A–Z)" },
];

function imageSrc(url: string): string | null {
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function ImagePreview({ url }: { url: string }) {
  const src = imageSrc(url);
  if (!src) {
    return null;
  }
  return (
    <Image
      src={src}
      alt=""
      width={64}
      height={64}
      unoptimized
      className="size-16 rounded border border-light-outline-variant object-cover"
    />
  );
}

export function ProductScreen() {
  const search = useMasterSearch();
  const state = search.list();
  const categoryId = search.param("categoryId");
  const canWrite = useSessionStore((session) => session.permissions.includes("products:write"));
  const list = usePagedResource(
    toListParams(state, { categoryId: categoryId || undefined }),
    listProducts,
  );
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoryError, setCategoryError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [sku, setSku] = useState("");
  const [barcode, setBarcode] = useState("");
  const [name, setName] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [unit, setUnit] = useState("");
  const [reorderPoint, setReorderPoint] = useState("");
  const [standardCost, setStandardCost] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const status = useStatusChange(
    (row: Product) => updateProduct(row.id, { isActive: !row.isActive }),
    list.reload,
  );

  useEffect(() => {
    let cancelled = false;
    void listEveryPage((page) => listCategories({ page, pageSize: PICKER_PAGE_SIZE }))
      .then((rows) => {
        if (!cancelled) {
          setCategories(rows);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setCategoryError(errorText(error));
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const categoryName = (id: string) => categories.find((category) => category.id === id)?.name ?? id;

  const openCreate = () => {
    setEditing(null);
    setSku("");
    setBarcode("");
    setName("");
    setSelectedCategory("");
    setUnit("");
    setReorderPoint("");
    setStandardCost("");
    setImageUrl("");
    setFormError(null);
    setOpen(true);
  };

  const openEdit = (row: Product) => {
    setEditing(row);
    setSku(row.sku);
    setBarcode(row.barcode ?? "");
    setName(row.name);
    setSelectedCategory(row.categoryId);
    setUnit(row.unit);
    setReorderPoint(row.reorderPoint);
    setStandardCost(row.standardCost);
    setImageUrl(row.imageUrl ?? "");
    setFormError(null);
    setOpen(true);
  };

  const save = () => {
    const nextSku = sku.trim();
    const nextName = name.trim();
    const nextUnit = unit.trim();
    const nextReorder = reorderPoint.trim();
    const nextCost = standardCost.trim();
    if (!editing && nextSku === "") {
      setFormError("Enter a SKU");
      return;
    }
    if (nextName === "") {
      setFormError("Enter a name");
      return;
    }
    if (selectedCategory === "") {
      setFormError("Enter a category");
      return;
    }
    if (nextUnit === "") {
      setFormError("Enter a unit");
      return;
    }
    if (!DECIMAL.test(nextReorder)) {
      setFormError("Enter a reorder point");
      return;
    }
    if (editing && nextCost === "" && editing.standardCost.trim() !== "") {
      setStandardCost(editing.standardCost);
      setFormError("Standard cost cannot be cleared");
      return;
    }
    if (nextCost !== "" && !DECIMAL.test(nextCost)) {
      setFormError("Enter a standard cost");
      return;
    }
    const nextBarcode = barcode.trim();
    const nextImage = imageUrl.trim();
    setPending(true);
    const request = editing
      ? updateProduct(editing.id, {
          name: nextName,
          categoryId: selectedCategory,
          unit: nextUnit,
          reorderPoint: nextReorder,
          barcode: nextBarcode ? nextBarcode : null,
          imageUrl: nextImage ? nextImage : null,
          ...(nextCost ? { standardCost: nextCost } : {}),
        })
      : createProduct({
          sku: nextSku,
          name: nextName,
          categoryId: selectedCategory,
          unit: nextUnit,
          reorderPoint: nextReorder,
          ...(nextBarcode ? { barcode: nextBarcode } : {}),
          ...(nextCost ? { standardCost: nextCost } : {}),
          ...(nextImage ? { imageUrl: nextImage } : {}),
        });
    void request
      .then(() => {
        setOpen(false);
        if (!editing) {
          search.setList("", { ...state, sort: "default", page: 1 });
        }
        list.reload();
      })
      .catch((error: unknown) => setFormError(errorText(error)))
      .finally(() => setPending(false));
  };

  return (
    <>
      <ListLayout
        title="Products"
        subtitle="Master product catalog, reorder points, and standard unit costs (THB)."
        action={canWrite ? <PrimaryButton onClick={openCreate}>New product</PrimaryButton> : undefined}
        searchPlaceholder="Search SKU, barcode, or name"
        sortOptions={PRODUCT_SORT}
        query={state}
        onQueryChange={(next) => search.setList("", next)}
        onClear={() => {
          search.update((params) => {
            writeListState(params, "", { search: "", status: "ALL", sort: "default", page: 1 });
            params.delete("categoryId");
          });
        }}
        extraFilters={
          <select
            aria-label="Filter by category"
            value={categoryId}
            onChange={(event) => {
              const value = event.target.value;
              search.update((params) => {
                writeListState(params, "", { ...state, page: 1 });
                if (value) {
                  params.set("categoryId", value);
                } else {
                  params.delete("categoryId");
                }
              });
            }}
            className="rounded border border-light-outline-variant bg-light-surface-container-lowest py-1.5 pr-8 pl-3 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
          >
            <option value="">All categories</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        }
        meta={list.meta}
        loadState={list.loadState}
        errorMessage={list.errorMessage}
        rows={list.rows}
        rowKey={(row) => row.id}
        emptyLabel="No products yet."
        columns={[
          {
            key: "sku",
            header: "SKU",
            render: (row) => (
              <span className="inline-flex items-center gap-2">
                <ImagePreview url={row.imageUrl ?? ""} />
                <span className="font-mono text-mono-sm">{row.sku}</span>
              </span>
            ),
          },
          { key: "name", header: "Product name", render: (row) => row.name },
          { key: "category", header: "Category", render: (row) => categoryName(row.categoryId) },
          { key: "unit", header: "Unit", render: (row) => row.unit },
          { key: "reorder", header: "Reorder point", align: "right", render: (row) => row.reorderPoint },
          { key: "cost", header: "Std cost (THB)", align: "right", render: (row) => row.standardCost },
          { key: "status", header: "Status", render: (row) => <ActiveBadge active={row.isActive} /> },
          { key: "created", header: "Created", render: (row) => formatTimestamp(row.createdAt) },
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
      {categoryError ? (
        <p role="alert" className="mt-3 font-body text-body-md text-light-error">
          {categoryError}
        </p>
      ) : null}
      <RecordDrawer
        open={open}
        title={editing ? `Edit ${editing.sku}` : "New product"}
        saveLabel="Save product"
        pending={pending}
        error={formError}
        onClose={() => setOpen(false)}
        onSubmit={save}
      >
        <TextField id="product-image" label="Image URL" value={imageUrl} onChange={setImageUrl} />
        <ImagePreview url={imageUrl} />
        <TextField id="product-sku" label="SKU" value={sku} onChange={setSku} disabled={Boolean(editing)} />
        <TextField id="product-barcode" label="Barcode" value={barcode} onChange={setBarcode} />
        <TextField id="product-name" label="Product name" value={name} onChange={setName} />
        <SearchablePicker
          label="Category"
          options={categories.map((category) => ({
            value: category.id,
            label: category.isActive ? category.name : `${category.name} (inactive)`,
          }))}
          value={selectedCategory}
          onChange={setSelectedCategory}
          placeholder="Select a category"
        />
        <TextField id="product-unit" label="Unit" value={unit} onChange={setUnit} />
        <DecimalField id="product-reorder" label="Reorder point" value={reorderPoint} onChange={setReorderPoint} />
        <DecimalField id="product-cost" label="Standard cost (THB)" value={standardCost} onChange={setStandardCost} />
      </RecordDrawer>
      <StatusDialog
        open={Boolean(status.row)}
        noun="product"
        label={status.row?.sku ?? ""}
        active={Boolean(status.row?.isActive)}
        pending={status.pending}
        error={status.error}
        onConfirm={status.confirm}
        onCancel={status.cancel}
      />
    </>
  );
}
