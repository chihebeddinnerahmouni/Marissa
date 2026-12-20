/* eslint-disable @typescript-eslint/no-explicit-any */
// Initial mock database. Shapes mirror what the real backend returns (see src/types).
// Image paths are relative to the service base URL, e.g. "boats/boat-02.jpg" -> /m/listing/boats/boat-02.jpg.
const day = 86400000;
const iso = (offsetDays: number) =>
  new Date(Date.now() + offsetDays * day).toISOString();
const ymd = (offsetDays: number) => iso(offsetDays).slice(0, 10);

export const categories = [
  { id: 1, name: "Yachts", arabic_name: "يخوت", image: "icons/yacht.svg" },
  { id: 2, name: "Sailboats", arabic_name: "قوارب شراعية", image: "icons/sailboat.svg" },
  { id: 3, name: "Speedboats", arabic_name: "قوارب سريعة", image: "icons/speedboat.svg" },
  { id: 4, name: "Catamarans", arabic_name: "قوارب كاتاماران", image: "icons/catamaran.svg" },
  { id: 5, name: "Fishing boats", arabic_name: "قوارب صيد", image: "icons/fishing.svg" },
  { id: 6, name: "Jet skis", arabic_name: "دراجات مائية", image: "icons/jetski.svg" },
];

export const regions = [
  { id: 1, name: "Jeddah", arabic_name: "جدة" },
  { id: 2, name: "Yanbu", arabic_name: "ينبع" },
  { id: 3, name: "Umluj", arabic_name: "أملج" },
  { id: 4, name: "Dammam", arabic_name: "الدمام" },
  { id: 5, name: "Al Khobar", arabic_name: "الخبر" },
  { id: 6, name: "Duba", arabic_name: "ضباء" },
];
const coords: Record<number, [number, number]> = {
  1: [21.543, 39.173], 2: [24.089, 38.063], 3: [25.021, 37.269],
  4: [26.392, 50.103], 5: [26.279, 50.208], 6: [27.351, 35.69],
};

export const features = [
  { id: 1, name: "Air conditioning", arabic_name: "تكييف" },
  { id: 2, name: "Sound system", arabic_name: "نظام صوت" },
  { id: 3, name: "Fishing gear", arabic_name: "معدات صيد" },
  { id: 4, name: "Snorkeling equipment", arabic_name: "معدات غطس" },
  { id: 5, name: "Kitchen", arabic_name: "مطبخ" },
  { id: 6, name: "Toilet", arabic_name: "دورة مياه" },
  { id: 7, name: "Sun deck", arabic_name: "سطح للتشمس" },
  { id: 8, name: "Wi-Fi", arabic_name: "واي فاي" },
  { id: 9, name: "Life jackets", arabic_name: "سترات نجاة" },
  { id: 10, name: "Water toys", arabic_name: "ألعاب مائية" },
].map((f) => ({ ...f, image: "", createdAt: iso(-200), updatedAt: iso(-200) }));

const user = (o: any) => ({
  address: null, block: false, contact: true, dateOfBirth: null,
  description: "", hasSubmissions: false, isAuthorized: "true",
  isBoatOwner: false, isVerified: true, languageSpoken: "arabic",
  lastLogin: null, password: "123456", phoneNumber: "+966500000000",
  preferences: null, profilePicture: "", role: "user", suspend: false,
  token: "", createdAt: iso(-300), updatedAt: iso(-10), ...o,
});
export const users = [
  user({ id: 1, name: "Faisal", surname: "Al-Harbi", email: "owner@mock.com", isBoatOwner: true, hasSubmissions: true, phoneNumber: "+966501111111" }),
  user({ id: 2, name: "Layla", surname: "Hassan", email: "user@mock.com", phoneNumber: "+966502222222" }),
  user({ id: 3, name: "Omar", surname: "Al-Qahtani", email: "omar@mock.com", isBoatOwner: true, hasSubmissions: true, phoneNumber: "+966503333333" }),
];

const lorem = [
  "Enjoy a relaxed day on the water with a licensed captain and a fully equipped vessel. Perfect for families, friends and special occasions.",
  "A comfortable and well-maintained boat with plenty of deck space, shade and everything you need for a memorable trip along the coast.",
  "Explore calm bays and hidden beaches, swim, snorkel or simply watch the sunset. Refreshments and safety equipment are on board.",
];
type L = [string, number, number, number, number, number, number[], number[], number];
// title, category, region, owner, guests, price/hour, images, features, rating
const listingRows: L[] = [
  ["Sea Breeze Sailing Yacht", 2, 1, 1, 8, 450, [2, 9, 7], [1, 5, 6, 7, 9], 4.6],
  ["Red Arrow Speedboat", 3, 1, 1, 6, 650, [16, 15, 1], [2, 9, 10], 4.2],
  ["Lagoon Dream Catamaran", 4, 2, 3, 12, 1100, [13, 14, 10], [1, 2, 4, 5, 6, 7, 8, 9], 4.9],
  ["Aquarius Motor Cruiser", 1, 1, 3, 10, 900, [5, 8, 3], [1, 2, 5, 6, 8, 9], 4.5],
  ["Coral Explorer", 5, 3, 1, 5, 300, [6, 3, 10], [3, 4, 9], 4.0],
  ["Old Harbour Sloop", 2, 4, 3, 6, 380, [7, 4, 2], [5, 7, 9], 4.3],
  ["Sunset Cruiser", 1, 5, 3, 14, 1200, [8, 5, 9], [1, 2, 5, 6, 7, 8, 9, 10], 4.8],
  ["Wave Rider Jet", 6, 1, 1, 2, 250, [15, 16, 13], [9], 4.1],
  ["Blue Lagoon Day Boat", 5, 6, 3, 8, 340, [6, 14, 2], [3, 4, 6, 9], 4.4],
  ["Pearl Catamaran", 4, 3, 3, 16, 1000, [4, 13, 9], [1, 2, 4, 5, 6, 7, 9, 10], 4.7],
  ["Silver Wind", 2, 2, 1, 6, 520, [9, 2, 7], [5, 6, 7, 9], 3.9],
  ["Gulf Express", 3, 4, 3, 8, 700, [1, 16, 15], [2, 6, 9, 10], 4.6],
];
const pad = (n: number) => String(n).padStart(2, "0");
export const listings = listingRows.map(([title, cat, reg, owner, guests, p, imgs, feats, rating], i) => {
  const id = i + 1;
  const [lat, lng] = coords[reg];
  return {
    id, title, description: lorem[i % lorem.length], rating, guests,
    latitude: lat + (i % 5) * 0.01, longitude: lng + (i % 3) * 0.01,
    validated: true, blocked: false, block_reason: null, user_id: owner,
    category_id: cat, region_id: reg,
    featureIds: feats,
    imageUrls: imgs.map((n) => `boats/boat-${pad(n)}.jpg`),
    Prices: [
      { id: id * 10, listing_id: id, price_per_hour: p, min_hours: 2, max_hours: 4, min_price: p * 2, max_price: p * 4,
        date_specific_price: [{ date: ymd(20 + i), price: Math.round(p * 1.4), min_hours: 3 }] },
      { id: id * 10 + 1, listing_id: id, price_per_hour: Math.round(p * 0.85), min_hours: 5, max_hours: 10,
        min_price: Math.round(p * 0.85) * 5, max_price: Math.round(p * 0.85) * 10, date_specific_price: [] as any[] },
    ],
    Availabilities: [
      { id: id * 10, listing_id: id, start_date: ymd(3 + i), end_date: ymd(4 + i), reserved: true },
      { id: id * 10 + 1, listing_id: id, start_date: ymd(14 + i), end_date: ymd(16 + i), reserved: true },
    ],
    createdAt: iso(-120 + i * 5), updatedAt: iso(-i * 2),
  };
});

const reviewTexts = [
  "Amazing trip! The captain was friendly and the boat was spotless.",
  "Great value for money. We will definitely book again.",
  "Beautiful boat and a very smooth experience from start to finish.",
  "The kids loved it. Highly recommended for families.",
];
export const reviews = listings.flatMap((l) =>
  (l.id % 3 === 0 ? [] : [0, 1, 2].slice(0, 1 + (l.id % 3))).map((k) => ({
    id: l.id * 10 + k, listing_id: l.id, user_id: 2,
    review_content: reviewTexts[(l.id + k) % reviewTexts.length],
    communication: 5 - (k % 2), departure_return: 4 + (k % 2), listing_accuracy: 5,
    route_experience: 4 + ((l.id + k) % 2), vessel_equipment: 4 + (k % 2), value: 5,
    createdAt: iso(-30 - k * 9),
  }))
);

export const favourites = [{ user_id: 2, listing_id: 3 }, { user_id: 2, listing_id: 7 }];

export const helpCategories = [
  { id: 1, name: "Getting started", arabic_name: "البدء" },
  { id: 2, name: "Booking & payments", arabic_name: "الحجز والدفع" },
  { id: 3, name: "Owners", arabic_name: "الملاك" },
  { id: 4, name: "Safety", arabic_name: "السلامة" },
];
export const helpQuestions = [
  { id: 1, category_id: 1, question: "How do I book a boat?", answer: "Pick a boat, send an inquiry with your date, group size and trip length, and wait for the owner's offer." },
  { id: 2, category_id: 1, question: "Do I need an account?", answer: "You can browse without one, but you need an account to send inquiries and save favourites." },
  { id: 3, category_id: 2, question: "When do I pay?", answer: "Once the owner confirms your inquiry you pay from the inbox. The money is released to the owner after the trip." },
  { id: 4, category_id: 2, question: "Can I cancel an inquiry?", answer: "Yes, you can cancel from the inquiry page before the trip starts." },
  { id: 5, category_id: 3, question: "How do I list my boat?", answer: "Open 'List your boat', answer a few questions, upload your documents and wait for approval." },
  { id: 6, category_id: 4, question: "Is safety equipment included?", answer: "Every listed boat must carry life jackets for all guests and a first-aid kit." },
];

export const submissions = [
  { id: 1, user_id: 1, status: "Approved", business_type: "individual", city: "Jeddah", boat_type: "Sailboats", category: { name: "Sailboats", arabic_name: "قوارب شراعية" }, createdAt: iso(-150) },
  { id: 2, user_id: 2, status: "Document", business_type: "individual", city: "Dammam", boat_type: "Speedboats", category: { name: "Speedboats", arabic_name: "قوارب سريعة" }, createdAt: iso(-3) },
];

export const transactions = [
  { id: 1, listing_id: 1, owner_id: 1, client_id: 2, transaction_type: "payment", amount: 1350, createdAt: iso(-40) },
  { id: 2, listing_id: 2, owner_id: 1, client_id: 2, transaction_type: "payment", amount: 1950, createdAt: iso(-22) },
  { id: 3, listing_id: 5, owner_id: 1, client_id: 2, transaction_type: "payment", amount: 900, createdAt: iso(-9) },
];

// ---- Firestore-like conversations (inbox) ----
const sec = (offsetMin: number) => ({ seconds: Math.floor((Date.now() + offsetMin * 60000) / 1000), nanoseconds: 0 });
const conv = (id: string, listingId: number, status: string, extra: any = {}) => {
  const l = listings.find((x) => x.id === listingId)!;
  const owner = users.find((u) => u.id === l.user_id)!;
  const client = users[1];
  return {
    id,
    data: {
      status, listing_id: listingId, participants: [client.id, owner.id],
      listingDetails: { id: listingId, name: l.title, image: l.imageUrls[0] },
      clientDetails: { id: client.id, name: client.name, surname: client.surname, image: "" },
      boatOwnerDetails: { id: owner.id, name: owner.name, surname: owner.surname, image: "" },
      booking_info: {
        tripType: "same day", duration: { hours: 4, minutes: 0, nights: 0 },
        preferredDate: ymd(9), departureTime: "10:00", returnDateTime: { seconds: Math.floor(new Date(`${ymd(9)}T14:00:00`).getTime() / 1000), nanoseconds: 0 },
        groupSize: { adults: 4, seniors: 1, children: 2, infants: 0 }, additionalInfo: "Birthday celebration, a cake on board would be great.",
      },
      createdAt: sec(-60 * 24), ...extra,
    },
  };
};
const offerFor = (listingId: number, hours = 4) => {
  const p = listings.find((l) => l.id === listingId)!.Prices[0].price_per_hour;
  const base = p * hours;
  const fee = Math.round(base * 0.1);
  return { base_cost: base, payment_service_fee: fee, total_cost: base + fee };
};
const msg = (senderId: number, text: string, offsetMin: number) => ({
  data: { senderId, senderName: senderId === 2 ? "Layla Hassan" : "Owner", message: text, timestamp: sec(offsetMin) },
});
export const conversations = [
  { ...conv("c1", 1, "pending"), messages: [msg(2, "Hello! Is the boat free on that date?", -300)] },
  { ...conv("c2", 3, "confirmed", { offer: offerFor(3), captainName: "Capt. Yusuf" }), messages: [msg(2, "Hi, can you confirm the departure time?", -2000), msg(3, "Yes, 10:00 at the main marina.", -1900)] },
  { ...conv("c3", 5, "ongoing", { offer: offerFor(5), captainName: "Capt. Hamad" }), messages: [msg(1, "See you tomorrow morning at the dock.", -200)] },
  { ...conv("c4", 2, "finished", { offer: offerFor(2), captainName: "Capt. Salem" }), messages: [msg(2, "Thank you, great trip!", -4000)] },
  { ...conv("c5", 4, "cancelled", { offer: offerFor(4) }), messages: [] },
];
