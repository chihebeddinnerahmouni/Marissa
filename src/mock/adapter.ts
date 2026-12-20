/* eslint-disable @typescript-eslint/no-explicit-any */
import axios, { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from "axios";
import { db, save, uid } from "./db";
import { notifyFirestore } from "./firestore";
import { categories, features, helpCategories, helpQuestions, regions } from "./seed";

// Replaces axios's network layer in mock mode: every request is answered from `db`,
// and writes change `db`, so the UI (which refetches/invalidates after mutations) shows the edit.
// Services are told apart by the path prefix set in .env.mock (/m/users, /m/listing, ...).

class HttpError extends Error {
  constructor(public status: number, public data: any) { super(data?.message ?? String(status)); }
}
const fail = (status: number, message: string, extra: any = {}) => { throw new HttpError(status, { message, ...extra }); };
const clone = <T,>(v: T): T => structuredClone(v);

// ---- auth (fake JWT: only the payload matters to the app) ----
const makeToken = (id: number) =>
  `e30.${btoa(JSON.stringify({ id, exp: Math.floor(Date.now() / 1000) + 7 * 86400 }))}.mock`;
const userIdOf = (config: InternalAxiosRequestConfig): number | null => {
  const auth = String((config.headers as any)?.get?.("Authorization") ?? (config.headers as any)?.Authorization ?? "");
  try { return JSON.parse(atob(auth.replace("Bearer ", "").split(".")[1])).id; } catch { return null; }
};

type Ctx = { id: number | null; q: URLSearchParams; rawQuery: string; body: any; m: string[] };
const me = (c: Ctx) => {
  const u = db.users.find((x) => x.id === c.id);
  if (!u) fail(401, "You must be logged in");
  return u!;
};

// ---- uploads: files go to Cache Storage and are served by public/mock-sw.js ----
const saveFile = async (file: File, svc: string): Promise<string> => {
  const name = `${uid()}.${(file.name.split(".").pop() || "jpg").toLowerCase()}`;
  const cache = await caches.open("mock-uploads");
  await cache.put(`/m/${svc}/uploads/${name}`, new Response(file, { headers: { "Content-Type": file.type || "image/jpeg" } }));
  return `uploads/${name}`;
};
const json = (v: any, fallback: any) => { try { return typeof v === "string" ? JSON.parse(v) : v ?? fallback; } catch { return fallback; } };

// ---- listing views ----
const avg = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : 0);
const toListing = (l: any, userId: number | null) => {
  const owner = db.users.find((u) => u.id === l.user_id)!;
  const region = regions.find((r) => r.id === l.region_id)!;
  const revs = db.reviews.filter((r) => r.listing_id === l.id);
  const crit = (k: string) => avg(revs.map((r: any) => r[k]));
  return {
    id: l.id, title: l.title, description: l.description, rating: l.rating, guests: l.guests,
    latitude: l.latitude, longitude: l.longitude, validated: l.validated, blocked: l.blocked,
    block_reason: l.block_reason, user_id: l.user_id,
    isFavourite: userId ? db.favourites.some((f) => f.user_id === userId && f.listing_id === l.id) : null,
    owner: { id: owner.id, name: owner.name, surname: owner.surname, email: owner.email, image: owner.profilePicture, createdAt: owner.createdAt },
    user: { id: owner.id, name: owner.name, surname: owner.surname, profilePicture: owner.profilePicture, createdAt: owner.createdAt },
    createdAt: l.createdAt, updatedAt: l.updatedAt,
    Images: l.imageUrls.map((url: string, i: number) => ({ id: l.id * 100 + i, listing_id: l.id, url, createdAt: l.createdAt, updatedAt: l.updatedAt })),
    region: region.name, Region: region, category_id: l.category_id,
    Category: categories.find((c) => c.id === l.category_id),
    Features: features.filter((f) => l.featureIds.includes(f.id)).map((f) => ({ ...f, ListingFeatures: { feature_id: f.id, listing_id: l.id } })),
    Prices: l.Prices, Availabilities: l.Availabilities,
    reviews: revs.map((r: any) => {
      const u = db.users.find((x) => x.id === r.user_id);
      return { ...r, user: { id: u?.id, name: u?.name ?? "Guest", image: u?.profilePicture ?? "", createdAt: String(r.createdAt).slice(0, 10) } };
    }),
    averageRatings: {
      communication: crit("communication"), departure_return: crit("departure_return"), listing_accuracy: crit("listing_accuracy"),
      route_experience: crit("route_experience"), vessel_equipment: crit("vessel_equipment"), value: crit("value"),
    },
  };
};
const listingOr404 = (id: string) => db.listings.find((l) => l.id === Number(id)) ?? fail(404, "Listing not found");

// The app glues query strings together ("page=1where=3&who=2"), so read keys with a regex, not URLSearchParams.
const qv = (raw: string, key: string) => raw.match(new RegExp(`(?:^|[?&]|\\d)${key}=([^&]*)`))?.[1];
const PAGE_SIZE = 8;
const listListings = (c: Ctx) => {
  const raw = c.rawQuery;
  const num = (k: string) => (qv(raw, k) ? Number(qv(raw, k)) : undefined);
  const [where, who, capacity, minRating, maxRating, minPrice, maxPrice, categoryId] =
    ["where", "who", "capacity", "minRating", "maxRating", "minPrice", "maxPrice", "categoryId"].map(num);
  const when = qv(raw, "when");
  const sortBy = num("sortBy");
  const page = Math.max(1, parseInt(qv(raw, "page") ?? "1", 10) || 1);
  const pad = (n: string) => n.padStart(2, "0");
  const whenIso = when ? when.split("-").map(pad).join("-").replace(/^(\d+)-(\d+)-(\d+)$/, "$1-$2-$3") : undefined;
  const list = db.listings.filter((l) => l.validated && !l.blocked)
    .filter((l) => !where || l.region_id === where)
    .filter((l) => !categoryId || l.category_id === categoryId)
    .filter((l) => !who || l.guests >= who)
    .filter((l) => !capacity || l.guests >= capacity)
    .filter((l) => !minRating || l.rating >= minRating)
    .filter((l) => !maxRating || l.rating <= maxRating)
    .filter((l) => !minPrice || l.Prices[0].price_per_hour >= minPrice)
    .filter((l) => !maxPrice || l.Prices[0].price_per_hour <= maxPrice)
    .filter((l) => !whenIso || !l.Availabilities.some((a: any) => a.start_date <= whenIso && whenIso <= a.end_date));
  const price = (l: any) => l.Prices[0].price_per_hour;
  if (sortBy === 1) list.sort((a, b) => price(a) - price(b));
  else if (sortBy === 2) list.sort((a, b) => price(b) - price(a));
  else if (sortBy === 3) list.sort((a, b) => b.rating - a.rating);
  else if (sortBy === 4) list.sort((a, b) => a.rating - b.rating);
  return {
    listings: list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((l) => toListing(l, c.id)),
    pagination: { currentPage: page, totalPages: Math.max(1, Math.ceil(list.length / PAGE_SIZE)), totalItems: list.length },
  };
};

const applyListingForm = async (l: any, body: any) => {
  if (body.title !== undefined) l.title = body.title;
  if (body.description !== undefined) l.description = body.description;
  if (body.prices !== undefined) {
    l.Prices = json(body.prices, []).map((p: any, i: number) => {
      const price = Number(p.price_per_hour), min = Number(p.min_hours), max = Number(p.max_hours);
      return { id: uid(), listing_id: l.id, price_per_hour: price, min_hours: min, max_hours: max,
        min_price: price * min, max_price: price * max,
        date_specific_price: i === 0 ? (p.date_specific_price ?? []) : (p.date_specific_price ?? []) };
    });
  }
  if (body.availability !== undefined) {
    l.Availabilities = json(body.availability, []).map((a: any) => ({ id: uid(), listing_id: l.id, ...a }));
  }
  if (body.__files?.length) l.imageUrls = await Promise.all(body.__files.map((f: File) => saveFile(f, "listing")));
  l.updatedAt = new Date().toISOString();
};

// ---- conversations (Firestore-backed inbox) ----
const conversation = (id: string) => db.conversations.find((c) => c.id === id) ?? fail(404, "Inquiry not found");
const setStatus = (id: string, status: string, extra: any = {}) => {
  const c = conversation(id);
  Object.assign(c.data, { status, ...extra });
  notifyFirestore();
  return { message: "ok", status };
};
const hoursOf = (d: any) => Math.max(1, Number(d?.hours || 0) + Number(d?.minutes || 0) / 60 + Number(d?.nights || 0) * 24);

type Route = [string, string, RegExp, (c: Ctx) => any | Promise<any>];
const routes: Route[] = [
  // users
  ["users", "GET", /^\/api\/user\/auth-user$/, (c) => ({ ...clone(me(c)), token: localStorage.getItem("jwt") ?? "" })],
  ["users", "POST", /^\/api\/user\/signin$/, (c) => {
    const u = db.users.find((x) => x.email.toLowerCase() === String(c.body.email).toLowerCase());
    if (!u || u.password !== c.body.password) fail(401, "Invalid email or password");
    return { token: makeToken(u!.id), message: "Signed in" };
  }],
  ["users", "POST", /^\/api\/user\/register$/, (c) => {
    if (db.users.some((x) => x.email.toLowerCase() === String(c.body.email).toLowerCase())) fail(400, "Email already exists");
    const now = new Date().toISOString();
    const u: any = { id: uid(), name: c.body.name, surname: c.body.surname, email: c.body.email, password: c.body.password,
      phoneNumber: c.body.phoneNumber, address: null, block: false, contact: true, dateOfBirth: null, description: "",
      hasSubmissions: false, isAuthorized: "true", isBoatOwner: false, isVerified: true, languageSpoken: "arabic",
      lastLogin: null, preferences: null, profilePicture: "", role: "user", suspend: false, token: "", createdAt: now, updatedAt: now };
    db.users.push(u);
    save();
    return { token: makeToken(u.id), message: "Registered" };
  }],
  ["users", "PUT", /^\/api\/user\/profile$/, (c) => {
    const u = me(c);
    Object.assign(u, { name: c.body.name, surname: c.body.surname, phoneNumber: c.body.phoneNumber, updatedAt: new Date().toISOString() });
    save();
    return { message: "Profile updated" };
  }],
  ["users", "PUT", /^\/api\/user\/upload-avatar$/, async (c) => {
    const u = me(c);
    const file = c.body.__files?.[0];
    if (file) u.profilePicture = await saveFile(file, "users");
    save();
    return { message: "Avatar updated", profilePicture: u.profilePicture };
  }],
  ["users", "POST", /^\/api\/user\/verify-password$/, (c) => {
    if (me(c).password !== c.body.currentPassword) fail(400, "invalid_password", { status: false });
    return { status: true };
  }],
  ["users", "POST", /^\/api\/user\/change-password$/, (c) => {
    const u = me(c);
    if (u.password !== c.body.currentPassword) fail(400, "invalid_password", { status: false });
    u.password = c.body.newPassword;
    save();
    return { message: "Password changed", status: true };
  }],

  // categories / help / regions / features
  ["category", "GET", /^\/categories$/, () => clone(categories)],
  ["help", "GET", /^\/categories$/, () => clone(helpCategories)],
  ["help", "GET", /^\/categories\/(\d+)\/questions$/, (c) => {
    const list = helpQuestions.filter((q) => q.category_id === Number(c.m[1]));
    if (!list.length) fail(404, "No questions found for this category");
    return clone(list);
  }],
  ["help", "POST", /^\/inquiries$/, (c) => { db.helpInquiries.push({ id: uid(), ...c.body }); save(); return { message: "Message sent" }; }],
  ["listing", "GET", /^\/api\/region\/regions$/, () => clone(regions)],
  ["listing", "GET", /^\/admin\/listing\/features$/, () => clone(features)],

  // listings
  ["listing", "GET", /^\/api\/listing\/listings$/, listListings],
  ["listing", "GET", /^\/api\/listing\/price-distribution$/, () => {
    const max = 1300, buckets = 13, counts = Array(buckets).fill(0);
    db.listings.forEach((l) => counts[Math.min(buckets - 1, Math.floor(l.Prices[0].price_per_hour / (max / buckets)))]++);
    const top = Math.max(...counts, 1);
    return counts.map((n, i) => ({ min: Math.round((i * max) / buckets), max: Math.round(((i + 1) * max) / buckets), pourcentage: Math.max(4, Math.round((n / top) * 100)) }));
  }],
  ["listing", "GET", /^\/api\/listing\/listings\/(\d+)$/, (c) => toListing(listingOr404(c.m[1]), c.id)],
  ["listing", "POST", /^\/api\/listing\/listings$/, async (c) => {
    const u = me(c);
    const now = new Date().toISOString();
    const l: any = { id: uid(), title: "", description: "", rating: 0, guests: Number(c.body.guests) || 1,
      latitude: Number(c.body.latitude), longitude: Number(c.body.longitude), validated: true, blocked: false, block_reason: null,
      user_id: u.id, category_id: Number(c.body.category_id), region_id: Number(c.body.region_id),
      featureIds: json(c.body.featureIds, []).map(Number), imageUrls: [], Prices: [], Availabilities: [], createdAt: now, updatedAt: now };
    await applyListingForm(l, c.body);
    if (!l.imageUrls.length) l.imageUrls = ["boats/boat-01.jpg"];
    db.listings.unshift(l);
    u.isBoatOwner = true;
    save();
    return { message: "Listing created", listing: toListing(l, u.id) };
  }],
  ["listing", "PUT", /^\/api\/listing\/listings\/(\d+)$/, async (c) => {
    const l = listingOr404(c.m[1]);
    if (l.user_id !== me(c).id) fail(403, "Forbidden");
    await applyListingForm(l, c.body);
    save();
    return { message: "Listing updated" };
  }],
  ["listing", "GET", /^\/api\/listing\/owner\/my-listings$/, (c) => ({
    listings: db.listings.filter((l) => l.user_id === me(c).id).map((l) => toListing(l, c.id)),
  })],
  ["listing", "DELETE", /^\/api\/listing\/owner\/my-listings\/delete\/(\d+)$/, (c) => {
    const l = listingOr404(c.m[1]);
    if (l.user_id !== me(c).id) fail(403, "Forbidden");
    db.listings.splice(db.listings.indexOf(l), 1);
    save();
    return { message: "Listing deleted" };
  }],

  // favourites
  ["listing", "POST", /^\/api\/favourites\/toggle-favourite$/, (c) => {
    const u = me(c);
    const i = db.favourites.findIndex((f) => f.user_id === u.id && f.listing_id === Number(c.body.listing_id));
    if (i >= 0) db.favourites.splice(i, 1); else db.favourites.push({ user_id: u.id, listing_id: Number(c.body.listing_id) });
    save();
    return { message: i >= 0 ? "Removed from favourites" : "Added to favourites" };
  }],
  ["listing", "GET", /^\/api\/favourites$/, (c) => ({
    listings: db.favourites.filter((f) => f.user_id === me(c).id)
      .map((f) => db.listings.find((l) => l.id === f.listing_id)).filter(Boolean).map((l) => toListing(l, c.id)),
  })],

  // submissions
  ["listing", "GET", /^\/api\/submit\/mysubmissions$/, (c) => ({ submissions: clone(db.submissions.filter((s) => s.user_id === me(c).id)) })],
  ["listing", "POST", /^\/api\/submit\/user-submissions$/, (c) => {
    const u = me(c);
    const cat = categories.find((x) => x.name === c.body.boat_type || x.arabic_name === c.body.boat_type) ?? categories[0];
    const s = { id: uid(), user_id: u.id, status: "Document", business_type: c.body.business_type, city: c.body.city,
      boat_type: c.body.boat_type, category: { name: cat.name, arabic_name: cat.arabic_name }, createdAt: new Date().toISOString() };
    db.submissions.push(s);
    u.hasSubmissions = true;
    save();
    return { message: "Submission created", submission: s };
  }],
  ["listing", "POST", /^\/api\/submit\/documents$/, (c) => {
    const s = db.submissions.find((x) => x.id === Number(c.body.submission_id)) ?? fail(404, "Submission not found");
    s!.status = "Pending";
    save();
    return { message: "Documents uploaded" };
  }],

  // transactions
  ["listing", "GET", /^\/api\/transactions\/my-transactions$/, (c) => {
    const u = me(c);
    const mine = db.transactions.filter((t) => (u.isBoatOwner ? t.owner_id : t.client_id) === u.id);
    const rows = mine.map((t) => {
      const l = db.listings.find((x) => x.id === t.listing_id);
      const o = db.users.find((x) => x.id === t.owner_id);
      return { id: t.id, transaction_type: t.transaction_type, amount: t.amount, createdAt: t.createdAt,
        listing: { title: l?.title ?? "" }, boatOwner: { name: o?.name ?? "", surname: o?.surname ?? "" },
        listingTitle: l?.title ?? "", boatOwnerName: `${o?.name ?? ""} ${o?.surname ?? ""}` };
    }).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const old = (t: any) => Date.now() - new Date(t.createdAt).getTime() > 14 * 86400000;
    return { transactions: rows,
      releasedBalance: mine.filter(old).reduce((s, t) => s + t.amount, 0),
      unreleasedBalance: mine.filter((t) => !old(t)).reduce((s, t) => s + t.amount, 0) };
  }],

  // inquiries / bookings (state lives in the fake Firestore)
  ["inquiry", "POST", /^\/api\/inquiry\/inquiries$/, (c) => {
    const u = me(c);
    const l = db.listings.find((x) => x.id === Number(c.body.listing_id)) ?? fail(404, "Listing not found");
    const owner = db.users.find((x) => x.id === l!.user_id)!;
    const b = c.body;
    const [h, m] = String(b.departureTime ?? "10:00").split(":").map(Number);
    const ret = new Date(`${String(b.preferredDate).slice(0, 10)}T00:00:00`);
    ret.setHours((h || 0) + Math.floor(hoursOf(b.duration)), (m || 0) + (hoursOf(b.duration) % 1) * 60);
    const name = String(b.contactDetails?.name ?? "").split(" ");
    db.conversations.push({
      id: `m${uid()}`, messages: [],
      data: { status: "pending", listing_id: l!.id, participants: [u.id, owner.id],
        listingDetails: { id: l!.id, name: l!.title, image: l!.imageUrls[0] },
        clientDetails: { id: u.id, name: name[0] || u.name, surname: name.slice(1).join(" ") || u.surname, image: u.profilePicture },
        boatOwnerDetails: { id: owner.id, name: owner.name, surname: owner.surname, image: owner.profilePicture },
        booking_info: { tripType: b.tripType, duration: b.duration, preferredDate: b.preferredDate, departureTime: b.departureTime,
          returnDateTime: { seconds: Math.floor(ret.getTime() / 1000), nanoseconds: 0 }, groupSize: b.groupSize, additionalInfo: b.additionalInfo },
        createdAt: { seconds: Math.floor(Date.now() / 1000), nanoseconds: 0 } },
    });
    notifyFirestore();
    return { message: "Inquiry sent" };
  }],
  ["listing", "GET", /^\/api\/bookings\/inquiries\/user-inquiries$/, (c) => {
    const u = me(c);
    const out: any = { boatOwnerInquiries: [], clientInquiries: [] };
    for (const conv of db.conversations) {
      const d = conv.data;
      const asOwner = d.boatOwnerDetails.id === u.id, asClient = d.clientDetails.id === u.id;
      const flag = asOwner ? "_seenByOwner" : "_seenByClient";
      if (d[flag] || !((asOwner && d.status === "pending") || (asClient && d.status === "confirmed"))) continue;
      d[flag] = true;
      (asOwner ? out.boatOwnerInquiries : out.clientInquiries).push({ inquiryId: conv.id,
        data: { isBoatOwner: asOwner, boatOwnerDetails: d.boatOwnerDetails, clientDetails: d.clientDetails, booking_info: d.booking_info, offer: d.offer, status: d.status } });
    }
    save();
    return out;
  }],
  ["listing", "POST", /^\/api\/bookings\/from-inquiry\/([\w-]+)$/, (c) => {
    const d = conversation(c.m[1]).data;
    const price = db.listings.find((l) => l.id === d.listing_id)!.Prices[0].price_per_hour;
    const base = Math.round(price * hoursOf(d.booking_info.duration));
    const fee = Math.round(base * 0.1);
    return setStatus(c.m[1], "confirmed", { offer: { base_cost: base, payment_service_fee: fee, total_cost: base + fee }, captainName: `Capt. ${d.boatOwnerDetails.name}` });
  }],
  ["listing", "PATCH", /^\/api\/bookings\/inquiries\/([\w-]+)\/cancel$/, (c) => setStatus(c.m[1], "cancelled")],
  ["listing", "GET", /^\/api\/bookings\/inquiries\/([\w-]+)\/cancel\/user$/, (c) => setStatus(c.m[1], "cancelled")],
  ["listing", "PATCH", /^\/api\/bookings\/inquiries\/([\w-]+)\/finish$/, (c) => setStatus(c.m[1], "finished")],
  ["listing", "PATCH", /^\/api\/payment\/inquiry\/([\w-]+)$/, (c) => {
    const d = conversation(c.m[1]).data;
    db.transactions.push({ id: uid(), listing_id: d.listing_id, owner_id: d.boatOwnerDetails.id, client_id: d.clientDetails.id,
      transaction_type: "payment", amount: d.offer?.total_cost ?? 0, createdAt: new Date().toISOString() });
    return setStatus(c.m[1], "ongoing");
  }],
  ["listing", "POST", /^\/api\/review\/reviews\/([\w-]+)$/, (c) => {
    const u = me(c);
    const d = conversation(c.m[1]).data;
    const b = c.body.body ?? c.body;
    db.reviews.push({ id: uid(), listing_id: d.listing_id, user_id: u.id, review_content: b.review_content,
      communication: b.communication, departure_return: b.departure_return, listing_accuracy: b.listing_accuracy,
      route_experience: b.route_experience, vessel_equipment: b.vessel_equipment, value: b.communication, createdAt: new Date().toISOString() });
    const l = db.listings.find((x) => x.id === d.listing_id)!;
    const mine = db.reviews.filter((r) => r.listing_id === l.id);
    l.rating = avg(mine.map((r: any) => avg([r.communication, r.departure_return, r.listing_accuracy, r.route_experience, r.vessel_equipment])));
    save();
    return { message: "Review sent" };
  }],
];

const SERVICES: Record<string, string> = {
  "/m/users": "users", "/m/listing": "listing", "/m/category": "category", "/m/help": "help", "/m/inquiry": "inquiry",
};

export const mockAdapter: AxiosAdapter = async (config) => {
  const full = new URL(config.url ?? "", window.location.origin);
  (config.params ? Object.entries(config.params) : []).forEach(([k, v]) => full.searchParams.set(k, String(v)));
  const prefix = Object.keys(SERVICES).find((p) => full.pathname.startsWith(p));
  const svc = prefix ? SERVICES[prefix] : "";
  const path = prefix ? full.pathname.slice(prefix.length) : full.pathname;
  const method = (config.method ?? "get").toUpperCase();

  let body: any = config.data;
  if (typeof FormData !== "undefined" && body instanceof FormData) {
    const o: any = { __files: [] };
    body.forEach((v, k) => (v instanceof File ? o.__files.push(v) : (o[k] = v)));
    body = o;
  } else if (typeof body === "string") body = json(body, {});

  await new Promise((r) => setTimeout(r, 150)); // feel like a network call
  const respond = (status: number, data: any) => ({ data, status, statusText: String(status), headers: {}, config, request: {} });
  try {
    for (const [s, m, re, handler] of routes) {
      const match = s === svc && m === method && re.exec(path);
      if (!match) continue;
      return respond(200, await handler({ id: userIdOf(config), q: full.searchParams, rawQuery: full.search || config.url?.split("?")[1] || "", body, m: [...match] }));
    }
    fail(404, `Mock: no route for ${method} ${full.pathname}`);
  } catch (e) {
    if (!(e instanceof HttpError)) throw e;
    throw new AxiosError(e.message, String(e.status), config, {}, respond(e.status, e.data) as any);
  }
  throw new Error("unreachable");
};

export const installMock = () => {
  axios.defaults.adapter = mockAdapter;
  navigator.serviceWorker?.register("/mock-sw.js").catch(() => {});
};
