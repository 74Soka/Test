import { etiquetteEnAvant } from "@/lib/domaine/en-avant";

/** Étiquette festive d'un supplément mis en avant, en ruban sur le bord haut de l'encadré. */
export function EtiquetteEnAvant({ nom }: { nom: string }) {
  return (
    <span className="absolute -top-3.5 left-3 rounded-full bg-gradient-to-r from-red-700 via-red-600 to-emerald-700 px-3 py-1 text-xs font-extrabold tracking-wide whitespace-nowrap text-white shadow-md ring-2 ring-[#fff]">
      {etiquetteEnAvant(nom)}
    </span>
  );
}
