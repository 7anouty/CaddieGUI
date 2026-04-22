import type { Client, Employe } from "@/interfaces/interfaces";

/** Set `EXPO_PUBLIC_OFFLINE_DEMO=false` in `.env` to disable demo logins in production builds. */
export const OFFLINE_DEMO_ENABLED =
  process.env.EXPO_PUBLIC_OFFLINE_DEMO !== "false";

export const DEMO_MODE_KEY = "caddie_offline_demo";

/** Same storage key as UserContext — full client/employe session JSON. */
export const SESSION_KEY = "caddie_session";

export const DEMO_CREDENTIALS = {
  client: { username: "demo_client", password: "demo12" },
  employe: { username: "demo_staff", password: "demo12" },
} as const;

export type DemoSession =
  | { type: "client"; client: Client }
  | { type: "employe"; employe: Employe };

const now = () => new Date().toISOString();

export function matchOfflineDemo(
  username: string,
  password: string,
): "client" | "employe" | null {
  if (!OFFLINE_DEMO_ENABLED) return null;
  const u = username.trim();
  if (
    u === DEMO_CREDENTIALS.client.username &&
    password === DEMO_CREDENTIALS.client.password
  ) {
    return "client";
  }
  if (
    u === DEMO_CREDENTIALS.employe.username &&
    password === DEMO_CREDENTIALS.employe.password
  ) {
    return "employe";
  }
  return null;
}

function makeDemoClient(): Client {
  const username = DEMO_CREDENTIALS.client.username;
  return {
    idUtilisateur: "offline-demo-client",
    idClient: "offline-demo-client-c1",
    nom: "Demo",
    prenom: "Client",
    points: 120,
    email: "demo.client@example.local",
    numTelephone: "0612345678",
    username,
    password: "",
    role: "client",
    createdAt: now(),
    updatedAt: now(),
    listeAchats: [],
    favoris: [],
    Coupons: [],
    purchaseHistory: [],
    preferences: [],
    allergies: [],
    preferencesStatus: "done",
  } as Client;
}

function makeDemoEmploye(): Employe {
  const username = DEMO_CREDENTIALS.employe.username;
  return {
    idUtilisateur: "offline-demo-staff",
    idEmploye: "offline-demo-emp-1",
    nom: "Demo",
    prenom: "Caissier",
    points: 0,
    email: "demo.staff@example.local",
    numTelephone: "0698765432",
    username,
    password: "",
    role: "employe",
    createdAt: now(),
    updatedAt: now(),
    poste: "Caissier",
  };
}

export function buildDemoSession(role: "client" | "employe"): DemoSession {
  if (role === "client") {
    return { type: "client", client: makeDemoClient() };
  }
  return { type: "employe", employe: makeDemoEmploye() };
}

export function userIdFromDemoSession(session: DemoSession): string {
  if (session.type === "client") {
    return session.client.idUtilisateur;
  }
  return session.employe.idUtilisateur;
}
