"use client";

import { ShieldCheck, Warehouse } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_GROUPS } from "@/components/shell/navigation";
import { useSessionStore } from "@/stores/session-store";

export function Sidebar() {
  const pathname = usePathname();
  const permissions = useSessionStore((state) => state.permissions);

  return (
    <aside className="flex w-60 shrink-0 flex-col justify-between border-r border-light-outline-variant bg-light-surface-container-lowest">
      <div>
        <div className="flex h-14 items-center gap-2.5 border-b border-light-outline-variant px-4">
          <div className="flex size-8 shrink-0 items-center justify-center rounded bg-light-primary text-light-on-primary">
            <Warehouse className="size-[18px]" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="font-title text-title-sm leading-tight text-light-on-surface">
              Northwind Storage Co.
            </p>
            <p className="font-mono text-mono-sm text-light-on-surface-variant">
              WMS Ledger
            </p>
          </div>
        </div>

        <nav aria-label="Primary navigation" className="flex flex-col gap-4 p-3">
          {NAV_GROUPS.map((group) => {
            const items = group.items.filter(
              (item) => !item.permission || permissions.includes(item.permission),
            );
            if (items.length === 0) {
              return null;
            }
            return (
              <div key={group.label ?? "home"} className="flex flex-col gap-1">
                {group.label ? (
                  <p className="px-2.5 font-label text-label-sm text-light-on-surface-variant uppercase">
                    {group.label}
                  </p>
                ) : null}
                {items.map((item) => {
                  const active =
                    item.href === "/"
                      ? pathname === "/"
                      : pathname === item.href || pathname.startsWith(`${item.href}/`);
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={
                        active
                          ? "flex items-center gap-2.5 rounded bg-light-primary-tint px-2.5 py-2 font-label text-label-lg text-light-on-primary-tint"
                          : "flex items-center gap-2.5 rounded px-2.5 py-1.5 font-label text-label-lg text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface"
                      }
                    >
                      <Icon className="size-[18px]" aria-hidden="true" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-light-outline-variant p-3">
        <div className="flex items-center gap-2 rounded bg-light-surface-container-low px-2.5 py-2">
          <ShieldCheck className="size-4 text-light-secondary" aria-hidden="true" />
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Append-only stock ledger
          </span>
        </div>
      </div>
    </aside>
  );
}
