import { useState } from "react";
import { History as Clock, ArrowRight, Star } from "lucide-react";
import { type Profile } from "../domain";
import { type Change, label, type health } from "../history";
import { rupees } from "../format";
import "./history.css";

type Entry = {
  rev: number;
  source: number | null;
  at: string;
  edits: Change[];
  watched: boolean;
  notes: { id: number; parent: number | null; body: string }[];
};
type Page = {
  items: Entry[];
  next: number | null;
  watches: string[];
  top: { field: string; edits: number }[];
};
type Preview = {
  actions: { kind: string; amount: number; increase: number }[];
  conflicts: string[];
  token?: string;
  expires: number;
  before: ReturnType<typeof health>;
  after: ReturnType<typeof health>;
};
function format(value: Change["before"], field: string) {
  return typeof value === "boolean"
    ? value
      ? "Yes"
      : "No"
    : typeof value === "number" && field !== "supportYears"
      ? rupees(value)
      : String(value);
}
export function History({
  revision,
  request,
  apply,
}: {
  revision: number;
  request: (path: string, options?: RequestInit) => Promise<any>;
  apply: (p: Profile, rev: number) => void;
}) {
  const [page, setPage] = useState<Page>();
  const [cursor, setCursor] = useState<number>();
  const [selected, select] = useState<number>();
  const [fields, setFields] = useState<string[]>([]);
  const [preview, setPreview] = useState<Preview>();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [note, setNote] = useState(""),
    [reply, setReply] = useState<number>();
  const [watchOnly, filter] = useState(false);
  const [requestId, newId] = useState(() => crypto.randomUUID());
  const post = (route: string, body: unknown) =>
    request("/api/history/" + route, {
      method: "POST",
      body: JSON.stringify(body),
    });
  const load = async (before?: number) => {
    const data = await request(
      "/api/history" + (before ? "?before=" + before : ""),
    );
    setPage(data);
    setCursor(before);
  };
  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await task();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function open(entry?: Entry) {
    select(entry?.rev);
    setFields(entry?.edits.map((e) => e.field) ?? []);
    setPreview(undefined);
    setNote("");
    setReply(undefined);
    newId(crypto.randomUUID());
    setError("");
  }
  const items = page?.items.filter((row) => !watchOnly || row.watched);
  return (
    <details
      className="plan-history"
      onToggle={(e) => {
        if (e.currentTarget.open && !page) void run(() => load());
      }}
    >
      <summary>
        <Clock size={17} /> Plan history <span>Revision {revision}</span>
      </summary>
      <fieldset disabled={busy}>
        <p>
          Review saved changes and undo individual fields. A later edit to the
          same field blocks undo. Notes are private to this browser session.
        </p>
        {page && (
          <>
            <div className="h-tools">
              <button
                aria-pressed={watchOnly}
                onClick={() => {
                  filter(!watchOnly);
                  open();
                }}
              >
                {watchOnly ? "Show all changes" : "Watched changes only"}
              </button>
              <button
                onClick={() => {
                  open();
                  void run(() => load());
                }}
              >
                Latest changes
              </button>
            </div>
            {page.top.length > 0 && (
              <p>
                Most edited ·{" "}
                {page.top
                  .map((t) => label(t.field) + " × " + t.edits)
                  .join(" · ")}
              </p>
            )}
            {!items?.length && (
              <p>
                {watchOnly
                  ? "No watched changes on this page."
                  : "Your next saved edit will appear here."}
              </p>
            )}
            {items?.map((entry) => (
              <article key={entry.rev}>
                <button
                  className="h-entry"
                  aria-expanded={entry.rev === selected}
                  onClick={() =>
                    open(selected === entry.rev ? undefined : entry)
                  }
                >
                  <span>
                    #{entry.rev}{" "}
                    {entry.source ? "Undo of #" + entry.source : ""}{" "}
                    {entry.watched && "★"}{" "}
                    {entry.edits.map((e) => label(e.field)).join(", ") ||
                      "No field changes"}
                  </span>
                  <small>{new Date(entry.at).toLocaleString()}</small>
                </button>
                {entry.rev === selected && (
                  <div className="h-panel">
                    {entry.edits.map((e) => (
                      <div className="h-field" key={e.field}>
                        <label>
                          <input
                            type="checkbox"
                            checked={fields.includes(e.field)}
                            onChange={(ev) => {
                              setPreview(undefined);
                              setFields(
                                ev.target.checked
                                  ? [...fields, e.field]
                                  : fields.filter((f) => f !== e.field),
                              );
                            }}
                          />
                          {label(e.field)}
                        </label>
                        <span>
                          {format(e.before, e.field)} →{" "}
                          {format(e.after, e.field)}
                        </span>
                        <button
                          aria-pressed={page.watches.includes(e.field)}
                          onClick={() =>
                            run(async () => {
                              await post("watch", {
                                field: e.field,
                                on: !page.watches.includes(e.field),
                              });
                              await load(cursor);
                            })
                          }
                        >
                          <Star size={14} />
                          {page.watches.includes(e.field) ? "Unwatch" : "Watch"}
                        </button>
                      </div>
                    ))}
                    <button
                      className="button secondary"
                      disabled={!fields.length}
                      onClick={() =>
                        run(async () => {
                          setPreview(undefined);
                          setPreview(
                            await post("preview", {
                              target: entry.rev,
                              revision,
                              fields,
                            }),
                          );
                        })
                      }
                    >
                      Preview undo
                    </button>
                    {preview && (
                      <section aria-live="polite">
                        {preview.conflicts.length ? (
                          <p>
                            Later edits overlap. Deselect{" "}
                            {preview.conflicts.map(label).join(", ")} to keep
                            them.
                          </p>
                        ) : (
                          <>
                            <strong>After undo · baseline forecast</strong>
                            <p>
                              Funded months {preview.before.funded} →{" "}
                              {preview.after.funded} of 12
                            </p>
                            <p>
                              Premium shortfall{" "}
                              {rupees(preview.before.shortfall)} →{" "}
                              {rupees(preview.after.shortfall)}
                            </p>
                            <p>
                              Life cover gap {rupees(preview.before.gap)} →{" "}
                              {rupees(preview.after.gap)}
                            </p>
                            {preview.after.first && (
                              <p>
                                First shortfall in {preview.after.first}. Review
                                your reserve before confirming.
                              </p>
                            )}
                            {preview.actions.map((a) => (
                              <p key={a.kind}>
                                {a.increase > 0 ? "Increased risk · " : ""}
                                {a.kind === "reserve"
                                  ? "Check additional opening reserve"
                                  : "Review uncovered family needs"}{" "}
                                · {rupees(a.amount)}
                              </p>
                            ))}
                            <button
                              className="button primary"
                              onClick={() =>
                                run(async () => {
                                  const d = await post("apply", {
                                    token: preview.token,
                                  });
                                  apply(d.profile, d.revision);
                                })
                              }
                            >
                              Confirm undo <ArrowRight size={15} />
                            </button>
                            <small>
                              Valid until{" "}
                              {new Date(preview.expires).toLocaleTimeString()}
                            </small>
                          </>
                        )}
                      </section>
                    )}
                    {entry.notes.map((n) => (
                      <p key={n.id}>
                        #{n.id} {n.parent ? "↳ #" + n.parent : ""} {n.body}{" "}
                        <button
                          onClick={() => {
                            setReply(n.id);
                            newId(crypto.randomUUID());
                          }}
                        >
                          Reply
                        </button>
                      </p>
                    ))}
                    {reply && (
                      <button
                        onClick={() => {
                          setReply(undefined);
                          newId(crypto.randomUUID());
                        }}
                      >
                        Cancel reply to #{reply}
                      </button>
                    )}
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void run(async () => {
                          await post("notes", {
                            target: entry.rev,
                            text: note,
                            reply,
                            requestId,
                          });
                          setNote("");
                          setReply(undefined);
                          newId(crypto.randomUUID());
                          await load(cursor);
                        });
                      }}
                    >
                      <input
                        aria-label="Private note"
                        placeholder="Private note · avoid sensitive details"
                        maxLength={300}
                        value={note}
                        onChange={(e) => {
                          setNote(e.target.value);
                          newId(crypto.randomUUID());
                        }}
                      />
                      <button disabled={!note.trim()}>Add note</button>
                    </form>
                  </div>
                )}
              </article>
            ))}
            {page.next && (
              <button
                onClick={() => {
                  open();
                  void run(() => load(page.next!));
                }}
              >
                Older changes
              </button>
            )}
          </>
        )}
        {busy && <p role="status">Checking changes…</p>}
        {error && (
          <p role="alert">
            {error}{" "}
            <button onClick={() => run(() => load(cursor))}>
              Retry history
            </button>
          </p>
        )}
      </fieldset>
    </details>
  );
}
