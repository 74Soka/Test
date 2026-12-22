"use client";

import { useState, useTransition } from "react";
import { donnerMonAvis } from "../../actions";
import { Bouton, Carte, MessageErreur, ZoneTexte, cx } from "@/components/ui";

const LIBELLES = ["Décevant", "Bof", "Correct", "Bien", "Excellent"];

/** À partir de cette note, on propose de laisser aussi un avis sur Google. */
export const NOTE_MIN_AVIS_GOOGLE = 4;

export function FormulaireAvis({
  commandeId,
  initial,
  lienAvisGoogle,
}: {
  commandeId: string;
  initial: { note: number | null; commentaire: string | null } | null;
  /** Lien « Demander des avis » de la fiche Google ; null : rien n'est proposé. */
  lienAvisGoogle: string | null;
}) {
  const [note, setNote] = useState<number | null>(initial?.note ?? null);
  const [commentaire, setCommentaire] = useState(initial?.commentaire ?? "");
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoye, setEnvoye] = useState(false);
  const [googleRefuse, setGoogleRefuse] = useState(false);
  const [enCours, demarrer] = useTransition();

  if (envoye) {
    const proposerGoogle = lienAvisGoogle !== null && note !== null && note >= NOTE_MIN_AVIS_GOOGLE && !googleRefuse;
    return (
      <div className="space-y-4">
        <Carte className="space-y-2 text-center" role="status">
          <p className="text-4xl" aria-hidden>
            🧡
          </p>
          <p className="font-titre text-xl text-marque-800">Merci !</p>
          <p className="text-stone-700">
            Votre avis est transmis à l&apos;équipe.
            {note !== null && note <= 2 && " Nous revenons vers vous rapidement."}
          </p>
        </Carte>
        {proposerGoogle && (
          <section
            aria-label="Avis Google"
            className="space-y-3 rounded-2xl bg-peche-50 p-4 text-center ring-1 ring-peche-600/30"
          >
            <p className="font-titre text-lg text-marque-800">Vous êtes content de nous ?</p>
            <p className="text-stone-700">
              Dites-le aussi sur Google : ça aide d&apos;autres familles du Var à nous trouver. 30 secondes suffisent.
            </p>
            <a
              href={lienAvisGoogle}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-12 w-full items-center justify-center rounded-xl bg-marque-700 px-4 py-3 text-lg font-bold text-white active:bg-marque-800"
            >
              ⭐ Laisser un avis Google
            </a>
            <button
              type="button"
              onClick={() => setGoogleRefuse(true)}
              className="min-h-12 w-full font-semibold text-stone-600 underline"
            >
              Non merci
            </button>
          </section>
        )}
      </div>
    );
  }

  return (
    <Carte className="space-y-4">
      {erreur && <MessageErreur>{erreur}</MessageErreur>}
      <fieldset>
        <legend className="mb-2 font-semibold">Comment était votre panier ?</legend>
        <div className="flex justify-between gap-1" role="radiogroup" aria-label="Note">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={note === n}
              aria-label={`${n} étoile${n > 1 ? "s" : ""} : ${LIBELLES[n - 1]}`}
              onClick={() => setNote(note === n ? null : n)}
              className={cx(
                "flex size-14 items-center justify-center rounded-full text-3xl transition active:scale-95",
                note !== null && n <= note ? "bg-peche-50 text-peche-600" : "bg-marque-50 text-marque-200",
              )}
            >
              ★
            </button>
          ))}
        </div>
        {note !== null && <p className="mt-2 text-center font-semibold text-marque-800">{LIBELLES[note - 1]}</p>}
      </fieldset>
      <ZoneTexte
        label="Un commentaire ? (facultatif)"
        name="commentaire"
        value={commentaire}
        maxLength={1000}
        rows={4}
        onChange={(e) => setCommentaire(e.target.value)}
        placeholder="Un produit abîmé, un oubli, une idée, un compliment…"
      />
      <Bouton
        taille="grand"
        className="w-full"
        disabled={enCours || (note === null && !commentaire.trim())}
        onClick={() =>
          demarrer(async () => {
            const r = await donnerMonAvis({ commandeId, note, commentaire });
            if (!r.ok) return setErreur(r.erreur);
            setEnvoye(true);
          })
        }
      >
        {enCours ? "Envoi…" : initial ? "Mettre à jour mon avis" : "Envoyer mon avis"}
      </Bouton>
    </Carte>
  );
}
