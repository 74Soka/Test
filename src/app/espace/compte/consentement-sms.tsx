"use client";

import { useState, useTransition } from "react";
import { changerMonConsentementSms } from "@/app/espace/actions";
import { MessageErreur } from "@/components/ui";
import { TEXTE_CONSENTEMENT_SMS } from "@/lib/domaine/consentement";

/** Accord pour recevoir les SMS : le client le donne ou le retire quand il veut. */
export function ConsentementSms({ accord, le }: { accord: boolean; le: string | null }) {
  const [coche, setCoche] = useState(accord);
  const [depuis, setDepuis] = useState(le);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();
  return (
    <div className="space-y-2">
      <label className="flex min-h-12 cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          name="consentementSms"
          checked={coche}
          disabled={enCours}
          onChange={(e) => {
            const valeur = e.target.checked;
            setCoche(valeur);
            setErreur(null);
            demarrer(async () => {
              const r = await changerMonConsentementSms(valeur);
              if (!r.ok) {
                setCoche(!valeur);
                setErreur(r.erreur);
              } else {
                setDepuis(valeur ? new Date().toISOString() : null);
              }
            });
          }}
          className="mt-1 size-6 shrink-0 accent-marque-700"
        />
        <span className="text-stone-800">{TEXTE_CONSENTEMENT_SMS}</span>
      </label>
      <p role="status" className="text-sm text-stone-600">
        {enCours
          ? "Enregistrement…"
          : coche && depuis
            ? `✓ Accord enregistré le ${new Date(depuis).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })}.`
            : "Vous ne recevez pas nos SMS."}
      </p>
      {erreur && <MessageErreur>{erreur}</MessageErreur>}
    </div>
  );
}
