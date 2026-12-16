import { describe, expect, it } from "vitest";
import { extraireCoffrets, ligneCoffrets, notesAvecCoffrets, parfumsDisponibles, piecesCoffret } from "@/lib/domaine/coffret";

describe("coffret de confitures au choix", () => {
  it("reconnaît le coffret et son nombre de confitures", () => {
    expect(piecesCoffret("🎁 Coffret de Noël – 3 confitures artisanales")).toBe(3);
    expect(piecesCoffret("Confiture artisanale – figue")).toBeNull();
    expect(piecesCoffret("Coffret cadeau")).toBeNull();
  });

  it("propose les parfums des confitures du catalogue", () => {
    expect(
      parfumsDisponibles(["Œufs BIO (6)", "Confiture artisanale – framboise", "Confiture artisanale - figue"]),
    ).toEqual(["framboise", "figue"]);
  });

  it("écrit puis relit le choix dans la note, sans toucher au message du client", () => {
    const un = notesAvecCoffrets("Sonnez fort", [["framboise", "fraise", "figue"]]);
    expect(un).toBe("🎁 Coffret : framboise, fraise, figue\nSonnez fort");
    expect(extraireCoffrets(un)).toEqual({ reste: "Sonnez fort", choix: [["framboise", "fraise", "figue"]] });
    const deux = ligneCoffrets([["figue", "figue", "abricot"], ["fraise", "fraise", "fraise"]]);
    expect(deux).toBe("🎁 Coffrets : 1) figue, figue, abricot ; 2) fraise, fraise, fraise");
    expect(extraireCoffrets(deux).choix).toEqual([["figue", "figue", "abricot"], ["fraise", "fraise", "fraise"]]);
    expect(extraireCoffrets("Juste un message")).toEqual({ reste: "Juste un message", choix: [] });
  });
});
