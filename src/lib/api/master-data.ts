import { ApiError, apiRequest } from "@/lib/api/client";

export const DEFAULT_PAGE_SIZE = 20;
export const PICKER_PAGE_SIZE = 100;

export type ListStatusFilter = "ALL" | "ACTIVE" | "INACTIVE";

export type ListQueryState = {
  search: string;
  status: ListStatusFilter;
  sort: string;
  page: number;
};

export type PageMeta = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

export type PagedResult<T> = {
  data: T[];
  meta: PageMeta;
};

export type ListParams = {
  page?: number;
  pageSize?: number;
  search?: string;
  sort?: string;
  isActive?: boolean;
  categoryId?: string;
};

export type Category = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type Contact = {
  id: string;
  code: string;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type Warehouse = {
  id: string;
  code: string;
  name: string;
  address: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type Location = {
  id: string;
  warehouseId: string;
  parentLocationId: string | null;
  code: string;
  name: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type Product = {
  id: string;
  sku: string;
  barcode: string | null;
  name: string;
  categoryId: string;
  unit: string;
  reorderPoint: string;
  standardCost: string;
  imageUrl: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export function toListParams(
  state: ListQueryState,
  extras?: { categoryId?: string; pageSize?: number },
): ListParams {
  const params: ListParams = {
    page: state.page,
    pageSize: extras?.pageSize ?? DEFAULT_PAGE_SIZE,
  };
  const search = state.search.trim();
  if (search) {
    params.search = search;
  }
  if (state.status === "ACTIVE") {
    params.isActive = true;
  }
  if (state.status === "INACTIVE") {
    params.isActive = false;
  }
  if (state.sort === "name") {
    params.sort = "name:asc";
  }
  if (state.sort === "code") {
    params.sort = "code:asc";
  }
  if (state.sort === "sku") {
    params.sort = "sku:asc";
  }
  if (extras?.categoryId) {
    params.categoryId = extras.categoryId;
  }
  return params;
}

export function errorText(error: unknown): string {
  if (!(error instanceof ApiError)) {
    return "Request failed";
  }
  const details = error.details;
  if (!details) {
    return error.message;
  }
  if ("onHand" in details) {
    return `${error.message} On hand ${details.onHand}, reserved ${details.reserved}, in transit ${details.inTransit}.`;
  }
  return `${error.message} Open purchase orders: ${details.count}.`;
}

export function formatTimestamp(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toISOString().slice(0, 16).replace("T", " ");
}

export async function listEveryPage<T>(
  load: (page: number) => Promise<PagedResult<T>>,
): Promise<T[]> {
  const first = await load(1);
  const rows = [...first.data];
  for (let page = 2; page <= first.meta.totalPages; page += 1) {
    const next = await load(page);
    rows.push(...next.data);
  }
  return rows;
}

function queryString(params: object): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) {
      continue;
    }
    search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

export function listCategories(params: ListParams): Promise<PagedResult<Category>> {
  return apiRequest<PagedResult<Category>>(`/categories${queryString(params)}`);
}

export function createCategory(body: {
  code: string;
  name: string;
  description?: string;
}): Promise<Category> {
  return apiRequest<Category>("/categories", { method: "POST", body });
}

export function updateCategory(
  id: string,
  body: { name?: string; description?: string | null; isActive?: boolean },
): Promise<Category> {
  return apiRequest<Category>(`/categories/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body,
  });
}

export function listSuppliers(params: ListParams): Promise<PagedResult<Contact>> {
  return apiRequest<PagedResult<Contact>>(`/suppliers${queryString(params)}`);
}

export function createSupplier(body: {
  code: string;
  name: string;
  email?: string;
  phone?: string;
  address?: string;
}): Promise<Contact> {
  return apiRequest<Contact>("/suppliers", { method: "POST", body });
}

export function updateSupplier(
  id: string,
  body: {
    name?: string;
    email?: string | null;
    phone?: string | null;
    address?: string | null;
    isActive?: boolean;
  },
): Promise<Contact> {
  return apiRequest<Contact>(`/suppliers/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body,
  });
}

export function listCustomers(params: ListParams): Promise<PagedResult<Contact>> {
  return apiRequest<PagedResult<Contact>>(`/customers${queryString(params)}`);
}

export function createCustomer(body: {
  code: string;
  name: string;
  email?: string;
  phone?: string;
  address?: string;
}): Promise<Contact> {
  return apiRequest<Contact>("/customers", { method: "POST", body });
}

export function updateCustomer(
  id: string,
  body: {
    name?: string;
    email?: string | null;
    phone?: string | null;
    address?: string | null;
    isActive?: boolean;
  },
): Promise<Contact> {
  return apiRequest<Contact>(`/customers/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body,
  });
}

export function listWarehouses(params: ListParams): Promise<PagedResult<Warehouse>> {
  return apiRequest<PagedResult<Warehouse>>(`/warehouses${queryString(params)}`);
}

export function createWarehouse(body: {
  code: string;
  name: string;
  address?: string;
}): Promise<Warehouse> {
  return apiRequest<Warehouse>("/warehouses", { method: "POST", body });
}

export function getWarehouse(id: string): Promise<Warehouse> {
  return apiRequest<Warehouse>(`/warehouses/${encodeURIComponent(id)}`);
}

export function updateWarehouse(
  id: string,
  body: { name?: string; address?: string | null; isActive?: boolean },
): Promise<Warehouse> {
  return apiRequest<Warehouse>(`/warehouses/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body,
  });
}

export function listWarehouseLocations(
  warehouseId: string,
  params: ListParams,
): Promise<PagedResult<Location>> {
  return apiRequest<PagedResult<Location>>(
    `/warehouses/${encodeURIComponent(warehouseId)}/locations${queryString(params)}`,
  );
}

export function createLocation(body: {
  warehouseId: string;
  code: string;
  name: string;
  parentLocationId?: string;
}): Promise<Location> {
  return apiRequest<Location>("/locations", { method: "POST", body });
}

export function updateLocation(
  id: string,
  body: { name?: string; parentLocationId?: string | null; isActive?: boolean },
): Promise<Location> {
  return apiRequest<Location>(`/locations/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body,
  });
}

export function listProducts(params: ListParams): Promise<PagedResult<Product>> {
  return apiRequest<PagedResult<Product>>(`/products${queryString(params)}`);
}

export function createProduct(body: {
  sku: string;
  barcode?: string;
  name: string;
  categoryId: string;
  unit: string;
  reorderPoint: string;
  standardCost?: string;
  imageUrl?: string;
}): Promise<Product> {
  return apiRequest<Product>("/products", { method: "POST", body });
}

export function updateProduct(
  id: string,
  body: {
    barcode?: string | null;
    name?: string;
    categoryId?: string;
    unit?: string;
    reorderPoint?: string;
    standardCost?: string;
    imageUrl?: string | null;
    isActive?: boolean;
  },
): Promise<Product> {
  return apiRequest<Product>(`/products/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body,
  });
}
