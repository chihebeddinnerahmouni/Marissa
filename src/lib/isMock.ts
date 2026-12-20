// VITE_IS_MOCK=true (run `npm run dev:mock`) -> axios and Firestore are served
// from src/mock instead of the real backend, so the app runs without any server.
export const isMock: boolean = import.meta.env.VITE_IS_MOCK === "true";
