import { describePeriod } from "@/features/engagements/period";
import { serviceLabels, signatureFormLabels } from "@/lib/labels";
import styles from "./signatures.module.css";

const Rows = ({ items }) => (
  <dl>
    {items.filter(Boolean).map(([name, value]) => (
      <div key={name}>
        <dt>{name}</dt>
        <dd>{value}</dd>
      </div>
    ))}
  </dl>
);

/*
 * A fictional authorization, for staff to look at and for the signer to read.
 * It is not the official form, holds no amounts and never asks for a number
 * that identifies someone.
 *
 * `item`: { form, revision, signerName, subjectName, service, taxYear,
 *           periodStart, periodEnd }
 */
export function SampleForm({ item }) {
  const { form, revision, signerName, subjectName, service } = item;
  const company = form === "t183corp";
  return (
    <article aria-label="Sample document" className={styles.sheet}>
      <header>
        <h2>Authorization to file electronically</h2>
        <span>{signatureFormLabels[form]} · Sample</span>
      </header>
      <p className={styles.sample}>
        Fictional example. This is not the official form.
      </p>
      <h3>1. {company ? "Company" : "Taxpayer"}</h3>
      <Rows
        items={[
          ["Name", subjectName],
          company && ["Signing as", "Director"],
          ["Identification number", "Not shown in this demo"],
        ]}
      />
      <h3>2. Return</h3>
      <Rows
        items={[
          ["Return", serviceLabels[service]],
          describePeriod(item),
          ["Approved revision", revision],
          ["Amounts", "As in the approved return"],
        ]}
      />
      <h3>3. Declaration</h3>
      <p>
        I have read the return named above. To my knowledge it is correct and
        complete. I allow WadoTax Services to file this revision electronically{" "}
        {company ? "for the company" : "for me"}. A changed return needs a new
        authorization.
      </p>
      <div className={styles.line}>
        <span>Signature of {signerName ?? "the signer"}</span>
        <span>Date</span>
      </div>
    </article>
  );
}

// A copy that was released to a customer. Only its name is real.
export const SampleCopy = ({ item }) => (
  <article aria-label="Sample document" className={styles.sheet}>
    <header>
      <h2>{item.label}</h2>
      <span>Customer copy</span>
    </header>
    <p className={styles.sample}>Fictional document. No file exists.</p>
    <Rows
      items={[
        ["For", item.subjectName],
        ["Service", serviceLabels[item.service]],
        describePeriod(item),
        item.detail && ["Version", item.detail],
      ]}
    />
    <div aria-hidden="true" className={styles.lines}>
      {[92, 74, 86, 60].map((width) => (
        <i key={width} style={{ width: `${width}%` }} />
      ))}
    </div>
  </article>
);
