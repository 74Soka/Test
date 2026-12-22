import type { ClientBase } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { codeErreur, creerBaseDeTest, creerCompte, creerCompteEnLigne, en, type BaseDeTest } from "./outils";
import { creerArticle, creerClient, creerSecteur, enregistrerCommande } from "./fabrique";

/** Commande habituelle : créée toute seule chaque dimanche 18 h pour la semaine suivante. */

let base: BaseDeTest;
let admin: string;
let livreur: string;
let secteur: string; // samedi
let panier: string;
let oeufs: string; // supplément 5 €

// Semaines lointaines (lundis) : jamais closes pendant le test
const S1 = "2027-03-01";
const S2 = "2027-03-08";
const S3 = "2027-03-15";

const comme = <T>(userId: string, fn: (c: ClientBase) => Promise<T>) =>
  en(base.client, { role: "authenticated", userId }, fn);

async function refus(requete: () => Promise<unknown>): Promise<string | undefined> {
  try {
    await requete();
    return undefined;
  } catch (e) {
    return codeErreur(e);
  }
}

/** Un client avec un compte en ligne relié à sa fiche. */
async function clientAvecCompte(email: string) {
  const client = await creerClient(base.client, secteur);
  const compte = await creerCompteEnLigne(base.client, email);
  await base.client.query("insert into public.comptes_clients (user_id, client_id) values ($1, $2)", [compte, client]);
  return { client, compte };
}

async function creer(semaine: string): Promise<number> {
  const { rows } = await base.client.query<{ n: number }>("select prive.creer_commandes_habituelles($1) as n", [semaine]);
  return rows[0].n;
}

async function commandesDe(client: string) {
  const { rows } = await base.client.query<{
    id: string;
    date_livraison: string;
    statut: string;
    automatique: boolean;
    lignes: { article_id: string; quantite: number }[] | null;
  }>(
    `select c.id, to_char(c.date_livraison, 'YYYY-MM-DD') as date_livraison, c.statut, c.automatique,
            (select json_agg(json_build_object('article_id', l.article_id, 'quantite', l.quantite) order by l.libelle)
               from public.lignes_commande l where l.commande_id = c.id) as lignes
     from public.commandes c where c.client_id = $1 order by c.date_livraison`,
    [client],
  );
  return rows;
}

const lignes = (...l: [string, number][]) => JSON.stringify(l.map(([article_id, quantite]) => ({ article_id, quantite })));

beforeAll(async () => {
  base = await creerBaseDeTest();
  admin = await creerCompte(base.client, "admin");
  livreur = await creerCompte(base.client, "livreur");
  secteur = await creerSecteur(base.client, { jour: 6 });
  panier = await creerArticle(base.client, { categorie: "panier", prix: 3000 });
  oeufs = await creerArticle(base.client, { categorie: "supplement", prix: 500 });
});

afterAll(async () => {
  await base?.detruire();
});

describe("commande habituelle", () => {
  it("le client la crée ; le dimanche, sa commande du samedi suivant est créée, une seule fois", async () => {
    const { client, compte } = await clientAvecCompte("habituelle-1@exemple.fr");
    await comme(compte, (c) =>
      c.query("select public.enregistrer_commande_habituelle($1::jsonb)", [lignes([panier, 1], [oeufs, 2])]),
    );
    expect(await creer(S1)).toBeGreaterThanOrEqual(1);
    const [co] = await commandesDe(client);
    expect(co).toMatchObject({ date_livraison: "2027-03-06", statut: "a_livrer", automatique: true });
    expect(co.lignes).toHaveLength(2);
    // Relancée la même semaine : rien de plus
    await creer(S1);
    expect(await commandesDe(client)).toHaveLength(1);
    // Le client voit sa commande habituelle, pas celle des autres
    const { rows } = await comme(compte, (c) => c.query("select client_id from public.commandes_habituelles"));
    expect(rows.map((r) => r.client_id)).toEqual([client]);
  });

  it("vacances : pas de commande ces semaines-là ; une commande déjà passée n'est pas doublée", async () => {
    const { client, compte } = await clientAvecCompte("habituelle-2@exemple.fr");
    await comme(compte, (c) => c.query("select public.enregistrer_commande_habituelle($1::jsonb)", [lignes([panier, 1])]));
    await comme(compte, (c) => c.query("select public.noter_absence_habituelle('2027-03-05', '2027-03-07')"));
    await creer(S1);
    expect(await commandesDe(client)).toHaveLength(0);
    // Semaine suivante : il a commandé lui-même un panier de plus, on n'y touche pas
    await enregistrerCommande(base.client, { clientId: client, date: "2027-03-13", lignes: [{ article_id: panier, quantite: 2 }] });
    await creer(S2);
    const commandes = await commandesDe(client);
    expect(commandes).toHaveLength(1);
    expect(commandes[0]).toMatchObject({ automatique: false, lignes: [{ article_id: panier, quantite: 2 }] });
  });

  it("« pas de panier cette semaine » après la création : la commande automatique est annulée", async () => {
    const { client, compte } = await clientAvecCompte("habituelle-3@exemple.fr");
    await comme(compte, (c) => c.query("select public.enregistrer_commande_habituelle($1::jsonb)", [lignes([panier, 1])]));
    await creer(S3);
    const { rows } = await comme(compte, (c) =>
      c.query<{ r: { annulees: number; closes: number } }>(
        "select public.noter_absence_habituelle('2027-03-20', '2027-03-20') as r",
      ),
    );
    expect(rows[0].r).toEqual({ annulees: 1, closes: 0 });
    expect((await commandesDe(client))[0].statut).toBe("annulee");
  });

  it("supplément plus proposé : retiré, et un supplément du même prix est proposé puis accepté", async () => {
    const { client, compte } = await clientAvecCompte("habituelle-4@exemple.fr");
    const clementines = await creerArticle(base.client, { categorie: "supplement", prix: 450 });
    const plusCher = await creerArticle(base.client, { categorie: "supplement", prix: 600 });
    const fraises = await creerArticle(base.client, { categorie: "supplement", prix: 450 });
    await comme(compte, (c) =>
      c.query("select public.enregistrer_commande_habituelle($1::jsonb)", [lignes([panier, 1], [clementines, 1])]),
    );
    await base.client.query("update public.articles set actif = false where id = $1", [clementines]);
    await creer(S1);
    const [co] = await commandesDe(client);
    expect(co.lignes).toEqual([{ article_id: panier, quantite: 1 }]);
    const { rows: props } = await comme(compte, (c) =>
      c.query<{ id: string; propose_article_id: string }>(
        "select id, propose_article_id from public.remplacements_proposes where commande_id = $1",
        [co.id],
      ),
    );
    expect(props.map((p) => p.propose_article_id)).toEqual([fraises]);
    expect(props.map((p) => p.propose_article_id)).not.toContain(plusCher);
    await comme(compte, (c) => c.query("select public.repondre_remplacement($1, true)", [props[0].id]));
    expect((await commandesDe(client))[0].lignes).toContainEqual({ article_id: fraises, quantite: 1 });
    expect(await refus(() => comme(compte, (c) => c.query("select public.repondre_remplacement($1, false)", [props[0].id])))).toBe(
      "PN062",
    );
    await base.client.query("update public.articles set actif = true where id = $1", [clementines]);
  });

  it("arrêtée, ou commandes fermées : rien n'est créé", async () => {
    const { client, compte } = await clientAvecCompte("habituelle-5@exemple.fr");
    await comme(compte, (c) => c.query("select public.enregistrer_commande_habituelle($1::jsonb)", [lignes([panier, 1])]));
    await comme(compte, (c) => c.query("select public.arreter_commande_habituelle()"));
    await creer(S2);
    expect(await commandesDe(client)).toHaveLength(0);
    // Reprise ; mais l'équipe a fermé les commandes
    await comme(compte, (c) => c.query("select public.enregistrer_commande_habituelle($1::jsonb)", [lignes([panier, 1])]));
    await base.client.query("update public.parametres_commandes set commandes_ouvertes = false");
    expect(await creer(S3)).toBe(0);
    await base.client.query("update public.parametres_commandes set commandes_ouvertes = true");
    expect(await commandesDe(client)).toHaveLength(0);
  });

  it("l'équipe la règle pour un client sans compte ; personne d'autre ne touche à celle d'un client", async () => {
    const client = await creerClient(base.client, secteur);
    await comme(admin, (c) =>
      c.query("select public.enregistrer_commande_habituelle($1::jsonb, $2)", [lignes([panier, 1]), client]),
    );
    const { client: autre, compte } = await clientAvecCompte("habituelle-6@exemple.fr");
    expect(autre).not.toBe(client);
    expect(
      await refus(() =>
        comme(compte, (c) => c.query("select public.enregistrer_commande_habituelle($1::jsonb, $2)", [lignes([panier, 1]), client])),
      ),
    ).toBe("42501");
    expect(
      await refus(() => comme(livreur, (c) => c.query("select public.arreter_commande_habituelle($1)", [client]))),
    ).toBe("42501");
    const { rows } = await comme(livreur, (c) => c.query("select * from public.commandes_habituelles"));
    expect(rows).toHaveLength(0);
  });

  it("refus : sans panier ni 30 € de suppléments, article retiré du catalogue, dates à l'envers", async () => {
    const { compte } = await clientAvecCompte("habituelle-7@exemple.fr");
    expect(
      await refus(() => comme(compte, (c) => c.query("select public.enregistrer_commande_habituelle($1::jsonb)", [lignes([oeufs, 1])]))),
    ).toBe("PN002");
    const retire = await creerArticle(base.client, { categorie: "supplement", prix: 500, actif: false });
    expect(
      await refus(() =>
        comme(compte, (c) => c.query("select public.enregistrer_commande_habituelle($1::jsonb)", [lignes([panier, 1], [retire, 1])])),
      ),
    ).toBe("PN060");
    await comme(compte, (c) => c.query("select public.enregistrer_commande_habituelle($1::jsonb)", [lignes([panier, 1])]));
    expect(
      await refus(() => comme(compte, (c) => c.query("select public.noter_absence_habituelle('2027-04-10', '2027-04-01')"))),
    ).toBe("PN061");
  });

  it("dimanche 18 h, heure de Paris : on passe à la semaine d'après", async () => {
    const semaine = async (moment: string) =>
      (
        await base.client.query<{ s: string }>("select to_char(prive.semaine_habituelle_suivante($1), 'YYYY-MM-DD') as s", [
          moment,
        ])
      ).rows[0].s;
    expect(await semaine("2027-01-10 17:59:00 Europe/Paris")).toBe("2027-01-11");
    expect(await semaine("2027-01-10 18:00:00 Europe/Paris")).toBe("2027-01-18");
    expect(await semaine("2027-01-13 09:00:00 Europe/Paris")).toBe("2027-01-18");
  });
});
