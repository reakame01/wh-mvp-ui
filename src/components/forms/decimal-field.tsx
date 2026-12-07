const MAX_DECIMAL_PLACES = 4;

export function limitDecimalPlaces(value: string): string {
  const cleaned = value.replace(/[^\d.]/g, "");
  const dot = cleaned.indexOf(".");
  if (dot === -1) {
    return cleaned;
  }
  const whole = cleaned.slice(0, dot);
  const fraction = cleaned
    .slice(dot + 1)
    .replaceAll(".", "")
    .slice(0, MAX_DECIMAL_PLACES);
  return `${whole}.${fraction}`;
}

export function DecimalField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-label text-label-md text-light-on-surface">
        {label}
      </label>
      <input
        id={id}
        inputMode="decimal"
        autoComplete="off"
        value={value}
        onChange={(event) => onChange(limitDecimalPlaces(event.target.value))}
        className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-mono-sm text-light-on-surface focus:border-light-primary focus:ring-light-primary"
      />
    </div>
  );
}
