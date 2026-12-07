"use client";

import { useId, useState } from "react";

export type PickerOption = {
  value: string;
  label: string;
};

export function SearchablePicker({
  label,
  options,
  value,
  onChange,
  placeholder = "Search",
}: {
  label: string;
  options: PickerOption[];
  value: string | null;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  const listId = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);
  const needle = query.trim().toLowerCase();
  const matches = options.filter((option) =>
    option.label.toLowerCase().includes(needle),
  );

  return (
    <div className="relative flex flex-col gap-1.5">
      <label
        htmlFor={listId}
        className="font-label text-label-md text-light-on-surface"
      >
        {label}
      </label>
      <input
        id={listId}
        type="search"
        role="combobox"
        aria-expanded={open}
        aria-controls={`${listId}-options`}
        placeholder={selected ? selected.label : placeholder}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-light-primary"
      />
      {open ? (
        <ul
          id={`${listId}-options`}
          role="listbox"
          className="absolute top-full z-10 mt-1 max-h-56 w-full overflow-auto rounded border border-light-outline-variant bg-light-surface-container-lowest shadow-lg"
        >
          {matches.length === 0 ? (
            <li className="px-3 py-2 font-body text-body-sm text-light-on-surface-variant">
              No matches
            </li>
          ) : (
            matches.map((option) => (
              <li key={option.value} role="option" aria-selected={option.value === value}>
                <button
                  type="button"
                  className="w-full px-3 py-2 text-left font-body text-body-md text-light-on-surface hover:bg-light-surface-container-low"
                  onClick={() => {
                    onChange(option.value);
                    setQuery("");
                    setOpen(false);
                  }}
                >
                  {option.label}
                </button>
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  );
}
