/* eslint-disable @typescript-eslint/no-explicit-any */
import * as seed from "./seed";

// In-memory "database", persisted to localStorage so edits survive page reloads
// (e.g. the Pay button reloads the page). Clear it with `localStorage.removeItem("marissa-mock-db-v2")`.
const KEY = "marissa-mock-db-v2";

const fresh = () =>
  structuredClone({
    users: seed.users,
    listings: seed.listings,
    reviews: seed.reviews,
    favourites: seed.favourites,
    submissions: seed.submissions,
    transactions: seed.transactions,
    conversations: seed.conversations as any[],
    helpInquiries: [] as any[],
    nextId: 1000,
  });

const load = (): ReturnType<typeof fresh> => {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) return JSON.parse(saved);
  } catch {
    /* corrupted -> start over */
  }
  return fresh();
};

export const db = load();
export const save = () => localStorage.setItem(KEY, JSON.stringify(db));
export const uid = () => ++db.nextId;
