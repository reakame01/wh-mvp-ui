"use client";

import { useEffect, useId, useRef, useState } from "react";

export type CatalogOption = {
  value: string;
  label: string;
};

const SEARCH_MS = 300;

export function CatalogFilter({
  ariaLabel,
  placeholder,
  selectedLabel,
  onSearch,
  onSelect,
  onClear,
}: {
  ariaLabel: string;
  placeholder: string;
  selectedLabel: string;
  onSearch: (query: string) => Promise<CatalogOption[]>;
  onSelect: (value: string) => void;
  onClear: () => void;
}) {
  const listId = useId();
  const [draft, setDraft] = useState("");
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState<CatalogOption[]>([]);
  const searchRef = useRef(onSearch);

  useEffect(() => {
    searchRef.current = onSearch;
  });

  useEffect(() => {
    if (!open) {
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void searchRef.current(draft)
        .then((next) => {
          if (!cancelled) {
            setOptions(next);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setOptions([]);
          }
        });
    }, SEARCH_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [draft, open]);

  return (
    <div className="relative w-56">
      <input
        type="search"
        role="combobox"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-controls={listId}
        placeholder={selectedLabel || placeholder}
        value={draft}
        onChange={(event) => {
          setDraft(event.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
          }
        }}
        className={`w-full rounded border border-light-outline-variant bg-light-surface-container-lowest py-1.5 pl-3 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-light-primary ${selectedLabel ? "pr-14" : "pr-3"}`}
      />
      {selectedLabel ? (
        <button
          type="button"
          aria-label={`Clear ${ariaLabel}`}
          onMouseDown={(event) => event.preventDefault()}
          onClick={onClear}
          className="absolute top-1/2 right-2 -translate-y-1/2 font-label text-label-sm text-light-on-surface-variant hover:text-light-on-surface"
        >
          Clear
        </button>
      ) : null}
      {open ? (
        <ul
          id={listId}
          role="listbox"
          className="absolute top-full z-20 mt-1 max-h-56 w-full overflow-auto rounded border border-light-outline-variant bg-light-surface-container-lowest shadow-lg"
        >
          {options.length === 0 ? (
            <li className="px-3 py-2 font-body text-body-sm text-light-on-surface-variant">No matches</li>
          ) : (
            options.map((option) => (
              <li key={option.value} role="option" aria-selected={option.label === selectedLabel}>
                <button
                  type="button"
                  className="w-full px-3 py-2 text-left font-body text-body-md text-light-on-surface hover:bg-light-surface-container-low"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    onSelect(option.value);
                    setDraft("");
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
