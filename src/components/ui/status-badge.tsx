import type { ReactNode } from "react";

const TONE_CLASS = {
  success: "bg-light-secondary-container text-light-on-secondary-container",
  warning: "bg-light-warning-container text-light-on-warning-container",
  error: "bg-light-error-container text-light-on-error-container",
  info: "bg-light-info-container text-light-on-info-container",
  neutral: "bg-light-surface-container text-light-on-surface-variant",
} as const;

export type StatusTone = keyof typeof TONE_CLASS;

export function StatusBadge({
  tone,
  children,
}: {
  tone: StatusTone;
  children: ReactNode;
}) {
  return (
    <span
      role="status"
      className={`inline-flex items-center rounded-sm px-2 py-0.5 font-mono text-mono-sm ${TONE_CLASS[tone]}`}
    >
      {children}
    </span>
  );
}
