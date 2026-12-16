import { useLayoutEffect, useRef, useState } from "react";
import { Button } from "@base-ui/react/button";
import { ChevronRight, X } from "lucide-react";
import { useRequest } from "@/hooks/use-request";
import {
  accessModes,
  channels,
  craAuthorizations,
  languages,
  requirementStatuses,
} from "@/lib/constants";
import {
  accessModeLabels,
  answerLabels,
  channelLabels,
  craAuthorizationLabels,
  errorMessages,
  languageLabels,
  requirementStatusLabels,
  serviceLabels,
  staffRoleLabels,
  toOptions,
} from "@/lib/labels";
import { getVisibleQuestions } from "@/lib/workflow/intake";
import {
  createBlankCase,
  getFeeCents,
  loadCase,
  previewCase,
  saveCase,
} from "./case-records";
import { StatusPill } from "./status-pill";

const tabs = ["Profile", "Questions", "Documents", "Invoice"];

function Field({ label, value, options, onChange, disabled }) {
  const props = {
    value: value ?? "",
    disabled,
    onChange: (event) => onChange(event.target.value),
  };
  return (
    <label>
      {label}
      {options ? (
        <select {...props}>
          <option value="" disabled>
            Select…
          </option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      ) : (
        <input {...props} maxLength={75} autoComplete="off" />
      )}
    </label>
  );
}

function Tick({ label, checked, onChange }) {
  return (
    <label className="tick">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      {label}
    </label>
  );
}

function Profile({ draft, offerings, change, changeService, isNew }) {
  const set = (key) => (value) => change({ [key]: value });
  return (
    <>
      <div className="hint">
        Use fictional data only. Verify identity before proceeding. Never enter
        a SIN here.
      </div>
      <Field label="Customer name" value={draft.name} onChange={set("name")} />
      <Field
        label="Service route"
        value={draft.accessMode}
        options={toOptions(accessModes, accessModeLabels)}
        onChange={set("accessMode")}
      />
      <Field
        label="Contact channel"
        value={draft.channel}
        options={toOptions(channels, channelLabels)}
        onChange={set("channel")}
      />
      <Field
        label="Preferred language"
        value={draft.language}
        options={toOptions(languages, languageLabels)}
        onChange={set("language")}
      />
      <label>
        Service
        <select
          disabled={!isNew}
          value={draft.service}
          onChange={(event) => changeService(event.target.value)}
        >
          {offerings.map(({ service }) => (
            <option key={service} value={service}>
              {serviceLabels[service]}
            </option>
          ))}
        </select>
      </label>
      <Field
        label="Service year"
        value={draft.taxYear}
        options={[2026, 2025, 2024].map((year) => ({
          value: year,
          label: year,
        }))}
        disabled={!isNew}
        onChange={(year) => change({ taxYear: Number(year) })}
      />
      <Tick
        label="Identity verified for this fictional case"
        checked={draft.verified}
        onChange={set("verified")}
      />
    </>
  );
}

function Questions({ draft, questions, change }) {
  const setContext = (key) => (value) =>
    change({ context: { ...draft.context, [key]: value } });
  return (
    <>
      {draft.service === "personal_t1" && (
        <>
          <Tick
            label="Previous WadoTax T1 available"
            checked={draft.context.hasPriorReturn}
            onChange={setContext("hasPriorReturn")}
          />
          {draft.context.hasPriorReturn && (
            <Tick
              label="Previous SIN begins with 9"
              checked={draft.context.priorSinTemporary}
              onChange={setContext("priorSinTemporary")}
            />
          )}
        </>
      )}
      {getVisibleQuestions(questions, draft.answers).map(
        ({ key, label, options }) => (
          <Field
            key={key}
            label={label}
            value={draft.answers[key]}
            options={options && toOptions(options, answerLabels)}
            onChange={(value) =>
              change({ answers: { ...draft.answers, [key]: value } })
            }
          />
        ),
      )}
      <Field
        label="CRA authorization"
        value={draft.cra}
        options={toOptions(craAuthorizations, craAuthorizationLabels)}
        onChange={(cra) => change({ cra })}
      />
      <Tick
        label="Staff review required for changed or uncertain facts"
        checked={draft.hold}
        onChange={(hold) => change({ hold })}
      />
      <Tick
        label="Customer confirmed the answers after review"
        checked={draft.confirmed}
        onChange={(confirmed) => change({ confirmed })}
      />
      <p>
        Record sensitive corrections separately through the approved staff
        process.
      </p>
    </>
  );
}

function Documents({ draft, documents, change, canReview }) {
  const needsReviewer = (status) =>
    !canReview && ["accepted", "not_needed"].includes(status);
  return (
    <>
      <div className="hint">
        Simulated checklist. Received files await staff review. Ready means
        ready for preparation only.
      </div>
      {documents.map(({ key, label, status }) => (
        <label key={key}>
          {label}
          <select
            disabled={needsReviewer(status)}
            value={status}
            onChange={(event) =>
              change({
                documents: { ...draft.documents, [key]: event.target.value },
              })
            }
          >
            {requirementStatuses.map((option) => (
              <option
                key={option}
                value={option}
                disabled={needsReviewer(option)}
              >
                {requirementStatusLabels[option]}
              </option>
            ))}
          </select>
        </label>
      ))}
    </>
  );
}

function Invoice({ draft }) {
  return (
    <div className="invoice">
      <small>Sample invoice · Draft only</small>
      <h2>Wado Tax Service Inc.</h2>
      <p>2017 Danforth Ave, Suite 300, Toronto</p>
      <hr />
      {draft.name} · {draft.taxYear}
      <h3>{serviceLabels[draft.service]}</h3>
      <h2>CAD ${draft.feeCents / 100}.00</h2>
      <p>Illustrative fee before tax. No payment due.</p>
      <Button onClick={() => window.print()}>Print draft</Button>
    </div>
  );
}

// `item` is a row of the work queue, or null for a new case.
export function CaseDrawer({
  item,
  role,
  initialTab,
  offerings,
  onClose,
  onSaved,
}) {
  const dialog = useRef(null);
  const [tab, show] = useState(initialTab);
  const [edits, setEdits] = useState(null);
  const [records, setRecords] = useState(null);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState(null);
  const { data, error, reload } = useRequest(
    async (signal) =>
      item
        ? loadCase(item, signal)
        : { records: {}, draft: createBlankCase(offerings) },
    item?.id ?? "new",
  );

  // Closing before removal returns focus to the button that opened the drawer.
  useLayoutEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  const draft = edits ?? data?.draft;
  const preview = draft && previewCase(draft);
  const docOnly = role === "document_reviewer";
  const canBill = role === "business_admin";
  const named = Boolean(draft?.name.trim());

  const change = (values) => setEdits({ ...draft, ...values });
  const changeService = (service) =>
    change({
      service,
      feeCents: getFeeCents(offerings, service),
      documents: {},
      confirmed: false,
    });

  async function save() {
    setSaving(true);
    setProblem(null);
    try {
      onSaved(await saveCase(records ?? data.records, draft, setRecords));
    } catch (failure) {
      setProblem(failure);
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      onCancel={(event) => {
        if (saving) event.preventDefault();
        else onClose();
      }}
    >
      <div className="drawerTop">
        <small>
          {item ? item.reference : "New intake"} · {staffRoleLabels[role]}
        </small>
        <Button aria-label="Close" disabled={saving} onClick={onClose}>
          <X />
        </Button>
      </div>
      <h2>{(draft ?? item)?.name || "Start a case"}</h2>
      <div className="tabs">
        {tabs.map((label, i) => (
          <Button
            key={label}
            className={tab === i ? "selected" : ""}
            disabled={
              !draft ||
              (docOnly && i !== 2) ||
              (i === 3 && !canBill) ||
              (i > 0 && (!named || !draft.verified))
            }
            onClick={() => show(i)}
          >
            {label}
          </Button>
        ))}
      </div>
      <div className="fields" key={tab} inert={saving}>
        {!draft &&
          (error ? (
            <div className="hint" role="alert">
              {errorMessages[error.code]}{" "}
              <Button className="retry" onClick={reload}>
                Try again
              </Button>
            </div>
          ) : (
            <p aria-live="polite">Loading case…</p>
          ))}
        {draft && tab === 0 && (
          <Profile
            draft={draft}
            offerings={offerings}
            change={change}
            changeService={changeService}
            isNew={!item}
          />
        )}
        {draft && tab === 1 && (
          <Questions
            draft={draft}
            questions={preview.questions}
            change={change}
          />
        )}
        {draft && tab === 2 && (
          <Documents
            draft={draft}
            documents={preview.documents}
            change={change}
            canReview={role !== "reception"}
          />
        )}
        {draft && tab === 3 && <Invoice draft={draft} />}
      </div>
      {problem && (
        <div className="hint" role="alert">
          {errorMessages[problem.code] ?? errorMessages.server_error}{" "}
          {Object.values(problem.fields ?? {}).join(" ")}
        </div>
      )}
      <div className="actions">
        {preview && <StatusPill status={preview.status} />}
        {tab < 2 && (
          <Button
            disabled={!draft?.verified || !named}
            onClick={() => show(tab + 1)}
          >
            Next <ChevronRight />
          </Button>
        )}
        <Button className="primary" disabled={!named || saving} onClick={save}>
          {saving ? "Saving…" : "Save case"}
        </Button>
      </div>
    </dialog>
  );
}
