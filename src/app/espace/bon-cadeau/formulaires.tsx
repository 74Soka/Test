"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { offrirBon, utiliserBon } from "./actions";
import { Bouton, Champ, MessageErreur, cx } from "@/components/ui";
import { formaterPrix } from "@/lib/domaine/argent";
import { formaterDate } from "@/lib/domaine/dates";
import { formaterCodeBon, montantBonSaisi, MONTANTS_BON, texteAPartager } from "@/lib/domaine/bons-cadeaux";

export type SaisieBon = { montant: number; pour: string; message: string };
export type BonOffert = SaisieBon & { code: string; date: string };

/** Le bon vient d'être créé : son code, à envoyer à la personne qui le reçoit. */
export function BonCree({ bon, site, children }: { bon: BonOffert; site: string; children?: ReactNode }) {
  const [copie, setCopie] = useState(false);
  const texte = texteAPartager(
    { code: bon.code, montantCentimes: bon.montant, pour: bon.pour, message: bon.message },
    site,
  );
  return (
    <div className="space-y-3" role="status" aria-label="Bon créé">
      <p className="font-titre text-xl text-feuille-800">🎁 Votre bon de {formaterPrix(bon.montant)} est prêt !</p>
      <p className="rounded-2xl bg-peche-50 px-4 py-5 text-center font-mono text-3xl font-bold tracking-widest text-marque-800 ring-1 ring-peche-600/30">
        {formaterCodeBon(bon.code)}
      </p>
      <p className="text-stone-700">
        Envoyez ce code à {bon.pour}. Le bon est ajouté à votre commande du <strong>{formaterDate(bon.date)}</strong> :
        vous le réglez au livreur avec votre panier.
      </p>
      <Bouton
        taille="grand"
        className="w-full"
        onClick={async () => {
          if (navigator.share) {
            await navigator.share({ text: texte }).catch(() => undefined);
          } else {
            await navigator.clipboard?.writeText(texte).catch(() => undefined);
            setCopie(true);
          }
        }}
      >
        Envoyer le code
      </Bouton>
      <button
        type="button"
        className="min-h-12 w-full font-semibold text-marque-800 underline"
        onClick={async () => {
          await navigator.clipboard?.writeText(texte).catch(() => undefined);
          setCopie(true);
        }}
      >
        {copie ? "✓ Message copié" : "Copier le message"}
      </button>
      {children}
    </div>
  );
}

/** Montant (30 €, 50 € ou autre), pour qui, petit mot. */
export function ChampsBon({
  onValider,
  enCours = false,
  erreur = null,
  libelle = "Offrir",
}: {
  onValider: (bon: SaisieBon) => void;
  enCours?: boolean;
  erreur?: string | null;
  /** Texte du bouton, suivi du montant */
  libelle?: string;
}) {
  const [choix, setChoix] = useState<number | "autre">(MONTANTS_BON[1]);
  const [autre, setAutre] = useState("");
  const [pour, setPour] = useState("");
  const [message, setMessage] = useState("");
  const montant = choix === "autre" ? montantBonSaisi(autre) : choix;
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (montant && pour.trim()) onValider({ montant, pour: pour.trim(), message: message.trim() });
      }}
    >
      {erreur && <MessageErreur>{erreur}</MessageErreur>}
      <fieldset className="space-y-2">
        <legend className="font-semibold">Montant</legend>
        <div className="grid grid-cols-3 gap-2">
          {[...MONTANTS_BON, "autre" as const].map((m) => (
            <label
              key={m}
              className={cx(
                "flex min-h-14 cursor-pointer items-center justify-center rounded-2xl text-lg font-bold ring-1",
                choix === m ? "bg-marque-700 text-white ring-marque-700" : "bg-white text-marque-800 ring-stone-300",
              )}
            >
              <input
                type="radio"
                name="montant"
                className="sr-only"
                checked={choix === m}
                onChange={() => setChoix(m)}
              />
              {m === "autre" ? "Autre" : formaterPrix(m)}
            </label>
          ))}
        </div>
        {choix === "autre" && (
          <Champ
            label="Montant en euros (10 à 500)"
            name="autre"
            inputMode="numeric"
            value={autre}
            onChange={(e) => setAutre(e.target.value)}
            placeholder="Ex. : 40"
          />
        )}
      </fieldset>
      <Champ label="Pour qui ?" name="pour" value={pour} maxLength={60} onChange={(e) => setPour(e.target.value)} placeholder="Ex. : Maman" required />
      <Champ
        label="Un petit mot (facultatif)"
        name="message"
        value={message}
        maxLength={200}
        onChange={(e) => setMessage(e.target.value)}
        placeholder="Ex. : Joyeux anniversaire !"
      />
      <Bouton type="submit" taille="grand" className="w-full" disabled={enCours || !montant || !pour.trim()}>
        {enCours ? "Création…" : montant ? `${libelle} ${formaterPrix(montant)}` : libelle}
      </Bouton>
    </form>
  );
}

/** Offrir un bon, ajouté tout de suite à la commande à venir. */
export function OffrirBon({ site }: { site: string }) {
  const router = useRouter();
  const [erreur, setErreur] = useState<string | null>(null);
  const [cree, setCree] = useState<BonOffert | null>(null);
  const [enCours, demarrer] = useTransition();

  if (cree) {
    return (
      <BonCree bon={cree} site={site}>
        <button type="button" className="min-h-12 w-full text-stone-600 underline" onClick={() => setCree(null)}>
          Offrir un autre bon
        </button>
      </BonCree>
    );
  }
  return (
    <ChampsBon
      enCours={enCours}
      erreur={erreur}
      onValider={(bon) => {
        setErreur(null);
        demarrer(async () => {
          const r = await offrirBon(bon.montant, bon.pour, bon.message);
          if (!r.ok) return setErreur(r.erreur);
          setCree({ ...bon, code: r.code, date: r.dateLivraison });
          router.refresh();
        });
      }}
    />
  );
}

/** Saisir un code reçu (le client, ou l'équipe pour un client). */
export function UtiliserCode({ clientId = null, libelle = "Code du bon" }: { clientId?: string | null; libelle?: string }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null);
  const [enCours, demarrer] = useTransition();
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        demarrer(async () => {
          const r = await utiliserBon(code, clientId);
          if (!r.ok) return setMessage({ ok: false, texte: r.erreur });
          setCode("");
          setMessage({
            ok: true,
            texte: r.credite
              ? `✓ ${formaterPrix(r.montantCentimes)} ajoutés au compte : déduits de la prochaine livraison.`
              : `✓ Bon de ${formaterPrix(r.montantCentimes)} enregistré : il sera ajouté au compte dès que la personne qui l'offre l'aura réglé.`,
          });
          router.refresh();
        });
      }}
    >
      {message && !message.ok && <MessageErreur>{message.texte}</MessageErreur>}
      <Champ
        label={libelle}
        name="code"
        value={code}
        onChange={(e) => setCode(e.target.value.toUpperCase())}
        placeholder="ABCD-EFGH"
        autoComplete="off"
        autoCapitalize="characters"
        className="font-mono tracking-widest"
      />
      <Bouton type="submit" className="w-full" disabled={enCours || code.replace(/[^A-Za-z0-9]/g, "").length < 8}>
        {enCours ? "Vérification…" : "Utiliser ce bon"}
      </Bouton>
      {message?.ok && (
        <p role="status" className="font-medium text-feuille-700">
          {message.texte}
        </p>
      )}
    </form>
  );
}
