import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

/**
 * Espace client : création de compte, confirmation de l'e-mail, rattachement
 * à la fiche, commande en ligne, inscription validée par l'équipe, cadeaux de
 * parrainage, alertes e-mail, suppression du compte.
 * Le nouveau client s'inscrit à Bormes (aucune commune démo) et supprime son
 * compte à la fin : les autres parcours ne voient pas la différence.
 */
test.describe.configure({ mode: "serial" });

/** Capture d'écran facultative (variable CAPTURES = dossier), pour montrer le rendu. */
async function capture(cible: { screenshot: (o: { path: string }) => Promise<unknown> }, nom: string) {
  if (process.env.CAPTURES) await cible.screenshot({ path: `${process.env.CAPTURES}/${nom}.png` });
}

const FAUX = "http://127.0.0.1:54399";
const ADMIN = { email: "admin@demo.fr", motDePasse: "demo-demo-demo" };

test.beforeEach(async ({ page }) => {
  await page.route("https://tile.openstreetmap.org/**", (r) => r.abort());
  page.on("dialog", (d) => d.accept());
});

async function connexion(page: Page, email: string, motDePasse: string) {
  await page.goto("/connexion");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe", { exact: true }).fill(motDePasse);
  await page.getByRole("button", { name: "Se connecter" }).click();
}

async function deconnexionEquipe(page: Page) {
  await page.goto("/reglages");
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await page.waitForURL("**/connexion");
}

async function deconnexionClient(page: Page) {
  await page.goto("/espace/compte");
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await page.waitForURL("**/connexion");
}

async function creerCompte(
  page: Page,
  request: APIRequestContext,
  c: { prenom: string; nom: string; email: string; motDePasse: string },
) {
  await page.goto("/inscription");
  await page.getByLabel("Prénom").fill(c.prenom);
  await page.getByLabel("Nom", { exact: true }).fill(c.nom);
  await page.getByLabel("Adresse e-mail").fill(c.email);
  await page.getByLabel("Mot de passe", { exact: true }).fill(c.motDePasse);
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  await expect(page.getByText("Vérifiez vos e-mails")).toBeVisible();

  // Tant que l'adresse n'est pas confirmée, pas de connexion
  await connexion(page, c.email, c.motDePasse);
  await expect(page.getByText(/Confirmez d'abord votre adresse/)).toBeVisible();
  expect((await request.post(`${FAUX}/test/confirmer`, { data: { email: c.email } })).ok()).toBe(true);
}

type EmailEnvoye = { subject: string; textContent: string; to: { email: string }[] };
async function emails(request: APIRequestContext): Promise<EmailEnvoye[]> {
  return (await request.get(`${FAUX}/test/emails`)).json();
}

test("un client déjà connu crée son compte, le retrouve relié à sa fiche et commande en ligne", async ({ page, request }) => {
  const emma = { prenom: "Emma", nom: "Dubois", email: "emma.dubois@example.org", motDePasse: "panier-emma-2026" };
  await creerCompte(page, request, emma);
  await connexion(page, emma.email, emma.motDePasse);
  await page.waitForURL("**/espace");

  await expect(page.getByRole("heading", { name: "Bonjour Emma" })).toBeVisible();
  const livraison = page.getByRole("region", { name: "Prochaine livraison" });
  await expect(livraison).toContainText(/Commandes et modifications jusqu'au vendredi .+ à 12 h/);
  await expect(page.getByRole("region", { name: "Dans les paniers" })).toContainText("pommes de terre");
  await expect(page.getByRole("region", { name: "Ma fidélité" })).toContainText("graine");

  // Commande (ou modification si la démo lui en a déjà une)
  await page.getByRole("link", { name: /^(Commander|Modifier ma commande)$/ }).first().click();
  await page.waitForURL("**/espace/commander");
  await page.getByRole("button", { name: "Ajouter un Panier 50 €" }).click();
  await page.getByRole("button", { name: "Ajouter un Œufs BIO (6)" }).click();
  await page.getByLabel("Un message pour nous ? (facultatif)").fill("Sonner deux fois");
  await page.getByRole("button", { name: /^(Valider ma commande|Enregistrer les modifications)$/ }).click();
  await page.waitForURL("**/espace?commande=ok");
  await expect(page.getByText("✅ Commande enregistrée. Merci !")).toBeVisible();
  await expect(livraison).toContainText("Panier 50 €");
  await expect(livraison).toContainText("Œufs (6)");
  await expect(livraison).toContainText("« Sonner deux fois »");

  // Emma reçoit la confirmation par e-mail ; l'équipe, plus d'e-mail de commande (la notification suffit)
  await expect
    .poll(async () => (await emails(request)).find((e) => /^Votre commande est (confirmée|modifiée)/.test(e.subject)))
    .toMatchObject({ to: [{ email: "emma.dubois@example.org" }] });
  // (Emma avait déjà une commande saisie par l'équipe dans la démo : « modifiée »)
  const confirmation = (await emails(request)).find((e) => /^Votre commande est (confirmée|modifiée)/.test(e.subject))!;
  expect(confirmation.textContent).toContain("Bonjour Emma,");
  expect(confirmation.textContent).toMatch(/\d × Panier 50 €/);
  expect(confirmation.textContent).toMatch(/Total à régler à la livraison : \d+\s€/);
  expect(confirmation.textContent).toContain("http://localhost:3100/espace");
  expect((await emails(request)).some((e) => e.to.some((t) => t.email === "equipe@exemple.fr") && /commande/i.test(e.subject))).toBe(false);

  // Fidélité, historique, coordonnées
  await page.getByRole("link", { name: "Fidélité" }).click();
  await expect(page.getByRole("heading", { name: "Ma fidélité" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Récompenses" })).toContainText("Supplément offert");
  await page.getByRole("link", { name: "Commandes", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Mes commandes" })).toBeVisible();
  await expect(page.getByRole("region", { name: /^Commande du / }).first()).toContainText("Panier 50 €");
  await page.goto("/espace");
  await page.getByRole("link", { name: "Mon compte" }).click();
  await page.getByLabel("Téléphone").fill("06 11 22 33 44");
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByText("✓ Enregistré")).toBeVisible();

  // Annulation jusqu'à la clôture
  // (le bouton des outils de Next, en développement seulement, recouvre l'onglet Accueil)
  await page.goto("/espace");
  await page.getByRole("button", { name: "Annuler ma commande" }).click();
  await expect(page.getByRole("link", { name: "Commander" }).first()).toBeVisible();
  await expect
    .poll(async () => (await emails(request)).find((e) => e.subject.startsWith("Votre commande est annulée")))
    .toMatchObject({ to: [{ email: "emma.dubois@example.org" }] });
  await deconnexionClient(page);
});

test("un nouveau client s'inscrit, l'équipe valide, il commande (œufs de filleul offerts) puis supprime son compte", async ({
  page,
  request,
}) => {
  const noe = { prenom: "Noé", nom: "Nouveau", email: "noe.nouveau@exemple.fr", motDePasse: "legumes-frais-83" };
  await creerCompte(page, request, noe);
  await connexion(page, noe.email, noe.motDePasse);
  await page.waitForURL("**/espace/bienvenue");

  await expect(page.getByLabel("Prénom")).toHaveValue("Noé");
  await page.getByLabel("Téléphone").fill("06 12 34 56 78");
  await page.getByLabel("Votre adresse").fill("chemin oliviers bormes");
  await page.getByRole("button", { name: /3 Chemin des Oliviers/ }).click();
  // Code de parrainage d'Emma Dubois (Emma, Dubois, …3344 : son nouveau téléphone, parcours précédent) :
  // d'abord l'ancien code, devenu invalide
  const code = page.getByLabel("Code de parrainage (facultatif)");
  await code.fill("EMDU 0003");
  await expect(page.getByText("Code invalide, veuillez réessayer.")).toBeVisible();
  await page.getByRole("button", { name: "Envoyer mon inscription" }).click();
  await expect(page.getByText("Vérifiez les champs signalés.")).toBeVisible();
  await expect(page).toHaveURL(/\/espace\/bienvenue/);
  await code.fill("emdu 3344");
  await expect(page.getByText("Code invalide, veuillez réessayer.")).toHaveCount(0);
  await expect(page.getByText("✓ Code valide")).toBeVisible();
  await page.getByLabel("Comment nous avez-vous connu ? (facultatif)").selectOption("Au marché");
  // Accord pour les SMS : case non cochée par défaut, cochée par Noé
  const accordSms = page.getByRole("checkbox", { name: /J'accepte de recevoir par SMS/ });
  await expect(accordSms).not.toBeChecked();
  await accordSms.check();
  await capture(accordSms.locator("xpath=ancestor::section[1]"), "1b-inscription-accord-sms");
  await capture(page.getByLabel("Code de parrainage (facultatif)").locator("xpath=ancestor::section[1]"), "1-inscription-code-parrainage");
  await page.getByRole("button", { name: "Envoyer mon inscription" }).click();
  await page.waitForURL("**/espace");
  await expect(page.getByText("Inscription reçue, merci !")).toBeVisible();
  await expect(page.getByRole("region", { name: "Dans les paniers" })).toBeVisible();
  await expect
    .poll(async () => (await emails(request)).some((e) => e.subject === "Nouvelle inscription à valider : Noé Nouveau"))
    .toBe(true);
  // Une seule fois (le formulaire classique de secours ne part pas en plus)
  await page.waitForTimeout(1000);
  expect((await emails(request)).filter((e) => e.subject === "Nouvelle inscription à valider : Noé Nouveau")).toHaveLength(1);

  // Pas de commande avant la validation
  await page.goto("/espace/commander");
  await page.waitForURL("**/espace");
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await page.waitForURL("**/connexion");

  // L'équipe valide l'inscription et rattache le parrain
  await connexion(page, ADMIN.email, ADMIN.motDePasse);
  await page.waitForURL("**/livraisons**");
  await page.goto("/espace");
  await page.waitForURL("**/livraisons**");
  await page.goto("/clients");
  await page.getByRole("link", { name: /1 inscription en ligne à valider/ }).click();
  const carte = page.getByRole("region", { name: "Inscription de Noé Nouveau" });
  // Le parrain est retrouvé grâce au code, et déjà choisi
  await expect(carte).toContainText("Code EMDU 3344");
  await expect(carte).toContainText("✓ Emma Dubois");
  await expect(carte).toContainText("Nous a connusAu marché");
  await capture(carte, "2-validation-inscription");
  await carte.getByLabel("Secteur").selectOption({ label: "Toulon Est – Hyères" });
  await carte.getByRole("button", { name: "Valider" }).click();
  await expect(page.getByText("Aucune inscription en attente.")).toBeVisible();
  // Noé est prévenu par e-mail que son compte est validé
  await expect
    .poll(async () =>
      (await emails(request)).some(
        (e) =>
          e.subject === "Votre compte Frais et Français est validé" &&
          e.to.some((t) => t.email === noe.email) &&
          /Bonjour Noé,/.test(e.textContent ?? ""),
      ),
    )
    .toBe(true);
  // Dans la liste des clients, la fiche de Noé porte le ✅ « relié à une inscription »
  await page.goto("/clients");
  await expect(page.getByRole("link", { name: /Noé Nouveau/ }).getByRole("img", { name: "relié à une inscription" })).toBeVisible();
  await capture(page.getByRole("link", { name: /Noé Nouveau/ }), "2b-liste-clients-relie");
  // Son accord pour les SMS est sur sa fiche, avec son origine
  await page.getByRole("link", { name: /Noé Nouveau/ }).click();
  await expect(page.getByText(/✓ Accepte nos SMS depuis le .+ \(à son inscription\)/)).toBeVisible();
  await deconnexionEquipe(page);

  // Le client commande : ses œufs de filleul s'ajoutent tout seuls
  await connexion(page, noe.email, noe.motDePasse);
  await page.waitForURL("**/espace");
  await expect(page.getByRole("heading", { name: "Bonjour Noé" })).toBeVisible();
  await page.getByRole("link", { name: "Commander" }).first().click();
  await page.waitForURL("**/espace/commander");
  await expect(page.getByText("Choisissez au moins un panier, ou 30 € de suppléments.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Valider ma commande" })).toBeDisabled();
  await page.getByRole("button", { name: "Ajouter un Panier 30 €" }).click();
  await page.getByRole("button", { name: "Valider ma commande" }).click();
  await page.waitForURL("**/espace?commande=ok");
  const livraison = page.getByRole("region", { name: "Prochaine livraison" });
  await expect(livraison).toContainText("Panier 30 €");
  await expect(livraison).toContainText("🎁 1 × Œufs (6)");
  await expect
    .poll(async () =>
      (await emails(request)).some(
        (e) => e.subject.startsWith("Votre commande est confirmée") && e.to.some((t) => t.email === noe.email),
      ),
    )
    .toBe(true);

  // RGPD : il supprime son compte et ses données
  await page.goto("/espace");
  await page.getByRole("link", { name: "Mon compte" }).click();
  await page.getByRole("link", { name: "Supprimer mon compte et mes données" }).click();
  await page.getByLabel("Je comprends que c'est définitif.").check();
  await page.getByRole("button", { name: "Supprimer définitivement" }).click();
  await page.waitForURL("**/connexion?message=supprime");
  await expect(page.getByText("Votre compte et vos données ont été supprimés.")).toBeVisible();

  await connexion(page, ADMIN.email, ADMIN.motDePasse);
  await page.waitForURL("**/livraisons**");
  await page.goto("/clients");
  await page.getByLabel("Rechercher un client").fill("nouveau");
  await expect(page.getByText(/^0 client/)).toBeVisible();
  await deconnexionEquipe(page);
});

test("l'équipe publie la composition et un message, que les clients voient", async ({ page }) => {
  await connexion(page, ADMIN.email, ADMIN.motDePasse);
  await page.waitForURL("**/livraisons**");

  await page.goto("/reglages");
  await page.getByRole("link", { name: /Composition des paniers/ }).click();
  await page.getByLabel("Panier 30 €").fill("Potimarron\nBlettes\nPommes");
  await page.getByRole("button", { name: "Enregistrer la composition" }).click();
  await expect(page.getByText("✓ Composition enregistrée")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Panier 30 €")).toHaveValue("Potimarron\nBlettes\nPommes");

  await page.goto("/reglages/commandes-en-ligne");
  await expect(page.getByLabel("Jour")).toHaveValue("5");
  await expect(page.getByLabel("Heure")).toHaveValue("12:00");
  await expect(page.getByLabel("Heure")).toBeEditable();
  await page.getByLabel("Message aux clients (facultatif)").fill("Pas de livraison le 26 décembre");
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByText("✓ Enregistré")).toBeVisible();
  await deconnexionEquipe(page);

  await connexion(page, "emma.dubois@example.org", "panier-emma-2026");
  await page.waitForURL("**/espace");
  await expect(page.getByText("Pas de livraison le 26 décembre")).toBeVisible();
  await deconnexionClient(page);

  await connexion(page, ADMIN.email, ADMIN.motDePasse);
  await page.waitForURL("**/livraisons**");
  await page.goto("/reglages/commandes-en-ligne");
  await expect(page.getByLabel("Message aux clients (facultatif)")).toHaveValue("Pas de livraison le 26 décembre");
  await page.getByLabel("Message aux clients (facultatif)").clear();
  await expect(page.getByLabel("Message aux clients (facultatif)")).toHaveValue("");
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByText("✓ Enregistré")).toBeVisible();
});

test("ce que je n'aime pas : le client tape ou coche, l'équipe le voit en rouge et peut le changer", async ({ page }) => {
  await connexion(page, "emma.dubois@example.org", "panier-emma-2026");
  await page.waitForURL("**/espace");
  await page.goto("/espace/compte");
  await page.waitForLoadState("networkidle");
  const carte = page.getByRole("region", { name: "Ce que je n'aime pas" });
  await expect(carte.getByText("Rien pour l'instant : vous aimez tout !")).toBeVisible();

  // Elle tape « rad » : le site propose « Radis » (tiré des paniers)
  await carte.getByLabel("Ajouter un produit").fill("rad");
  await capture(carte, "12a-suggestion-rad");
  await carte.getByRole("list", { name: "Suggestions" }).getByRole("button", { name: "Radis" }).click();
  await expect(carte.getByText("✓ Enregistré")).toBeVisible();
  // Elle coche dans la liste
  await carte.getByRole("button", { name: "Choisir dans la liste des produits de nos paniers" }).click();
  await carte.getByRole("checkbox", { name: "Chou-fleur" }).check();
  await expect(carte.getByRole("button", { name: "Retirer Chou-fleur" })).toBeVisible();
  // Un produit qui n'est pas dans les paniers, en texte libre
  await carte.getByLabel("Ajouter un produit").fill("Céleri");
  await carte.getByRole("button", { name: "Ajouter", exact: true }).click();
  await expect(carte.getByRole("button", { name: "Retirer Céleri" })).toBeVisible();
  await expect(carte.getByText("✓ Enregistré")).toBeVisible();
  await capture(carte, "12-ce-que-je-n-aime-pas");
  await page.reload();
  await expect(carte.getByRole("list", { name: "Produits que je n'aime pas" })).toHaveText(/Radis.*Chou-fleur.*Céleri/);
  await deconnexionClient(page);

  // L'équipe le voit en rouge sur la fiche, et retire « céleri »
  await connexion(page, ADMIN.email, ADMIN.motDePasse);
  await page.waitForURL("**/livraisons**");
  await page.goto("/clients");
  await page.getByLabel("Rechercher un client").fill("emma dubois");
  await page.getByRole("link", { name: /Emma Dubois/ }).click();
  await expect(page.getByText("🚫 N'aime pas : radis, chou-fleur, céleri")).toBeVisible();
  await capture(page.getByText("🚫 N'aime pas : radis, chou-fleur, céleri"), "12b-n-aime-pas-equipe");
  await page.getByRole("link", { name: "Modifier" }).first().click();
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Retirer Céleri" }).click();
  await page.getByRole("button", { name: /^Enregistrer/ }).click();
  await expect(page.getByText("🚫 N'aime pas : radis, chou-fleur")).toBeVisible();
});

test("page publique des paniers, sans compte : composition, suppléments, livraisons et numéro", async ({ page }) => {
  await page.goto("/paniers");
  await expect(page).toHaveURL(/\/paniers$/);
  await expect(page.getByRole("heading", { name: "Frais et Français", level: 1 })).toBeVisible();
  await expect(page.getByText("Potimarron", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "En supplément" })).toBeVisible();
  await expect(page.getByText("Œufs (6)")).toBeVisible();
  await expect(page.getByText("Samedi matin", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "📞 Appeler" })).toHaveAttribute("href", "tel:+33625502487");
  await expect(page.getByRole("link", { name: "💬 Envoyer un SMS" })).toHaveAttribute("href", "sms:+33625502487");
  await expect(page.getByText("Avant le vendredi 12 h pour la livraison du week-end.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Mon espace client ›", exact: true })).toHaveAttribute("href", "/espace");
  if (process.env.CAPTURE_PANIERS) await page.screenshot({ path: process.env.CAPTURE_PANIERS, fullPage: true });
});

test("page publique du parrainage, sans compte : cadeaux, graines et récompenses lues dans les réglages", async ({ page }) => {
  await page.goto("/paniers");
  await page.getByRole("link", { name: /Parrainage et graines : tout savoir/ }).click();
  await expect(page).toHaveURL(/\/parrainage$/);
  await expect(page.getByRole("heading", { name: "Parrainage et fidélité", level: 1 })).toBeVisible();
  const parrainage = page.getByRole("region", { name: "Le parrainage" });
  await expect(parrainage).toContainText("6 œufs BIO");
  await expect(parrainage).toContainText("Confiture offerte + 1 graine");
  const graines = page.getByRole("region", { name: "Les graines de fidélité" });
  await expect(graines).toContainText(/\+1\s*graine par Panier 30\s€ livré/);
  await expect(graines).toContainText(/\+2\s*graines par Panier 50\s€ livré/);
  await expect(page.getByText("Supplément offert", { exact: true })).toBeVisible();
  await expect(page.getByText(/Clients VIP \(5 filleuls\)/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Créer mon compte" })).toHaveAttribute("href", "/inscription");
  if (process.env.CAPTURE_PARRAINAGE) await page.screenshot({ path: process.env.CAPTURE_PARRAINAGE, fullPage: true });
});

test("recette de la semaine : saisie avec le panier de la semaine dernière, puis affichée sur la page publique", async ({
  page,
  browser,
}) => {
  const { PANIER_30, PANIER_50, RECETTE, RECETTE_SUCREE } = await import("../fixtures/semaine-derniere");
  await connexion(page, ADMIN.email, ADMIN.motDePasse);
  await page.waitForURL("**/livraisons**");
  await page.goto("/reglages/composition");
  await page.getByLabel("Panier 30 €").clear();
  await page.getByLabel("Panier 30 €").fill(PANIER_30);
  await expect(page.getByLabel("Panier 30 €")).toHaveValue(PANIER_30);
  await page.getByLabel("Panier 50 €").clear();
  await page.getByLabel("Panier 50 €").fill(PANIER_50);
  await page.getByRole("button", { name: "Enregistrer la composition" }).click();
  await expect(page.getByText("✓ Composition enregistrée")).toBeVisible();

  for (const [region, r] of [
    ["Recette salée de la semaine", RECETTE],
    ["Recette sucrée de la semaine", RECETTE_SUCREE],
  ] as const) {
    const formulaire = page.getByRole("form", { name: region });
    await formulaire.getByLabel("Nom de la recette").fill(r.titre);
    await formulaire.getByLabel("Infos (facultatif)").fill(r.infos);
    await formulaire.getByLabel("Ingrédients").fill(r.ingredients);
    await formulaire.getByLabel("Préparation").fill(r.etapes);
    await formulaire.getByLabel("Astuce (facultatif)").fill(r.astuce);
    await formulaire.getByRole("button", { name: "Enregistrer la recette" }).click();
    await expect(page.getByText("✓ Recette enregistrée").first()).toBeVisible();
  }
  await page.reload();
  await expect(page.getByRole("form", { name: "Recette salée de la semaine" }).getByLabel("Nom de la recette")).toHaveValue(RECETTE.titre);
  await expect(page.getByRole("form", { name: "Recette sucrée de la semaine" }).getByLabel("Nom de la recette")).toHaveValue(
    RECETTE_SUCREE.titre,
  );

  // Historique (administrateur) : la semaine, numérotée, avec ses paniers et sa recette
  await page.goto("/reglages");
  await page.getByRole("link", { name: /Historique des paniers/ }).click();
  await expect(page.getByText(/^Semaine \d{1,2} · \d{4}$/).first()).toBeVisible();
  await expect(page.getByText(RECETTE.titre).first()).toBeVisible();
  await expect(page.locator("li:visible", { hasText: "500 g clémentines" }).first()).toBeVisible();
  await page.addStyleTag({ content: "header { position: static !important; } nav { display: none !important; }" });
  await capture(page.locator("main"), "12-historique-paniers");

  // Un visiteur sans compte (lien du SMS)
  const visiteur = await (await browser.newContext({ ...test.info().project.use })).newPage();
  await visiteur.goto("/paniers");
  const recette = visiteur.getByRole("region", { name: "Recette salée de la semaine" });
  await expect(recette.getByRole("heading", { name: RECETTE.titre })).toBeVisible();
  await expect(recette.getByText("35 min", { exact: true })).toBeVisible();
  await expect(recette.getByText("Dans le panier")).toHaveCount(5);
  await expect(recette.getByText("En supplément")).toHaveCount(1);
  await expect(recette.getByText(/^Creusez 4 petits nids/)).toBeVisible();
  // Recette sucrée : les fraises et les mandarines viennent du panier à 50 €, les pommes du panier à 30 €
  const sucree = visiteur.getByRole("region", { name: "Recette sucrée de la semaine" });
  await expect(sucree.getByRole("heading", { name: RECETTE_SUCREE.titre })).toBeVisible();
  await expect(sucree.getByText("Dans le Panier 50 €")).toHaveCount(2);
  await expect(sucree.getByText("Dans le panier", { exact: true })).toHaveCount(1);
  await capture(sucree, "4b-page-paniers-recette-sucree");
  // Ordre : paniers, puis suppléments, puis recette
  const hauteur = async (l: ReturnType<typeof visiteur.getByRole>) => (await l.boundingBox())!.y;
  const yPanier = await hauteur(visiteur.getByRole("article").last());
  const ySupplements = await hauteur(visiteur.getByRole("region", { name: "En supplément" }));
  expect(yPanier).toBeLessThan(ySupplements);
  expect(ySupplements).toBeLessThan(await hauteur(recette));
  if (process.env.CAPTURES) await visiteur.screenshot({ path: `${process.env.CAPTURES}/13-page-paniers-ordre.png`, fullPage: true });
  await expect(visiteur.getByText("500 g clémentines", { exact: true })).toBeVisible();
  if (process.env.CAPTURE_RECETTE) await recette.screenshot({ path: process.env.CAPTURE_RECETTE });
  await capture(visiteur.getByRole("article").first().locator("xpath=.."), "3-page-paniers-panier");
  await capture(recette, "4-page-paniers-recette");
  if (process.env.CAPTURE_PANIERS) await visiteur.screenshot({ path: process.env.CAPTURE_PANIERS, fullPage: true });
  await visiteur.context().close();

  // Téléphone réglé en mode sombre : tout le site passe en sombre
  const nuit = await (await browser.newContext({ ...test.info().project.use, colorScheme: "dark" })).newPage();
  const fond = () => nuit.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await nuit.goto("/paniers");
  await expect(nuit.getByRole("region", { name: "Recette salée de la semaine" })).toBeVisible();
  expect(await fond()).toBe("rgb(21, 16, 29)");
  if (process.env.CAPTURES) await nuit.screenshot({ path: `${process.env.CAPTURES}/14-page-paniers-sombre.png`, fullPage: true });
  await nuit.goto("/connexion");
  expect(await fond()).toBe("rgb(21, 16, 29)");
  await nuit.context().close();

  // La même recette, sous les paniers, dans l'espace d'un client
  await page.goto("/reglages");
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await page.waitForURL("**/connexion");
  await connexion(page, "emma.dubois@example.org", "panier-emma-2026");
  await page.waitForURL("**/espace");
  await expect(page.getByRole("region", { name: "Recette salée de la semaine" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Recette sucrée de la semaine" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Dans les paniers" })).toContainText("500 g clémentines");
  // En-tête fixe retiré pour la capture (il recouvrirait le haut de la recette)
  await page.addStyleTag({ content: "header { position: static !important; } nav { display: none !important; }" });
  await capture(page.getByRole("region", { name: "Dans les paniers" }), "5a-espace-client-paniers");
  await capture(page.getByRole("region", { name: "Recette salée de la semaine" }), "5b-espace-client-recette");
  await capture(page.getByRole("region", { name: "Recette sucrée de la semaine" }), "5c-espace-client-recette-sucree");
});

test("téléphone où le script ne tourne pas : l'inscription part quand même, adresse retrouvée par le serveur", async ({
  browser,
  request,
}) => {
  // Comme sur un téléphone ancien : la page s'affiche, mais le programme du site ne démarre pas
  const contexte = await browser.newContext({ ...test.info().project.use });
  const page = await contexte.newPage();
  const zoe = { prenom: "Zoé", nom: "Sansscript", email: "zoe.sansscript@exemple.fr", motDePasse: "legumes-frais-83" };

  // Création du compte, confirmation de l'e-mail, connexion : formulaires classiques
  await page.goto("/inscription");
  await page.getByLabel("Prénom").fill(zoe.prenom);
  await page.getByLabel("Nom", { exact: true }).fill(zoe.nom);
  await page.getByLabel("Adresse e-mail").fill(zoe.email);
  await page.getByLabel("Mot de passe", { exact: true }).fill(zoe.motDePasse);
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  await expect(page.getByText("Vérifiez vos e-mails")).toBeVisible();
  await request.post(`${FAUX}/test/confirmer`, { data: { email: zoe.email } });
  await page.goto("/connexion");
  await page.getByLabel("Adresse e-mail").fill(zoe.email);
  await page.getByLabel("Mot de passe", { exact: true }).fill(zoe.motDePasse);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL("**/espace/bienvenue");
  await page.route("**/_next/static/chunks/**", (r) => r.abort());
  await page.reload();
  await expect(page.getByLabel("Téléphone")).toBeVisible();

  // Avant : l'envoi rechargeait la page vide. Maintenant il part, sans choix dans la liste
  await page.getByLabel("Téléphone").fill("06 12 34 56 99");
  await page.getByLabel("Votre adresse").fill("12 Rue Démo Hyères");
  await page.getByRole("button", { name: "Envoyer mon inscription" }).click();
  await page.waitForURL("**/espace");
  await expect(page.getByText("Inscription reçue, merci !")).toBeVisible();
  await expect
    .poll(async () => (await emails(request)).some((e) => e.subject === "Nouvelle inscription à valider : Zoé Sansscript"))
    .toBe(true);

  await contexte.close();
});

test("commande habituelle : le client la met en place, saute une semaine, et accepte un supplément au même prix", async ({
  page,
  request,
}) => {
  await connexion(page, "emma.dubois@example.org", "panier-emma-2026");
  await page.waitForURL("**/espace");
  await page.waitForLoadState("networkidle");
  const invitation = page.getByRole("region", { name: "Commande habituelle" });
  await capture(invitation, "13a-invitation-habituelle");
  await invitation.getByRole("link", { name: "Découvrir la commande habituelle" }).click();
  await page.waitForURL("**/espace/habituelle");
  await page.waitForLoadState("networkidle");
  await expect(page.getByText("Vous n'avez plus rien à faire !")).toBeVisible();
  await expect(page.getByText(/Cela ne vous engage en rien/)).toBeVisible();

  // Panier 30 € et des kakis chaque semaine
  await page.getByRole("button", { name: "Ajouter un Panier 30 €" }).click();
  await page.getByRole("button", { name: "Ajouter un Kakis BIO (1 barquette)" }).click();
  await expect(page.getByText("35 €", { exact: true })).toBeVisible();
  await capture(page, "13b-formulaire-habituelle");
  await page.getByRole("button", { name: "Recevoir mon panier chaque semaine" }).click();
  await page.waitForURL("**/espace?habituelle=ok");
  await expect(page.getByText(/votre panier arrivera chaque semaine/)).toBeVisible();
  const carte = page.getByRole("region", { name: "Ma commande habituelle" });
  await expect(carte.getByText("✓ Panier chaque semaine")).toBeVisible();
  await capture(carte, "13c-carte-habituelle");

  // Elle a déjà commandé pour la prochaine livraison : on garde sa commande
  await expect(carte.getByText(/Vous avez déjà commandé pour le/)).toBeVisible();

  // Vacances dans 3 semaines… puis finalement non
  const jour = new Date();
  jour.setDate(jour.getDate() + 21 - ((jour.getDay() + 6) % 7));
  const iso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const semaine = iso(jour);
  const finDeSemaine = iso(new Date(jour.getFullYear(), jour.getMonth(), jour.getDate() + 6));
  await carte.getByRole("link", { name: "Je pars en vacances" }).click();
  await page.waitForURL("**/espace/habituelle**");
  await page.waitForLoadState("networkidle");
  const vacances = page.getByRole("region", { name: "Je pars en vacances" });
  await vacances.getByLabel("Pas de panier du").fill(semaine);
  await vacances.getByLabel("jusqu'au").fill(finDeSemaine);
  await vacances.getByRole("button", { name: "Enregistrer mes vacances" }).click();
  await expect(vacances.getByText(/✓ C'est noté/)).toBeVisible();
  await capture(vacances, "13c2-vacances");
  await vacances.getByRole("button", { name: /^Supprimer : / }).click();
  await expect(vacances.getByRole("list", { name: "Absences prévues" })).toBeHidden();

  // Dimanche 18 h (pour cette semaine-là) : les kakis ne sont plus de saison ; la commande est
  // créée sans eux et un supplément au même prix est proposé
  const r = await request.post(`${FAUX}/test/commandes-habituelles`, {
    data: { semaine, retirer: "Kakis BIO (1 barquette)" },
  });
  expect((await r.json()).creees).toBe(1);
  await page.goto("/espace");
  await page.waitForLoadState("networkidle");
  const proposition = page.getByRole("region", { name: "Proposition : Haricots verts BIO (500 g)" });
  await expect(proposition.getByText(/ça ne vous coûtera pas plus cher/)).toBeVisible();
  await capture(proposition, "13d-proposition-remplacement");
  await proposition.getByRole("button", { name: "Oui, je veux : Haricots verts BIO (500 g)" }).click();
  await expect(proposition).toBeHidden();
  await page.goto("/espace/commandes");
  await page.waitForLoadState("networkidle");
  await expect(page.getByText(/1 × Haricots verts/)).toBeVisible();
  await expect(page.getByText(/Kakis/)).toHaveCount(0);
  await deconnexionClient(page);

  // L'équipe voit la commande habituelle sur la fiche
  await connexion(page, ADMIN.email, ADMIN.motDePasse);
  await page.waitForURL("**/livraisons**");
  await page.goto("/clients");
  await page.getByLabel("Rechercher un client").fill("emma dubois");
  await page.getByRole("link", { name: /Emma Dubois/ }).click();
  const fiche = page.getByRole("region", { name: "Commande habituelle" });
  await expect(fiche.getByText("🔁 Panier chaque semaine")).toBeVisible();
  await expect(fiche.getByText(/1 × Panier 30 €/)).toBeVisible();
  await capture(fiche, "13e-fiche-equipe");
});

test("bon cadeau : Emma l'offre (ajouté à sa commande), l'équipe le saisit pour une cliente sans compte", async ({ page }) => {
  await connexion(page, "emma.dubois@example.org", "panier-emma-2026");
  await page.waitForURL("**/espace");
  await page.waitForLoadState("networkidle");
  await page.getByRole("link", { name: /Offrir un bon cadeau/ }).click();
  await page.waitForURL("**/espace/bon-cadeau");
  await page.waitForLoadState("networkidle");
  const offrir = page.getByRole("region", { name: "Offrir un bon cadeau" });
  await offrir.getByText("Autre", { exact: true }).click();
  await offrir.getByLabel("Montant en euros (10 à 500)").fill("40");
  await offrir.getByLabel("Pour qui ?").fill("Claire");
  await offrir.getByLabel("Un petit mot (facultatif)").fill("Joyeux Noël !");
  await capture(offrir, "15a-offrir-bon");
  await offrir.getByRole("button", { name: "Offrir 40 €" }).click();
  const cree = page.getByRole("status", { name: "Bon créé" });
  await expect(cree.getByText("🎁 Votre bon de 40 € est prêt !")).toBeVisible();
  const code = (await cree.locator("p.font-mono").textContent())!.trim();
  expect(code).toMatch(/^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
  await capture(cree, "15b-code-bon");
  // Son propre code : refusé
  await page.getByLabel("Code du bon").fill(code);
  await page.getByRole("button", { name: "Utiliser ce bon" }).click();
  await expect(page.getByText(/C'est vous qui offrez ce bon/)).toBeVisible();
  // Le bon est sur sa commande, à régler au livreur
  await page.goto("/espace/commandes");
  await expect(page.getByText(`1 × 🎁 Bon cadeau 40 € (${code})`).first()).toBeVisible();
  // Le contenu de chaque panier commandé, replié sous la ligne
  await page.getByText("Voir le contenu").first().click();
  await expect(page.getByText("Masquer le contenu").first()).toBeVisible();
  await deconnexionClient(page);

  // L'équipe saisit le code pour Claire Martin (sans compte), puis note le bon payé
  await connexion(page, ADMIN.email, ADMIN.motDePasse);
  await page.waitForURL("**/livraisons**");
  await page.goto("/clients");
  await page.getByLabel("Rechercher un client").fill("claire martin");
  await page.getByRole("link", { name: /Claire Martin/ }).click();
  const carteBon = page.getByRole("region", { name: "Bon cadeau" });
  await carteBon.getByLabel("Code du bon reçu par le client").fill(code.toLowerCase());
  await carteBon.getByRole("button", { name: "Utiliser ce bon" }).click();
  await expect(carteBon.getByText(/✓ (40\s€ ajoutés au compte|Bon de 40\s€ enregistré)/)).toBeVisible();

  await page.goto("/reglages/bons-cadeaux");
  await page.waitForLoadState("networkidle");
  const ligne = page.getByRole("listitem").filter({ hasText: code });
  await expect(ligne).toContainText("Offert par Emma Dubois pour Claire");
  await expect(ligne).toContainText("utilisé par Claire Martin");
  await capture(page.getByRole("region", { name: "Tous les bons" }), "15c-bons-equipe");

  // Un bon créé par l'équipe (vendu au marché)
  const creer = page.getByRole("region", { name: "Créer un bon" });
  await creer.getByLabel("Montant (€)").fill("30");
  await creer.getByLabel("Note pour l'équipe (facultatif)").fill("Vendu au marché");
  await creer.getByRole("button", { name: "Créer un bon de 30 € (déjà payé)" }).click();
  await expect(creer.getByText(/Code à donner/)).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "Vendu au marché" })).toContainText("Payé, pas encore utilisé");
});

test("bon cadeau depuis Commander : compté dans le total, code affiché à la validation", async ({ page }) => {
  await connexion(page, "emma.dubois@example.org", "panier-emma-2026");
  await page.waitForURL("**/espace");
  await page.goto("/espace/commander");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Ajouter un Panier 30 €" }).click();
  const carte = page.getByRole("region", { name: "Bon cadeau" });
  await capture(carte, "17a-commander-bon");
  await carte.getByRole("button", { name: "Offrir un bon cadeau" }).click();
  await carte.getByText(/^30\s€$/).click();
  await carte.getByLabel("Pour qui ?").fill("Papa");
  // Bon commencé mais pas ajouté : la commande attend
  await expect(page.getByText("Ajoutez votre bon cadeau, ou annulez-le.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Valider ma commande" })).toBeDisabled();
  await capture(carte, "17b-commander-bon-saisie");
  await carte.getByRole("button", { name: /Ajouter le bon de 30\s€/ }).click();
  await expect(carte.getByText(/Bon de 30\s€ pour Papa/)).toBeVisible();
  await capture(page, "17c-commander-bon-ajoute");
  await page.getByRole("button", { name: "Valider ma commande" }).click();
  const fin = page.getByRole("region", { name: "Commande enregistrée" });
  await expect(fin.getByText(/Votre bon de 30\s€ est prêt/)).toBeVisible();
  const code = (await fin.locator("p.font-mono").textContent())!.trim();
  await capture(fin, "17d-commande-et-code");
  // Modifier la commande ensuite garde le bon, une seule fois
  await page.goto("/espace/commander");
  await page.waitForLoadState("networkidle");
  await expect(page.getByText(/30\s€ · bon que vous offrez/)).toBeVisible();
  await page.getByRole("button", { name: "Enregistrer les modifications" }).click();
  await page.waitForURL("**/espace?commande=ok");
  await page.goto("/espace/commandes");
  await expect(page.getByText(`1 × 🎁 Bon cadeau 30 € (${code})`)).toHaveCount(1);

  // Un code reçu se saisit aussi ici (le sien est refusé)
  await page.goto("/espace/commander");
  await page.waitForLoadState("networkidle");
  await page.getByText("J'ai reçu un bon : saisir mon code").click();
  await page.getByLabel("Code du bon").fill(code);
  await page.getByRole("button", { name: "Utiliser ce bon" }).click();
  await expect(page.getByText(/C'est vous qui offrez ce bon/)).toBeVisible();
  await deconnexionClient(page);
});

test("confiture du parrain : Emma choisit son parfum en commandant, une seule fois", async ({ page, request }) => {
  expect(await (await request.post(`${FAUX}/test/filleul-emma`)).json()).toEqual({ relies: 1 });
  await connexion(page, "emma.dubois@example.org", "panier-emma-2026");
  await page.waitForURL("**/espace");
  await page.goto("/espace/commander");
  await page.waitForLoadState("networkidle");
  const cadeau = page.getByRole("region", { name: "Confiture offerte" });
  await expect(cadeau.getByText("🎁 Une confiture vous est offerte")).toBeVisible();
  await cadeau.getByLabel("Ma confiture offerte").selectOption("Figue");
  await capture(page, "18a-confiture-parrain");
  await page.getByRole("button", { name: /^(Valider ma commande|Enregistrer les modifications)$/ }).click();
  await page.waitForURL("**/espace?commande=ok");
  await page.goto("/espace/commander");
  await page.waitForLoadState("networkidle");
  await expect(page.getByText(/Confiture offerte au parrain : 1 × Confiture artisanale – figue/)).toBeVisible();
  await expect(page.getByRole("region", { name: "Confiture offerte" })).toHaveCount(0);
  await deconnexionClient(page);
});

test("onglet Recettes : recette de la semaine, recettes précédentes et recherche par ingrédient", async ({ page, request }) => {
  await request.post(`${FAUX}/test/recettes-passees`);
  await connexion(page, "emma.dubois@example.org", "panier-emma-2026");
  await page.waitForURL("**/espace");
  await page.waitForLoadState("networkidle");
  // Le compte se trouve en haut de l'accueil ; l'onglet Recettes le remplace dans la barre du bas
  await expect(page.getByRole("link", { name: "Mon compte" })).toBeVisible();
  await page.getByRole("link", { name: "Recettes", exact: true }).click();
  await page.waitForURL("**/espace/recettes");
  await page.waitForLoadState("networkidle");
  await capture(page, "16a-recettes");
  const precedentes = page.getByRole("region", { name: "Toutes les recettes" });
  await expect(precedentes.getByText("Velouté de courge butternut").first()).toBeVisible();
  await precedentes.getByText("Tarte fine aux pommes").first().click();
  await expect(precedentes.getByText("Cuire 30 min à 200 °C.")).toBeVisible();
  await capture(precedentes, "16b-recette-ouverte");

  await page.getByLabel("Chercher une recette").fill("courge");
  await page.getByRole("button", { name: "Chercher" }).click();
  const resultats = page.getByRole("region", { name: "Résultats" });
  await expect(resultats.getByText(/recettes? pour « courge »/)).toBeVisible();
  await expect(resultats.getByText("Velouté de courge butternut").first()).toBeVisible();
  await expect(resultats.getByText("Poireaux vinaigrette")).toHaveCount(0);
  await capture(page, "16c-recherche");
  await deconnexionClient(page);
});
