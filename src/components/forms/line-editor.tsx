"use client";

import { useState } from "react";

type Line = {
  id: string;
  note: string;
};

export function LineEditor() {
  const [lines, setLines] = useState<Line[]>([]);

  return (
    <section aria-label="Line editor" className="flex flex-col gap-3">
      <div className="overflow-hidden rounded-lg border border-light-outline-variant bg-light-surface-container-lowest">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
              <th
                scope="col"
                className="px-4 py-2.5 font-label text-label-sm text-light-on-surface-variant uppercase"
              >
                Note
              </th>
              <th
                scope="col"
                className="px-4 py-2.5 text-right font-label text-label-sm text-light-on-surface-variant uppercase"
              >
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {lines.length === 0 ? (
              <tr>
                <td
                  colSpan={2}
                  className="px-4 py-6 text-center font-body text-body-md text-light-on-surface-variant"
                >
                  No lines yet.
                </td>
              </tr>
            ) : (
              lines.map((line) => (
                <tr key={line.id} className="border-t border-light-outline-variant">
                  <td className="px-4 py-2">
                    <input
                      aria-label="Line note"
                      value={line.note}
                      onChange={(event) =>
                        setLines((current) =>
                          current.map((item) =>
                            item.id === line.id
                              ? { ...item, note: event.target.value }
                              : item,
                          ),
                        )
                      }
                      className="w-full rounded border border-light-outline-variant px-3 py-1.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
                    />
                  </td>
                  <td className="px-4 py-2 text-right">
                    <button
                      type="button"
                      onClick={() =>
                        setLines((current) =>
                          current.filter((item) => item.id !== line.id),
                        )
                      }
                      className="rounded px-2 py-1 font-label text-label-md text-light-error hover:bg-light-error-container"
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <button
        type="button"
        onClick={() =>
          setLines((current) => [
            ...current,
            { id: crypto.randomUUID(), note: "" },
          ])
        }
        className="inline-flex w-fit items-center rounded bg-light-primary px-4 py-2 font-label text-label-lg text-light-on-primary hover:bg-light-primary-container"
      >
        Add line
      </button>
    </section>
  );
}
