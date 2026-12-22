"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { changerBon, creerBonEquipe } from "./actions";
import { Bouton, Champ, MessageErreur } from "@/components/ui";
import { formaterPrix } from "@/lib/domaine/argent";
import { formaterCodeBon, montantBonSaisi } from "@/lib/domaine/bons-cadeaux";

export function CreerBon() {
  const router = useRouter();
  const [montant, setMontant] = useState("50");
  const [pour, setPour] = useState("");
  const [note, setNote] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();
  const centimes = montantBonSaisi(montant);
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!centimes) return setErreur("Montant en euros, de 10 € à 500 €.");
        demarrer(async () => {
          const r = await creerBonEquipe(centimes, pour, note);
          if (!r.ok) return setErreur(r.erreur);
          setErreur(null);
          setCode(r.code);
          setPour("");
          setNote("");
          router.refresh();
        });
      }}
    >
      {erreur && <MessageErreur>{erreur}</MessageErreur>}
      <Champ label="Montant (€)" name="montant" inputMode="numeric" value={montant} onChange={(e) => setMontant(e.target.value)} />
      <Champ label="Pour qui ? (facultatif)" name="pour" maxLength={60} value={pour} onChange={(e) => setPour(e.target.value)} />
      <Champ
        label="Note pour l'équipe (facultatif)"
        name="note"
        maxLength={200}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Ex. : vendu au marché, payé en espèces"
      />
      <Bouton type="submit" className="w-full" disabled={enCours || !centimes}>
        {enCours ? "Création…" : centimes ? `Créer un bon de ${formaterPrix(centimes)} (déjà payé)` : "Créer un bon"}
      </Bouton>
      {code && (
        <p role="status" className="rounded-2xl bg-peche-50 px-4 py-3 text-center ring-1 ring-peche-600/30">
          Code à donner : <span className="font-mono text-2xl font-bold tracking-widest text-marque-800">{formaterCodeBon(code)}</span>
        </p>
      )}
    </form>
  );
}

export function ActionsBon({ id, paye }: { id: string; paye: boolean }) {
  const router = useRouter();
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();
  const agir = (action: "payer" | "annuler") =>
    demarrer(async () => {
      if (action === "annuler" && !window.confirm("Annuler ce bon ? S'il a déjà été crédité, l'avoir est repris.")) return;
      const r = await changerBon(id, action);
      if (!r.ok) return setErreur(r.erreur);
      router.refresh();
    });
  return (
    <div className="mt-1 flex flex-wrap gap-3">
      {erreur && <MessageErreur>{erreur}</MessageErreur>}
      {!paye && (
        <button type="button" disabled={enCours} className="min-h-12 font-semibold text-feuille-800 underline" onClick={() => agir("payer")}>
          Noter payé
        </button>
      )}
      <button type="button" disabled={enCours} className="min-h-12 font-semibold text-red-700 underline" onClick={() => agir("annuler")}>
        Annuler le bon
      </button>
    </div>
  );
}
