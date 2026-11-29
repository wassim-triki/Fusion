import type { CompanyLanguage } from "@repo/api";

/**
 * What the Home preview says, in the draft's default language rather than the viewer's: the studio shows the
 * company's people what they will see, its people and work drawn as shapes (B-591).
 */
export const HOME_PREVIEW_TEXT: Record<
  CompanyLanguage,
  {
    home: string;
    core: string;
    performance: string;
    learning: string;
    settings: string;
    welcome: string;
    goals: string;
    yourTeam: string;
    comingUp: string;
    search: string;
    out: string;
    news: string;
  }
> = {
  en: {
    home: "Home",
    core: "Core HR",
    performance: "Performance",
    learning: "Learning",
    settings: "Settings",
    welcome: "Say welcome",
    goals: "Your goals",
    yourTeam: "Your team",
    comingUp: "Coming up",
    search: "Search people, teams, documents",
    out: "Who's out",
    news: "From People team",
  },
  fr: {
    home: "Accueil",
    core: "RH",
    performance: "Performance",
    learning: "Formation",
    settings: "Paramètres",
    welcome: "Souhaiter la bienvenue",
    goals: "Vos objectifs",
    yourTeam: "Votre équipe",
    comingUp: "À venir",
    search: "Chercher des personnes, équipes, documents",
    out: "Absents",
    news: "De l'équipe RH",
  },
  ar: {
    home: "الرئيسية",
    core: "الموارد البشرية",
    performance: "الأداء",
    learning: "التعلّم",
    settings: "الإعدادات",
    welcome: "رحّب بها",
    goals: "أهدافك",
    yourTeam: "فريقك",
    comingUp: "قريبًا",
    search: "ابحث عن أشخاص أو فرق أو مستندات",
    out: "الغائبون",
    news: "من فريق الموارد البشرية",
  },
};

/** The welcome as a joiner sees it (B-516), in the draft's default language. */
export const WELCOME_PREVIEW_TEXT: Record<
  CompanyLanguage,
  {
    onFusion: string;
    hello: (name: string) => string;
    forEveryone: (company: string) => string;
    step: string;
    notNow: string;
    next: string;
    fallback: string;
  }
> = {
  en: {
    onFusion: "on Fusion",
    hello: (name) => `Welcome to Fusion, ${name}`,
    forEveryone: (company) => `For everyone at ${company}`,
    step: "1 of 3",
    notNow: "Not now",
    next: "Meet your team",
    fallback: "Your goals, 1:1s and feedback live here. Start with your photo and a few words about you, so your team knows who they work with.",
  },
  fr: {
    onFusion: "sur Fusion",
    hello: (name) => `Bienvenue sur Fusion, ${name}`,
    forEveryone: (company) => `Pour tout le monde chez ${company}`,
    step: "1 sur 3",
    notNow: "Plus tard",
    next: "Rencontrer votre équipe",
    fallback: "Vos objectifs, vos 1:1 et vos retours sont ici. Commencez par votre photo et quelques mots sur vous, pour que votre équipe sache avec qui elle travaille.",
  },
  ar: {
    onFusion: "على Fusion",
    hello: (name) => `مرحبًا بك في Fusion، ${name}`,
    forEveryone: (company) => `للجميع في ${company}`,
    step: "1 من 3",
    notNow: "ليس الآن",
    next: "تعرّف على فريقك",
    fallback: "أهدافك ولقاءاتك الفردية وملاحظاتك هنا. ابدأ بصورتك وبضع كلمات عنك، ليعرف فريقك مع من يعمل.",
  },
};

/**
 * Fusion's own words for what Brand lets a company rewrite (B-591), as Identity and the join page say them, with
 * `{first}` and `{company}` still to fill. The invitation's are Identity's workforce invitation (invitation-*.json).
 */
export const BRAND_WORDS: Record<
  CompanyLanguage,
  {
    first: string;
    join: string;
    password: string;
    activate: string;
    sender: string;
    subject: string;
    intro: string;
    button: string;
    reason: string;
    expires: (date: string) => string;
    copyLink: string;
    sentWith: string;
    now: string;
  }
> = {
  en: {
    first: "Lina",
    join: "Join {company}",
    password: "Password",
    activate: "Activate my account",
    sender: "{company} via Fusion",
    subject: "Welcome to {company}",
    intro: "{first}, set a password to join your team on Fusion.",
    button: "Set up your account",
    reason: "You received an invitation to join {company}.",
    expires: (date) => `This link works until ${date}`,
    copyLink: "Copy this link",
    sentWith: "Sent with Fusion",
    now: "9:41",
  },
  fr: {
    first: "Lina",
    join: "Rejoindre {company}",
    password: "Mot de passe",
    activate: "Activer mon compte",
    sender: "{company} via Fusion",
    subject: "Bienvenue chez {company}",
    intro: "{first}, choisissez un mot de passe pour rejoindre votre équipe sur Fusion.",
    button: "Configurer mon compte",
    reason: "Vous avez reçu une invitation à rejoindre {company}.",
    expires: (date) => `Ce lien est valable jusqu'au ${date}`,
    copyLink: "Copiez ce lien",
    sentWith: "Envoyé avec Fusion",
    now: "09:41",
  },
  ar: {
    first: "لينا",
    join: "انضم إلى {company}",
    password: "كلمة المرور",
    activate: "تفعيل حسابي",
    sender: "{company} عبر Fusion",
    subject: "مرحبًا بك في {company}",
    intro: "{first}، اختر كلمة مرور للانضمام إلى فريقك على Fusion.",
    button: "إعداد حسابك",
    reason: "تلقيت دعوة للانضمام إلى {company}.",
    expires: (date) => `هذا الرابط صالح حتى ${date}`,
    copyLink: "انسخ هذا الرابط",
    sentWith: "أُرسل عبر Fusion",
    now: "09:41",
  },
};
