import { Plus } from "./components/Plus";
import { Welcome, Progress, logout } from "./components/Welcome";
import { cloud, hosted, pages, browserRequest, clearDemo } from "./pages";
import { Answers } from "./components/Answers";
import { Comparison, CompareLink } from "./components/Comparison";
import { todayParts, project } from "./tracker";
import { Tracker, TrackLink, useBook } from "./components/Tracker";
import { HouseholdGuide } from "./components/HouseholdGuide";
import type { Scenario } from "./components/SaveScenario";
import { label as fieldLabel } from "./history";
import { History } from "./components/History";
import { IncomePeriod, PeriodPicker } from "./components/IncomePeriod";
import { defaultPeriod, periodLabel, months as monthNames } from "./domain";
import { Pilot } from "./components/Pilot";
import { JobSwitch } from "./components/JobSwitch";
import { Payday } from "./components/Payday";
import { defaultPaydays } from "./payday";
import { Resilience } from "./components/Resilience";
import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowRight,
  ShieldCheck,
  LayoutDashboard,
  CalendarDays,
  ChartNoAxesCombined,
  HeartHandshake,
  BookOpen,
  ChevronDown,
  Download,
  Check,
  SlidersHorizontal,
  Info,
  RefreshCw,
  FileText,
  CheckCheck,
  ExternalLink,
  Pencil,
} from "lucide-react";
import {
  analyse,
  checklistLabels,
  profileSchema,
  type Profile,
} from "./domain";
import "./fonts.css";
import "./style.css";
import { ExportPlan } from "./components/ExportPlan";
import { Adjustment } from "./components/Adjustment";
import "./dashboard.css";
import { Overview } from "./components/Overview";
import { Editor } from "./components/Editor";
import { SavingsCalendar } from "./components/Calendar";
import { Support } from "./components/Support";
import "./calendar.css";
import { rupees } from "./format";

type Page =
  | "compare"
  | "track"
  | "payday"
  | "calendar"
  | "overview"
  | "planner"
  | "family"
  | "insights";
const nav = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "planner", label: "Premium planner", icon: ChartNoAxesCombined },
  { id: "calendar", label: "Savings calendar", icon: CalendarDays },
  { id: "family", label: "Family checklist", icon: HeartHandshake },
  { id: "insights", label: "About Saath", icon: BookOpen },
] as const;
function currentPage(): Page {
  const hash = window.location.hash.slice(1);
  return hash === "compare" ||
    hash === "track" ||
    hash === "payday" ||
    nav.some((item) => item.id === hash)
    ? (hash as Page)
    : "overview";
}
async function request(path: string, options?: RequestInit) {
  if (pages) return browserRequest(path, options);
  const r = await fetch(path, {
    signal: AbortSignal.timeout(12000),
    redirect: "error",
    ...options,
    headers: {
      "Content-Type": "application/json",
      "X-Saath-Request": "1",
      ...options?.headers,
    },
  }).catch(() => {
    throw new Error(
      options?.method === "PUT"
        ? "We couldn’t confirm this save. Check your connection and retry."
        : "We couldn’t load your household. Check your connection and try again.",
    );
  });
  const data = await r.json();
  if (!r.ok) throw new Error(data.error || "Unable to connect. Try again.");
  return data;
}

function App() {
  const [draft, start] = useState<Scenario>();
  const [routeName, setRouteName] = useState(
    location.hash || (cloud && location.search === "?study=1" ? "#pilot" : ""),
  );
  useEffect(() => {
    const route = () => {
      if (location.hash !== "#guide") start(undefined);
      setRouteName(location.hash);
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", route);
    return () => window.removeEventListener("hashchange", route);
  }, []);
  const [auth, authenticate] = useState("loading");
  useEffect(() => {
    if (cloud)
      request("/api/session")
        .then((s) => authenticate(s.signedIn ? "yes" : "no"))
        .catch(() => authenticate("error"));
  }, []);
  if (
    (!routeName && !cloud && !pages) ||
    routeName === "#switch" ||
    routeName === "#guide"
  )
    return <JobSwitch initial={draft} />;
  if (cloud && auth === "loading")
    return <div className="loading">Checking sign-in…</div>;
  if (cloud && auth === "error")
    return (
      <div className="loading">
        Could not check sign-in.{" "}
        <button onClick={() => location.reload()}>Retry</button>
      </div>
    );
  if (
    (cloud && auth === "no") ||
    (pages && new URLSearchParams(location.search).get("demo") !== "1")
  )
    return <Welcome />;
  if (routeName === "#pilot") return <Pilot />;
  return (
    <HouseholdApp
      start={(s) => {
        start(s);
        location.hash = "guide";
      }}
    />
  );
}

function HouseholdApp({ start }: { start: (s: Scenario) => void }) {
  const [setup, onboard] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null),
    [revision, setRevision] = useState(0),
    [page, setPage] = useState<Page>(currentPage);
  const { book } = useBook(
    request,
    todayParts().year,
    revision,
    !!profile && (page === "overview" || page === "calendar"),
  );
  const [paydays, setPaydays] = useState(defaultPaydays);
  const [month, selectMonth] = useState(0);
  const [gapOnly, setGapOnly] = useState(false);
  const [period, setPeriod] = useState(defaultPeriod);
  const [previewDip, setPreviewDip] = useState(40);
  const [exporting, setExporting] = useState(false);
  const [prepared, setPrepared] = useState(false);
  const [shock, updateShock] = useState(0),
    [edit, setEdit] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [toast, setToast] = useState("");
  const setShock = (n: number) => {
    updateShock(n);
    setPrepared(false);
    setGapOnly(false);
  };
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    const handle = () => {
      setPage(currentPage());
    };
    window.addEventListener("hashchange", handle);
    return () => window.removeEventListener("hashchange", handle);
  }, []);
  const load = () => {
    setError("");
    request("/api/household")
      .then((d) => {
        if (cloud && !d.profile) {
          onboard(true);
          return;
        }
        setProfile(profileSchema.parse(d.profile));
        setRevision(d.revision);
        setPrepared(false);
      })
      .catch((e) => setError(e.message));
  };
  useEffect(() => {
    load();
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);
  const notify = (message: string) => {
    setToast(message);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(""), 3500);
  };
  const pending = useRef<{ payload: string; id: string } | null>(null);
  const save = async (p: Profile) => {
    setBusy(true);
    setError("");
    try {
      const payload = JSON.stringify([p, revision]);
      if (pending.current?.payload !== payload)
        pending.current = { payload, id: crypto.randomUUID() };
      const d = await request("/api/household", {
        method: "PUT",
        body: JSON.stringify({
          profile: p,
          revision,
          requestId: pending.current.id,
        }),
      });
      setProfile(d.profile);
      setRevision(d.revision);
      setPrepared(false);
      setGapOnly(false);
      notify(
        d.alerts?.length
          ? "Watched changes · " + d.alerts.map(fieldLabel).join(", ")
          : "Your plan has been saved",
      );
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  const go = (p: Page) => {
    setPage(p);
    window.location.hash = p;

    window.scrollTo({ top: 0, behavior: "instant" });
  };
  if (!profile && setup)
    return (
      <>
        <Welcome begin={() => setEdit(true)} />
        {edit && (
          <Editor
            profile={{
              name: "",
              city: "",
              income: Array(12).fill(0),
              expenses: 0,
              premium: 0,
              reserve: 0,
              cover: 0,
              debt: 0,
              savings: 0,
              supportYears: 1,
              example: false,
              checklist: Array(5).fill(false),
            }}
            busy={busy}
            error={error}
            onClose={() => setEdit(false)}
            onSave={async (p) => {
              if (await save(p)) {
                setEdit(false);
                go("overview");
              }
            }}
          />
        )}
      </>
    );
  if (!profile)
    return (
      <div className="loading">
        <div className="brand">
          <Brand />
          Saath
        </div>
        <p>{error || "Getting your family plan ready…"}</p>
        {error && <button onClick={load}>Try again</button>}
      </div>
    );
  const activeShock = page === "planner" || page === "calendar" ? shock : 0;
  const option = analyse(profile, activeShock, true, period);
  const adjusted = prepared && option.extra > 0;
  const result = adjusted
    ? option
    : analyse(profile, activeShock, false, period);
  const download = () => setExporting(true);
  const content = (
    <div className="app">
      <button
        className="skip-link"
        onClick={() => document.querySelector("main")?.focus()}
      >
        Skip to content
      </button>
      <header>
        <div className="container header-inner">
          <a
            className="brand"
            href="#overview"
            onClick={(e) => {
              e.preventDefault();
              go("overview");
            }}
            aria-label="Saath home"
          >
            <Brand />
            Saath
          </a>
          <nav aria-label="Main navigation">
            {nav.map((item) => (
              <button
                key={item.id}
                aria-current={
                  (page === "track"
                    ? "calendar"
                    : page === "payday" || page === "compare"
                      ? "planner"
                      : page) === item.id
                    ? "page"
                    : undefined
                }
                onClick={() => go(item.id)}
                aria-label={item.label}
              >
                {item.id === "calendar" ? "Calendar" : item.label}
              </button>
            ))}
          </nav>
          <div className="account">
            <span className="sample">
              {profile.example ? "Sample plan" : profile.city}
            </span>
            {page !== "payday" && page !== "track" && page !== "compare" && (
              <button
                className="button secondary export"
                disabled={busy}
                onClick={download}
                aria-label="Export plan"
              >
                <Download size={17} />
                <span>Export plan</span>
              </button>
            )}
            <button
              className="profile"
              onClick={() => setEdit(true)}
              aria-label="Edit household profile"
            >
              <span>{profile.name.slice(0, 1).toUpperCase()}</span>
              <ChevronDown size={16} />
            </button>
          </div>
        </div>
      </header>
      <main className="container" tabIndex={-1} key={page}>
        {cloud && (
          <div className="signed-bar">
            <b>Private plan · {profile.name}</b>
            <a href="#pilot">Participant study</a>
            <a href={logout} target="_top">
              Log out
            </a>
          </div>
        )}
        {cloud && page === "overview" && (
          <Progress
            steps={[
              true,
              !!book?.entries.length,
              profile.checklist.every(Boolean),
            ]}
          />
        )}
        {pages && (
          <p style={{ padding: "12px 0", fontSize: 14 }}>
            <a className="text-link" href={hosted}>
              Log in for a private plan
            </a>{" "}
            · Public demo · Use sample figures. Planner records stay in this
            tab.{" "}
            <button
              className="text-link"
              onClick={() => {
                if (confirm("Clear this tab’s household and tracker records?"))
                  clearDemo();
              }}
            >
              Clear demo data
            </button>
          </p>
        )}
        {error && (
          <div className="error" role="alert">
            {error}
            <button onClick={load}>
              <RefreshCw size={14} />
              Reload saved plan
            </button>
          </div>
        )}
        {page === "payday" && (
          <Payday
            profile={profile}
            settings={paydays}
            setSettings={setPaydays}
            back={() => go("planner")}
            edit={() => setEdit(true)}
          />
        )}
        {page === "compare" && (
          <Comparison
            key={"compare-" + revision}
            profile={profile}
            edit={() => setEdit(true)}
          />
        )}
        {page === "planner" && <CompareLink />}
        {page === "track" && (
          <Tracker
            key={"ledger-" + revision}
            request={request}
            profile={profile}
            revision={revision}
            edit={() => setEdit(true)}
          />
        )}
        {page !== "overview" &&
          page !== "payday" &&
          page !== "track" &&
          page !== "compare" && (
            <div className="page-heading">
              <div>
                <span className="eyebrow">
                  {page === "insights"
                    ? "IdeationX 3.0"
                    : (profile.example ? "Sample plan · " : "") +
                      profile.name +
                      " family · " +
                      profile.city}
                </span>
                <h1>{nav.find((n) => n.id === page)?.label}</h1>
              </div>
              {page !== "insights" && (
                <button
                  className="button secondary"
                  onClick={() => setEdit(true)}
                >
                  <Pencil size={16} />
                  Edit household
                </button>
              )}
            </div>
          )}
        {page === "overview" && (
          <Overview
            recorded={
              book?.entries.length ? project(book, profile, 0) : undefined
            }
            tracker={
              <>
                <Answers
                  profile={profile}
                  drop={previewDip}
                  set={setPreviewDip}
                  open={(i) => {
                    setShock(previewDip);
                    selectMonth(i);
                    go("calendar");
                  }}
                  edit={() => setEdit(true)}
                />
                <CompareLink />
                <TrackLink profile={profile} book={book} />
              </>
            }
            n={previewDip}
            setN={setPreviewDip}
            profile={profile}
            onEdit={() => setEdit(true)}
            onNavigate={(p) => {
              setShock(0);
              go(p);
            }}
            onMonth={(i) => {
              selectMonth(i);
              setShock(0);
              go("calendar");
            }}
            onStress={(n) => {
              setShock(n);
              go("planner");
            }}
          />
        )}
        {page === "calendar" && <TrackLink profile={profile} book={book} />}
        {page === "calendar" && (
          <SavingsCalendar
            plan={result}
            profile={profile}
            shock={shock}
            month={month}
            select={selectMonth}
            planner={() => go("planner")}
            baseline={() => setShock(0)}
            edit={() => setEdit(true)}
          />
        )}
        {page === "planner" && (
          <>
            <a
              className="job-launch"
              style={{ margin: "0 0 20px", justifyContent: "flex-start" }}
              href="#switch"
            >
              Changing jobs? Check your workplace life cover{" "}
              <ArrowRight size={16} />
            </a>
            <HouseholdGuide
              key={revision}
              profile={profile}
              start={start}
              edit={() => setEdit(true)}
            />
            <div className="planner-shortcuts">
              <a className="text-link" href="#guide">
                Guided check · 12 languages
              </a>
              <button className="text-link" onClick={() => go("payday")}>
                <CalendarDays size={17} /> Check payday against due date{" "}
                <ArrowRight size={16} />
              </button>
              <button
                className="text-link"
                onClick={() => {
                  const panel = document.getElementById("resilience");
                  panel?.scrollIntoView({ block: "start" });
                  panel
                    ?.querySelector("select")
                    ?.focus({ preventScroll: true });
                }}
              >
                Test income drops across the year <ArrowRight size={16} />
              </button>
            </div>
            <div className="planner-grid">
              <section className="card scenario">
                <div className="eyebrow">{periodLabel(period, true)}</div>
                <h2>Income scenario</h2>
                <p>
                  Choose when income falls. See how long your premium reserve
                  lasts.
                </p>
                <PeriodPicker />
                <div className="slider-value">
                  {shock}%<span> income reduction</span>
                </div>
                <label className="sr-only" htmlFor="shock">
                  Income reduction
                </label>
                <input
                  id="shock"
                  style={
                    {
                      "--amount": shock + "%",
                    } as React.CSSProperties
                  }
                  type="range"
                  min="0"
                  max="100"
                  step="1"
                  value={shock}
                  onChange={(e) => {
                    setShock(+e.target.value);
                    setPreviewDip(+e.target.value);
                  }}
                />
                <div className="slider-labels">
                  <span>No change</span>
                  <span>100% lower</span>
                </div>
                <div className="scenario-buttons">
                  {[0, 20, 40].map((n) => (
                    <button
                      key={n}
                      className={shock === n ? "selected" : ""}
                      onClick={() => {
                        setShock(n);
                        setPreviewDip(n);
                      }}
                      aria-pressed={shock === n}
                    >
                      {n === 0 ? "Baseline" : `${n}% dip`}
                    </button>
                  ))}
                </div>
                <div className="note">
                  <Info size={16} />
                  <span>Your saved income forecast stays unchanged.</span>
                </div>
              </section>
              <section className="card result-card" aria-live="polite">
                <div
                  className={`status-pill ${result.totalShortfall ? "warning" : ""}`}
                >
                  <span />
                  {!profile.premium
                    ? "Enter a monthly premium"
                    : result.totalShortfall
                      ? "Funding gap to address"
                      : adjusted
                        ? "Adjusted plan · All premiums funded"
                        : "Premiums funded in this model"}
                </div>

                <h2>
                  {profile.premium ? (
                    <>
                      {result.fundedMonths}
                      <span>of 12 months funded</span>
                    </>
                  ) : (
                    "₹0"
                  )}
                </h2>
                <p>
                  {!profile.premium
                    ? "Edit household details to add a premium and calculate your savings plan."
                    : result.totalShortfall
                      ? `${rupees(result.totalShortfall)} more in your opening reserve would cover the gap. The first shortfall is in ${result.rows.find((r) => r.shortfall)?.month}.`
                      : adjusted
                        ? "Saving " +
                          rupees(option.extra) +
                          " more before " +
                          monthNames[period.start] +
                          " closes the gap without changing your opening reserve."
                        : "Your reserve and planned savings cover each monthly premium in this scenario."}
                </p>
                {profile.premium > 0 && (
                  <div
                    className="funding-spark"
                    aria-label="Monthly funding status"
                  >
                    {result.rows.map((r) => (
                      <span
                        key={r.month}
                        className={r.shortfall ? "missing" : ""}
                        title={
                          r.shortfall
                            ? rupees(r.shortfall) + " short"
                            : "Funded"
                        }
                      >
                        {r.month}
                      </span>
                    ))}
                  </div>
                )}
                <div className="comparison">
                  <div>
                    <small>Opening reserve</small>
                    <strong>{rupees(profile.reserve)}</strong>
                  </div>
                  <div>
                    <small>Planned contributions</small>
                    <strong>{rupees(result.contributed)}</strong>
                  </div>
                  <div>
                    <small>Closing reserve</small>
                    <strong>{rupees(result.closingReserve)}</strong>
                  </div>
                </div>
                {profile.premium > 0 && (
                  <div className="comparison-note">
                    <ShieldCheck size={18} />
                    <span>
                      With the same reserve and savings limit, aiming for{" "}
                      {rupees(profile.premium)} every month would leave{" "}
                      <strong>{rupees(result.fixedShortfall)} unfunded</strong>.
                    </span>
                  </div>
                )}
              </section>
            </div>
            {profile.premium > 0 && (
              <>
                {" "}
                <Adjustment
                  option={option}
                  prepared={adjusted}
                  calendar={() => {
                    selectMonth(option.rows.findIndex((r) => r.extra > 0));
                    go("calendar");
                  }}
                  toggle={() => {
                    setPrepared(!prepared);
                    setGapOnly(false);
                  }}
                />
                <section
                  className="premium-timeline"
                  aria-label="Premium funding by month"
                >
                  <div>
                    <div className="section-title">
                      <span className="eyebrow">Funding by month</span>
                      <button
                        className="text-link"
                        onClick={() => go("calendar")}
                      >
                        Open calendar <ArrowRight size={16} />
                      </button>
                    </div>
                    <p>
                      {adjusted ? "Adjusted · " : ""}
                      {result.fundedMonths} months funded{" "}
                      <span>
                        ·{" "}
                        {shock
                          ? shock + "% dip in " + periodLabel(period)
                          : "Baseline forecast"}
                      </span>
                    </p>
                  </div>
                  <div className="timeline-months">
                    {result.rows.map((r) => (
                      <button
                        key={r.month}
                        className={r.shortfall ? "unfunded" : ""}
                        onClick={() => {
                          setGapOnly(false);
                          requestAnimationFrame(() => {
                            const mobileRow = document.getElementById(
                              "compact-" + r.month,
                            ) as HTMLDetailsElement;
                            const tr = mobileRow?.offsetWidth
                              ? mobileRow
                              : document.getElementById("month-" + r.month);
                            if (tr === mobileRow) mobileRow.open = true;
                            tr?.focus({ preventScroll: true });
                            tr?.scrollIntoView({
                              behavior: window.matchMedia(
                                "(prefers-reduced-motion: reduce)",
                              ).matches
                                ? "instant"
                                : "smooth",
                              block: "center",
                            });
                          });
                        }}
                        aria-label={`${r.month}: ${r.shortfall ? rupees(r.shortfall) + " short" : "funded"}. View details.`}
                      >
                        <span>{r.month}</span>
                        {r.shortfall ? <Info size={17} /> : <Check size={17} />}
                      </button>
                    ))}
                  </div>
                </section>
                <section className="card table-card">
                  <div className="section-title">
                    <div>
                      <span className="eyebrow">Premium calendar</span>
                      <h3>
                        {adjusted
                          ? "Adjusted savings plan"
                          : "Your month-by-month plan"}
                      </h3>
                    </div>
                    <button
                      className="button secondary"
                      onClick={() => setEdit(true)}
                    >
                      <SlidersHorizontal size={15} />
                      Adjust inputs
                    </button>
                  </div>
                  <div className="table-toolbar">
                    <span>Jan–Dec · All amounts in INR</span>
                    <label className="filter-toggle">
                      <input
                        type="checkbox"
                        checked={gapOnly}
                        onChange={(e) => setGapOnly(e.target.checked)}
                      />
                      Only funding gaps{" "}
                      <span>
                        {result.rows.filter((r) => r.shortfall > 0).length}
                      </span>
                    </label>
                  </div>
                  <div className="month-list">
                    {result.rows
                      .filter((r) => !gapOnly || r.shortfall > 0)
                      .map((r) => (
                        <details
                          id={"compact-" + r.month}
                          tabIndex={-1}
                          key={r.month}
                        >
                          <summary>
                            <strong>{r.month}</strong>
                            <span>
                              {rupees(r.contribution)} aside
                              {r.extra > 0 && (
                                <small className="extra">
                                  +{rupees(r.extra)}
                                </small>
                              )}
                            </span>
                            <b className={r.shortfall ? "gap" : "positive"}>
                              {r.shortfall
                                ? rupees(r.shortfall) + " short"
                                : "Funded"}
                            </b>
                            <ChevronDown size={16} />
                          </summary>
                          <dl>
                            {[
                              ["Forecast income", r.income],
                              ["Set aside", r.contribution],
                              ["Premium due", profile.premium],
                              ["Closing reserve", r.reserve],
                            ].map(([key, value]) => (
                              <div key={key}>
                                <dt>{key}</dt>
                                <dd>{rupees(Number(value))}</dd>
                              </div>
                            ))}
                          </dl>
                        </details>
                      ))}
                    {gapOnly && !result.totalShortfall && (
                      <p>No funding gaps in this scenario.</p>
                    )}
                  </div>
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>Month</th>
                          <th>Forecast income</th>
                          <th>Set aside</th>
                          <th>Premium due</th>
                          <th>Closing reserve</th>
                          <th>Funding</th>
                        </tr>
                      </thead>
                      <tbody>
                        {result.rows
                          .filter((r) => !gapOnly || r.shortfall > 0)
                          .map((r) => (
                            <tr
                              tabIndex={-1}
                              key={r.month}
                              id={"month-" + r.month}
                            >
                              <td>
                                <strong>{r.month}</strong>
                                {shock > 0 &&
                                  monthNames
                                    .slice(period.start, period.end + 1)
                                    .includes(r.month) && (
                                    <span className="season">Income dip</span>
                                  )}
                              </td>
                              <td>{rupees(r.income)}</td>
                              <td className="positive">
                                {rupees(r.contribution)}{" "}
                                {r.extra > 0 && (
                                  <small className="extra">
                                    +{rupees(r.extra)}
                                  </small>
                                )}
                              </td>
                              <td>{rupees(profile.premium)}</td>
                              <td>{rupees(r.reserve)}</td>
                              <td>
                                <span
                                  className={
                                    r.shortfall
                                      ? "table-status gap"
                                      : "table-status"
                                  }
                                >
                                  {r.shortfall
                                    ? `${rupees(r.shortfall)} short`
                                    : "Funded"}
                                </span>
                              </td>
                            </tr>
                          ))}
                        {gapOnly && result.totalShortfall === 0 && (
                          <tr>
                            <td colSpan={6} className="empty-state">
                              <ShieldCheck size={24} />
                              <strong>No funding gaps in this scenario.</strong>
                              <span>
                                All 12 monthly premiums are funded in the model.
                              </span>
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>
              </>
            )}
            <Resilience profile={profile} />
            <section className="card method">
              {" "}
              <details>
                <summary>How the calculation works</summary>
                <p>
                  We cap set-asides at 20% of income left after household
                  expenses, then distribute the annual premium target in
                  proportion to monthly saving capacity. When that would leave
                  an earlier premium unfunded, we move later contributions into
                  earlier months with spare capacity. In the stress scenario,
                  the original plan stays fixed and contributions are capped
                  again by the reduced capacity. The optional adjustment uses
                  unused savings capacity before the income drop, starting with
                  the month that has the most room. Additions stop at the
                  funding gap or the annual premium target. The premium is due
                  after each month’s contribution. Shortfalls are recorded as
                  unfunded. They stay unpaid in this forecast. The reserve earns
                  no interest. Household expense deficits, actual payment dates,
                  grace periods and policy status are outside this model.
                </p>
                <p>
                  This tool moves no money and changes no insurer terms. Keep
                  emergency savings separate from the entered premium reserve.
                </p>
              </details>
            </section>
          </>
        )}
        {page === "family" && (
          <div className="family-grid">
            <section className="card checklist">
              <span className="eyebrow">Family preparation</span>
              <h2>Nominee checklist</h2>
              <p>
                Work through these steps together so your nominee knows where to
                start.
              </p>
              <div className="progress-label">
                <strong>{result.ready} of 5 steps complete</strong>
                <span>{result.ready * 20}%</span>
              </div>
              <div className="progress-track">
                <div style={{ width: `${result.ready * 20}%` }} />
              </div>
              {checklistLabels.map((label, i) => (
                <label
                  key={label}
                  className={`check-row ${profile.checklist[i] ? "is-complete" : ""}`}
                >
                  <input
                    type="checkbox"
                    checked={profile.checklist[i]}
                    disabled={busy}
                    onChange={() => {
                      const checklist = [...profile.checklist];
                      checklist[i] = !checklist[i];
                      const previous = profile;
                      const next = { ...profile, checklist };
                      setProfile(next);
                      void save(next).then((ok) => {
                        if (!ok) setProfile(previous);
                      });
                    }}
                  />
                  <span>
                    <strong>{label}</strong>
                    <small>
                      {
                        [
                          "Keep a reference and a verified contact in a place your family can find.",
                          "Changes must be submitted through your insurer’s official process.",
                          "Let them know how to access it. Do not share passwords here.",
                          "Requirements depend on the policy and circumstances of the claim.",
                          "Contact the insurer, obtain their checklist, then submit the required documents.",
                        ][i]
                      }
                    </small>
                  </span>
                </label>
              ))}
              <div className="note">
                <Info size={16} />
                <span>
                  Checking a box does not update your registered nominee or
                  submit a claim.
                </span>
              </div>
            </section>
            <div>
              <Support key={profile.supportYears} profile={profile} />
              <section className="download-card">
                <FileText size={25} />
                <h3>Keep a copy for your family</h3>
                <p>
                  Download your income plan, preparation checklist and
                  calculation assumptions.
                </p>
                <button className="text-link" onClick={download}>
                  Download family plan
                  <Download size={16} />
                </button>
              </section>
            </div>
          </div>
        )}
        {page === "insights" && <Insights />}
        {cloud && page === "overview" && <Plus />}
        {!pages && !cloud && (
          <History
            key={"history-" + revision}
            revision={revision}
            request={request}
            apply={(p, r) => {
              setProfile(p);
              setRevision(r);
              setPrepared(false);
              setGapOnly(false);
              notify("Selected fields restored in revision " + r);
            }}
          />
        )}
        <footer>
          <span className="brand">
            <Brand />
            Saath
          </span>
          <p>
            Planning prototype · No insurer affiliation, payments or policy
            changes
          </p>
        </footer>
      </main>
      <nav className="mobile-bottom" aria-label="Mobile navigation">
        {nav.map((item) => (
          <button
            key={item.id}
            aria-label={item.label}
            aria-current={
              (page === "track"
                ? "calendar"
                : page === "payday" || page === "compare"
                  ? "planner"
                  : page) === item.id
                ? "page"
                : undefined
            }
            onClick={() => go(item.id)}
          >
            <item.icon size={21} />
            <span>
              {item.id === "overview"
                ? "Home"
                : item.id === "planner"
                  ? "Planner"
                  : item.id === "calendar"
                    ? "Calendar"
                    : item.id === "family"
                      ? "Family"
                      : "About"}
            </span>
          </button>
        ))}
      </nav>
      {toast && (
        <div className="toast" role="status">
          <CheckCheck size={18} />
          {toast}
        </div>
      )}
      {exporting && (
        <ExportPlan
          profile={profile}
          revision={revision}
          shock={activeShock}
          prepared={adjusted}
          onClose={() => setExporting(false)}
          onDone={() => {
            setExporting(false);
            notify("Family plan downloaded");
          }}
        />
      )}
      {edit && (
        <Editor
          profile={profile}
          busy={busy}
          error={error}
          onClose={() => {
            setEdit(false);
            setError("");
          }}
          onSave={async (p) => {
            if (await save(p)) setEdit(false);
          }}
        />
      )}
    </div>
  );
  return (
    <IncomePeriod.Provider
      value={{
        period,
        change: (p) => {
          setPeriod(p);
          setPrepared(false);
          setGapOnly(false);
        },
      }}
    >
      {content}
    </IncomePeriod.Provider>
  );
}
function Brand() {
  return <img width="39" height="39" alt="" src="/saath.svg" />;
}
function Insights() {
  return (
    <div className="insights-page">
      <section className="card timing-research">
        <span className="eyebrow">
          IdeationX 3.0 · Gen Z and consumer relevance
        </span>
        <h3>Does life cover follow you to your next job?</h3>
        <p>
          Meet Asha, a 23-year-old helping with two family bills. Compare a
          death benefit at her current job, during a possible break in cover and
          at the next employer. Switch to Hindi or try your own amounts without
          creating an account.
        </p>
        <div className="pitch-downloads">
          <a href="#switch" className="button primary">
            Try the job switch check <ArrowRight size={16} />
          </a>
          <a href="/pitch.html" className="text-link">
            View the two-slide pitch <ArrowRight size={16} />
          </a>
          <a className="text-link" href="#pilot">
            Run a comprehension test <ArrowRight size={16} />
          </a>
        </div>
      </section>
      <section className="idea-banner">
        <h2>Income varies. Premiums stay the same.</h2>
        <p>
          If a good month comes before a slow one, how much should you put
          aside? Saath uses your estimates to build a monthly savings plan
          around your life insurance premium. Your family can also prepare for
          the first steps of a claim.
        </p>
      </section>
      <div className="pitch-downloads">
        <a
          className="button secondary"
          href={pages || cloud ? "./PITCH.md" : "/api/pitch"}
          download
        >
          <Download size={15} />
          Download pitch notes
        </a>
        <a
          className="button secondary"
          href={pages || cloud ? "./RESEARCH.md" : "/api/research"}
          download
        >
          <BookOpen size={15} />
          Research brief & sources
        </a>
      </div>
      <section className="card timing-research">
        <span className="eyebrow">Research in the planner</span>
        <h3>What if income arrives after the premium is due?</h3>
        <p>
          Thawakar and Srivastava modelled renewal delays for an Indian life
          insurer with machine learning. Casaburi and Willis tested how payment
          timing affected crop insurance purchases in Kenya. Saath tackles one
          concrete part of that problem for households with monthly life
          premiums.
        </p>
        <p>
          Payday check uses dated cash flows to find the first gap, the minimum
          extra reserve and the smallest amount to set aside earlier.
          Superfluid’s solvency model inspired the delay limit. The calculation
          runs locally without tokens, bank access or a prediction of policy
          status.
        </p>
        <div className="pitch-downloads">
          <a className="button primary" href="#payday">
            Try Payday check <ArrowRight size={16} />
          </a>
          <a className="text-link" href="/methods.html">
            <BookOpen size={16} /> Methods and sources
          </a>
          <a className="text-link" href="/payday-benchmark.csv" download>
            <Download size={16} /> Simulation results
          </a>
        </div>
      </section>
      <div className="research-grid">
        <section className="card">
          <span className="eyebrow">Competition</span>
          <h3>Previous IdeationX editions</h3>
          <p>
            SBI Life’s 15 April 2024 release identifies{" "}
            <strong>XIME Bangalore</strong> as the inaugural winner, with 1,000+
            participants and eight finalist teams. It does not describe the
            winning solution or technology.
          </p>
          <p>
            The July 2025 release describes expansion to 100 B-schools and a
            focus on scalable life-insurance ideas. The sources reviewed do not
            establish the 2025 winner’s implementation.
          </p>
          <a
            className="text-link"
            href="https://www.sbilife.co.in/about/media-centre/press-release"
            target="_blank"
            rel="noreferrer"
          >
            SBI Life press releases
            <ExternalLink size={15} />
          </a>
        </section>
        <section className="card">
          <span className="eyebrow">Y Combinator</span>
          <h3>Design influences</h3>
          <p>
            <a
              href="https://www.ycombinator.com/companies/nova-credit"
              target="_blank"
              rel="noreferrer"
            >
              <strong>Nova Credit · S16 ↗</strong>
            </a>
            <br />
            Uses consumer-permissioned financial data and cash-flow analytics.
            Saath uses transparent premium planning from income and expenses,
            without credit scoring.
          </p>
          <p>
            <a
              href="https://www.ycombinator.com/companies/claimsorted"
              target="_blank"
              rel="noreferrer"
            >
              <strong>ClaimSorted · S24 ↗</strong>
            </a>
            <br />
            Combines claims operations, AI and human expertise. Saath uses
            structured nominee preparation and a future handoff to insurer
            staff, without automated claim decisions.
          </p>
        </section>
      </div>
      <section className="card">
        <div className="section-title">
          <div>
            <span className="eyebrow">Proposed pilot</span>
            <h3>Longer-term study of the premium planner</h3>
          </div>
        </div>
        <div className="pilot-grid">
          <div>
            <span>01 / VALIDATE</span>
            <h4>Talk to families</h4>
            <p>
              Interview irregular-income households and insurer service teams.
              Test whether timing, affordability or understanding is the primary
              reason for missed premiums.
            </p>
          </div>
          <div>
            <span>02 / PILOT</span>
            <h4>Measure continuity</h4>
            <p>
              Proposed 90-day opt-in pilot: compare missed premium incidence,
              nominee checklist completion and plan comprehension against
              standard reminders.
            </p>
          </div>
          <div>
            <span>03 / INTEGRATE</span>
            <h4>Partner with an insurer</h4>
            <p>
              Policy consent, verified dates, human service escalation and
              approved payment integrations are future work. No insurer
              connection is active here.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
