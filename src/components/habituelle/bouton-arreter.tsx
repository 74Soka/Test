"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { arreterHabituelle } from "@/app/espace/habituelle/actions";
import { Bouton, MessageErreur } from "@/components/ui";

/** Arrêter les paniers automatiques (sans frais, à tout moment). */
export function BoutonArreter({ clientId, apres }: { clientId: string | null; apres: string }) {
  const router = useRouter();
  const [confirmer, setConfirmer] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();
  if (!confirmer) {
    return (
      <button type="button" onClick={() => setConfirmer(true)} className="min-h-12 w-full font-semibold text-stone-600 underline">
        Arrêter les paniers automatiques
      </button>
    );
  }
  return (
    <div className="space-y-2 rounded-2xl bg-stone-100 p-3">
      {erreur && <MessageErreur>{erreur}</MessageErreur>}
      <p className="font-medium">
        Plus aucun panier ne sera commandé tout seul. Une commande déjà créée reste prévue : vous pouvez l&apos;annuler
        depuis l&apos;accueil.
      </p>
      <Bouton
        variante="secondaire"
        className="w-full"
        disabled={enCours}
        onClick={() =>
          demarrer(async () => {
            const r = await arreterHabituelle(clientId);
            if (!r.ok) return setErreur(r.erreur);
            router.push(apres);
            router.refresh();
          })
        }
      >
        {enCours ? "Un instant…" : "Oui, arrêter"}
      </Bouton>
      <button type="button" onClick={() => setConfirmer(false)} className="min-h-12 w-full font-semibold text-marque-700 underline">
        Non, je garde mon panier chaque semaine
      </button>
    </div>
  );
}
