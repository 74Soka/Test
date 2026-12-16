"use client";

import { useRef } from "react";
import { cx } from "./ui";

/**
 * Petite photo d'un produit ; un appui l'ouvre en grand par-dessus la page,
 * avec une croix pour la fermer (aussi en touchant à côté, ou avec Échap).
 */
export function VignetteProduit({ image, nom, className }: { image?: string | null; nom: string; className?: string }) {
  const fenetre = useRef<HTMLDialogElement>(null);
  if (!image) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => fenetre.current?.showModal()}
        className={cx("shrink-0 rounded-xl", className)}
        aria-label={`Voir la photo : ${nom}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={image}
          alt=""
          width={56}
          height={56}
          loading="lazy"
          className="size-14 rounded-xl bg-white object-cover ring-1 ring-stone-200"
        />
      </button>
      <dialog
        ref={fenetre}
        aria-label={nom}
        onClick={(e) => {
          // Un appui à côté de la photo ferme la fenêtre
          if (e.target === e.currentTarget) fenetre.current?.close();
        }}
        className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none bg-[rgb(0_0_0/0.95)] p-0 open:grid open:place-items-center"
      >
        <div className="relative px-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image} alt={nom} className="max-h-[85dvh] max-w-[92vw] rounded-2xl object-contain shadow-2xl" />
          <button
            type="button"
            onClick={() => fenetre.current?.close()}
            aria-label="Fermer la photo"
            className="absolute -top-3 right-1 grid size-12 place-items-center rounded-full bg-[#fff] text-2xl font-bold text-[#1c1917] shadow-lg ring-1 ring-stone-300"
          >
            ✕
          </button>
          <p className="mt-2 text-center font-semibold text-white">{nom}</p>
        </div>
      </dialog>
    </>
  );
}
