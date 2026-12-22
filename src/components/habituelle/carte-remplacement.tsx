"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { repondreRemplacement } from "@/app/espace/habituelle/actions";
import { Bouton, MessageErreur } from "@/components/ui";
import { formaterPrix } from "@/lib/domaine/argent";
import { formaterDate, type DateIso } from "@/lib/domaine/dates";

/** Un supplément habituel n'est plus de saison : on propose un supplément du même prix. */
export function CarteRemplacement({
  id,
  retire,
  propose,
  prixCentimes,
  dateLivraison,
}: {
  id: string;
  retire: string;
  propose: string;
  prixCentimes: number;
  dateLivraison: DateIso;
}) {
  const router = useRouter();
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();
  const repondre = (accepte: boolean) =>
    demarrer(async () => {
      const r = await repondreRemplacement(id, accepte);
      if (!r.ok) return setErreur(r.erreur);
      router.refresh();
    });
  return (
    <section aria-label={`Proposition : ${propose}`} className="space-y-2 rounded-2xl bg-peche-50 p-4 ring-1 ring-peche-600/30">
      {erreur && <MessageErreur>{erreur}</MessageErreur>}
      <p className="font-titre text-lg text-marque-800">✨ {retire} : c&apos;est fini pour cette saison… place à la nouveauté !</p>
      <p className="text-stone-800">
        Pour votre panier du {formaterDate(dateLivraison)}, nous vous proposons à la place : <strong>{propose}</strong>.
        Et ça ne vous coûtera pas plus cher : <strong>{formaterPrix(prixCentimes)}</strong>, comme d&apos;habitude.
      </p>
      <Bouton taille="grand" className="w-full" disabled={enCours} onClick={() => repondre(true)}>
        {enCours ? "Un instant…" : `Oui, je veux : ${propose}`}
      </Bouton>
      <button type="button" disabled={enCours} onClick={() => repondre(false)} className="min-h-12 w-full font-semibold text-stone-600 underline">
        Non merci
      </button>
    </section>
  );
}
