import type { ClientBase } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { codeErreur, creerBaseDeTest, creerCompte, creerCompteEnLigne, en, type BaseDeTest } from "./outils";
import { creerArticle, creerClient, creerSecteur, enregistrerCommande } from "./fabrique";

/** Bon cadeau : payé avec la commande de l'acheteur, crédité en avoir chez le bénéficiaire. */

let base: BaseDeTest;
let admin: string;
let livreur: string;
let samedi: string; // secteur du samedi
let dimanche: string; // secteur du dimanche
let panier: string;

// Semaine lointaine (jamais close pendant le test)
const SAM = "2027-03-06";
const DIM = "2027-03-07";
const SAM_SUIVANT = "2027-03-13";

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

async function clientAvecCompte(secteur: string, email: string) {
  const client = await creerClient(base.client, secteur);
  const compte = await creerCompteEnLigne(base.client, email);
  await base.client.query("insert into public.comptes_clients (user_id, client_id) values ($1, $2)", [compte, client]);
  return { client, compte };
}

const commander = (client: string, date: string) =>
  enregistrerCommande(base.client, { clientId: client, date, lignes: [{ article_id: panier, quantite: 1 }] });

const offrir = (compte: string, montant = 5000) =>
  comme(compte, (c) =>
    c.query<{ r: { code: string; id: string } }>("select public.offrir_bon_cadeau($1, 'Dupont', 'Joyeux Noël') as r", [
      montant,
    ]),
  ).then((x) => x.rows[0].r);

const utiliser = (compte: string, code: string) =>
  comme(compte, (c) =>
    c.query<{ r: { montant_centimes: number; credite: boolean } }>("select public.utiliser_bon_cadeau($1) as r", [code]),
  ).then((x) => x.rows[0].r);

async function solde(client: string): Promise<number> {
  const { rows } = await base.client.query<{ s: number }>(
    "select coalesce(sum(montant_centimes), 0)::integer as s from public.mouvements_compte where client_id = $1",
    [client],
  );
  return rows[0].s;
}

const livrer = (commande: string, payee: boolean) =>
  comme(livreur, (c) => c.query("select public.marquer_livraison_paiements($1, true, now(), $2)", [commande, payee]));

beforeAll(async () => {
  base = await creerBaseDeTest();
  admin = await creerCompte(base.client, "admin");
  livreur = await creerCompte(base.client, "livreur");
  samedi = await creerSecteur(base.client, { jour: 6 });
  dimanche = await creerSecteur(base.client, { jour: 7 });
  panier = await creerArticle(base.client, { categorie: "panier", prix: 3000 });
  // Les commandes de mars 2027 sont à venir et pas closes : on fixe une clôture lointaine
});

afterAll(async () => {
  await base?.detruire();
});

describe("bon cadeau", () => {
  it("Vanik (dimanche) offre à Dupont (samedi) : le bon marche le samedi, même pas encore payé", async () => {
    const vanik = await clientAvecCompte(dimanche, "vanik@exemple.fr");
    const dupont = await clientAvecCompte(samedi, "dupont@exemple.fr");
    const cmdVanik = await commander(vanik.client, DIM);
    const bon = await offrir(vanik.compte);
    expect(bon.code).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
    // La ligne est sur la commande de Vanik
    const { rows: lignes } = await base.client.query(
      "select libelle, prix_unitaire_centimes from public.lignes_commande where commande_id = $1 and article_id is null",
      [cmdVanik],
    );
    expect(lignes).toEqual([
      { libelle: `🎁 Bon cadeau 50 € (${bon.code.slice(0, 4)}-${bon.code.slice(4)})`, prix_unitaire_centimes: 5000 },
    ]);

    await commander(dupont.client, SAM);
    const r = await utiliser(dupont.compte, `${bon.code.slice(0, 4).toLowerCase()} ${bon.code.slice(4)}`);
    expect(r).toEqual({ montant_centimes: 5000, credite: true });
    expect(await solde(dupont.client)).toBe(-5000);

    // Vanik est livré et paie le dimanche : le bon est payé
    await livrer(cmdVanik, true);
    const { rows } = await base.client.query("select paye_le is not null as paye from public.bons_cadeaux where code = $1", [bon.code]);
    expect(rows[0].paye).toBe(true);
    expect(await solde(dupont.client)).toBe(-5000);
  });

  it("autre week-end : crédité seulement une fois payé ; annulé si l'acheteur annule", async () => {
    const acheteur = await clientAvecCompte(samedi, "acheteur@exemple.fr");
    const recoit = await clientAvecCompte(samedi, "recoit@exemple.fr");
    const cmd = await commander(acheteur.client, SAM_SUIVANT);
    const bon = await offrir(acheteur.compte, 3000);
    await commander(recoit.client, SAM);
    expect(await utiliser(recoit.compte, bon.code)).toEqual({ montant_centimes: 3000, credite: false });
    expect(await solde(recoit.client)).toBe(0);
    // Livré sans paiement : pas encore ; puis il règle son dû (paiement noté par l'équipe)
    await livrer(cmd, false);
    expect(await solde(recoit.client)).toBe(0);
    await comme(admin, (c) =>
      c.query("insert into public.mouvements_compte (client_id, montant_centimes, motif) values ($1, -6000, 'paiement')", [
        acheteur.client,
      ]),
    );
    expect(await solde(recoit.client)).toBe(-3000);

    // Un autre bon, commande annulée avant livraison : bon annulé
    const cmd2 = await commander(acheteur.client, "2027-03-20");
    const bon2 = await offrir(acheteur.compte, 3000);
    await base.client.query("update public.commandes set statut = 'annulee' where id = $1", [cmd2]);
    const { rows } = await base.client.query("select annule_le is not null as annule from public.bons_cadeaux where code = $1", [bon2.code]);
    expect(rows[0].annule).toBe(true);
    expect(await refus(() => utiliser(recoit.compte, bon2.code))).toBe("PN067");
  });

  it("refus : sans commande à venir, montant invalide, son propre code, code déjà utilisé ou expiré", async () => {
    const a = await clientAvecCompte(samedi, "refus-a@exemple.fr");
    const b = await clientAvecCompte(samedi, "refus-b@exemple.fr");
    const c = await clientAvecCompte(samedi, "refus-c@exemple.fr");
    expect(await refus(() => offrir(a.compte))).toBe("PN065");
    await commander(a.client, "2027-03-27");
    expect(await refus(() => offrir(a.compte, 999))).toBe("PN066");
    expect(await refus(() => offrir(a.compte, 3050))).toBe("PN066");
    const bon = await offrir(a.compte, 4000);
    expect(await refus(() => utiliser(a.compte, bon.code))).toBe("PN068");
    await utiliser(b.compte, bon.code);
    expect(await refus(() => utiliser(c.compte, bon.code))).toBe("PN067");
    expect(await refus(() => utiliser(c.compte, "ZZZZZZZZ"))).toBe("PN067");

    const vieux = await offrir(a.compte, 4000);
    await base.client.query("update public.bons_cadeaux set expire_le = current_date - 1 where code = $1", [vieux.code]);
    expect(await refus(() => utiliser(c.compte, vieux.code))).toBe("PN067");
  });

  it("l'équipe crée un bon payé et l'utilise pour un client sans compte ; chacun ne voit que ses bons", async () => {
    const { rows } = await comme(admin, (c) => c.query<{ code: string }>("select public.creer_bon_cadeau_equipe(5000, 'Mme Martin', 'Vendu au marché') as code"));
    const sansCompte = await creerClient(base.client, samedi);
    await comme(admin, (c) => c.query("select public.utiliser_bon_cadeau($1, $2)", [rows[0].code, sansCompte]));
    expect(await solde(sansCompte)).toBe(-5000);

    const curieux = await clientAvecCompte(samedi, "curieux@exemple.fr");
    const { rows: vus } = await comme(curieux.compte, (c) => c.query("select id from public.bons_cadeaux"));
    expect(vus).toHaveLength(0);
    expect(await refus(() => comme(curieux.compte, (c) => c.query("select public.creer_bon_cadeau_equipe(5000)")))).toBe("42501");
    expect(
      await refus(() => comme(curieux.compte, (c) => c.query("select public.utiliser_bon_cadeau('ABCDEFGH', $1)", [sansCompte]))),
    ).toBe("42501");
  });
});
