import { exampleProfile, profileSchema, type Profile } from "./domain";
import { advance, emptyBook, trackingAction, type Book } from "./tracker";

// Pages has no API. Keep each tab's demo household separate from the server.
export const pages = import.meta.env.MODE === "pages";
const key = "saath.SBI.demo.v1";
type Demo = { profile: Profile; revision: number; books: Record<string, Book> };
let memory: Demo = { profile: exampleProfile, revision: 0, books: {} };
function read(): Demo {
  try {
    const raw = sessionStorage.getItem(key);
    if (raw) return JSON.parse(raw);
  } catch {
    /* Private browsing may block session storage. */
  }
  return memory;
}
function save(next: Demo) {
  try {
    sessionStorage.setItem(key, JSON.stringify(next));
  } catch {
    throw Error("Allow session storage to save changes in this tab.");
  }
  memory = next;
}
export function clearDemo() {
  sessionStorage.removeItem(key);
  location.reload();
}
export function browserRequest(path: string, options?: RequestInit) {
  const current = read();
  const { profile, revision, books } = current;
  const data = options?.body ? JSON.parse(String(options.body)) : null;
  if (path === "/api/household") {
    if (!data) return { profile, revision };
    if (data.revision !== revision) throw Error("Reload the latest household.");
    const next = {
      profile: profileSchema.parse(data.profile),
      revision: revision + 1,
    };
    save({ ...next, books });
    return next;
  }
  const action = data ? trackingAction.parse(data) : null;
  const year =
    action?.year ?? new URL(path, location.origin).searchParams.get("year");
  const slot = Number(profile.example) + "-" + year;
  let book = books[slot] ?? emptyBook(profile.reserve);
  if (!book.entries.length) book = { ...book, opening: profile.reserve };
  if (action) {
    if (action.householdRevision !== revision)
      throw Error("Reload the latest household.");
    book = advance(book, action, profile);
    save({ ...current, books: { ...books, [slot]: book } });
  }
  return { book, householdRevision: revision };
}
export const cloud = import.meta.env.MODE === "cloud";
export const hosted =
  "https://saath-family-planner.recentgear1024.chatgpt.site";
