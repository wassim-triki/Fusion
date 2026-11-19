import type { Content } from "./types";

export const fr: Content = {
  meta: {
    title: "Fusion HR : sortez vos RH du tableur",
    description:
      "Fusion transforme votre fichier du personnel en organigramme, en dossiers du personnel et en une année d'objectifs, d'entretiens individuels et d'évaluations. En anglais, en français et en arabe.",
    ogAlt: "Fusion HR",
  },
  langName: "Français",
  nav: {
    sections: "Sections",
    import: "Import",
    changes: "Changements",
    performance: "Performance",
    ask: "Ask Fusion",
    security: "Sécurité",
    signIn: "Se connecter",
    requestDemo: "Demander une démo",
  },
  hero: {
    title: "Sortez vos RH du tableur.",
    sub: "Fusion transforme votre fichier du personnel en organigramme, en dossiers du personnel et en une année d'objectifs, d'entretiens individuels et d'évaluations.",
    subBold: "En anglais, en français et en arabe.",
    signInCompany: "Se connecter à votre entreprise",
    alt: "La vue d'ensemble Core HR de Carthage Digital Group, sombre à droite et claire à gauche : 103 personnes, la croissance des effectifs depuis 2019 par division",
    handle: "Passer du clair au sombre",
    noteLeft: "Vue d'ensemble Core HR, Carthage Digital Group, une entreprise d'exemple",
    noteRight: "103 personnes · 6 divisions · depuis 2018",
  },
  import: {
    title: "Déposez vos tableurs. Retrouvez votre organisation.",
    sub: "Excel ou CSV, n'importe quels noms de colonnes, autant de fichiers que vous en avez. Fusion les lit, ne vous demande que ce qu'une personne doit trancher, et dessine votre entreprise avant tout enregistrement. Carthage a importé ces deux-là.",
    filesLabel: "Les deux fichiers importés par Carthage",
    files: [
      { name: "carthage-workforce.xlsx", meta: "103 personnes · nom, poste, manager, date d'entrée, e-mail" },
      { name: "carthage-organization.xlsx", meta: "6 divisions, leurs unités et 7 sites" },
    ],
    alt: "L'organigramme : Sami Ben Youssef en haut, trois directeurs sous lui, chacun avec ses collaborateurs directs et son effectif",
  },
  core: {
    title: "Planifiez un changement aujourd'hui. L'organigramme suit à sa date.",
    sub: "Mutations, nouveaux managers, départs et réorganisations attendent dans le plan avec leur auteur, et s'appliquent le jour venu. Un changement demandé par un manager attend d'abord les RH.",
    alt: "Organisation, Plan : trois changements datés sur une frise ; Rafik Sahbi part le 30 novembre, Hela Ben Amor passe d'Omar Mansour à Amira Khelifi le 1er décembre, planifié par Amira",
  },
  performance: {
    title: "Objectifs, entretiens individuels et évaluations sur une année.",
    sub: "Les RH fixent l'année une fois. Chacun planifie ses objectifs, rencontre son manager sur un ordre du jour partagé et est évalué à la fin, chaque étape indiquant qui agit ensuite.",
    alt: "La campagne d'évaluation de fin d'année : 20 personnes, auto-évaluations, retours des pairs, évaluations des managers et publications comptés, et chaque étape du lancement à la fin du cycle",
  },
  ask: {
    title: "Posez une question. La réponse vient de vos propres dossiers.",
    sub: "Fusion répond dans les limites de ce que la personne qui demande voit déjà.",
    who: [
      { name: "Mariam", sees: "Les objectifs, entretiens et congés de son équipe." },
      { name: "Amira, RH", sees: "Toute l'entreprise." },
      { name: "Leila", sees: "Son propre dossier." },
    ],
    alt: "Ask Fusion, en tant que Mariam : qui dans mon équipe a un objectif à risque, et quand est mon prochain entretien avec cette personne ? Réponse : Aicha Bouazizi a un objectif à risque, et votre prochain entretien avec elle est le 1er décembre ; la progression des objectifs de l'équipe est listée",
  },
  company: {
    title: "Votre logo et votre couleur, dans la langue de vos équipes.",
    sub: "Chaque entreprise a sa propre adresse et sa propre apparence. Chacun choisit l'anglais, le français ou l'arabe, et l'arabe se lit de droite à gauche.",
    tabsLabel: "Afficher la page de l'entreprise en",
    altAr: "La vue d'ensemble Core HR en arabe, de droite à gauche",
    altEn: "La vue d'ensemble Core HR en anglais",
  },
  security: {
    title: "Chaque entreprise ne voit que ses propres données.",
    sub: "Chaque requête est vérifiée sur le serveur pour l'entreprise et le rôle de la personne.",
    items: [
      { title: "Cloisonné par entreprise", text: "Les dossiers d'une entreprise ne répondent jamais à la requête d'une autre." },
      { title: "Les rôles fixent la portée", text: "Chacun voit son dossier, les managers leur équipe, les RH ce que leur rôle permet." },
      { title: "Connexion à votre façon", text: "E-mail et mot de passe, Microsoft ou Google." },
      { title: "Chaque changement conservé", text: "Qui a modifié un dossier ou un rôle, ce qu'il était avant, et quand." },
    ],
  },
  close: {
    title: "Découvrez Fusion avec votre propre tableur.",
    sub: "Envoyez-nous quelques informations. Nous chargerons votre fichier dans une entreprise de démonstration et vous la ferons visiter.",
    already: "Déjà sur Fusion ?",
    name: "Votre nom",
    namePlaceholder: "Rania Mansour",
    email: "E-mail professionnel",
    emailPlaceholder: "rania@votreentreprise.com",
    company: "Entreprise",
    people: "Personnes",
    sizes: ["1 à 20", "21 à 100", "101 à 500", "Plus de 500"],
    submit: "Demander une démo",
    fine: "Nous répondons sous deux jours ouvrés. Vos informations servent uniquement à cette démo.",
    errName: "Indiquez votre nom pour que nous sachions à qui écrire.",
    errEmail: "Indiquez un e-mail professionnel comme rania@votreentreprise.com.",
    mailSubject: "Démo Fusion pour {company}",
    mailBody: "Nom : {name}\nE-mail professionnel : {email}\nEntreprise : {company}\nPersonnes : {size}",
    openedLabel: "E-mail prêt",
    openedTitle: "Merci, {name}.",
    openedText: "Votre messagerie s'est ouverte avec la demande. Envoyez-la depuis là et nous écrirons à {email} sous deux jours ouvrés.",
    closedLabel: "Non envoyée",
    closedTitle: "Les demandes de démo ne sont pas encore ouvertes.",
    closedText: "Rien n'a été envoyé. Les demandes ouvriront quand Fusion sera en ligne.",
    again: "Recommencer",
  },
  footer: { product: "Produit", privacy: "Confidentialité", terms: "Conditions", languages: "Langue", home: "Accueil Fusion" },
  privacy: {
    title: "Confidentialité",
    updated: "Mis à jour le 19 novembre 2026",
    intro: "Ce que ce site et Fusion font des informations personnelles.",
    sections: [
      {
        heading: "Ce site",
        body: [
          "Ce site ne dépose aucun cookie et n'utilise ni mesure d'audience ni publicité.",
          "Le formulaire de démo ne conserve rien. Il rédige un e-mail dans votre propre messagerie, et vous choisissez de l'envoyer ou non.",
        ],
      },
      {
        heading: "Une demande de démo",
        body: [
          "Si vous l'envoyez, nous utilisons votre nom, votre e-mail, votre entreprise et sa taille uniquement pour organiser la démo, et les supprimons une fois celle-ci terminée ou à votre demande.",
        ],
      },
      {
        heading: "Dans Fusion",
        body: [
          "Les dossiers d'une entreprise lui appartiennent. Fusion les conserve pour lui fournir le service, et ne les montre jamais à une autre entreprise.",
          "Chacun voit son propre dossier, les managers leur équipe, et les RH ce que leur rôle permet. Les changements de dossiers et de rôles sont conservés avec leur auteur et leur date.",
          "Ask Fusion répond uniquement à partir de ce que la personne qui demande voit déjà.",
        ],
      },
      {
        heading: "Vos droits",
        body: [
          "Pour consulter, corriger ou supprimer vos informations dans le Fusion d'une entreprise, adressez-vous à ses RH. Ils les gèrent, et Fusion agit sur leurs instructions.",
        ],
      },
    ],
  },
  terms: {
    title: "Conditions",
    updated: "Mis à jour le 19 novembre 2026",
    intro: "Les conditions d'utilisation de ce site et d'une démo de Fusion.",
    sections: [
      {
        heading: "La démo",
        body: [
          "Une entreprise de démonstration sert à essayer Fusion. N'y chargez que des données que vous avez le droit de partager, et attendez-vous à leur suppression après la démo.",
        ],
      },
      {
        heading: "Les données de votre entreprise",
        body: ["Ce que votre entreprise met dans Fusion lui appartient. Nous l'utilisons uniquement pour faire fonctionner Fusion pour vous."],
      },
      {
        heading: "Comptes",
        body: [
          "Chaque personne se connecte avec son propre compte et garde son mot de passe pour elle. Les administrateurs de votre entreprise décident qui a accès et ce que chaque rôle peut faire.",
        ],
      },
      {
        heading: "Le service",
        body: [
          "Fusion est fourni en l'état pendant la démonstration. Nous veillons à ce qu'il reste disponible et juste, sans pouvoir garantir l'absence d'interruptions.",
        ],
      },
    ],
  },
};
