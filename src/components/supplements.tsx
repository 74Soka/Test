import { formaterPrix } from "@/lib/domaine/argent";
import { EtiquetteEnAvant } from "./etiquette-en-avant";
import { CLASSES_EN_AVANT } from "@/lib/domaine/en-avant";
import { cx } from "./ui";
import { VignetteProduit } from "./vignette-produit";
import { ligneProduit } from "@/lib/domaine/produits";
import { PastilleBio } from "./produit";

/** Suppléments proposés et leurs prix (page des paniers et espace client). */
export function ListeSupplements({
  supplements,
}: {
  supplements: { nom: string; prix_centimes: number; image?: string | null; mis_en_avant?: boolean }[];
}) {
  if (supplements.length === 0) return null;
  return (
    <section aria-label="En supplément" className="flex flex-col gap-2 rounded-3xl bg-white p-5 ring-1 ring-marque-100">
      <h2 className="font-titre text-xl text-marque-800">En supplément</h2>
      <ul className="divide-y divide-dashed divide-marque-100">
        {supplements.map((s) => {
          const { texte, bio } = ligneProduit(s.nom);
          return (
            <li
              key={s.nom}
              className={cx("grid grid-cols-[1fr_auto_4em] items-center gap-3 py-2", s.mis_en_avant && CLASSES_EN_AVANT)}
            >
              <span className="flex items-center gap-3">
                <VignetteProduit image={s.image} nom={s.nom} />
                <span>
                  {s.mis_en_avant && <EtiquetteEnAvant nom={s.nom} />}
                  {texte}
                </span>
              </span>
              <span>{bio && <PastilleBio />}</span>
              <span className="text-right font-extrabold text-peche-600 tabular-nums">{formaterPrix(s.prix_centimes)}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
