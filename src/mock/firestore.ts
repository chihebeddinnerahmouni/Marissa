/* eslint-disable @typescript-eslint/no-explicit-any */
// Stand-in for "firebase/firestore" in mock mode (vite aliases the module to this file).
// Only what the app uses: collection / query / where / orderBy / limit / onSnapshot / getDocs / addDoc.
// Data lives in db.conversations (each with a messages array) so the REST mock can change statuses too.
import { db, save, uid } from "./db";

export class Timestamp {
  constructor(public seconds: number, public nanoseconds: number) {}
  toMillis() { return this.seconds * 1000 + this.nanoseconds / 1e6; }
  toDate() { return new Date(this.toMillis()); }
  static now() { return new Timestamp(Math.floor(Date.now() / 1000), 0); }
}

const isStamp = (v: any) =>
  v && typeof v === "object" && Object.keys(v).length === 2 && "seconds" in v && "nanoseconds" in v;
const revive = (v: any): any =>
  Array.isArray(v) ? v.map(revive)
  : isStamp(v) ? new Timestamp(v.seconds, v.nanoseconds)
  : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, revive(x)]))
  : v;

export const getFirestore = (): any => ({});
export const serverTimestamp = () => ({ __serverTimestamp: true });
export const collection = (_db: any, ...path: string[]) => ({ path });
export const where = (field: string, op: string, value: any) => ({ type: "where", field, op, value });
export const orderBy = (field: string, dir: "asc" | "desc" = "asc") => ({ type: "orderBy", field, dir });
export const limit = (n: number) => ({ type: "limit", n });
export const query = (col: any, ...constraints: any[]) => ({ col, constraints });

const rows = (path: string[]): { id: string; data: any }[] => {
  if (path.length === 1 && path[0] === "conversations") return db.conversations;
  if (path.length === 3 && path[0] === "conversations" && path[2] === "messages")
    return db.conversations.find((c) => c.id === path[1])?.messages ?? [];
  return [];
};
const stamp = (v: any) => (isStamp(v) ? v.seconds * 1e9 + v.nanoseconds : v);

const snapshot = (q: any) => {
  let list = [...rows(q.col.path)];
  for (const c of q.constraints) {
    if (c.type === "where") {
      list = list.filter((r) =>
        c.op === "array-contains" ? (r.data[c.field] ?? []).includes(c.value) : r.data[c.field] === c.value);
    }
  }
  for (const c of q.constraints.filter((x: any) => x.type === "orderBy")) {
    const s = c.dir === "desc" ? -1 : 1;
    list.sort((a, b) => (stamp(a.data[c.field]) > stamp(b.data[c.field]) ? s : -s));
  }
  const lim = q.constraints.find((x: any) => x.type === "limit");
  if (lim) list = list.slice(0, lim.n);
  const docs = list.map((r) => ({ id: r.id, data: () => revive(structuredClone(r.data)) }));
  return { docs, empty: docs.length === 0, size: docs.length };
};

const listeners = new Set<{ q: any; cb: (s: any) => void }>();
export const notifyFirestore = () => {
  save();
  listeners.forEach((l) => l.cb(snapshot(l.q)));
};

const asQuery = (q: any) => (q.col ? q : { col: q, constraints: [] });
export const onSnapshot = (q: any, cb: (s: any) => void) => {
  const l = { q: asQuery(q), cb };
  listeners.add(l);
  setTimeout(() => listeners.has(l) && cb(snapshot(l.q)), 0);
  return () => listeners.delete(l);
};
export const getDocs = async (q: any) => snapshot(asQuery(q));

export const addDoc = async (col: any, data: any) => {
  const clean = Object.fromEntries(
    Object.entries(data).map(([k, v]: any) => [k, v?.__serverTimestamp ? { seconds: Math.floor(Date.now() / 1000), nanoseconds: 0 } : v]));
  const id = `m${uid()}`;
  const [, convId, sub] = col.path;
  if (sub === "messages") db.conversations.find((c) => c.id === convId)?.messages.push({ id, data: clean } as any);
  else db.conversations.push({ id, data: clean, messages: [] });
  notifyFirestore();
  return { id };
};
