import { Suspense } from "react";
import { AuditLogScreen } from "@/components/audit/audit-log-screen";

export default function AuditLogPage() {
  return (
    <Suspense fallback={<p className="font-body text-body-md text-light-on-surface-variant">Loading…</p>}>
      <AuditLogScreen />
    </Suspense>
  );
}
