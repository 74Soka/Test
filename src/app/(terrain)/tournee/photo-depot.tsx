"use client";

import { useRef, useState } from "react";
import { envoyerPhotoLivraison } from "./actions";
import { MessageErreur, cx } from "@/components/ui";
import { COTE_MAX_PHOTO, dimensionsReduites } from "@/lib/domaine/photo";

/** Taille visée pour l'envoi (caractères base64), sous la limite des envois du site. */
const BASE64_VISE = 600_000;

/** Réduit la photo (plus grand côté 1280 px, JPEG) et la renvoie en base64. */
async function reduire(fichier: File): Promise<string> {
  const image = await createImageBitmap(fichier, { imageOrientation: "from-image" });
  for (const [max, qualite] of [
    [COTE_MAX_PHOTO, 0.75],
    [COTE_MAX_PHOTO, 0.55],
    [960, 0.5],
  ] as const) {
    const { largeur, hauteur } = dimensionsReduites(image.width, image.height, max);
    const toile = document.createElement("canvas");
    toile.width = largeur;
    toile.height = hauteur;
    toile.getContext("2d")?.drawImage(image, 0, 0, largeur, hauteur);
    const url = toile.toDataURL("image/jpeg", qualite);
    const base64 = url.slice(url.indexOf(",") + 1);
    if (base64.length <= BASE64_VISE) return base64;
  }
  throw new Error("Photo trop lourde");
}

/**
 * Après « Livré » (client absent) : photo facultative du panier déposé, envoyée au client.
 * Pas proposée après « Livré et payé » (le client était là).
 */
export function PhotoDepot({ commandeId, nom }: { commandeId: string; nom: string }) {
  const entree = useRef<HTMLInputElement>(null);
  const [etat, setEtat] = useState<"attente" | "envoi" | "envoyee">("attente");
  const [apercu, setApercu] = useState<string | null>(null);
  const [prevenus, setPrevenus] = useState(0);
  const [erreur, setErreur] = useState<string | null>(null);

  async function choisir(fichier: File | undefined) {
    if (!fichier) return;
    setErreur(null);
    setEtat("envoi");
    try {
      const base64 = await reduire(fichier);
      setApercu(`data:image/jpeg;base64,${base64}`);
      const r = await envoyerPhotoLivraison(commandeId, base64);
      if (!r.ok) {
        setEtat("attente");
        return setErreur(r.erreur);
      }
      setPrevenus(r.prevenus);
      setEtat("envoyee");
    } catch {
      setEtat("attente");
      setErreur("Photo non envoyée (réseau ?). Réessayez.");
    } finally {
      if (entree.current) entree.current.value = "";
    }
  }

  return (
    <div className="mt-2 space-y-2" role="group" aria-label={`Photo du panier de ${nom}`}>
      {erreur && <MessageErreur>{erreur}</MessageErreur>}
      <input
        ref={entree}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        aria-label={`Photo du panier déposé chez ${nom}`}
        onChange={(e) => void choisir(e.target.files?.[0])}
      />
      {etat === "envoyee" && apercu ? (
        <div className="flex items-center gap-3 rounded-xl bg-feuille-50 p-2 ring-1 ring-feuille-600/30">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={apercu} alt="Panier déposé" className="size-16 shrink-0 rounded-lg object-cover" />
          <p className="text-sm font-medium text-feuille-900">
            ✓ Photo envoyée{prevenus > 0 ? " au client" : " (visible dans son espace)"}.{" "}
            <button type="button" className="min-h-12 underline" onClick={() => entree.current?.click()}>
              Reprendre
            </button>
          </p>
        </div>
      ) : (
        <button
          type="button"
          disabled={etat === "envoi"}
          onClick={() => entree.current?.click()}
          className={cx(
            "flex min-h-12 w-full items-center justify-center gap-2 rounded-full px-4 font-semibold ring-1 ring-marque-600/40",
            "bg-white text-marque-800 active:scale-[0.98] disabled:opacity-60",
          )}
        >
          {etat === "envoi" ? "Envoi de la photo…" : "📸 Photo du panier déposé (facultatif)"}
        </button>
      )}
    </div>
  );
}
