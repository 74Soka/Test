import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { creerBaseDeTest, creerCompteEnLigne, en, type BaseDeTest } from "./outils";
import { creerClient, creerSecteur } from "./fabrique";

/** Onglet Recettes : un client lit les recettes passées et celle de la semaine, pas celles préparées à l'avance. */

let base: BaseDeTest;

const lundi = (decalageSemaines: number) =>
  `(date_trunc('week', (now() at time zone 'Europe/Paris') + interval '1 hour') + interval '${decalageSemaines} weeks')::date`;

beforeAll(async () => {
  base = await creerBaseDeTest();
});
afterAll(async () => {
  await base?.detruire();
});

describe("recettes pour les clients", () => {
  it("passées et semaine en cours visibles, semaines lointaines cachées ; rien sans fiche client", async () => {
    for (const d of [-2, 0, 3]) {
      await base.client.query(
        `insert into public.recettes (semaine, titre, ingredients, etapes) values (${lundi(d)}, $1, 'x', 'y')`,
        [`Recette ${d}`],
      );
    }
    const secteur = await creerSecteur(base.client);
    const client = await creerClient(base.client, secteur);
    const compte = await creerCompteEnLigne(base.client, "gourmand@exemple.fr");
    await base.client.query("insert into public.comptes_clients (user_id, client_id) values ($1, $2)", [compte, client]);
    const lire = (userId: string) =>
      en(base.client, { role: "authenticated", userId }, (c) =>
        c.query<{ titre: string }>("select titre from public.recettes order by semaine"),
      ).then((r) => r.rows.map((x) => x.titre));

    expect(await lire(compte)).toEqual(["Recette -2", "Recette 0"]);

    // Composition publiée pour la semaine +3 (et rien avant) : sa recette devient visible
    await base.client.query("delete from public.recettes where semaine = " + lundi(0));
    const { rows } = await base.client.query<{ id: string }>("select id from public.articles where categorie = 'panier' limit 1");
    if (rows[0]) {
      await base.client.query(
        `insert into public.compositions (semaine, article_id, contenu) values (${lundi(3)}, $1, 'pommes')`,
        [rows[0].id],
      );
      expect(await lire(compte)).toEqual(["Recette -2", "Recette 3"]);
    }

    const inconnu = await creerCompteEnLigne(base.client, "sans-fiche@exemple.fr");
    expect(await lire(inconnu)).toEqual([]);
  });
});
