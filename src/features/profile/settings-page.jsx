"use client";

import { useId, useRef, useState } from "react";
import {
  Bell,
  Camera,
  Check,
  LockKeyhole,
  Mail,
  Moon,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  UserRound,
} from "lucide-react";
import { z } from "zod";
import { ButtonLink } from "@/components/shared/button-link";
import { ErrorNotice } from "@/components/shared/error-notice";
import { Field, SelectField } from "@/components/shared/field";
import { FormSkeleton } from "@/components/shared/loading";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { dashboardHref, getBack } from "@/features/staff-shell/navigation";
import { PageHeader } from "@/features/staff-shell/page-header";
import { StaffAvatar } from "@/features/staff-shell/staff-avatar";
import { useStaff } from "@/features/staff-shell/staff-context";
import { usePreferences } from "@/hooks/use-preferences";
import { useSave } from "@/hooks/use-save";
import { pageSizes } from "@/lib/constants";
import { staffRoleLabels } from "@/lib/labels";
import { currentUserFields } from "@/lib/schemas";
import { currentUser, isFictional } from "@/services";
import { photoAccept, readPhoto } from "./photo";
import styles from "./profile.module.css";

const profileSchema = z.object(currentUserFields);

export function SettingsPage() {
  const { user, previousHref } = useStaff();
  const back = getBack(previousHref, {
    href: dashboardHref,
    label: "Back to dashboard",
  });
  return (
    <div className={styles.page}>
      <PageHeader
        title="Profile settings"
        detail="Manage your staff profile and workspace preferences."
        back={back}
        start={false}
      />
      {user.error ? (
        <ErrorNotice error={user.error} onRetry={user.reload} />
      ) : user.data ? (
        <ProfileForm
          key={user.data.version}
          person={user.data}
          backHref={back.href}
        />
      ) : (
        <FormSkeleton label="Loading profile" />
      )}
    </div>
  );
}

const differs = (after, before) =>
  Object.keys(after).some((key) => after[key] !== before[key]);

function ProfileForm({ person, backHref }) {
  const { user, refresh, notify } = useStaff();
  const [preferences, setPreferences] = usePreferences();
  const { saving, error, save } = useSave();
  const [tab, setTab] = useState("profile");
  const [submitted, setSubmitted] = useState(false);
  const [details, setDetails] = useState({
    displayName: person.displayName,
    workPhone: person.workPhone ?? "",
    photoUrl: person.photoUrl,
  });
  const [options, setOptions] = useState({
    theme: preferences.theme,
    pageSize: preferences.pageSize,
    priorityIndicator: preferences.priorityIndicator,
  });

  const values = {
    ...details,
    displayName: details.displayName.trim(),
    workPhone: details.workPhone.trim() || null,
  };
  const result = profileSchema.safeParse(values);
  const problem = (key) =>
    (submitted &&
      result.error?.issues.find(({ path }) => path[0] === key)?.message) ||
    error?.fields[key];
  const profileChanged = differs(values, person);
  const optionsChanged = differs(options, preferences);

  async function submit(event) {
    event.preventDefault();
    setSubmitted(true);
    if (!result.success) {
      setTab("profile");
      return;
    }
    if (profileChanged) {
      const saved = await save(() =>
        currentUser.update({ version: person.version, ...result.data }),
      );
      if (!saved) return;
      user.reload();
      refresh();
    }
    const stored = !optionsChanged || setPreferences(options);
    notify(
      stored
        ? "Profile settings saved"
        : "Saved until you refresh. This browser blocks storage.",
    );
  }

  return (
    <form onSubmit={submit} noValidate className={styles.card}>
      <Photo
        person={person}
        details={details}
        onChange={(photoUrl) => setDetails({ ...details, photoUrl })}
      />
      <div className="min-w-0">
        <Tabs value={tab} onValueChange={setTab} className="gap-5">
          <TabsList variant="underline">
            <TabsTrigger value="profile">
              <UserRound />
              My profile
            </TabsTrigger>
            <TabsTrigger value="preferences">
              <SlidersHorizontal />
              Preferences
            </TabsTrigger>
          </TabsList>

          <TabsContent value="profile" className="space-y-4">
            <Field label="Display name" error={problem("displayName")}>
              {(control) => (
                <Input
                  {...control}
                  required
                  maxLength={48}
                  autoComplete="off"
                  value={details.displayName}
                  onChange={(event) =>
                    setDetails({ ...details, displayName: event.target.value })
                  }
                />
              )}
            </Field>
            <Field label="Work phone (optional)" error={problem("workPhone")}>
              {(control) => (
                <Input
                  {...control}
                  type="tel"
                  maxLength={12}
                  autoComplete="off"
                  placeholder="416-555-0100"
                  value={details.workPhone}
                  onChange={(event) =>
                    setDetails({ ...details, workPhone: event.target.value })
                  }
                />
              )}
            </Field>
            <dl className={styles.locked}>
              <LockedField icon={Mail} label="Account email">
                {person.email}
              </LockedField>
              <LockedField icon={ShieldCheck} label="Role">
                {staffRoleLabels[person.roles[0]]}
              </LockedField>
            </dl>
            {isFictional && (
              <p className="text-xs leading-relaxed text-muted-foreground">
                Use fictional details. Your name, photo and phone reset on
                refresh. The role is for demonstration and gives no access.
              </p>
            )}
          </TabsContent>

          <TabsContent value="preferences" className="space-y-5">
            <ThemeChoice
              value={options.theme}
              onChange={(theme) => setOptions({ ...options, theme })}
            />
            <SelectField
              label="Work items per page"
              value={options.pageSize}
              onChange={(pageSize) => setOptions({ ...options, pageSize })}
              options={pageSizes.map((value) => ({
                value,
                label: String(value),
              }))}
            />
            <IndicatorSwitch
              checked={options.priorityIndicator}
              onChange={(priorityIndicator) =>
                setOptions({ ...options, priorityIndicator })
              }
            />
            <p className="text-xs leading-relaxed text-muted-foreground">
              These preferences are saved in this browser only.
            </p>
          </TabsContent>
        </Tabs>

        {error && <ErrorNotice error={error} className="mt-4" />}
        <div className="mt-6 flex justify-end gap-3 border-t pt-4">
          <ButtonLink variant="ghost" href={backHref}>
            Cancel
          </ButtonLink>
          <Button
            type="submit"
            loading={saving}
            disabled={!profileChanged && !optionsChanged}
          >
            <Check data-icon="inline-start" />
            Save changes
          </Button>
        </div>
      </div>
    </form>
  );
}

function Photo({ person, details, onChange }) {
  const file = useRef(null);
  const [problem, setProblem] = useState("");

  async function choose(event) {
    const input = event.target;
    const [chosen] = input.files;
    if (!chosen) return;
    try {
      onChange(await readPhoto(chosen));
      setProblem("");
    } catch (failure) {
      setProblem(failure.message);
    }
    // Allows the same file to be chosen again.
    input.value = "";
  }

  return (
    <div className="min-w-0">
      <section className={styles.hero}>
        <div className="relative shrink-0">
          <StaffAvatar
            name={details.displayName}
            photoUrl={details.photoUrl}
            className={styles.photo}
          />
          <button
            type="button"
            aria-label="Change photo"
            className={styles.camera}
            onClick={() => file.current.click()}
          >
            <Camera />
          </button>
        </div>
        <div className="min-w-0">
          <h2>{details.displayName.trim() || "Staff member"}</h2>
          <p>
            <ShieldCheck aria-hidden="true" />
            {staffRoleLabels[person.roles[0]]}
            {isFictional && " · Demo role"}
          </p>
        </div>
      </section>
      <input
        ref={file}
        hidden
        type="file"
        accept={photoAccept}
        aria-label="Photo file"
        onChange={choose}
      />
      {problem && (
        <p role="alert" className="mt-2 text-xs font-medium text-destructive">
          {problem}
        </p>
      )}
      {details.photoUrl && (
        <Button
          variant="link"
          size="sm"
          className="px-0"
          onClick={() => {
            setProblem("");
            onChange(null);
          }}
        >
          Remove photo
        </Button>
      )}
    </div>
  );
}

function LockedField({ icon: Icon, label, children }) {
  return (
    <div>
      <Icon aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <dt>{label}</dt>
        <dd>{children}</dd>
      </div>
      <LockKeyhole role="img" aria-label="Cannot be changed here" />
    </div>
  );
}

const themeChoices = [
  { theme: "light", label: "Light", Icon: Sun },
  { theme: "dark", label: "Dark", Icon: Moon },
];

function ThemeChoice({ value, onChange }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">Appearance</legend>
      <div className="flex gap-3">
        {themeChoices.map(({ theme, label, Icon }) => (
          <label key={theme} className={styles.theme}>
            <input
              type="radio"
              name="theme"
              value={theme}
              checked={value === theme}
              onChange={() => onChange(theme)}
              className="sr-only"
            />
            <span
              aria-hidden="true"
              data-preview={theme}
              className={styles.preview}
            >
              <i />
              <i />
              <i />
              <i />
            </span>
            <span className={styles.themeName}>
              <Icon aria-hidden="true" />
              {label}
              {value === theme && <Check aria-hidden="true" />}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function IndicatorSwitch({ checked, onChange }) {
  const id = useId();
  return (
    <div className="flex items-center gap-3 text-[13px]">
      <Bell
        aria-hidden="true"
        className="size-4 shrink-0 text-muted-foreground"
      />
      <div className="flex-1">
        <p id={id} className="font-medium">
          Priority indicator
        </p>
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          Show a red dot for urgent or overdue work.
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={id}
        aria-describedby={`${id}-hint`}
        className={styles.switch}
        onClick={() => onChange(!checked)}
      />
    </div>
  );
}
