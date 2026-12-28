import crypto from "crypto";
import fs from "fs";
import path from "path";
import { Firestore } from "@google-cloud/firestore";
import type {
  CreateCustomerResponseRequest,
  CreateOfferRequest,
  CustomerResponse,
  CustomerResponseAction,
  GapItem,
  Offer,
} from "./types";

export type StorageMode = "firestore" | "local";

interface LocalStoreData {
  offers: Record<string, Offer>;
  gaps: Record<string, GapItem[]>;
  responses: Record<string, CustomerResponse[]>;
}

const globalForShowMe = globalThis as unknown as {
  __showMeFirestore?: Firestore;
  __showMeLocalStore?: LocalStoreData;
};

// Unambiguous lowercase alphanumeric alphabet for short shareable IDs
const ID_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
// Unambiguous uppercase alphanumeric alphabet for human-friendly reference codes
const REF_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;

function generateShortId(length = 8): string {
  const bytes = crypto.randomBytes(length);
  let id = "";
  for (let i = 0; i < length; i++) {
    id += ID_ALPHABET[bytes[i] % ID_ALPHABET.length];
  }
  return id;
}

function generateReferenceCode(): string {
  const bytes = crypto.randomBytes(4);
  let suffix = "";
  for (let i = 0; i < 4; i++) {
    suffix += REF_ALPHABET[bytes[i] % REF_ALPHABET.length];
  }
  return `SM-${suffix}`;
}

function detectFirstEmail(content: string): string | undefined {
  const match = content.match(EMAIL_REGEX);
  if (!match) {
    return undefined;
  }
  return match[0].trim().slice(0, 120);
}

function cleanOptionalString(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function getStorageMode(): StorageMode {
  const useFirestore =
    Boolean(process.env.GOOGLE_CLOUD_PROJECT) &&
    (Boolean(process.env.K_SERVICE) || process.env.USE_FIRESTORE === "true");
  return useFirestore ? "firestore" : "local";
}

function getFirestoreClient(): Firestore {
  if (!globalForShowMe.__showMeFirestore) {
    globalForShowMe.__showMeFirestore = new Firestore({
      projectId: process.env.GOOGLE_CLOUD_PROJECT,
    });
  }
  return globalForShowMe.__showMeFirestore;
}

function getLocalStorePath(): string {
  return path.join(process.cwd(), ".local-data", "store.json");
}

function getLocalStore(): LocalStoreData {
  if (globalForShowMe.__showMeLocalStore) {
    if (!globalForShowMe.__showMeLocalStore.responses) {
      globalForShowMe.__showMeLocalStore.responses = {};
    }
    return globalForShowMe.__showMeLocalStore;
  }

  let initial: LocalStoreData = { offers: {}, gaps: {}, responses: {} };
  try {
    const storePath = getLocalStorePath();
    if (fs.existsSync(storePath)) {
      const raw = fs.readFileSync(storePath, "utf-8");
      const parsed = JSON.parse(raw) as Partial<LocalStoreData>;
      if (parsed && typeof parsed === "object") {
        initial = {
          offers:
            parsed.offers && typeof parsed.offers === "object"
              ? parsed.offers
              : {},
          gaps:
            parsed.gaps && typeof parsed.gaps === "object" ? parsed.gaps : {},
          responses:
            parsed.responses && typeof parsed.responses === "object"
              ? parsed.responses
              : {},
        };
      }
    }
  } catch {
    // Fall back cleanly to pure in-memory store if file is unreadable/corrupted
    initial = { offers: {}, gaps: {}, responses: {} };
  }

  globalForShowMe.__showMeLocalStore = initial;
  return initial;
}

function persistLocalStore(store: LocalStoreData): void {
  try {
    const storePath = getLocalStorePath();
    const dir = path.dirname(storePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(storePath, JSON.stringify(store, null, 2), "utf-8");
  } catch {
    // Read-only filesystem: silently keep operating purely in memory
  }
}

function sanitizeId(id: string): string | null {
  const trimmed = id.trim();
  if (!trimmed || trimmed.includes("/") || trimmed.length > 128) {
    return null;
  }
  return trimmed;
}

export function isOfferExpired(offer: Offer): boolean {
  if (!offer.expires_at) {
    return false;
  }
  const expiresAtMs = Date.parse(offer.expires_at);
  return Number.isFinite(expiresAtMs) && Date.now() > expiresAtMs;
}

export async function createOffer(input: CreateOfferRequest): Promise<Offer> {
  const id = generateShortId(8);
  const title =
    typeof input.title === "string" && input.title.trim().length > 0
      ? input.title.trim()
      : "Untitled Offer";
  const businessName =
    typeof input.business_name === "string" &&
    input.business_name.trim().length > 0
      ? input.business_name.trim()
      : "Business";
  const content = input.content.trim();

  const expiresAt =
    typeof input.expires_in_days === "number" &&
    Number.isFinite(input.expires_in_days) &&
    input.expires_in_days >= 1 &&
    input.expires_in_days <= 365
      ? new Date(Date.now() + input.expires_in_days * 86_400_000).toISOString()
      : undefined;

  const contactWhatsapp = cleanOptionalString(input.contact_whatsapp);
  const contactEmail =
    cleanOptionalString(input.contact_email) ?? detectFirstEmail(content);
  const nextStepUrl = cleanOptionalString(input.next_step_url);
  const nextStepLabel = cleanOptionalString(input.next_step_label);

  // Omit undefined keys cleanly so Firestore never rejects undefined values
  const offer: Offer = {
    id,
    title,
    business_name: businessName,
    content,
    created_at: new Date().toISOString(),
    ...(expiresAt ? { expires_at: expiresAt } : {}),
    ...(contactWhatsapp ? { contact_whatsapp: contactWhatsapp } : {}),
    ...(contactEmail ? { contact_email: contactEmail } : {}),
    ...(nextStepUrl ? { next_step_url: nextStepUrl } : {}),
    ...(nextStepLabel ? { next_step_label: nextStepLabel } : {}),
  };

  if (getStorageMode() === "firestore") {
    const db = getFirestoreClient();
    await db.collection("offers").doc(offer.id).set(offer);
    return offer;
  }

  const store = getLocalStore();
  store.offers[offer.id] = offer;
  if (!store.gaps[offer.id]) {
    store.gaps[offer.id] = [];
  }
  if (!store.responses[offer.id]) {
    store.responses[offer.id] = [];
  }
  persistLocalStore(store);
  return { ...offer };
}

export async function getOffer(offerId: string): Promise<Offer | null> {
  const safeId = sanitizeId(offerId);
  if (!safeId) {
    return null;
  }

  if (getStorageMode() === "firestore") {
    const db = getFirestoreClient();
    const snap = await db.collection("offers").doc(safeId).get();
    if (!snap.exists) {
      return null;
    }
    const data = snap.data();
    if (!data) {
      return null;
    }
    const expiresAt = cleanOptionalString(data.expires_at);
    const contactWhatsapp = cleanOptionalString(data.contact_whatsapp);
    const contactEmail = cleanOptionalString(data.contact_email);
    const nextStepUrl = cleanOptionalString(data.next_step_url);
    const nextStepLabel = cleanOptionalString(data.next_step_label);

    return {
      id: typeof data.id === "string" ? data.id : snap.id,
      title: typeof data.title === "string" ? data.title : "Untitled Offer",
      business_name:
        typeof data.business_name === "string" ? data.business_name : "Business",
      content: typeof data.content === "string" ? data.content : "",
      created_at:
        typeof data.created_at === "string"
          ? data.created_at
          : new Date().toISOString(),
      ...(expiresAt ? { expires_at: expiresAt } : {}),
      ...(contactWhatsapp ? { contact_whatsapp: contactWhatsapp } : {}),
      ...(contactEmail ? { contact_email: contactEmail } : {}),
      ...(nextStepUrl ? { next_step_url: nextStepUrl } : {}),
      ...(nextStepLabel ? { next_step_label: nextStepLabel } : {}),
    };
  }

  const store = getLocalStore();
  const found = store.offers[safeId];
  return found ? { ...found } : null;
}

export async function addGap(
  offerId: string,
  question: string,
  detectedLanguage: string
): Promise<GapItem> {
  const safeId = sanitizeId(offerId);
  if (!safeId) {
    throw new Error("Invalid offerId");
  }

  const gap: GapItem = {
    id: `gap_${generateShortId(8)}`,
    offer_id: safeId,
    question: question.trim(),
    detected_language:
      typeof detectedLanguage === "string" && detectedLanguage.trim().length > 0
        ? detectedLanguage.trim()
        : "Unknown",
    created_at: new Date().toISOString(),
    resolved: false,
  };

  if (getStorageMode() === "firestore") {
    const db = getFirestoreClient();
    await db
      .collection("offers")
      .doc(safeId)
      .collection("gaps")
      .doc(gap.id)
      .set(gap);
    return gap;
  }

  const store = getLocalStore();
  if (!store.gaps[safeId]) {
    store.gaps[safeId] = [];
  }
  store.gaps[safeId].unshift(gap);
  persistLocalStore(store);
  return { ...gap };
}

export async function getGaps(offerId: string): Promise<GapItem[]> {
  const safeId = sanitizeId(offerId);
  if (!safeId) {
    return [];
  }

  if (getStorageMode() === "firestore") {
    const db = getFirestoreClient();
    const snap = await db
      .collection("offers")
      .doc(safeId)
      .collection("gaps")
      .orderBy("created_at", "desc")
      .get();

    return snap.docs.map((doc) => {
      const data = doc.data();
      return {
        id: typeof data.id === "string" ? data.id : doc.id,
        offer_id: typeof data.offer_id === "string" ? data.offer_id : safeId,
        question: typeof data.question === "string" ? data.question : "",
        detected_language:
          typeof data.detected_language === "string"
            ? data.detected_language
            : "Unknown",
        created_at:
          typeof data.created_at === "string"
            ? data.created_at
            : new Date().toISOString(),
        resolved: Boolean(data.resolved),
      };
    });
  }

  const store = getLocalStore();
  const gaps = store.gaps[safeId] ?? [];
  return [...gaps]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((g) => ({ ...g }));
}

export async function updateGapResolved(
  offerId: string,
  gapId: string,
  resolved: boolean
): Promise<GapItem | null> {
  const safeOfferId = sanitizeId(offerId);
  const safeGapId = sanitizeId(gapId);
  if (!safeOfferId || !safeGapId) {
    return null;
  }

  if (getStorageMode() === "firestore") {
    const db = getFirestoreClient();
    const ref = db
      .collection("offers")
      .doc(safeOfferId)
      .collection("gaps")
      .doc(safeGapId);

    const snap = await ref.get();
    if (!snap.exists) {
      return null;
    }

    await ref.update({ resolved });
    const data = snap.data() ?? {};
    return {
      id: typeof data.id === "string" ? data.id : snap.id,
      offer_id:
        typeof data.offer_id === "string" ? data.offer_id : safeOfferId,
      question: typeof data.question === "string" ? data.question : "",
      detected_language:
        typeof data.detected_language === "string"
          ? data.detected_language
          : "Unknown",
      created_at:
        typeof data.created_at === "string"
          ? data.created_at
          : new Date().toISOString(),
      resolved,
    };
  }

  const store = getLocalStore();
  const list = store.gaps[safeOfferId];
  if (!list) {
    return null;
  }
  const target = list.find((item) => item.id === safeGapId);
  if (!target) {
    return null;
  }
  target.resolved = resolved;
  persistLocalStore(store);
  return { ...target };
}

function hydrateCustomerResponse(
  data: Record<string, unknown>,
  fallbackId: string,
  fallbackOfferId: string
): CustomerResponse {
  const action: CustomerResponseAction =
    data.action === "accepted" ? "accepted" : "callback_requested";
  const note = cleanOptionalString(data.note);

  return {
    id: typeof data.id === "string" ? data.id : fallbackId,
    offer_id: typeof data.offer_id === "string" ? data.offer_id : fallbackOfferId,
    action,
    customer_name:
      typeof data.customer_name === "string" ? data.customer_name : "",
    customer_contact:
      typeof data.customer_contact === "string" ? data.customer_contact : "",
    ...(note ? { note } : {}),
    reference_code:
      typeof data.reference_code === "string"
        ? data.reference_code
        : generateReferenceCode(),
    created_at:
      typeof data.created_at === "string"
        ? data.created_at
        : new Date().toISOString(),
    followed_up: Boolean(data.followed_up),
  };
}

export async function addCustomerResponse(
  offerId: string,
  input: CreateCustomerResponseRequest
): Promise<CustomerResponse> {
  const safeId = sanitizeId(offerId);
  if (!safeId) {
    throw new Error("Invalid offerId");
  }

  const note = cleanOptionalString(input.note);
  const response: CustomerResponse = {
    id: generateShortId(8),
    offer_id: safeId,
    action: input.action,
    customer_name: input.customer_name.trim(),
    customer_contact: input.customer_contact.trim(),
    ...(note ? { note } : {}),
    reference_code: generateReferenceCode(),
    created_at: new Date().toISOString(),
    followed_up: false,
  };

  if (getStorageMode() === "firestore") {
    const db = getFirestoreClient();
    await db
      .collection("offers")
      .doc(safeId)
      .collection("responses")
      .doc(response.id)
      .set(response);
    return response;
  }

  const store = getLocalStore();
  if (!store.responses[safeId]) {
    store.responses[safeId] = [];
  }
  store.responses[safeId].unshift(response);
  persistLocalStore(store);
  return { ...response };
}

export async function getCustomerResponses(
  offerId: string
): Promise<CustomerResponse[]> {
  const safeId = sanitizeId(offerId);
  if (!safeId) {
    return [];
  }

  if (getStorageMode() === "firestore") {
    const db = getFirestoreClient();
    const snap = await db
      .collection("offers")
      .doc(safeId)
      .collection("responses")
      .orderBy("created_at", "desc")
      .get();

    return snap.docs.map((doc) =>
      hydrateCustomerResponse(
        doc.data() as Record<string, unknown>,
        doc.id,
        safeId
      )
    );
  }

  const store = getLocalStore();
  const responses = store.responses[safeId] ?? [];
  return [...responses]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((r) => ({ ...r }));
}

export async function updateResponseFollowedUp(
  offerId: string,
  responseId: string,
  followedUp: boolean
): Promise<CustomerResponse | null> {
  const safeOfferId = sanitizeId(offerId);
  const safeResponseId = sanitizeId(responseId);
  if (!safeOfferId || !safeResponseId) {
    return null;
  }

  if (getStorageMode() === "firestore") {
    const db = getFirestoreClient();
    const ref = db
      .collection("offers")
      .doc(safeOfferId)
      .collection("responses")
      .doc(safeResponseId);

    const snap = await ref.get();
    if (!snap.exists) {
      return null;
    }

    await ref.update({ followed_up: followedUp });
    const data = (snap.data() ?? {}) as Record<string, unknown>;
    return {
      ...hydrateCustomerResponse(data, snap.id, safeOfferId),
      followed_up: followedUp,
    };
  }

  const store = getLocalStore();
  const list = store.responses[safeOfferId];
  if (!list) {
    return null;
  }
  const target = list.find((item) => item.id === safeResponseId);
  if (!target) {
    return null;
  }
  target.followed_up = followedUp;
  persistLocalStore(store);
  return { ...target };
}

export async function deleteOffer(offerId: string): Promise<boolean> {
  const safeId = sanitizeId(offerId);
  if (!safeId) {
    return false;
  }

  if (getStorageMode() === "firestore") {
    const db = getFirestoreClient();
    const offerRef = db.collection("offers").doc(safeId);
    const offerSnap = await offerRef.get();
    if (!offerSnap.exists) {
      return false;
    }

    const [gapsSnap, responsesSnap] = await Promise.all([
      offerRef.collection("gaps").get(),
      offerRef.collection("responses").get(),
    ]);

    const refsToDelete = [
      ...gapsSnap.docs.map((doc) => doc.ref),
      ...responsesSnap.docs.map((doc) => doc.ref),
      offerRef,
    ];

    const BATCH_LIMIT = 450;
    for (let i = 0; i < refsToDelete.length; i += BATCH_LIMIT) {
      const batch = db.batch();
      const chunk = refsToDelete.slice(i, i + BATCH_LIMIT);
      for (const ref of chunk) {
        batch.delete(ref);
      }
      await batch.commit();
    }

    return true;
  }

  const store = getLocalStore();
  if (!store.offers[safeId]) {
    return false;
  }

  delete store.offers[safeId];
  delete store.gaps[safeId];
  delete store.responses[safeId];
  persistLocalStore(store);
  return true;
}
