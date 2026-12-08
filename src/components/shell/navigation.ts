import type { LucideIcon } from "lucide-react";
import {
  ArrowLeftRight,
  Boxes,
  Factory,
  FolderOpen,
  LayoutDashboard,
  Package,
  ReceiptText,
  ShieldCheck,
  ShoppingCart,
  SlidersHorizontal,
  Store,
  Truck,
  Users,
  Warehouse,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  permission?: string;
};

export type NavGroup = {
  label?: string;
  items: NavItem[];
};

export const NAV_GROUPS: NavGroup[] = [
  {
    items: [
      { href: "/", label: "Dashboard", icon: LayoutDashboard },
    ],
  },
  {
    label: "Inventory",
    items: [
      { href: "/stock/balances", label: "Stock balances", icon: Boxes },
      { href: "/stock/movements", label: "Stock movements", icon: ReceiptText },
      { href: "/stock/adjustments", label: "Adjustments", icon: SlidersHorizontal },
    ],
  },
  {
    label: "Inbound",
    items: [
      { href: "/purchase-orders", label: "Purchase orders", icon: ShoppingCart },
      { href: "/goods-receipts", label: "Goods receipts", icon: Package },
    ],
  },
  {
    label: "Outbound",
    items: [
      { href: "/sales-orders", label: "Sales orders", icon: Truck },
      { href: "/transfers", label: "Transfers", icon: ArrowLeftRight },
    ],
  },
  {
    label: "Master data",
    items: [
      { href: "/products", label: "Products", icon: Package },
      { href: "/categories", label: "Categories", icon: FolderOpen },
      { href: "/warehouses", label: "Warehouses & bins", icon: Warehouse },
      { href: "/suppliers", label: "Suppliers", icon: Factory },
      { href: "/customers", label: "Customers", icon: Store },
    ],
  },
  {
    label: "Governance",
    items: [
      {
        href: "/audit-log",
        label: "Audit log",
        icon: ShieldCheck,
        permission: "audit:read",
      },
      {
        href: "/users",
        label: "Users",
        icon: Users,
        permission: "users:write",
      },
    ],
  },
];

export const STOCK_BALANCES_PATH = "/stock/balances";

export const ROUTE_PERMISSIONS: Record<string, string> = {
  "/audit-log": "audit:read",
  "/users": "users:write",
};

export const PAGE_COPY: Record<string, { title: string; description: string }> = {
  "/": {
    title: "Home",
    description:
      "Stock balances, the movement ledger, and adjustments are in Inventory. Purchase orders and goods receipts are in Inbound. Sales orders and transfers are in Outbound. The dashboard comes in a later slice.",
  },
  "/stock/balances": {
    title: "Stock balances",
    description: "On-hand, reserved, and available quantities for each product and bin.",
  },
  "/stock/movements": {
    title: "Stock movements",
    description: "Append-only ledger of receipts, issues, transfers, and adjustments.",
  },
  "/stock/adjustments": {
    title: "Adjustments",
    description: "Post a quantity change or a counted quantity, and review recent adjustments.",
  },
  "/purchase-orders": {
    title: "Purchase orders",
    description: "Draft, submit, and receive supplier orders.",
  },
  "/goods-receipts": {
    title: "Goods receipts",
    description: "Goods receipts posted against purchase orders.",
  },
  "/sales-orders": {
    title: "Sales orders",
    description: "Create a draft, allocate stock, pick, ship, and print the pick list.",
  },
  "/transfers": {
    title: "Transfers",
    description: "Create a draft, dispatch stock into transit, and receive it at the destination bins.",
  },
  "/products": {
    title: "Products",
    description: "SKU master data will be maintained here.",
  },
  "/categories": {
    title: "Categories",
    description: "Product categories will be maintained here.",
  },
  "/warehouses": {
    title: "Warehouses & bins",
    description: "Warehouses and bin locations will be maintained here.",
  },
  "/suppliers": {
    title: "Suppliers",
    description: "Supplier master data will be maintained here.",
  },
  "/customers": {
    title: "Customers",
    description: "Customer master data will be maintained here.",
  },
  "/audit-log": {
    title: "Audit log",
    description:
      "Read who changed what, with the before and after values and any per-bin stock effects.",
  },
  "/users": {
    title: "Users",
    description: "Warehouse user accounts will be created here.",
  },
};
