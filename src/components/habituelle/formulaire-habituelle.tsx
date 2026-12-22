"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { enregistrerHabituelle } from "@/app/espace/habituelle/actions";
import { Compteur } from "@/components/compteur";
import { Bouton, MessageErreur } from "@/components/ui";
import { formaterPrix } from "@/lib/domaine/argent";
import { totalHabituel } from "@/lib/domaine/habituelle";

export type ArticleHabituel = { id: string; nom: string; categorie: "panier" | "supplement"; prix_centimes: number };

/** Choix du panier et des suppléments reçus chaque semaine. */
export function FormulaireHabituelle({
  clientId,
  articles,
  initial,
  dejaActive,
  apres,
}: {
  /** null : le client connecté ; sinon la fiche réglée par l'équipe */
  clientId: string | null;
  articles: ArticleHabituel[];
  initial: Record<string, number>;
  dejaActive: boolean;
  /** Page où revenir après l'enregistrement */
  apres: string;
}) {
  const router = useRouter();
  const [quantites, setQuantites] = useState<Record<string, number>>(initial);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();
  const paniers = articles.filter((a) => a.categorie === "panier");
  const supplements = articles.filter((a) => a.categorie === "supplement");
  const lignes = Object.entries(quantites)
    .filter(([, q]) => q > 0)
    .map(([article_id, quantite]) => ({ article_id, quantite }));
  const total = totalHabituel(lignes, new Map(articles.map((a) => [a.id, a.prix_centimes])));
  const maj = (id: string, q: number) => {
    setErreur(null);
    setQuantites((x) => ({ ...x, [id]: q }));
  };

  const ligne = (a: ArticleHabituel) => (
    <li key={a.id} className="flex items-center justify-between gap-3 py-2">
      <span className="min-w-0">
        <span className="block font-semibold">{a.nom}</span>
        <span className="text-stone-600">{formaterPrix(a.prix_centimes)}</span>
      </span>
      <Compteur libelle={a.nom} valeur={quantites[a.id] ?? 0} onChange={(v) => maj(a.id, v)} />
    </li>
  );

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        demarrer(async () => {
          const r = await enregistrerHabituelle(clientId, lignes);
          if (!r.ok) return setErreur(r.erreur);
          router.push(apres);
          router.refresh();
        });
      }}
    >
      {erreur && <MessageErreur>{erreur}</MessageErreur>}
      <fieldset>
        <legend className="font-titre text-lg text-marque-800">Le panier</legend>
        <ul className="divide-y divide-stone-100">{paniers.map(ligne)}</ul>
      </fieldset>
      {supplements.length > 0 && (
        <fieldset>
          <legend className="font-titre text-lg text-marque-800">Chaque semaine en plus (facultatif)</legend>
          <ul className="divide-y divide-stone-100">{supplements.map(ligne)}</ul>
          <p className="text-sm text-stone-600">
            Un supplément qui n&apos;est plus de saison est retiré, et nous vous proposons un autre supplément au même
            prix.
          </p>
        </fieldset>
      )}
      <p className="flex justify-between text-lg font-semibold">
        <span>Chaque semaine</span>
        <span className="tabular-nums">{formaterPrix(total)}</span>
      </p>
      <Bouton type="submit" taille="grand" className="w-full" disabled={enCours || lignes.length === 0}>
        {enCours ? "Enregistrement…" : dejaActive ? "Enregistrer" : "Recevoir mon panier chaque semaine"}
      </Bouton>
    </form>
  );
}
