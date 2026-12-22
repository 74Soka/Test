import { describe, expect, it } from "vitest";
import { absenceLe, dateDansLaSemaine, proposableEnHabituelle, totalHabituel } from "@/lib/domaine/habituelle";

describe("commande habituelle", () => {
  it("date de livraison selon le jour du secteur", () => {
    expect(dateDansLaSemaine("2027-01-04", 5)).toBe("2027-01-08");
    expect(dateDansLaSemaine("2027-01-04", 6)).toBe("2027-01-09");
    expect(dateDansLaSemaine("2027-01-04", 7)).toBe("2027-01-10");
  });
  it("les coffrets à composer ne se mettent pas en habituelle", () => {
    expect(proposableEnHabituelle({ nom: "Coffret de Noël – 3 confitures", categorie: "supplement" })).toBe(false);
    expect(proposableEnHabituelle({ nom: "Œufs BIO (6)", categorie: "supplement" })).toBe(true);
    expect(proposableEnHabituelle({ nom: "Panier 30 €", categorie: "panier" })).toBe(true);
  });
  it("total au prix du catalogue, articles retirés ignorés", () => {
    const prix = new Map([
      ["a", 3000],
      ["b", 500],
    ]);
    expect(
      totalHabituel(
        [
          { article_id: "a", quantite: 1 },
          { article_id: "b", quantite: 2 },
          { article_id: "retire", quantite: 1 },
        ],
        prix,
      ),
    ).toBe(4000);
  });
  it("absence qui couvre une date", () => {
    const absences = [{ du: "2027-01-01", au: "2027-01-10" }];
    expect(absenceLe(absences, "2027-01-09")).toBeDefined();
    expect(absenceLe(absences, "2027-01-16")).toBeUndefined();
  });
});
