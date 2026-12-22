"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { noterAbsence, supprimerAbsence } from "@/app/espace/habituelle/actions";
import { Bouton, Champ, MessageErreur, cx } from "@/components/ui";
import { formaterDate, type DateIso } from "@/lib/domaine/dates";
import { absenceLe } from "@/lib/domaine/habituelle";

type Absence = { id: string; du: DateIso; au: DateIso };

function texteAbsence(a: { du: DateIso; au: DateIso }) {
  return a.du === a.au ? `Pas de panier le ${formaterDate(a.du)}` : `Pas de panier du ${formaterDate(a.du)} au ${formaterDate(a.au)}`;
}

function messageResultat(r: { annulees: number; closes: number }) {
  const morceaux = ["✓ C'est noté."];
  if (r.annulees > 0) morceaux.push(r.annulees > 1 ? "Vos commandes de ces dates sont annulées." : "Votre commande de cette date est annulée.");
  if (r.closes > 0) morceaux.push("Une commande est déjà close (préparée) : contactez-nous si besoin.");
  morceaux.push("Vos paniers reprendront tout seuls ensuite.");
  return morceaux.join(" ");
}

/** « Pas de panier ce jour-là » en un appui. */
export function SauterProchainPanier({
  clientId,
  prochaineDate,
  absences,
}: {
  clientId: string | null;
  prochaineDate: DateIso | null;
  absences: Absence[];
}) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  const [erreur, setErreur] = useState<string | null>(null);
  if (!prochaineDate) return null;
  const deja = absenceLe(absences, prochaineDate);
  return (
    <div className="space-y-2">
      {erreur && <MessageErreur>{erreur}</MessageErreur>}
      {deja ? (
        <div className="flex items-center justify-between gap-3 rounded-xl bg-stone-100 px-3 py-2">
          <span className="font-medium">⏸ {texteAbsence(deja)}</span>
          <button
            type="button"
            disabled={enCours}
            className="min-h-12 shrink-0 font-semibold text-marque-700 underline"
            onClick={() =>
              demarrer(async () => {
                const r = await supprimerAbsence(clientId, deja.id);
                if (!r.ok) return setErreur(r.erreur);
                router.refresh();
              })
            }
          >
            Je le veux finalement
          </button>
        </div>
      ) : (
        <Bouton
          variante="secondaire"
          className="w-full"
          disabled={enCours}
          onClick={() =>
            demarrer(async () => {
              const r = await noterAbsence(clientId, prochaineDate, prochaineDate);
              if (!r.ok) return setErreur(r.erreur);
              router.refresh();
            })
          }
        >
          {enCours ? "Un instant…" : `Pas de panier le ${formaterDate(prochaineDate)}`}
        </Bouton>
      )}
    </div>
  );
}

/** Vacances : dates de départ et de retour, liste des absences prévues. */
export function Vacances({ clientId, absences, aujourdhui }: { clientId: string | null; absences: Absence[]; aujourdhui: DateIso }) {
  const router = useRouter();
  const [du, setDu] = useState("");
  const [au, setAu] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null);
  const [enCours, demarrer] = useTransition();

  return (
    <div className="space-y-3">
      {absences.length > 0 && (
        <ul className="space-y-2" aria-label="Absences prévues">
          {absences.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-3 rounded-xl bg-stone-100 px-3 py-2">
              <span className="font-medium">⏸ {texteAbsence(a)}</span>
              <button
                type="button"
                disabled={enCours}
                aria-label={`Supprimer : ${texteAbsence(a)}`}
                className="min-h-12 shrink-0 font-semibold text-red-700 underline"
                onClick={() =>
                  demarrer(async () => {
                    const r = await supprimerAbsence(clientId, a.id);
                    setMessage(r.ok ? null : { ok: false, texte: r.erreur });
                    router.refresh();
                  })
                }
              >
                Supprimer
              </button>
            </li>
          ))}
        </ul>
      )}
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          demarrer(async () => {
            const r = await noterAbsence(clientId, du, au || du);
            if (!r.ok) return setMessage({ ok: false, texte: r.erreur });
            setMessage({ ok: true, texte: messageResultat(r) });
            setDu("");
            setAu("");
            router.refresh();
          });
        }}
      >
        {message && !message.ok && <MessageErreur>{message.texte}</MessageErreur>}
        <div className="grid grid-cols-2 gap-3">
          <Champ label="Pas de panier du" name="du" type="date" min={aujourdhui} value={du} onChange={(e) => setDu(e.target.value)} required />
          <Champ label="jusqu'au" name="au" type="date" min={du || aujourdhui} value={au} onChange={(e) => setAu(e.target.value)} required />
        </div>
        <Bouton type="submit" className="w-full" disabled={enCours || !du}>
          {enCours ? "Enregistrement…" : "Enregistrer mes vacances"}
        </Bouton>
        {message?.ok && (
          <p role="status" className={cx("font-medium text-feuille-700")}>
            {message.texte}
          </p>
        )}
      </form>
    </div>
  );
}
