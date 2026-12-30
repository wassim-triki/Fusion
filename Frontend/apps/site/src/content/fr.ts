import type { Content } from "./types";

export const fr: Content = {
  meta: {
    title: "Fusion HR : la plateforme RH qui s’adapte à votre entreprise",
    description:
      "Dossiers du personnel, organigramme, objectifs, entretiens individuels et évaluations au même endroit, en anglais, en français et en arabe.",
  },
  langName: "Français",
  nav: {
    sections: "Sections",
    people: "Équipes",
    performance: "Performance",
    ask: "Ask Fusion",
    security: "Sécurité",
    signIn: "Se connecter",
    requestDemo: "Demander une démo",
  },
  hero: {
    title: "La plateforme RH qui s’adapte à votre entreprise.",
    sub: "Dossiers du personnel, organigramme, objectifs, entretiens individuels et évaluations au même endroit, en anglais, en français et en arabe.",
    alt: "Fusion avec une entreprise d’exemple : 103 personnes au fil du temps, l’organigramme, les évaluations de fin d’année, et un manager qui demande qui a un objectif à risque",
    overview: "Afficher la vue d’ensemble",
    org: "Afficher l’organigramme",
    reviews: "Afficher les évaluations",
  },
  import: {
    title: "Mettez toute votre entreprise en route en une journée.",
    sub: "Déposez le fichier Excel que vous utilisez déjà. Fusion crée vos départements et vos équipes, et vous interroge sur ce qui n’est pas clair avant d’enregistrer.",
    alt: "Fusion montre l’entreprise lue dans le fichier, avec deux questions encore à régler",
    sheetAlt: "Une simple liste du personnel dans un tableur, où il manque une date d’entrée",
  },
  org: {
    title: "Une vision claire de votre entreprise : hier, aujourd’hui et demain.",
    sub: "Trouvez n’importe qui, voyez son manager et son équipe, et remontez le temps pour voir comment l’entreprise a grandi et ce qui est prévu.",
    alt: "L’organigramme d’une entreprise d’exemple, avec la fiche d’une personne ouverte",
  },
  change: {
    title: "Faites vos changements RH sans paperasse.",
    sub: "Décrivez un changement en une phrase et Fusion remplit le formulaire. Il est transmis à la bonne personne pour approbation et prend effet à sa date.",
    alt: "Une phrase, Dali devient QA Lead le 1er février, transformée en changement de poste",
  },
  morning: {
    title: "Aidez les managers à rester proches de leurs équipes.",
    sub: "Les managers voient qui a besoin d’aide, quels objectifs sont en retard et quand a lieu leur prochain entretien.",
    alt: "La page d’accueil d’un manager : les photos de l’équipe, avec un drapeau sur les personnes dont un objectif est à risque",
  },
  year: {
    title: "Accompagnez la performance de vos équipes toute l’année.",
    steps: [
      {
        id: "goals",
        name: "Objectifs",
        text: "Fixez les objectifs de l’entreprise, des équipes et de chaque employé, et suivez leur avancement.",
        alt: "Objectifs : l’objectif d’une testeuse sous celui d’un manager et celui de l’entreprise, avec l’avancement par rapport au plan",
      },
      {
        id: "ones",
        name: "Entretiens",
        text: "Voyez à qui parler en premier et préparez l’entretien.",
        alt: "Entretiens : un objectif d’Aicha est à risque, Fusion suggère donc de commencer par Aicha",
      },
      {
        id: "feedback",
        name: "Feedback",
        text: "Donnez un feedback à un collègue à tout moment de l’année.",
        alt: "Feedback : ce que les collègues ont dit à chaque personne de l’équipe",
      },
      {
        id: "reviews",
        name: "Évaluations",
        text: "Rédigez l’évaluation avec les objectifs et les résultats de l’année sur la même page.",
        alt: "Une évaluation : chaque objectif de l’année avec le résultat atteint et ce qu’Aicha en dit",
      },
      {
        id: "ratings",
        name: "Calibration",
        text: "Comparez les notes entre managers avant de les communiquer aux employés.",
        alt: "Harmonisation : qui donne les notes les plus hautes et les plus basses, manager par manager",
      },
    ],
  },
  reports: {
    title: "Prenez de meilleures décisions RH avec des données à jour.",
    sub: "Voyez qui arrive, qui part et combien de temps les employés restent. Partez des rapports déjà prêts ou créez les vôtres.",
    alt: "Rapports : 103 personnes, 5 départs en 2025, 5,4 % de rotation, 4,4 ans en moyenne, 4 postes ouverts",
  },
  ask: {
    title: "Un assistant IA qui connaît votre entreprise.",
    sub: "Posez une question avec vos mots. Fusion répond à partir des données de l’entreprise, indique d’où vient la réponse et n’utilise que ce que vous avez le droit de voir.",
    questions: [
      {
        screen: "answer-divisions",
        text: "Combien de personnes dans chaque division ?",
        alt: "Ask Fusion répond : 103 personnes, par division",
      },
      {
        screen: "answer-team",
        text: "Qui dans mon équipe a un objectif à risque ?",
        alt: "Ask Fusion répond : Aicha Bouazizi a un objectif à risque, et le prochain entretien est le 7 janvier",
      },
    ],
  },
  company: {
    title: "Faites de Fusion votre propre outil.",
    sub: "Votre logo et vos couleurs, votre adresse web, vos rôles et vos règles d’approbation. Chaque employé choisit l’anglais, le français ou l’arabe.",
    alt: "La vue d’ensemble de l’entreprise dans la couleur et la langue choisies",
    colourLabel: "Couleur de l’entreprise",
    colours: { teal: "Bleu canard", blue: "Bleu", plum: "Prune", rust: "Rouille" },
    languageLabel: "Langue de l’écran",
  },
  security: {
    title: "Protégez les données de vos employés.",
    alt: "Ce que les employés, les managers, les RH et les administrateurs peuvent voir et modifier",
    facts: [
      "Les données de chaque entreprise sont séparées.",
      "Les employés se connectent avec leur e-mail professionnel ou le fournisseur de leur entreprise.",
      "Les changements de dossiers et de rôles sont enregistrés avec leur date et leur auteur.",
    ],
  },
  close: {
    title: "Voyez ce que Fusion peut faire pour votre entreprise.",
    sub: "Demandez une démo et nous vous montrerons Fusion avec votre propre fichier d’employés.",
    name: "Votre nom",
    email: "E-mail professionnel",
    company: "Entreprise",
    people: "Personnes",
    sizes: ["1 à 20", "21 à 100", "101 à 500", "Plus de 500"],
    submit: "Demander une démo",
    errName: "Indiquez votre nom.",
    errEmail: "Vérifiez l’adresse e-mail.",
    mailSubject: "Démo Fusion pour {company}",
    mailBody: "Nom : {name}\nE-mail professionnel : {email}\nEntreprise : {company}\nPersonnes : {size}",
    openedTitle: "Merci, {name}. Encore une étape.",
    openedText: "Votre messagerie s’est ouverte avec la demande. Envoyez-la depuis là et nous écrirons à {email} sous deux jours ouvrés.",
    closedTitle: "Les demandes de démo ne sont pas encore ouvertes.",
    closedText: "Rien n’a été envoyé, et vos informations n’ont pas été conservées.",
    again: "Recommencer",
  },
  footer: { privacy: "Confidentialité", terms: "Conditions", languages: "Langue" },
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
