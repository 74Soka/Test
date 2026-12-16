"use client";

import { Selection } from "./ui";

/** Choix des confitures de chaque coffret commandé. */
export function ChoixCoffrets({
  choix,
  parfums,
  onChange,
}: {
  choix: string[][];
  parfums: string[];
  onChange: (coffret: number, place: number, parfum: string) => void;
}) {
  return (
    <div className="col-span-2 basis-full space-y-2" role="group" aria-label="Confitures du coffret">
      {choix.map((c, i) => (
        <fieldset key={i} className="rounded-xl bg-white/70 p-2">
          <legend className="text-sm font-semibold text-stone-700">
            {choix.length > 1 ? `Coffret ${i + 1} : choisissez` : "Choisissez"} vos {c.length} confitures
          </legend>
          <div className="mt-1 grid grid-cols-1 gap-2 sm:grid-cols-3">
            {c.map((parfum, j) => (
              <Selection
                key={j}
                label={`Confiture ${j + 1}${choix.length > 1 ? ` du coffret ${i + 1}` : ""}`}
                name={`coffret-${i}-${j}`}
                value={parfum}
                onChange={(e) => onChange(i, j, e.target.value)}
              >
                <option value="">Choisir…</option>
                {parfums.map((p) => (
                  <option key={p} value={p}>
                    {p.charAt(0).toUpperCase() + p.slice(1)}
                  </option>
                ))}
              </Selection>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  );
}
