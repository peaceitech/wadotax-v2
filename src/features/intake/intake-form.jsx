"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  CloudAlert,
  CloudCheck,
  CloudUpload,
  FolderOpen,
  Info,
  Save,
} from "lucide-react";
import { ErrorNotice } from "@/components/shared/error-notice";
import { Notice } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { describePeriod } from "@/features/engagements/period";
import { useSave } from "@/hooks/use-save";
import { describeAnswer } from "@/lib/labels";
import { createAnswersSchema } from "@/lib/schemas";
import { usesPeriod } from "@/lib/workflow/engagements";
import {
  getActiveAnswers,
  getReviewQuestions,
  getUnanswered,
  getVisibleQuestions,
} from "@/lib/workflow/intake";
import { Answers } from "./answers";
import {
  buildChecklist,
  Checklist,
  ChecklistCard,
  countMissing,
  ReviewNote,
} from "./checklist";
import { Progress } from "./progress";
import { Question } from "./questions";
import { useDraft } from "./use-draft";
import styles from "./intake.module.css";

const copy = {
  staff: {
    details:
      "Confirm the details for this case. Changes go to staff for review.",
    tip: "Staff tip",
    agree:
      "I reviewed the answers with the customer and marked anything uncertain.",
    documents: "Missing files can come later. Record files on the case page.",
  },
  customer: {
    details: "Confirm your details. Our team checks every change.",
    tip: "Good to know",
    agree: "I have checked my answers and marked anything I am unsure about.",
    documents: "Missing files can come later. Our team will follow up.",
  },
};
const intros = {
  situation: "Choose the answers that apply to this period.",
  activity: "Choose the answers that apply to this period.",
  documents: "This list comes from the answers.",
  review: "Check the answers and mark anything that needs help.",
};
const MISSING = "Choose an answer, or select “I’m not sure”.";

/*
 * Answers one intake, step by step. Staff, guests and portal customers use
 * this same form; `audience` only changes a few words.
 *   record        the result of intake.get
 *   requirements  the checklist that the server has
 *   services      { saveDraft, submit }
 *   children      ({ progress, exit }) => the page around the form. `exit` is
 *                 the Save & exit button
 *   onExit        after the answers are saved
 *   onSubmitted   with the submitted record
 *   onReload      loads the latest version after someone else changed it
 */
export function IntakeForm({
  record,
  requirements,
  audience = "staff",
  services,
  aside,
  onExit,
  onLeave,
  onReload,
  onSubmitted,
  children,
}) {
  const { steps, questions, subject, baseline, engagementId } = record;
  const words = copy[audience];
  const { draft, answers, step, status, error } = useDraft(
    record,
    services.saveDraft,
    onLeave,
  );
  const submission = useSave();
  const [checked, setChecked] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const heading = useRef(null);
  const moved = useRef(false);

  const visible = getVisibleQuestions(questions, answers);
  const unanswered = getUnanswered(questions, answers);
  const reviews = getReviewQuestions(questions, answers);
  const checklist = buildChecklist(record, answers, requirements);
  const missingFiles = countMissing(checklist);
  const invalid = getProblems(questions, answers);
  const problems = {
    ...(checked &&
      Object.fromEntries(
        unanswered
          .filter((question) => question.step === step)
          .map(({ key }) => [key, MISSING]),
      )),
    ...invalid,
  };

  const index = steps.findIndex(({ key }) => key === step);
  const questionSteps = steps.slice(0, 3).map(({ key }) => key);
  const isDone = (key) =>
    questionSteps.includes(key)
      ? !unanswered.some((question) => question.step === key)
      : key === "documents" && !unanswered.length && !missingFiles;
  const items = steps.map((item) => ({ ...item, done: isDone(item.key) }));
  // The first step that still needs an answer.
  const unfinished = steps.find(({ key }) =>
    unanswered.some((question) => question.step === key),
  );

  // A new step starts at its top, with its title announced.
  useEffect(() => {
    if (!moved.current) return;
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [step]);

  function answer(question, value) {
    const next = { ...answers, [question.key]: value };
    if (!value.length) delete next[question.key];
    const active = getActiveAnswers(questions, next);
    setAgreed(false);
    draft.change(
      { answers: active },
      { wait: Object.keys(getProblems(questions, active)).length > 0 },
    );
  }
  function go(key) {
    moved.current = true;
    setChecked(false);
    setAgreed(false);
    if (key === step) return;
    const wait = Object.keys(invalid).length > 0;
    draft.change({ step: key }, { wait });
    if (!wait) draft.flush();
  }
  // Moves to the first answer that needs attention.
  function showProblem(key) {
    const field = document.getElementById(`question-${key}`);
    field?.querySelector("input")?.focus({ preventScroll: true });
    field?.scrollIntoView({ block: "center" });
  }
  const firstProblem = () =>
    visible.find(
      ({ key, step: place }) =>
        place === step &&
        (invalid[key] || unanswered.some((item) => item.key === key)),
    );

  function next() {
    const problem = firstProblem();
    if (problem) {
      setChecked(true);
      showProblem(problem.key);
      return;
    }
    go(steps[index + 1].key);
  }
  async function exit() {
    const [wrong] = Object.keys(invalid);
    if (wrong) return showProblem(wrong);
    setLeaving(true);
    const saved = await draft.flush();
    setLeaving(false);
    if (saved) onExit();
  }
  async function submit() {
    const saved = await submission.save(async (options) => {
      if (!(await draft.flush())) return null;
      return services.submit(
        {
          engagementId,
          version: draft.getVersion(),
          definitionVersion: record.definitionVersion,
          step: "review",
          answers: draft.getState().answers,
          confirmed: true,
        },
        options,
      );
    });
    if (saved) onSubmitted(saved);
  }

  const asking = questionSteps.includes(step);
  const { label } = steps[index];
  const lead = step === "activity" && visible.find(isIncome);
  const suggestionFor = (question) =>
    baseline?.answers[question.key] &&
    `${baseline.taxYear} return: ${describeAnswer(question, baseline.answers[question.key])}`;

  return children({
    progress: (variant) => (
      <Progress variant={variant} items={items} current={step} onSelect={go} />
    ),
    exit: (
      <Button variant="outline" loading={leaving} onClick={exit}>
        <Save data-icon="inline-start" />
        Save & exit
      </Button>
    ),
    form: (
      <div className={styles.layout} data-wide={!asking}>
        <section className={styles.main} aria-labelledby="intake-step">
          <div className={styles.inner}>
            <div className={styles.meta}>
              <strong>
                Step {index + 1} of {steps.length}
              </strong>
              <SaveStatus status={status} />
            </div>
            <h2 id="intake-step" ref={heading} tabIndex={-1}>
              {step === "review" ? "Review intake" : label}
            </h2>
            <p className={styles.intro}>
              {lead
                ? `${lead.label} ${lead.hint}`
                : step === "details"
                  ? words.details
                  : intros[step]}
            </p>
            {asking && (
              <button
                type="button"
                className={styles.jump}
                onClick={() => go("documents")}
              >
                <FolderOpen aria-hidden="true" />
                Documents · {checklist.length}
                <ChevronRight aria-hidden="true" />
              </button>
            )}
            {(status === "failed" || status === "refused") && (
              <ErrorNotice
                className="mt-4"
                error={error}
                onRetry={
                  status === "failed"
                    ? draft.flush
                    : error.code === "stale_record" || error.code === "conflict"
                      ? onReload
                      : undefined
                }
              />
            )}
            {step === "details" && aside}
            {step === "situation" && usesPeriod(subject.service) && (
              <dl className={styles.facts}>
                {[
                  describePeriod(subject),
                  subject.organizationName && [
                    "Company",
                    subject.organizationName,
                  ],
                ]
                  .filter(Boolean)
                  .map(([name, text]) => (
                    <div key={name}>
                      <dt>{name}</dt>
                      <dd>{text}</dd>
                    </div>
                  ))}
              </dl>
            )}
            {asking &&
              visible
                .filter((question) => question.step === step)
                .map((question) => (
                  <Question
                    key={question.key}
                    question={question}
                    lead={question === lead}
                    value={answers[question.key]}
                    onChange={(value) => answer(question, value)}
                    error={problems[question.key]}
                    suggestion={suggestionFor(question)}
                  />
                ))}
            {step === "documents" && (
              <div className="mt-5 space-y-4">
                <Checklist items={checklist} full />
                <p className={styles.quiet}>
                  {missingFiles > 0 && `${missingFiles} still missing. `}
                  {words.documents}
                </p>
                <ReviewNote questions={reviews} />
              </div>
            )}
            {step === "review" && (
              <>
                <Answers
                  steps={steps}
                  questions={visible}
                  answers={answers}
                  checklist={checklist}
                  onEdit={go}
                />
                <ReviewNote questions={reviews} />
                {unfinished ? (
                  <Notice icon={Info} tone="blocked" className="mt-5">
                    Answer the open questions before submitting.
                  </Notice>
                ) : (
                  <Label className={styles.agree}>
                    <Checkbox checked={agreed} onCheckedChange={setAgreed} />
                    {words.agree}
                  </Label>
                )}
                {agreed && submission.error && (
                  <ErrorNotice className="mt-4" error={submission.error} />
                )}
              </>
            )}
          </div>
          <div className={styles.actions}>
            <Button
              variant="ghost"
              disabled={!index}
              onClick={() => go(steps[index - 1].key)}
            >
              <ArrowLeft data-icon="inline-start" />
              Back
            </Button>
            {step !== "review" ? (
              <Button onClick={next}>
                {{
                  activity: "Continue to documents",
                  documents: "Review intake",
                }[step] ?? "Continue"}
                <ArrowRight data-icon="inline-end" />
              </Button>
            ) : unfinished ? (
              <Button onClick={() => go(unfinished.key)}>
                Finish {unfinished.label.toLowerCase()}
                <ArrowRight data-icon="inline-end" />
              </Button>
            ) : (
              <Button
                disabled={!agreed}
                loading={submission.saving}
                onClick={submit}
              >
                Submit for review
                <ArrowRight data-icon="inline-end" />
              </Button>
            )}
          </div>
        </section>
        {asking && (
          <div className={styles.side}>
            <ChecklistCard items={checklist} onOpen={() => go("documents")} />
            <ReviewNote questions={reviews} />
            {lead && (
              <section className={styles.tip}>
                <Info aria-hidden="true" />
                <div>
                  <h3>{words.tip}</h3>
                  <p>
                    Employment and self-employment income go on the same T1.
                    Select both if they apply.
                  </p>
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    ),
  });
}

const isIncome = ({ key }) => key === "incomeSources";

// Answers that cannot be saved as they are, as { key: message }.
function getProblems(questions, answers) {
  const result = createAnswersSchema(questions).safeParse(answers);
  return Object.fromEntries(
    (result.error?.issues ?? []).map(({ path, message }) => [path[0], message]),
  );
}

const statuses = {
  saved: [CloudCheck, "Draft saved"],
  pending: [CloudUpload, "Not saved yet"],
  saving: [CloudUpload, "Saving…"],
  failed: [CloudAlert, "Not saved"],
  refused: [CloudAlert, "Not saved"],
};
function SaveStatus({ status }) {
  const [Icon, text] = statuses[status];
  return (
    <span data-status={status} className={styles.status}>
      <Icon aria-hidden="true" />
      {text}
    </span>
  );
}
