"use client";

import { useLocale, useTranslations } from "next-intl";
import { useId, useState, type ChangeEvent, type ReactNode } from "react";
import {
  ApiError,
  type PeopleEmergencyContactDto,
  type PeopleHomeAddressDto,
  type PeoplePendingAddressDto,
  type PeoplePersonalAudienceDto,
  type PeoplePersonalDto,
  type UpdatePersonalRequest,
} from "@repo/api";
import { Button, DatePicker, Input, Label, Skeleton, cn } from "@repo/ds";
import { Cake, Clock3, Eye, Heart, Home, IdCard, Lock, Mail, Phone, Plus, RefreshCw, UserRound, X, type IconComponent } from "@repo/ds/icons";
import { toast } from "@repo/ds/toast";
import { useRefusal } from "@/i18n/words";
import { useFormat } from "@repo/ds/lib/use-format";
import { RequestSheet } from "@/features/changes/request-sheet";
import { useChangeRights, useRequestDecisions } from "../../changes/use-changes";
import { usePeopleFields, usePeoplePersonal, useUpdatePeoplePersonal } from "../../api/use-people";
import { Section as Block } from "@repo/ds/shell";
import { ProfileFields } from "./profile-fields";
import { Monogram, useWorkforceDate } from "../workforce-ui";

type Section = "identity" | "contact" | "address" | "emergency";

const MAX_CONTACTS = 3;

export interface SelfServiceRules {
  canEditPreferredName: boolean;
  canEditPhone: boolean;
}

/** Who sees each part of the Personal tab, in words, from the company's roles (B-214); null when unknown. */
export function useSeenBy(audience: PeoplePersonalAudienceDto | null | undefined, isSelf: boolean, displayName: string) {
  const t = useTranslations("profile.personal.seenBy");
  const locale = useLocale();
  if (!audience) return null;
  const list = (parts: string[]) => new Intl.ListFormat(locale, { type: "conjunction" }).format(parts);
  const first = displayName.split(" ")[0] ?? displayName;
  const who = isSelf ? t("you") : first;
  const managers = audience.contactTeam ? [isSelf ? t("yourManagers") : t("theirManagers", { name: first })] : [];
  return {
    everyone: t("everyone"),
    contact: list([who, ...managers, ...audience.contact]),
    full: list([who, ...audience.full]),
  };
}

/**
 * The Personal tab (D-16), as drawn: Contact, Home address, Emergency contact and Identity, each saying who sees it.
 * The server shapes it for the viewer (`access`) and says whether they may change it (`canEdit`); what only HR
 * changes is locked and has no form. Each section edits in place and saves the whole tab against the version it read.
 */
export function PersonalTab({
  employeeKey,
  displayName,
  workEmail,
  isSelf,
  selfService,
}: {
  employeeKey: string;
  displayName: string;
  workEmail: string | null;
  isSelf: boolean;
  /** The company's self-service settings; they bind the person, not HR. */
  selfService?: SelfServiceRules;
}) {
  const t = useTranslations("profile.personal");
  const personal = usePeoplePersonal(employeeKey);
  const [editing, setEditing] = useState<Section | null>(null);

  if (personal.isLoading && !personal.data) return <PersonalSkeleton />;
  if (!personal.data) {
    return (
      <div className="flex items-center justify-between gap-4 rounded-surface border border-dashed px-5 py-4">
        <p className="type-body text-muted-foreground">{t("loadFailed")}</p>
        <Button variant="ghost" size="sm" onClick={() => void personal.refetch()}>
          <RefreshCw className="size-4" aria-hidden /> {t("retry")}
        </Button>
      </div>
    );
  }

  return <PersonalSections data={personal.data} employeeKey={employeeKey} displayName={displayName} workEmail={workEmail} isSelf={isSelf}
    selfService={selfService} editing={editing} setEditing={setEditing} refetch={() => void personal.refetch()} />;
}

function PersonalSections({
  data,
  employeeKey,
  displayName,
  workEmail,
  isSelf,
  selfService,
  editing,
  setEditing,
  refetch,
}: {
  data: PeoplePersonalDto;
  employeeKey: string;
  displayName: string;
  workEmail: string | null;
  isSelf: boolean;
  selfService?: SelfServiceRules;
  editing: Section | null;
  setEditing: (section: Section | null) => void;
  refetch: () => void;
}) {
  const full = data.access === "Full";
  const seenBy = useSeenBy(data.audience, isSelf, displayName);
  const locks = isSelf && selfService ? selfService : { canEditPreferredName: true, canEditPhone: true };
  // The person changes what the company lets them; only HR changes their date of birth (D-16).
  const hr = data.canEdit && !isSelf;
  const shared = { data, employeeKey, canEdit: data.canEdit, editing, setEditing, refetch };

  return (
    <div className="grid gap-5">
      {data.access !== "Directory" || workEmail ? (
        <ContactSection {...shared} seenBy={seenBy?.contact} fullSeenBy={seenBy?.full} workEmail={workEmail} locked={!locks.canEditPhone} />
      ) : null}
      {full ? <AddressSection {...shared} seenBy={seenBy?.full} /> : null}
      {full ? <EmergencySection {...shared} seenBy={seenBy?.full} displayName={displayName} /> : null}
      <IdentitySection {...shared} seenBy={full ? seenBy?.full : seenBy?.everyone} locked={!locks.canEditPreferredName} hr={hr} />
      <CompanyFields employeeKey={employeeKey} />
    </div>
  );
}

/** The company's own Personal fields (B-181); each one comes back only to people it is shown to. */
function CompanyFields({ employeeKey }: { employeeKey: string }) {
  const t = useTranslations("profile.personal");
  const fields = (usePeopleFields(employeeKey).data ?? []).filter((field) => field.area === "Personal");
  if (!fields.some((field) => field.canEdit || (Array.isArray(field.value) ? field.value.length > 0 : Boolean(field.value)))) return null;
  return (
    <Block title={t("moreDetails")}>
      <ProfileFields employeeKey={employeeKey} fields={fields} />
    </Block>
  );
}

interface SectionProps {
  data: PeoplePersonalDto;
  employeeKey: string;
  canEdit: boolean;
  editing: Section | null;
  setEditing: (section: Section | null) => void;
  /** Who sees the section, in words. */
  seenBy?: string;
  refetch: () => void;
}

/** What PUT needs: everything read back, with one section's change on top. */
function requestFrom(data: PeoplePersonalDto, change: Partial<UpdatePersonalRequest>): UpdatePersonalRequest {
  return {
    preferredName: data.preferredName,
    mobile: data.mobile,
    personalEmail: data.personalEmail,
    homeAddress: data.homeAddress,
    dateOfBirth: data.dateOfBirth,
    emergencyContacts: data.emergencyContacts ?? [],
    ...change,
  };
}

const blank = (value: string) => (value.trim() ? value.trim() : null);

function useSectionSave({ data, employeeKey, setEditing, refetch }: SectionProps) {
  const t = useTranslations("profile.personal");
  const refusal = useRefusal();
  const update = useUpdatePeoplePersonal(employeeKey);
  const [error, setError] = useState<string | null>(null);
  const save = async (change: Partial<UpdatePersonalRequest>) => {
    setError(null);
    try {
      await update.mutateAsync({ request: requestFrom(data, change), expectedVersion: data.version });
      toast.success(t("saved"));
      setEditing(null);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 409) {
        setError(t("conflict"));
        refetch();
        return;
      }
      setError(refusal(caught, t("failed")));
    }
  };
  return { save, saving: update.isLoading, error, clearError: () => setError(null) };
}

function SectionFrame({
  id,
  title,
  props,
  editable = true,
  form,
  children,
}: {
  id: Section;
  title: string;
  props: SectionProps;
  /** False when nothing in the section is the viewer's to change. */
  editable?: boolean;
  /** The section's form while it is being edited. */
  form: ReactNode;
  children: ReactNode;
}) {
  const t = useTranslations("profile.personal");
  const headingId = useId();
  const isEditing = props.editing === id;
  // One frame per section, its title, who sees it and Edit on its first line (B-225), as drawn.
  return (
    <section aria-labelledby={headingId} className="rounded-surface bg-card px-5 pt-3 pb-4">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <h2 id={headingId} className="type-section-title">{title}</h2>
        <div className="flex items-center gap-3">
          {props.seenBy ? <SeenBy>{props.seenBy}</SeenBy> : null}
          {!isEditing && props.canEdit && editable ? (
            <Button writes
              variant="ghost"
              size="sm"
              disabled={props.editing !== null}
              aria-label={t("editSection", { section: title })}
              onClick={() => props.setEditing(id)}
            >
              {t("edit")}
            </Button>
          ) : null}
        </div>
      </div>
      {isEditing ? <div className="pt-2">{form}</div> : <div className="divide-y divide-border">{children}</div>}
    </section>
  );
}

/** The way to fill a missing value, for whoever may edit that section, while no other section is open. */
function addTo(props: SectionProps, id: Section, may: boolean) {
  return props.canEdit && may && props.editing === null ? () => props.setEditing(id) : undefined;
}

function SeenBy({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-inlay px-2.5 py-1 type-meta text-foreground">
      <Eye className="size-3.5 text-muted-foreground" aria-hidden /> {children}
    </span>
  );
}

/**
 * One fact as a row: its label, its value, and at the end a lock when only HR changes it, or who sees it when that
 * differs from the section.
 */
function Fact({ label, icon: Icon, children, empty, locked, seenBy, onAdd }: {
  label: string;
  icon: IconComponent;
  children?: ReactNode;
  empty?: boolean;
  locked?: boolean;
  seenBy?: string;
  /** Opens the section's form; offered on a missing value to whoever can fill it. */
  onAdd?: () => void;
}) {
  const t = useTranslations("profile.personal");
  return (
    <div className="grid min-h-14 min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3.5 py-2.5">
      <span className={cn("grid size-9 place-items-center rounded-control", empty ? "border-[1.5px] border-dashed border-border text-muted-foreground" : "bg-primary-tint text-primary-ink")}>
        <Icon className="size-4" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="type-meta text-muted-foreground">{label}</p>
        {empty ? (
          onAdd ? (
            <button type="button" onClick={onAdd} className="type-label font-semibold text-primary-ink outline-none hover:underline focus-visible:rounded-control focus-visible:ring-2 focus-visible:ring-ring">
              {t("addValue", { field: label.toLocaleLowerCase() })}
            </button>
          ) : (
            <p className="type-label text-foreground">–</p>
          )
        ) : (
          <div className="break-words type-label text-foreground">{children}</div>
        )}
      </div>
      {locked ? (
        <span title={t("lockedHint")} className="text-muted-foreground">
          <Lock className="size-3.5" aria-label={t("lockedHint")} />
        </span>
      ) : seenBy ? (
        <SeenBy>{seenBy}</SeenBy>
      ) : (
        <span />
      )}
    </div>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: (id: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children(id)}
      {hint ? <p className="type-meta text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

function FormActions({
  saving,
  error,
  disabled,
  onCancel,
}: {
  saving: boolean;
  error: string | null;
  disabled?: boolean;
  onCancel: () => void;
}) {
  const t = useTranslations("profile.personal");
  return (
    <div className="grid gap-3">
      {error ? (
        <p role="alert" className="type-meta text-destructive">
          {error}
        </p>
      ) : null}
      <div className="flex gap-2">
        <Button pending={saving} writes type="submit" size="sm" disabled={saving || disabled}>
          {saving ? t("saving") : t("save")}
        </Button>
        <Button type="button" size="sm" variant="ghost" disabled={saving} onClick={onCancel}>
          {t("cancel")}
        </Button>
      </div>
    </div>
  );
}

function IdentitySection(props: SectionProps & { locked: boolean; hr: boolean }) {
  const t = useTranslations("profile.personal");
  const workforceDate = useWorkforceDate();
  const { data } = props;
  const full = data.access === "Full";
  // The legal name is HR's, and the date of birth too unless HR is the one editing.
  const editable = !props.locked || props.hr;
  return (
    <SectionFrame id="identity" title={t("identity")} props={props} editable={editable} form={<IdentityForm {...props} />}>
      <Fact label={t("legalName")} icon={IdCard} locked>{`${data.firstName} ${data.lastName}`}</Fact>
      <Fact label={t("preferredName")} icon={UserRound} empty={!data.preferredName} locked={props.locked && !props.hr} onAdd={addTo(props, "identity", !props.locked || props.hr)}>
        {data.preferredName}
      </Fact>
      {full ? (
        <Fact label={t("dateOfBirth")} icon={Cake} empty={!data.dateOfBirth} locked={!props.hr} onAdd={addTo(props, "identity", props.hr)}>
          {data.dateOfBirth ? workforceDate(data.dateOfBirth, { month: "long" }) : null}
        </Fact>
      ) : null}
    </SectionFrame>
  );
}

function IdentityForm(props: SectionProps & { locked: boolean; hr: boolean }) {
  const t = useTranslations("profile.personal");
  const workforceDate = useWorkforceDate();
  const { data, hr } = props;
  const [preferredName, setPreferredName] = useState(data.preferredName ?? "");
  const [dateOfBirth, setDateOfBirth] = useState(data.dateOfBirth ?? "");
  const { save, saving, error } = useSectionSave(props);
  const today = new Date().toISOString().slice(0, 10);
  const nameLocked = props.locked && !hr;
  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void save({
          preferredName: nameLocked ? data.preferredName : blank(preferredName),
          dateOfBirth: hr ? dateOfBirth || null : data.dateOfBirth,
        });
      }}
    >
      <Fact label={t("legalName")} icon={IdCard} locked>{`${data.firstName} ${data.lastName}`}</Fact>
      {nameLocked ? (
        <Fact label={t("preferredName")} icon={UserRound} empty={!data.preferredName} locked>{data.preferredName}</Fact>
      ) : (
        <Field label={t("preferredName")}>
          {(id) => <Input id={id} value={preferredName} maxLength={100} autoFocus onChange={(event) => setPreferredName(event.target.value)} />}
        </Field>
      )}
      {hr ? (
        <Field label={t("dateOfBirth")}>
          {(id) => <DatePicker id={id} min="1900-01-01" max={today} value={dateOfBirth} onChange={setDateOfBirth} captionLayout="dropdown" />}
        </Field>
      ) : data.access === "Full" ? (
        <Fact label={t("dateOfBirth")} icon={Cake} empty={!data.dateOfBirth} locked>
          {data.dateOfBirth ? workforceDate(data.dateOfBirth, { month: "long" }) : null}
        </Fact>
      ) : null}
      <FormActions saving={saving} error={error} onCancel={() => props.setEditing(null)} />
    </form>
  );
}

function ContactSection(props: SectionProps & { workEmail: string | null; locked: boolean; fullSeenBy?: string }) {
  const t = useTranslations("profile.personal");
  const { data, workEmail } = props;
  const full = data.access === "Full";
  return (
    <SectionFrame id="contact" title={t("contact")} props={props} form={<ContactForm {...props} />}>
      {workEmail ? (
        <Fact label={t("workEmail")} icon={Mail} locked>
          {workEmail}
        </Fact>
      ) : null}
      {data.access !== "Directory" ? (
        <Fact label={t("mobile")} icon={Phone} empty={!data.mobile} locked={props.locked && props.canEdit} onAdd={addTo(props, "contact", !props.locked)}>
          {data.mobile}
        </Fact>
      ) : null}
      {full ? (
        <Fact label={t("personalEmail")} icon={Mail} empty={!data.personalEmail} seenBy={props.fullSeenBy} onAdd={addTo(props, "contact", true)}>
          {data.personalEmail}
        </Fact>
      ) : null}
    </SectionFrame>
  );
}

function ContactForm(props: SectionProps & { workEmail: string | null; locked: boolean }) {
  const t = useTranslations("profile.personal");
  const { data } = props;
  const [mobile, setMobile] = useState(data.mobile ?? "");
  const [personalEmail, setPersonalEmail] = useState(data.personalEmail ?? "");
  const { save, saving, error } = useSectionSave(props);
  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void save({ mobile: props.locked ? data.mobile : blank(mobile), personalEmail: blank(personalEmail) });
      }}
    >
      <Field label={t("mobile")} hint={props.locked ? t("lockedByCompany") : undefined}>
        {(id) => (
          <Input id={id} type="tel" inputMode="tel" autoComplete="tel" value={mobile} maxLength={50} disabled={props.locked} autoFocus={!props.locked} onChange={(event) => setMobile(event.target.value)} />
        )}
      </Field>
      <Field label={t("personalEmail")}>
        {(id) => (
          <Input id={id} type="email" inputMode="email" autoComplete="email" value={personalEmail} maxLength={254} autoFocus={props.locked} onChange={(event) => setPersonalEmail(event.target.value)} />
        )}
      </Field>
      {props.workEmail ? (
        <Fact label={t("workEmail")} icon={Mail} locked>
          {props.workEmail}
        </Fact>
      ) : null}
      <FormActions saving={saving} error={error} onCancel={() => props.setEditing(null)} />
    </form>
  );
}

function addressLines(address: PeopleHomeAddressDto | null): string[] {
  if (!address) return [];
  const place = [address.postalCode, address.city].filter(Boolean).join(" ");
  return [address.street, place, address.country].filter((line): line is string => Boolean(line));
}

function AddressSection(props: SectionProps) {
  const t = useTranslations("profile.personal");
  const lines = addressLines(props.data.homeAddress);
  return (
    <SectionFrame id="address" title={t("address")} props={props} form={<AddressForm {...props} />}>
      {props.data.pendingHomeAddress ? <PendingAddress pending={props.data.pendingHomeAddress} /> : null}
      <Fact label={t("current")} icon={Home} empty={lines.length === 0} onAdd={addTo(props, "address", true)}>
        <address className="not-italic">{lines.join(", ")}</address>
      </Fact>
    </SectionFrame>
  );
}

/** A new address waiting for HR (D-16): the person can withdraw it; HR opens it to answer. */
function PendingAddress({ pending }: { pending: PeoplePendingAddressDto }) {
  const t = useTranslations("changes.pending");
  const format = useFormat();
  const refusal = useRefusal();
  const rights = useChangeRights();
  const { withdraw } = useRequestDecisions();
  const [opened, setOpened] = useState(false);
  return (
    <div className="my-2 flex items-start gap-3 rounded-control bg-inlay px-3.5 py-3 animate-in fade-in-0 duration-300">
      <Clock3 aria-hidden className="mt-0.5 size-4 shrink-0 text-primary-ink" />
      <div className="grid min-w-0 flex-1 gap-0.5">
        <p className="type-label font-semibold">{t("title")}</p>
        <p className="truncate type-meta text-muted-foreground">
          {[addressLines(pending.address).join(", "), t("sent", { date: format.date(pending.requestedAt) })].filter(Boolean).join(" · ")}
        </p>
      </div>
      {rights.approve ? (
        <Button type="button" size="sm" variant="outline" onClick={() => setOpened(true)}>{t("open")}</Button>
      ) : (
        <Button pending={withdraw.isLoading} writes type="button" size="sm" variant="ghost" disabled={withdraw.isLoading}
          onClick={() => void withdraw.mutateAsync(pending.requestId).then(() => toast.success(t("withdrawn")), (caught) => toast.error(refusal(caught, t("withdraw"))))}>
          {t("withdraw")}
        </Button>
      )}
      {rights.approve ? <RequestSheet id={opened ? pending.requestId : null} onClose={() => setOpened(false)} /> : null}
    </div>
  );
}

function AddressForm(props: SectionProps) {
  const t = useTranslations("profile.personal");
  const current = props.data.homeAddress;
  const [draft, setDraft] = useState({
    street: current?.street ?? "",
    city: current?.city ?? "",
    postalCode: current?.postalCode ?? "",
    country: current?.country ?? "",
  });
  const { save, saving, error } = useSectionSave(props);
  const set = (key: keyof typeof draft) => (event: ChangeEvent<HTMLInputElement>) => setDraft({ ...draft, [key]: event.target.value });
  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        const address = { street: blank(draft.street), city: blank(draft.city), postalCode: blank(draft.postalCode), country: blank(draft.country) };
        void save({ homeAddress: Object.values(address).some(Boolean) ? address : null });
      }}
    >
      <Field label={t("street")}>{(id) => <Input id={id} value={draft.street} maxLength={200} autoComplete="street-address" autoFocus onChange={set("street")} />}</Field>
      <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-3">
        <Field label={t("city")}>{(id) => <Input id={id} value={draft.city} maxLength={100} autoComplete="address-level2" onChange={set("city")} />}</Field>
        <Field label={t("postalCode")}>{(id) => <Input id={id} value={draft.postalCode} maxLength={20} autoComplete="postal-code" onChange={set("postalCode")} />}</Field>
      </div>
      <Field label={t("country")}>{(id) => <Input id={id} value={draft.country} maxLength={100} autoComplete="country-name" onChange={set("country")} />}</Field>
      <FormActions saving={saving} error={error} onCancel={() => props.setEditing(null)} />
    </form>
  );
}

function EmergencySection(props: SectionProps & { displayName: string }) {
  const t = useTranslations("profile.personal");
  const contacts = props.data.emergencyContacts ?? [];
  return (
    <SectionFrame id="emergency" title={t("emergency")} props={props} form={<EmergencyForm {...props} />}>
      {contacts.length > 0 ? (
        <ul className="divide-y divide-border">
          {contacts.map((contact, index) => (
            <li key={`${contact.name}-${index}`} className="flex min-w-0 items-start gap-3 py-3">
              <Monogram name={contact.name} size="md" />
              <div className="min-w-0">
                <p className="truncate type-label text-foreground">{contact.name}</p>
                {contact.relationship ? <p className="truncate type-meta text-muted-foreground">{contact.relationship}</p> : null}
                <p className="mt-0.5 type-body text-foreground tabular-nums">{contact.phone}</p>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        props.canEdit ? (
          <button type="button" disabled={props.editing !== null} onClick={() => props.setEditing("emergency")}
            className="my-1 flex w-full items-center gap-3.5 rounded-inset border-[1.5px] border-dashed border-border px-3 py-2.5 text-start outline-none transition-colors hover:border-primary focus-visible:ring-2 focus-visible:ring-ring">
            <span className="grid size-9 place-items-center rounded-full bg-primary-tint text-primary-ink"><Heart className="size-4" aria-hidden /></span>
            <span className="min-w-0 flex-1 type-label text-foreground">{t("addContactPrompt")}</span>
            <span className="type-label font-semibold text-primary-ink">{t("add")}</span>
          </button>
        ) : (
          <p className="py-3 type-label text-foreground">{t("noContacts")}</p>
        )
      )}
    </SectionFrame>
  );
}

function EmergencyForm(props: SectionProps) {
  const t = useTranslations("profile.personal");
  const [rows, setRows] = useState<PeopleEmergencyContactDto[]>(
    props.data.emergencyContacts?.length ? props.data.emergencyContacts : [{ name: "", relationship: "", phone: "" }]
  );
  const { save, saving, error } = useSectionSave(props);
  const change = (index: number, key: keyof PeopleEmergencyContactDto, value: string) =>
    setRows(rows.map((row, at) => (at === index ? { ...row, [key]: value } : row)));
  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        const contacts = rows
          .map((row) => ({ name: row.name.trim(), relationship: blank(row.relationship ?? ""), phone: row.phone.trim() }))
          .filter((row) => row.name || row.relationship || row.phone);
        void save({ emergencyContacts: contacts });
      }}
    >
      {rows.map((row, index) => (
        <fieldset key={index} className="grid gap-3 border-b pb-4 last-of-type:border-b-0">
          <legend className="mb-2 flex w-full items-center justify-between type-label text-muted-foreground">
            {t("contactNumber", { number: index + 1 })}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-7"
              aria-label={t("removeContact", { name: row.name || t("contactNumber", { number: index + 1 }) })}
              onClick={() => setRows(rows.filter((_, at) => at !== index))}
            >
              <X className="size-4" aria-hidden />
            </Button>
          </legend>
          <Field label={t("contactName")}>{(id) => <Input id={id} value={row.name} maxLength={100} autoFocus={index === 0} onChange={(event) => change(index, "name", event.target.value)} />}</Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("relationship")}>{(id) => <Input id={id} value={row.relationship ?? ""} maxLength={50} onChange={(event) => change(index, "relationship", event.target.value)} />}</Field>
            <Field label={t("phone")}>{(id) => <Input id={id} type="tel" inputMode="tel" value={row.phone} maxLength={50} onChange={(event) => change(index, "phone", event.target.value)} />}</Field>
          </div>
        </fieldset>
      ))}
      {rows.length < MAX_CONTACTS ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="justify-self-start"
          onClick={() => setRows([...rows, { name: "", relationship: "", phone: "" }])}
        >
          <Plus className="size-4" aria-hidden /> {t("addContact")}
        </Button>
      ) : null}
      <FormActions saving={saving} error={error} onCancel={() => props.setEditing(null)} />
    </form>
  );
}

function PersonalSkeleton() {
  return (
    <div className="grid gap-5">
      {[0, 1, 2, 3].map((index) => (
        <div key={index} className="rounded-surface bg-card px-5 pt-4 pb-4">
          <div className="flex h-9 items-center justify-between"><Skeleton className="h-5 w-32" /><Skeleton className="h-6 w-24 rounded-full" /></div>
          {[0, 1].map((row) => (
            <div key={row} className="flex items-center gap-3.5 border-t border-border py-3 first-of-type:border-t-0">
              <Skeleton className="size-9 rounded-control" />
              <div className="grid flex-1 gap-1.5"><Skeleton className="h-3 w-24" /><Skeleton className="h-4 w-48 max-w-full" /></div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
