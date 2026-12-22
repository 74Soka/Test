"use client";

import { useState, useTransition } from "react";
import { changerMesNonAimes } from "../actions";
import { ChampNonAimes } from "@/components/champ-non-aimes";
import { MessageErreur } from "@/components/ui";

/** « Ce que je n'aime pas » dans Mon compte : enregistré à chaque changement. */
export function MesNonAimes({ initial, produits }: { initial: string[]; produits: string[] }) {
  const [liste, setListe] = useState(initial);
  const [etat, setEtat] = useState<"rien" | "enregistre" | { erreur: string }>("rien");
  const [enCours, demarrer] = useTransition();

  const changer = (nouvelle: string[]) => {
    const avant = liste;
    setListe(nouvelle);
    setEtat("rien");
    demarrer(async () => {
      const r = await changerMesNonAimes(nouvelle);
      if (!r.ok) {
        setListe(avant);
        setEtat({ erreur: r.erreur });
        return;
      }
      setListe(r.liste);
      setEtat("enregistre");
    });
  };

  return (
    <div className="space-y-3">
      <p className="text-stone-700">
        Indiquez les produits que vous ne mangez pas : nous les remplacerons par un autre produit de saison quand
        c&apos;est possible.
      </p>
      {typeof etat === "object" && <MessageErreur>{etat.erreur}</MessageErreur>}
      <ChampNonAimes valeur={liste} onChange={changer} produits={produits} />
      <p role="status" className="min-h-6 text-sm font-medium text-feuille-700">
        {enCours ? "Enregistrement…" : etat === "enregistre" ? "✓ Enregistré" : ""}
      </p>
    </div>
  );
}
