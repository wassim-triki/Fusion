"use client";

import { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowRight, Eye, EyeOff, Lock, Mail } from "@repo/ds/icons";
import { useLocale, useTranslations } from "next-intl";
import {
  Alert,
  AlertDescription,
  Button,
  Field,
  FieldGroup,
  FieldLabel,
  FieldSeparator,
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  cn,
} from "@repo/ds";
import { useAuth } from "../auth-context";
import { loadAuth } from "../auth-service";
import type { AuthUser, LoginFailure } from "../types";
import { resolvePostSignInDestination } from "../routing";
import { useSignInBrand } from "../sign-in-brand";
import { COMPANY_SIGN_IN_PATH } from "../sign-in-path";
import { TeamSignInFrame } from "./team-sign-in-frame";
import { ProviderButton, startSsoFlow, takeSsoRefusal, useSsoRefusalText } from "../sso";
import {
  createPlatformApiClient,
  persistLanguageCookie,
  ssoPaths,
  type SsoProviderKey,
  type SsoRefusalDto,
  type SsoWaysInDto,
  wasSessionExpired,
} from "@repo/api";
import { FusionLockup, FusionSeam } from "@repo/ds/brand";
import { LanguageMenu, PageStateDrawing, ThemeProvider } from "@repo/ds/shell";
import { isLocale } from "@repo/i18n/config";

const client = createPlatformApiClient();

export interface SignInPageProps {
  /** Called after successful login or when already authenticated. Defaults to callbackUrl/next or "/" */
  onSuccess?: () => void;
  /** @deprecated Self-service registration is disabled; this is retained for API compatibility. */
  signUpUrl?: string;
  /** The company the address names (B-542), from `readAddressCompany()` on the page's server; null on Fusion's own. */
  company?: string | null;
  /** The Fusion team's own sign-in (B-878): by password only, with a way out to the companies' sign-in. */
  team?: boolean;
}

/** The companies' sign-in on Fusion's own address (B-878); a company's own address keeps `/auth/signin`. */
function companySignInHref(email: string): string {
  return email ? `${COMPANY_SIGN_IN_PATH}?${new URLSearchParams({ email }).toString()}` : COMPANY_SIGN_IN_PATH;
}

function intendedDestination(searchParams: Pick<URLSearchParams, "get">): string | null {
  return searchParams.get("callbackUrl") ?? searchParams.get("next");
}

/**
 * What a failed sign-in says. Identity answers wrong credentials with a 401 and no code, so that case is the
 * catalogue's line; any other answer reads as the server wrote it in English, and as a generic line in other
 * languages (server text is translated in a later phase).
 */
function failureMessages(
  failure: LoginFailure,
  locale: string,
  t: ReturnType<typeof useTranslations<"auth.signIn">>,
): string[] {
  if (failure.status === 401) return [t("invalidCredentials")];
  if (failure.status === 429) return [t("tooMany")];
  if (locale === "en" && failure.messages.length > 0) return failure.messages;
  return [t("failed")];
}

function navigateToRedirectTarget(target: string, mode: "push" | "replace") {
  if (mode === "replace") {
    window.location.replace(target);
  } else {
    window.location.assign(target);
  }
}

/**
 * The reset request (B-295) for the address already typed; the address keeps the company. `from` brings someone who
 * came from the companies' sign-in on Fusion's own address back to it, not to the team's (B-878).
 */
function forgotPasswordHref(email: string, from: "company" | null): string {
  return `/auth/forgot-password?${new URLSearchParams({ email, ...(from ? { from } : {}) }).toString()}`;
}

const PASSWORD_ONLY: SsoWaysInDto = { password: true, passwordForAdministratorsOnly: false, providers: [] };

async function discoverWays(email?: string): Promise<SsoWaysInDto> {
  try {
    return await client.get<SsoWaysInDto>(ssoPaths.discover(email), { skipAuth: true });
  } catch {
    // Without an answer the password still works.
    return PASSWORD_ONLY;
  }
}

/**
 * Sign-in (B-191, B-542). On a company's address (`company`, read from the host by the page's server), its ways in
 * show at once, email and password below. On Fusion's own, Microsoft and Google sign in directly; an email whose
 * domain a company proved continues at that company's address, any other gets step 2: only the ways in for it,
 * decided by its domain, never by whether an account exists. `team` is the Fusion team's own (B-878), in the same steps.
 */
export function SignInPage({ onSuccess, company = null, team = false }: SignInPageProps) {
  const t = useTranslations("auth.signIn");
  const ts = useTranslations("auth.sso");
  const refusalText = useSsoRefusalText();
  const locale = useLocale();
  const searchParams = useSearchParams();
  const { login, user, isLoading: authLoading, isAuthenticated } = useAuth();
  const intended = intendedDestination(searchParams);
  const brand = useSignInBrand(company, locale);

  // Fusion's own sign-in hands a proved address over with `?email=` (B-542).
  const [email, setEmail] = useState(() => searchParams.get("email") ?? "");
  const [upfront, setUpfront] = useState<SsoWaysInDto | null>(null);
  const [ways, setWays] = useState<SsoWaysInDto | null>(null);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [refusal, setRefusal] = useState<SsoRefusalDto | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [leaving, setLeaving] = useState<SsoProviderKey | null>(null);
  const [expired, setExpired] = useState(false);

  // Read once the session has settled: restoring it is what finds out that it ended.
  useEffect(() => {
    if (!authLoading) setExpired(wasSessionExpired());
  }, [authLoading]);

  // The ways in this address offers before anything is typed.
  useEffect(() => {
    void discoverWays().then(setUpfront);
  }, []);

  // Resolve the landing for the just-authenticated user: a safe callback, else the product's default.
  const finishSignIn = useCallback(
    async (nextUser: AuthUser | null, mode: "push" | "replace") => {
      if (onSuccess) {
        onSuccess();
        return;
      }

      navigateToRedirectTarget(
        resolvePostSignInDestination({
          intendedDestination: intended,
          user: nextUser,
        }) ?? "/",
        mode
      );
    },
    [intended, onSuccess]
  );

  // Redirect an already-authenticated visitor away from the sign-in form.
  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      void finishSignIn(user, "replace");
    }
  }, [authLoading, isAuthenticated, user, finishSignIn]);

  // Back from a provider that refused: the same address, saying why; on Fusion's own, its step 2.
  useEffect(() => {
    const returned = takeSsoRefusal();
    if (!returned) return;
    setRefusal(returned);
    if (!returned.email) return;
    setEmail(returned.email);
    if (!company) {
      void discoverWays(returned.email).then((found) => {
        if (!found.address) setWays(found);
      });
    }
  }, [company]);

  const clearMessages = () => {
    setErrors([]);
    setRefusal(null);
  };

  const handleContinue = async (e: React.FormEvent) => {
    e.preventDefault();
    clearMessages();
    setIsSubmitting(true);
    const found = await discoverWays(email.trim());
    if (found.address) {
      // The company's own address takes it from here; the button stays busy until the page changes.
      window.location.assign(found.address);
      return;
    }
    if (team && !found.password) {
      window.location.assign(companySignInHref(email.trim()));
      return;
    }
    setWays(found);
    setPasswordOpen(false);
    setIsSubmitting(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearMessages();
    setIsSubmitting(true);

    try {
      const result = await login({ email: email.trim(), password });
      if (result?.address) {
        // Another company's account, or Fusion's operator: its own address signs it in (B-545).
        window.location.assign(result.address);
        return;
      }
      if (result) {
        setErrors(failureMessages(result, locale, t));
      } else {
        await finishSignIn(loadAuth()?.user ?? null, "push");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const continueWith = async (provider: SsoProviderKey, address?: string) => {
    clearMessages();
    setLeaving(provider);
    const refused = await startSsoFlow({ purpose: "signIn", provider, email: address }, { next: intended });
    if (refused) {
      setLeaving(null);
      setRefusal({ code: refused as SsoRefusalDto["code"], provider, company: null, email: address ?? null });
    }
  };

  const changeAddress = () => {
    setWays(null);
    setPassword("");
    clearMessages();
  };

  const message = refusal ? refusalText(refusal) : null;
  const alerts = (
    <>
      {message ? (
        <Alert variant="destructive" className="border-destructive/30 bg-destructive/10">
          <AlertDescription className="text-destructive">
            <p className="font-medium">{message.title}</p>
            {message.more ? <p className="text-foreground">{message.more}</p> : null}
          </AlertDescription>
        </Alert>
      ) : null}
      {errors.length > 0 ? (
        <Alert variant="destructive" className="border-destructive/30 bg-destructive/10">
          <AlertDescription className="text-destructive">
            {errors.map((err, i) => (
              <p key={i}>{err}</p>
            ))}
          </AlertDescription>
        </Alert>
      ) : null}
    </>
  );

  const providerButtons = (offered: SsoWaysInDto, address?: string) => {
    const companyWay = offered.providers.find((way) => way.key === "company") ?? null;
    const otherWays = offered.providers.filter((way) => way.key !== "company");
    if (!companyWay && otherWays.length === 0) return null;
    return (
      <div className="grid gap-2.5">
        {companyWay ? (
          <ProviderButton way={companyWay} primary disabled={Boolean(leaving)} pending={leaving === "company"} onClick={() => void continueWith("company", address)} />
        ) : null}
        {otherWays.map((way) => (
          <ProviderButton key={way.key} way={way} disabled={Boolean(leaving)} pending={leaving === way.key} onClick={() => void continueWith(way.key, address)} />
        ))}
      </div>
    );
  };

  const emailField = (
    <Field>
      <FieldLabel htmlFor="email" className="text-card-foreground">
        {t("email")}
      </FieldLabel>
      <InputGroup className="h-11">
        <InputGroupAddon>
          <Mail />
        </InputGroupAddon>
        <InputGroupInput
          id="email"
          type="email"
          placeholder={team ? undefined : t("emailPlaceholder")}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoFocus={!email}
          autoComplete="username"
        />
      </InputGroup>
    </Field>
  );

  const passwordFields = (primary: boolean, focus: boolean) => (
    <>
      <Field>
        <div className="flex items-center justify-between gap-3">
          <FieldLabel htmlFor="password" className="text-card-foreground">
            {t("password")}
          </FieldLabel>
          <a
            href={forgotPasswordHref(email.trim(), company || team ? null : "company")}
            className="type-meta font-medium text-primary-ink hover:underline focus-visible:underline focus-visible:outline-none"
          >
            {t("forgot")}
          </a>
        </div>
        <InputGroup className="h-11">
          <InputGroupAddon>
            <Lock />
          </InputGroupAddon>
          <InputGroupInput
            id="password"
            type={showPassword ? "text" : "password"}
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoFocus={focus}
            autoComplete="current-password"
          />
          <InputGroupAddon align="inline-end">
            <InputGroupButton
              size="icon-sm"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? t("hideCharacters") : t("showCharacters")}
            >
              {showPassword ? <EyeOff /> : <Eye />}
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
      </Field>
      <Button
        type="submit"
        variant={primary ? "default" : "outline"}
        size="lg"
        className="h-11 w-full text-sm"
        disabled={isSubmitting || authLoading}
      >
        {isSubmitting ? (
          t("submitting")
        ) : (
          <>
            {t("submit")}
            <ArrowRight />
          </>
        )}
      </Button>
    </>
  );

  const administratorLink = (
    <p className="text-center type-meta text-muted-foreground">
      {ts("administrator")}{" "}
      <button
        type="button"
        className="font-medium text-primary-ink hover:underline focus-visible:underline focus-visible:outline-none"
        onClick={() => setPasswordOpen(true)}
      >
        {ts("usePassword")}
      </button>
    </p>
  );

  const separator = (
    <FieldSeparator>{t("or")}</FieldSeparator>
  );

  const agreement = (
    <p className="mt-6 type-meta text-muted-foreground">
      {t.rich("agreement", {
        terms: (chunks) => (
          <a href="#" className="text-primary-ink hover:underline">
            {chunks}
          </a>
        ),
        privacy: (chunks) => (
          <a href="#" className="text-primary-ink hover:underline">
            {chunks}
          </a>
        ),
      })}
    </p>
  );

  const language = (
    <LanguageMenu
      value={isLocale(locale) ? locale : "en"}
      onChange={(next) => {
        persistLanguageCookie(next);
        window.location.reload();
      }}
    />
  );

  if (team) {
    return (
      <TeamSignInFrame language={language} companyHref={companySignInHref(email.trim())}>
        <form onSubmit={ways ? handleSubmit : handleContinue}>
          <FieldGroup>
            {expired ? <p className="type-label">{t("expiredTitle")}</p> : null}
            {alerts}
            {ways ? (
              <>
                <div className="flex items-center gap-2.5">
                  <Mail className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate type-label">{email.trim()}</span>
                  <Button type="button" variant="ghost" size="sm" onClick={changeAddress}>
                    {t("change")}
                  </Button>
                </div>
                {passwordFields(true, true)}
              </>
            ) : (
              <>
                {emailField}
                <Button type="submit" size="lg" className="h-11 w-full text-sm" disabled={isSubmitting || authLoading}>
                  {t("continue")}
                  <ArrowRight />
                </Button>
              </>
            )}
          </FieldGroup>
        </form>
      </TeamSignInFrame>
    );
  }

  let body: React.ReactNode;
  if (company) {
    // A company's address: its ways in at once, email and password below.
    const offered = upfront;
    const passwordShown = offered !== null && (offered.password || passwordOpen);
    const hasProviders = (offered?.providers.length ?? 0) > 0;
    body = (
      <form onSubmit={handleSubmit} className="mt-8">
        <FieldGroup>
          {alerts}
          {offered ? providerButtons(offered) : null}
          {offered?.passwordForAdministratorsOnly && !passwordOpen ? administratorLink : null}
          {passwordShown ? (
            <>
              {hasProviders ? separator : null}
              {emailField}
              {passwordFields(!offered.providers.some((way) => way.key === "company"), Boolean(email) || passwordOpen)}
            </>
          ) : null}
        </FieldGroup>
        {agreement}
      </form>
    );
  } else if (ways === null) {
    // Fusion's own address: Microsoft and Google sign in directly; the email finds the rest.
    body = (
      <form onSubmit={handleContinue} className="mt-8">
        <FieldGroup>
          {alerts}
          {upfront && upfront.providers.length > 0 ? (
            <>
              {providerButtons(upfront)}
              {separator}
            </>
          ) : null}
          {emailField}
          <Button type="submit" size="lg" className="h-11 w-full text-sm" disabled={isSubmitting || authLoading}>
            {t("continue")}
            <ArrowRight />
          </Button>
        </FieldGroup>
        {agreement}
      </form>
    );
  } else {
    const showPasswordForm = ways.password || passwordOpen;
    body = (
      <form onSubmit={handleSubmit} className="mt-8">
        <FieldGroup>
          <div className="flex h-12 items-center gap-3 rounded-control border border-border bg-card ps-3.5 pe-1.5">
            <Mail className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate type-label">{email.trim()}</span>
            <Button type="button" variant="ghost" size="sm" onClick={changeAddress}>
              {t("change")}
            </Button>
          </div>
          {alerts}
          {providerButtons(ways, email.trim())}
          {ways.passwordForAdministratorsOnly && !passwordOpen ? administratorLink : null}
          {showPasswordForm ? (
            <>
              {ways.providers.length > 0 ? separator : null}
              {passwordFields(!ways.providers.some((way) => way.key === "company"), ways.providers.length === 0 || passwordOpen)}
            </>
          ) : null}
        </FieldGroup>
      </form>
    );
  }

  return (
    <SignInFrame
      brand={brand.value}
      pending={brand.pending}
      language={language}
    >
      <div className="flex flex-col gap-1">
        {expired ? <PageStateDrawing kind="refused" size="small" className="mb-2.5 -ms-[15px]" /> : null}
        <h1 className="type-page-title text-foreground">
          {expired
            ? t("expiredTitle")
            : brand.value?.signInHeadline
              ? fillCompany(brand.value.signInHeadline, brand.value.name)
              : brand.value || brand.pending
                ? t("title")
                : t("titleFusion")}
        </h1>
        <p className="type-body text-muted-foreground">
          {expired ? t("expiredBody") : brand.value ? t("to", { company: brand.value.name }) : t("subtitle")}
        </p>
      </div>
      {body}
    </SignInFrame>
  );
}

/** A company's text with `{company}` filled in. */
export function fillCompany(text: string, company: string): string {
  return text.replaceAll("{company}", company);
}

/** Sign-in's cover (B-585): none keeps Fusion's drawing in the colour; layout puts it beside the card or behind the page. */
export interface SignInCover {
  kind: "none" | "band" | "pattern" | "photo";
  pattern: "dots" | "lines" | "waves" | null;
  layout: "beside" | "behind";
  photoUrl: string | null;
}

/** The company a sign-in page carries, as far as it is known. */
export interface SignInBrand {
  name: string;
  logoUrl: string | null;
  /** The company's own sentence under its name (B-210). */
  welcomeLine?: string | null;
  /** Its colour; null when it kept Fusion's, so its column is Fusion's graphite. Unknown reads the page's colour. */
  color?: string | null;
  /** Absent reads as Fusion's: no cover, beside. */
  cover?: SignInCover | null;
}

/**
 * Sign-in's frame (D-02, B-210): the company's side (logo, name and its welcome line, in a wash of its colour, with a
 * a dot field in that colour behind them) beside the form; Fusion's own side when no company is named. It follows the
 * device's light or dark (B-541, round 4 S5 a and S6 a): Fusion's column stays graphite, a company's stays deep in its colour.
 * On a wide screen the column floats as a rounded panel on the page's ground (B-756's sign-in explorer, Panel).
 * The brand studio previews this frame.
 */
export function SignInFrame({
  brand,
  pending = false,
  language,
  welcome,
  beside,
  className,
  children,
}: {
  brand: SignInBrand | null;
  pending?: boolean;
  language?: React.ReactNode;
  /** Brand's editor draws the welcome line itself, to type it where it shows (B-591). */
  welcome?: React.ReactNode;
  /** Drawn at the company column's foot, above Fusion's mark: the invitation's team (B-756 2.2). */
  beside?: React.ReactNode;
  /** The studio's preview sizes the frame to its own box instead of the screen. */
  className?: string;
  children: React.ReactNode;
}) {
  // On a screen, the company's side stays put at the screen's height while the form scrolls or grows beside it
  // (D-123): the two columns never move each other. In the studio's preview both fill the preview's box.
  const screen = !className;
  // Without a company, the column is Fusion's own (B-534, round 3 S1 a): graphite, the seam, the lockup and the line.
  if (!pending && !brand) {
    return (
      <div className={`grid content-start bg-background text-foreground lg:grid-cols-2 lg:content-normal ${screen ? "min-h-dvh lg:items-start" : className}`}>
        {/* On a phone the column becomes a band above the form (round 2's phone sign-in). */}
        <div className="fusion-column relative flex h-64 flex-col justify-between overflow-hidden bg-(--column) px-6 pt-6 pb-5 lg:hidden">
          <FusionSeam left="var(--column-half)" className="pointer-events-none absolute -end-24 -bottom-28 size-[340px]" />
          <FusionLockup className="relative h-7 w-auto self-start" />
          <FusionTagline className="relative max-w-[12ch] text-[1.75rem]" />
        </div>
        <aside
          className={`fusion-column relative hidden flex-col justify-between overflow-hidden bg-(--column) px-16 py-14 lg:m-4 lg:rounded-surface lg:flex ${screen ? "lg:sticky lg:top-4 lg:h-[calc(100dvh-2rem)]" : ""}`}
        >
          <FusionSeam left="var(--column-half)" className="pointer-events-none absolute -end-[150px] -bottom-[140px] h-[800px] w-[760px]" />
          <FusionLockup className="relative h-10 w-auto self-start" />
          <FusionTagline className="relative mb-4 max-w-[11ch] text-[3.5rem]" />
        </aside>
        <SignInFormColumn screen={screen} language={language} besideBand>
          {children}
        </SignInFormColumn>
      </div>
    );
  }
  const cover = pending ? null : (brand?.cover ?? null);
  const behind = cover?.layout === "behind";
  // Without a colour or cover of its own, a company stands on Fusion's own drawing: its logo and name where Fusion's go.
  const plain = !behind && brand?.color === null && (cover?.kind ?? "none") === "none";
  const columnClass = `company-column ${brand && brand.color === null ? "fusion-kept" : ""}`;
  // Behind: the cover fills the page and both columns sit on it, the form on its card (B-585).
  return (
    <div
      className={`relative grid bg-background text-foreground lg:grid-cols-2 ${behind ? `${columnClass} isolate` : ""} ${screen ? "min-h-dvh lg:items-start" : className}`}
    >
      {behind ? <CoverLayer cover={cover} className={`hidden lg:block ${screen ? "fixed" : "absolute"}`} /> : null}
      <aside
        className={`${behind ? "" : `${columnClass} lg:m-4 lg:rounded-surface`} relative hidden flex-col justify-between overflow-hidden px-16 py-14 text-(--column-fg) lg:flex ${screen ? (behind ? "lg:sticky lg:top-0 lg:h-dvh" : "lg:sticky lg:top-4 lg:h-[calc(100dvh-2rem)]") : ""}`}
      >
        {pending ? <span className="absolute inset-0 bg-linear-160 from-(--column) to-(--column-end)" /> : behind ? null : plain ? (
          <span data-brand-part="cover" aria-hidden className="fusion-column pointer-events-none absolute inset-0 overflow-hidden bg-(--column)">
            <FusionSeam left="var(--column-half)" className="absolute -end-[150px] -bottom-[140px] h-[800px] w-[760px]" />
          </span>
        ) : <CoverLayer cover={cover} className="absolute" />}
        <div className={cn("relative flex flex-col items-start", plain ? "gap-5" : "gap-7")}>
          {pending ? (
            <>
              <span className="size-[96px] animate-pulse rounded-surface bg-current/15" />
              <span className="h-12 w-80 animate-pulse rounded-control bg-current/15" />
            </>
          ) : brand ? (
            <>
              {/* data-brand-part marks what Brand's preview lets an administrator click to change (D-143). */}
              <div className={plain ? "flex items-center gap-4" : "contents"}>
                <span data-brand-part="logo" className="inline-flex">
                  <BrandLogo name={brand.name} logoUrl={brand.logoUrl} plain={plain} />
                </span>
                <h2 data-brand-part="name" className={cn("max-w-[30rem] font-editorial font-medium leading-[1.1] tracking-tight", plain ? "text-4xl" : "text-5xl")}>{brand.name}</h2>
              </div>
              {(welcome ?? brand.welcomeLine) ? (
                <p data-brand-part="welcome" className="max-w-[26rem] font-editorial text-xl leading-normal opacity-85">{welcome ?? brand.welcomeLine}</p>
              ) : null}
            </>
          ) : null}
        </div>
        <div className="relative flex flex-col items-start gap-12">
          {pending ? null : beside}
          {plain && !beside ? <FusionTagline className="max-w-[11ch] text-[3.5rem]" /> : null}
          {/* Fusion signs small at the column's foot; the company leads (round 3 S2 a). */}
          <FusionLockup tone="current" className="h-[18px] w-auto self-start opacity-70" />
        </div>
      </aside>
      <SignInFormColumn screen={screen} language={language}>
        {children}
      </SignInFormColumn>
    </div>
  );
}

/**
 * What the cover draws, filling its box: Fusion's dots on the colour (none), the colour alone (band), one of
 * three patterns on it, or the photo under a wash of the colour so the name stays readable on it.
 */
function CoverLayer({ cover, className }: { cover: SignInCover | null; className: string }) {
  const kind = cover?.kind ?? "none";
  return (
    <div data-brand-part="cover" aria-hidden className={`pointer-events-none inset-0 overflow-hidden bg-linear-160 from-(--column) to-(--column-end) text-(--column-fg) ${className}`}>
      {kind === "photo" && cover?.photoUrl ? (
        <>
          <img src={cover.photoUrl} alt="" className="absolute inset-0 size-full object-cover" />
          <span className="absolute inset-0 bg-linear-to-t from-(--column) via-(--column)/55 to-(--column)/10" />
        </>
      ) : kind === "pattern" ? (
        <CoverPattern pattern={cover?.pattern ?? "dots"} />
      ) : kind === "none" ? (
        <BrandMark />
      ) : null}
    </div>
  );
}

/** Three patterns drawn in the column's text colour, faint enough to sit under the company's name. */
function CoverPattern({ pattern }: { pattern: "dots" | "lines" | "waves" }) {
  const id = `signin-${pattern}`;
  return (
    <svg className="absolute inset-0 size-full">
      <defs>
        {pattern === "dots" ? (
          <pattern id={id} width="28" height="28" patternUnits="userSpaceOnUse">
            <circle cx="14" cy="14" r="3" fill="currentColor" fillOpacity={0.2} />
          </pattern>
        ) : pattern === "lines" ? (
          <pattern id={id} width="26" height="26" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)">
            <rect width="9" height="26" fill="currentColor" fillOpacity={0.12} />
          </pattern>
        ) : (
          <pattern id={id} width="120" height="44" patternUnits="userSpaceOnUse">
            <path d="M0 22 C 30 0, 60 0, 60 22 S 90 44, 120 22" fill="none" stroke="currentColor" strokeOpacity={0.22} strokeWidth="3" />
          </pattern>
        )}
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

function SignInFormColumn({
  screen,
  language,
  besideBand = false,
  children,
}: {
  screen: boolean;
  language?: React.ReactNode;
  /** Under the phone's band the column needn't fill the screen on its own. */
  besideBand?: boolean;
  children: React.ReactNode;
}) {
  // Under the band, the form sits right below it, clear of the language menu.
  const height = besideBand ? "pt-18 pb-10 lg:min-h-dvh lg:py-10" : "min-h-dvh py-10";
  return (
    // Sign-in comes before any choice in Settings, so it follows the device's light or dark.
    <ThemeProvider defaultTheme="system">
      <main className={`relative flex justify-center overflow-hidden px-6 ${screen ? `${height} items-center` : "items-center py-8"}`}>
        {/* The dot field carries over from the company's side and fades out towards the far edge. */}
        <span aria-hidden className="pointer-events-none absolute inset-0 [mask-position:121.4%_50%] rtl:[mask-position:-21.4%_50%]" style={{ ...DOTS, ...SEAM_DIAMOND }} />
        {language ? <div className="absolute end-6 top-6 z-10">{language}</div> : null}
        {/* The form sits on a card, so its fields read as carved into it, never black on black. */}
        <div className="relative w-full max-w-[28rem] rounded-surface bg-card px-8 py-7">{children}</div>
      </main>
    </ThemeProvider>
  );
}

/** A blurred diamond, stretched over each column and centred on the seam between them, so the two halves meet as one. */
const SEAM_DIAMOND: React.CSSProperties = {
  maskImage: `url("data:image/svg+xml,${encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><filter id="b"><feGaussianBlur stdDeviation="26"/></filter><polygon points="100,30 170,100 100,170 30,100" filter="url(#b)"/></svg>'
  )}")`,
  maskSize: "170% 140%",
  maskRepeat: "no-repeat",
};

const DOTS: React.CSSProperties = {
  backgroundImage: "radial-gradient(circle, color-mix(in oklab, var(--primary) 45%, transparent) 1.3px, transparent 1.7px)",
  backgroundSize: "22px 22px",
};

/** Fusion's line, white on graphite. */
function FusionTagline({ className }: { className: string }) {
  const t = useTranslations("auth.signIn");
  return <p className={`font-editorial leading-[1.04] font-semibold tracking-tight text-white ${className}`}>{t("tagline")}</p>;
}

/** The column's shape: a dot field in the column's text colour. */
function BrandMark() {
  // One dot field across the screen, a soft diamond centred on the seam (B-756).
  return (
    <svg aria-hidden className="pointer-events-none absolute inset-0 size-full [mask-position:-21.4%_50%] rtl:[mask-position:121.4%_50%]" style={SEAM_DIAMOND}>
      <defs>
        <pattern id="signin-dots" width="22" height="22" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.4" fill="currentColor" fillOpacity={0.3} />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#signin-dots)" />
    </svg>
  );
}

function BrandLogo({ name, logoUrl, plain }: SignInBrand & { plain: boolean }) {
  const size = plain ? "size-16 rounded-control" : "size-[96px] rounded-surface";
  if (logoUrl) {
    return <img src={logoUrl} alt="" className={cn("bg-white object-contain ring-1 ring-black/10", size, plain ? "p-1" : "p-2")} />;
  }
  return (
    <span
      className={cn(
        "grid place-items-center font-heading font-bold",
        size,
        plain ? "bg-primary text-3xl text-primary-foreground" : "bg-(--column-fg) text-4xl text-(--column)",
      )}
    >
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}
