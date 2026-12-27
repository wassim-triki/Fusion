import type { Content } from "./types";

export const fr: Content = {
  meta: {
    title: "Fusion HR : les RH pour toute l’entreprise",
    description:
      "Les dossiers du personnel, l’organigramme, les objectifs, les entretiens individuels et les évaluations, réunis dans Fusion. En anglais, en français et en arabe.",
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
    title: "Les RH, pour toute l’entreprise.",
    sub: "Dossiers du personnel, organigramme, objectifs, entretiens individuels et évaluations, réunis dans Fusion. En anglais, en français et en arabe.",
    alt: "Fusion avec une entreprise d’exemple : 103 personnes au fil du temps, l’organigramme, les évaluations de fin d’année, et un manager qui demande qui a un objectif à risque",
    overview: "Afficher la vue d’ensemble",
    org: "Afficher l’organigramme",
    reviews: "Afficher les évaluations",
  },
  import: {
    title: "Commencez avec le tableur que vous avez déjà.",
    sub: "Excel ou CSV, n’importe quels noms de colonnes, autant de fichiers que vous voulez. Fusion en tire votre entreprise et vous demande les quelques points qu’il ne peut pas deviner. Rien n’est enregistré sans votre accord.",
    alt: "Fusion montre l’entreprise lue dans le fichier, avec deux questions encore à régler",
    sheetAlt: "Une simple liste du personnel dans un tableur, où il manque une date d’entrée",
  },
  org: {
    title: "Sachez qui est qui.",
    sub: "Trouvez n’importe qui, voyez à qui cette personne est rattachée et avec qui elle travaille. Lancez la lecture et regardez l’entreprise grandir, de la première embauche aux changements déjà prévus.",
    alt: "L’organigramme d’une entreprise d’exemple, avec la fiche d’une personne ouverte",
  },
  change: {
    title: "Dites ce qui change. Fusion remplit le formulaire.",
    sub: "Un nouveau poste, un nouveau manager, un autre bureau. Le manager propose, les RH valident, et le changement prend effet à sa date.",
    alt: "Une phrase, Dali devient QA Lead le 1er février, transformée en changement de poste",
  },
  morning: {
    title: "Ouvrez-le le matin et voyez qui a besoin de vous.",
    sub: "Un drapeau sur une photo signale un objectif qui prend du retard. Ses objectifs et votre prochain entretien sont à un clic.",
    alt: "La page d’accueil d’un manager : les photos de l’équipe, avec un drapeau sur les personnes dont un objectif est à risque",
  },
  year: {
    title: "Les objectifs en juillet, les évaluations en juin, et tout ce qui se passe entre les deux.",
    steps: [
      {
        id: "goals",
        name: "Objectifs",
        text: "Chacun voit ce que son travail apporte à l’entreprise.",
        alt: "Objectifs : l’objectif d’une testeuse sous celui d’un manager et celui de l’entreprise, avec l’avancement par rapport au plan",
      },
      {
        id: "ones",
        name: "Entretiens",
        text: "Fusion indique à chaque manager à qui parler en premier, et pourquoi.",
        alt: "Entretiens : un objectif d’Aicha est à risque, Fusion suggère donc de commencer par Aicha",
      },
      {
        id: "feedback",
        name: "Feedback",
        text: "Un merci ou une remarque difficile, dits pendant que c’est encore frais.",
        alt: "Feedback : ce que les collègues ont dit à chaque personne de l’équipe",
      },
      {
        id: "reviews",
        name: "Évaluations",
        text: "Chaque objectif est déjà là, avec le résultat atteint. Chacun ajoute comment ça s’est passé.",
        alt: "Une évaluation : chaque objectif de l’année avec le résultat atteint et ce qu’Aicha en dit",
      },
      {
        id: "ratings",
        name: "Notes équitables",
        text: "Les RH voient qui note haut et qui note bas avant que quiconque reçoive sa note.",
        alt: "Harmonisation : qui donne les notes les plus hautes et les plus basses, manager par manager",
      },
    ],
  },
  reports: {
    title: "Les chiffres qu’on vous demande toujours.",
    sub: "Qui est arrivé, qui est parti, combien de temps on reste. Ils se mettent à jour tout seuls, et vous pouvez créer vos propres rapports à côté.",
    alt: "Rapports : 103 personnes, 5 départs en 2025, 5,4 % de rotation, 4,4 ans en moyenne, 4 postes ouverts",
  },
  ask: {
    title: "Ou posez simplement la question.",
    sub: "Fusion cherche, répond et vous dit où il a cherché. Personne n’obtient de réponse sur ce qu’il ne pouvait pas déjà voir.",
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
    title: "Vos équipes voient votre entreprise, pas la nôtre.",
    sub: "Votre logo, votre couleur et votre propre adresse web, en anglais, en français ou en arabe. Chacun choisit la langue qu’il lit le mieux.",
    alt: "La vue d’ensemble de l’entreprise dans la couleur et la langue choisies",
    colourLabel: "Couleur de l’entreprise",
    colours: { teal: "Bleu canard", blue: "Bleu", plum: "Prune", rust: "Rouille" },
    languageLabel: "Langue de l’écran",
  },
  security: {
    title: "Chacun voit ce qui le concerne, et rien de plus.",
    alt: "Ce que les employés, les managers, les RH et les administrateurs peuvent voir et modifier",
    facts: [
      "Les données de chaque entreprise sont séparées de celles des autres.",
      "On se connecte avec son e-mail professionnel, Microsoft ou Google.",
      "Les changements de dossiers et de rôles sont conservés, avec leur auteur et leur date.",
    ],
  },
  close: {
    title: "Découvrez Fusion avec votre propre tableur.",
    sub: "Apportez une liste du personnel et nous l’ouvrirons ensemble.",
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
