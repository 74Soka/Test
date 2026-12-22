"use client";

import { useId, useState } from "react";
import {
  LONGUEUR_MAX_PRODUIT,
  MAX_NON_AIMES,
  ajouterNonAime,
  cleProduit,
  resumeNonAimes,
  suggestionsNonAimes,
} from "@/lib/domaine/non-aimes";
import { cx } from "@/components/ui";

/**
 * « Ce que je n'aime pas » : pastilles retirables, saisie libre avec suggestions dès les premières
 * lettres, et liste à cocher des produits des paniers.
 */
export function ChampNonAimes({
  valeur,
  onChange,
  produits,
  desactive,
}: {
  valeur: string[];
  onChange: (liste: string[]) => void;
  produits: string[];
  desactive?: boolean;
}) {
  const ident = useId();
  const [saisie, setSaisie] = useState("");
  const [listeOuverte, setListeOuverte] = useState(false);
  const suggestions = suggestionsNonAimes(saisie, produits, valeur);
  const plein = valeur.length >= MAX_NON_AIMES;
  const coches = new Set(valeur.map(cleProduit));

  const ajouter = (produit: string) => {
    if (plein) return;
    onChange(ajouterNonAime(valeur, produit));
    setSaisie("");
  };
  const retirer = (produit: string) => onChange(valeur.filter((p) => p !== produit));
  const basculer = (produit: string) => {
    const cle = cleProduit(produit);
    if (coches.has(cle)) onChange(valeur.filter((p) => cleProduit(p) !== cle));
    else ajouter(produit);
  };

  return (
    <div className="space-y-3">
      {valeur.length > 0 ? (
        <ul className="flex flex-wrap gap-2" aria-label="Produits que je n'aime pas">
          {valeur.map((p) => (
            <li key={p}>
              <button
                type="button"
                disabled={desactive}
                onClick={() => retirer(p)}
                aria-label={`Retirer ${p}`}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-red-50 px-4 font-semibold text-red-800 ring-1 ring-red-200 active:bg-red-100"
              >
                {p} <span aria-hidden>✕</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-stone-600">Rien pour l&apos;instant : vous aimez tout !</p>
      )}

      <div>
        <label htmlFor={`${ident}-saisie`} className="mb-1 block font-medium">
          Ajouter un produit
        </label>
        <div className="flex gap-2">
          <input
            id={`${ident}-saisie`}
            type="text"
            value={saisie}
            maxLength={LONGUEUR_MAX_PRODUIT}
            disabled={desactive || plein}
            autoComplete="off"
            enterKeyHint="done"
            placeholder="Ex. : céleri"
            aria-controls={`${ident}-suggestions`}
            onChange={(e) => setSaisie(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                ajouter(suggestions[0] && cleProduit(suggestions[0]) === cleProduit(saisie) ? suggestions[0] : saisie);
              }
            }}
            className="min-h-12 w-full min-w-0 rounded-xl border border-stone-300 bg-white px-3 text-base focus:border-marque-600 focus:ring-2 focus:ring-marque-200 focus:outline-none"
          />
          <button
            type="button"
            disabled={desactive || plein || !saisie.trim()}
            onClick={() => ajouter(saisie)}
            className="min-h-12 shrink-0 rounded-xl bg-marque-700 px-4 font-bold text-white disabled:opacity-40"
          >
            Ajouter
          </button>
        </div>
        {suggestions.length > 0 && (
          <ul
            id={`${ident}-suggestions`}
            aria-label="Suggestions"
            className="mt-1 overflow-hidden rounded-xl bg-white ring-1 ring-stone-200"
          >
            {suggestions.map((s) => (
              <li key={s} className="border-b border-stone-100 last:border-0">
                <button
                  type="button"
                  onClick={() => ajouter(s)}
                  className="block min-h-12 w-full px-3 text-left font-medium active:bg-peche-50"
                >
                  {s}
                </button>
              </li>
            ))}
          </ul>
        )}
        {plein && <p className="mt-1 text-sm text-stone-600">{MAX_NON_AIMES} produits au plus.</p>}
      </div>

      {produits.length > 0 && (
        <div>
          <button
            type="button"
            aria-expanded={listeOuverte}
            onClick={() => setListeOuverte((o) => !o)}
            className="min-h-12 font-semibold text-marque-700 underline"
          >
            {listeOuverte ? "Fermer la liste" : "Choisir dans la liste des produits de nos paniers"}
          </button>
          {listeOuverte && (
            <fieldset className="mt-1 grid grid-cols-1 gap-x-4 sm:grid-cols-2">
              <legend className="sr-only">Produits de nos paniers</legend>
              {produits.map((p) => (
                <label key={p} className="flex min-h-12 cursor-pointer items-center gap-3">
                  <input
                    type="checkbox"
                    checked={coches.has(cleProduit(p))}
                    disabled={desactive || (plein && !coches.has(cleProduit(p)))}
                    onChange={() => basculer(p)}
                    className="size-6 shrink-0 accent-marque-700"
                  />
                  <span className={cx(coches.has(cleProduit(p)) && "font-semibold text-red-800")}>{p}</span>
                </label>
              ))}
            </fieldset>
          )}
        </div>
      )}
    </div>
  );
}

/** Pour l'équipe : « 🚫 Sans : céleri, betterave », en rouge. */
export function PastilleNonAimes({ liste, className }: { liste: string[] | null | undefined; className?: string }) {
  if (!liste || liste.length === 0) return null;
  return (
    <p
      className={cx(
        "rounded-lg bg-red-50 px-3 py-1.5 text-sm font-semibold text-red-800 ring-1 ring-red-200",
        className,
      )}
    >
      🚫 N&apos;aime pas : {resumeNonAimes(liste)}
    </p>
  );
}
