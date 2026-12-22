import { describe, expect, it } from "vitest";
import { etatBon, formaterCodeBon, montantBonSaisi, texteAPartager } from "@/lib/domaine/bons-cadeaux";

describe("bons cadeaux", () => {
  it("lit le montant saisi (euros entiers, 10 à 500)", () => {
    expect(montantBonSaisi("40")).toBe(4000);
    expect(montantBonSaisi(" 40 € ")).toBe(4000);
    expect(montantBonSaisi("40,00")).toBe(4000);
    expect(montantBonSaisi("40,50")).toBeNull();
    expect(montantBonSaisi("9")).toBeNull();
    expect(montantBonSaisi("501")).toBeNull();
    expect(montantBonSaisi("")).toBeNull();
  });

  it("formate le code et l'état", () => {
    expect(formaterCodeBon("ABCDEFGH")).toBe("ABCD-EFGH");
    const base = { annule_le: null, beneficiaire_id: null, paye_le: null, expire_le: "2027-12-22" };
    expect(etatBon(base, "2026-12-22")).toBe("attente_paiement");
    expect(etatBon({ ...base, paye_le: "x" }, "2026-12-22")).toBe("a_utiliser");
    expect(etatBon({ ...base, beneficiaire_id: "x" }, "2026-12-22")).toBe("utilise");
    expect(etatBon(base, "2027-12-23")).toBe("expire");
    expect(etatBon({ ...base, annule_le: "x" }, "2026-12-22")).toBe("annule");
  });

  it("prépare le message à envoyer", () => {
    const t = texteAPartager({ code: "ABCDEFGH", montantCentimes: 3000, pour: "Claire", message: "Bon appétit" }, "https://site.fr");
    expect(t).toContain("Ton code : ABCD-EFGH");
    expect(t).toContain("« Bon appétit »");
    expect(t).toContain("https://site.fr/espace/bon-cadeau");
  });
});
