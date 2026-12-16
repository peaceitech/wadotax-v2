"use client";
import { useState, useRef, useEffect } from "react";
import { Button } from "@base-ui/react/button";
import {
  PanelsTopLeft,
  ClipboardList,
  Files,
  ReceiptText,
  Search,
  Plus,
  ChevronRight,
  X,
  CircleCheck,
  Inbox,
  FolderClock,
  ArrowUpRight,
  Monitor,
  Phone,
  Mail,
  MessageCircle,
  UserRound,
  FileCheck2,
  RotateCcw,
  Menu,
} from "lucide-react";
import {
  blank,
  seed,
  status,
  questions,
  services,
  checklist,
  modes,
  roles,
} from "./demo.mjs";
import "./workspace.css";
const channels = {
  WhatsApp: MessageCircle,
  Phone,
  Email: Mail,
  Website: Monitor,
  "Walk-in": UserRound,
};
const sections = ["Work queue", "Intake", "Documents", "Invoices"];
const icons = [PanelsTopLeft, ClipboardList, Files, ReceiptText];
const cards = [
  ["All cases", Inbox],
  ["Intake", ClipboardList],
  ["Missing files", FolderClock],
  ["Ready", CircleCheck],
];
const tabs = ["Profile", "Questions", "Documents", "Invoice"];
function Pill({ c }) {
  return <span className={"pill " + status(c).split(" ")[0]}>{status(c)}</span>;
}
function field(c, set, k, label, options, disabled = false) {
  const props = {
    value: c[k] ?? "",
    disabled,
    onChange: (e) => set({ ...c, [k]: e.target.value }),
  };
  return (
    <label key={k}>
      {label}
      {options ? (
        <select {...props}>
          <option value="" disabled>
            Select…
          </option>
          {options.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      ) : (
        <input {...props} maxLength={75} autoComplete="off" />
      )}
    </label>
  );
}
function tick(c, set, key, text, disabled = false) {
  return (
    <label className="tick">
      <input
        disabled={disabled}
        type="checkbox"
        checked={!!c[key]}
        onChange={(e) => set({ ...c, [key]: e.target.checked })}
      />
      {text}
    </label>
  );
}
export default function Workspace() {
  const [list, update] = useState(seed),
    [role, setRole] = useState(0),
    [area, go] = useState(0),
    [filter, pick] = useState("All cases"),
    [term, search] = useState(""),
    [route, via] = useState("All routes"),
    [c, set] = useState(null),
    [tab, show] = useState(0),
    [menu, toggle] = useState(false),
    [notice, say] = useState("");
  const dialog = useRef(null);
  useEffect(() => {
    if (c && !dialog.current.open) dialog.current.showModal();
    if (!c) dialog.current.close();
  }, [!!c]);
  const docOnly = role === 3,
    canReview = role !== 1,
    canBill = role === 0;
  function nav(i) {
    go(i);
    pick("All cases");
    search("");
    via("All routes");
    toggle(false);
    say("");
  }
  function open(x) {
    set(x);
    show(docOnly || area === 2 ? 2 : area === 3 ? 3 : 0);
    say("");
  }
  const rows = list.filter((x) =>
    area === 1
      ? ["Intake", "Follow-up"].includes(status(x))
      : area === 2
        ? x.verified && status(x) !== "Ready"
        : true,
  );
  const visible = rows.filter(
    (x) =>
      (filter === "All cases" || filter === status(x)) &&
      (route === "All routes" || x.mode === route) &&
      [x.name, "WT-" + x.id, x.service, x.channel, status(x)]
        .join(" ")
        .toLowerCase()
        .includes(term.toLowerCase()),
  );
  function save() {
    const row = {
      ...c,
      name: c.name.trim(),
      id: c.id || Math.max(...list.map((x) => x.id)) + 1,
    };
    update(c.id ? list.map((x) => (x.id === c.id ? row : x)) : [row, ...list]);
    nav(docOnly ? 2 : 0);
    say(row.name + " saved · " + status(row));
    set(null);
  }
  const f = (...args) => field(c, set, ...args);
  return (
    <div className="shell">
      <aside className={menu ? "expanded" : ""}>
        <div className="brand">
          Wado<span>Tax</span>
          <button
            className="mobile"
            onClick={() => toggle(false)}
            aria-label="Close menu"
          >
            <X />
          </button>
        </div>
        <small>Workspace</small>
        {sections.map((s, i) => {
          let Icon = icons[i];
          return (
            <Button
              key={s}
              disabled={(docOnly && i !== 2) || (i === 3 && !canBill)}
              className={area === i ? "active" : ""}
              onClick={() => nav(i)}
            >
              <Icon />
              {s}
            </Button>
          );
        })}
        <div className="bottom">
          <small>Preview role</small>
          <select
            aria-label="Preview role"
            value={role}
            onChange={(e) => {
              setRole(+e.target.value);
              nav(+e.target.value === 3 ? 2 : 0);
            }}
          >
            {roles.map((r, i) => (
              <option key={r} value={i}>
                {r}
              </option>
            ))}
          </select>
          <Button
            onClick={() => {
              if (confirm("Reset all demo changes?")) {
                update(seed());
                nav(docOnly ? 2 : 0);
              }
            }}
          >
            <RotateCcw />
            Reset demo
          </Button>
        </div>
      </aside>
      <main>
        <header>
          <button
            className="mobile"
            aria-label="Menu"
            onClick={() => toggle(true)}
          >
            <Menu />
          </button>
          <span>Staff workspace</span>
          <ChevronRight />
          {sections[area]}
          <b>Demo · Fictional data only</b>
        </header>
        <article>
          <div className="heading">
            <div>
              <h1>{sections[area]}</h1>
              <p>
                {
                  [
                    "Manage requests across all three service routes.",
                    "Complete missing answers and follow up.",
                    "Verified cases with outstanding document work.",
                    "Preview sample fees and print draft invoices.",
                  ][area]
                }
              </p>
            </div>
            {!docOnly && (
              <Button
                className="primary"
                onClick={() => {
                  open(blank());
                  show(0);
                }}
              >
                <Plus />
                New intake
              </Button>
            )}
          </div>
          {notice && <div role="status">{notice}</div>}
          {area === 0 && (
            <div className="cards">
              {cards.map(([s, I]) => (
                <Button
                  className={filter === s ? "chosen" : ""}
                  key={s}
                  onClick={() => pick(s)}
                >
                  <I />
                  {s}
                  <strong>
                    {s === "All cases"
                      ? list.length
                      : list.filter((x) => status(x) === s).length}
                  </strong>
                  <ArrowUpRight />
                </Button>
              ))}
            </div>
          )}
          <section>
            <div className="tools">
              <h2>
                Cases <em>{visible.length}</em>
              </h2>
              <label>
                <Search />
                <input
                  type="search"
                  placeholder="Search name, ID or service"
                  aria-label="Search cases"
                  value={term}
                  onChange={(e) => search(e.target.value)}
                />
              </label>
              <select
                aria-label="Filter route"
                value={route}
                onChange={(e) => via(e.target.value)}
              >
                {["All routes", ...modes].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </div>
            <div className="row labels">
              <span>Customer</span>
              <span>Service</span>
              <span>Route</span>
              <span>Contact</span>
              <span>{area === 3 ? "Sample fee" : "Status"}</span>
            </div>
            {visible.map((x) => {
              const Icon = channels[x.channel];
              return (
                <Button
                  className="row entry"
                  key={x.id}
                  onClick={() => open(x)}
                >
                  <div className="person">
                    <i>
                      {x.name
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((n) => n[0])
                        .join("")}
                    </i>
                    <div>
                      {x.name}
                      <p>WT-{x.id}</p>
                    </div>
                  </div>
                  <span>
                    {x.service}
                    <p>{x.year}</p>
                  </span>
                  <span>{x.mode}</span>
                  <span className="contact">
                    <Icon />
                    {x.channel}
                  </span>
                  {area === 3 ? <span>${x.fee} CAD</span> : <Pill c={x} />}
                  <ChevronRight />
                </Button>
              );
            })}
            {!visible.length && (
              <Button className="empty" onClick={() => nav(area)}>
                No matching cases · Clear filters
              </Button>
            )}
          </section>
          <p className="foot">
            Sample records and fees only. Changes clear on refresh. No files or
            messages are sent.
          </p>
        </article>
      </main>
      <dialog ref={dialog} onCancel={() => set(null)}>
        {c && (
          <>
            <div className="drawerTop">
              <small>
                {c.id ? "WT-" + c.id : "New intake"} · {roles[role]}
              </small>
              <Button aria-label="Close" onClick={() => set(null)}>
                <X />
              </Button>
            </div>
            <h2>{c.name || "Start a case"}</h2>
            <div className="tabs">
              {tabs.map((t, i) => (
                <Button
                  key={t}
                  className={tab === i ? "selected" : ""}
                  disabled={
                    (docOnly && i !== 2) ||
                    (i === 3 && !canBill) ||
                    (i > 0 && (!c.name.trim() || !c.verified))
                  }
                  onClick={() => show(i)}
                >
                  {t}
                </Button>
              ))}
            </div>
            <div className="fields" key={tab}>
              {tab === 0 && (
                <>
                  <div className="hint">
                    Use fictional data only. Verify identity before proceeding.
                    Never enter a SIN here.
                  </div>
                  {f("name", "Customer name")}
                  {f("mode", "Service route", modes)}
                  {f("channel", "Contact channel", Object.keys(channels))}
                  {f("lang", "Preferred language", [
                    "English",
                    "French",
                    "Oromo",
                    "Amharic",
                    "Tigrigna",
                  ])}
                  <label>
                    Service
                    <select
                      disabled={!!c.id}
                      value={c.service}
                      onChange={(e) =>
                        set({
                          ...c,
                          service: e.target.value,
                          fee: services[e.target.value][0],
                          docs: {},
                          confirmed: false,
                        })
                      }
                    >
                      {Object.keys(services).map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </label>
                  {f("year", "Service year", ["2026", "2025", "2024"], !!c.id)}
                  {tick(
                    c,
                    set,
                    "verified",
                    "Identity verified for this fictional case",
                  )}
                </>
              )}
              {tab === 1 && (
                <>
                  {c.service === "Personal T1" && (
                    <>
                      {tick(
                        c,
                        set,
                        "returning",
                        "Previous WadoTax T1 available",
                      )}
                      {c.returning &&
                        tick(c, set, "temporary", "Previous SIN begins with 9")}
                    </>
                  )}
                  {questions(c).map((q) => f(...q))}
                  {f("cra", "CRA authorization", [
                    "Unchecked",
                    "Verified",
                    "Pending",
                    "Not needed",
                  ])}
                  {tick(
                    c,
                    set,
                    "hold",
                    "Staff review required for changed or uncertain facts",
                  )}
                  {tick(
                    c,
                    set,
                    "confirmed",
                    "Customer confirmed the answers after review",
                  )}
                  <p>
                    Record sensitive corrections separately through the approved
                    staff process.
                  </p>
                </>
              )}
              {tab === 2 && (
                <>
                  <div className="hint">
                    Simulated checklist. Received files await staff review.
                    Ready means ready for preparation only.
                  </div>
                  {checklist(c).map((d) => (
                    <label key={d}>
                      {d}
                      <select
                        disabled={
                          !canReview &&
                          ["Accepted", "Not needed"].includes(c.docs[d])
                        }
                        value={c.docs[d] || "Missing"}
                        onChange={(e) =>
                          set({
                            ...c,
                            docs: { ...c.docs, [d]: e.target.value },
                          })
                        }
                      >
                        {["Missing", "Received", "Accepted", "Not needed"].map(
                          (v, i) => (
                            <option key={v} disabled={i > 1 && !canReview}>
                              {v}
                            </option>
                          ),
                        )}
                      </select>
                    </label>
                  ))}
                </>
              )}
              {tab === 3 && (
                <div className="invoice">
                  <small>Sample invoice · Draft only</small>
                  <h2>Wado Tax Service Inc.</h2>
                  <p>2017 Danforth Ave, Suite 300, Toronto</p>
                  <hr />
                  {c.name} · {c.year}
                  <h3>{c.service}</h3>
                  <h2>CAD ${c.fee}.00</h2>
                  <p>Illustrative fee before tax. No payment due.</p>
                  <Button onClick={() => window.print()}>Print draft</Button>
                </div>
              )}
            </div>
            <div className="actions">
              <Pill c={c} />
              {tab < 2 && (
                <Button
                  disabled={!c.verified || !c.name.trim()}
                  onClick={() => show(tab + 1)}
                >
                  Next <ChevronRight />
                </Button>
              )}
              <Button
                className="primary"
                disabled={!c.name.trim()}
                onClick={save}
              >
                Save case
              </Button>
            </div>
          </>
        )}
      </dialog>
    </div>
  );
}
