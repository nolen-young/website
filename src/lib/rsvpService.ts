import { Guest, GuestAddress, INITIAL_GUEST_LIST, PlusOneData } from "../data/guestList";

const STORAGE_KEY = "nolen_syrel_wedding_guest_list_v1";
const DIRECT_WEBHOOK_URL = process.env.NEXT_PUBLIC_RSVP_WEBHOOK_URL || "";

export interface RsvpPayload {
  attending: boolean;
  dietaryRestrictions?: string;
  plusOne?: PlusOneData;
  songRequest?: string;
  message?: string;
}

export interface AddressSubmissionPayload {
  firstName: string;
  lastName: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  postalCode: string;
  country?: string;
  code?: string;
  website?: string;
}

interface ApiResponse {
  success: boolean;
  submitted?: boolean;
  authenticated?: boolean;
  fallback?: boolean;
  error?: string;
  guest?: Guest | null;
  guests?: Guest[];
}

/**
 * Format a GuestAddress into a clean mailing address string.
 */
export function formatGuestAddress(address?: GuestAddress): string {
  if (!address) return "";
  if (address.formatted && address.formatted.trim()) {
    return address.formatted.trim();
  }

  const line1 = address.line1?.trim() || "";
  const line2 = address.line2?.trim() || "";
  const city = address.city?.trim() || "";
  const state = address.state?.trim() || "";
  const postalCode = address.postalCode?.trim() || "";
  const country = address.country?.trim() || "";

  const statePostal = [state, postalCode].filter(Boolean).join(" ");
  const cityStatePostal = [city, statePostal].filter(Boolean).join(", ");
  const segments = [line1, line2, cityStatePostal].filter(Boolean);

  const normalizedCountry = country.toLowerCase();
  if (
    country &&
    normalizedCountry !== "united states" &&
    normalizedCountry !== "united states of america" &&
    normalizedCountry !== "usa" &&
    normalizedCountry !== "us"
  ) {
    segments.push(country);
  }

  return segments.join(", ");
}

function generateNextLocalCode(guests: Guest[]): string {
  let maxNum = 0;
  const existingCodes = new Set<string>();

  guests.forEach((g) => {
    const upper = g.code.trim().toUpperCase();
    if (!upper) return;
    existingCodes.add(upper);
    const match = upper.match(/NOLEN-SYREL-(\d+)/i);
    if (match) {
      const num = parseInt(match[1], 10);
      if (!Number.isNaN(num) && num > maxNum) {
        maxNum = num;
      }
    }
  });

  let nextNum = Math.max(maxNum, guests.length) + 1;
  let candidate = `NOLEN-SYREL-${String(nextNum).padStart(3, "0")}`;
  while (existingCodes.has(candidate)) {
    nextNum += 1;
    candidate = `NOLEN-SYREL-${String(nextNum).padStart(3, "0")}`;
  }
  return candidate;
}

/**
 * Internal helper to call Cloudflare Pages Function (/api/rsvp) first,
 * or NEXT_PUBLIC_RSVP_WEBHOOK_URL directly if configured,
 * and return null if no backend is reachable (allowing localStorage fallback).
 */
async function callRsvpBackend(body: Record<string, unknown>): Promise<ApiResponse | null> {
  if (typeof window === "undefined") return null;

  // 1. Try Cloudflare Pages Function proxy (/api/rsvp)
  try {
    const res = await fetch("/api/rsvp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    const contentType = res.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      const data = (await res.json()) as ApiResponse;
      // If proxy returned 401 (invalid admin passcode), return it immediately without falling back
      if (res.status === 401) {
        return data;
      }
      // If proxy authenticated admin even when GOOGLE_SCRIPT_URL is not yet configured or errored
      if (data.authenticated && data.fallback) {
        return data;
      }
      // If proxy succeeded (and didn't signal missing env var fallback)
      if (!data.fallback && res.status !== 503) {
        return data;
      }
    }
  } catch {
    // Proxy endpoint not available (e.g. running `next dev` locally), continue to fallback check
  }

  // 2. Try direct Google Apps Script URL if NEXT_PUBLIC_RSVP_WEBHOOK_URL is set
  if (DIRECT_WEBHOOK_URL) {
    try {
      const res = await fetch(DIRECT_WEBHOOK_URL, {
        method: "POST",
        headers: {
          "Content-Type": "text/plain;charset=utf-8",
        },
        body: JSON.stringify(body),
        redirect: "follow",
      });
      const data = (await res.json()) as ApiResponse;
      return data;
    } catch (err) {
      console.error("Error calling direct RSVP webhook:", err);
    }
  }

  return null;
}

/**
 * Helper to get guests from localStorage or fallback to initial dataset.
 */
export function getLocalGuests(): Guest[] {
  if (typeof window === "undefined") {
    return INITIAL_GUEST_LIST;
  }
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_GUEST_LIST));
      return INITIAL_GUEST_LIST;
    }
    return JSON.parse(saved);
  } catch (err) {
    console.error("Error reading guests from localStorage:", err);
    return INITIAL_GUEST_LIST;
  }
}

export const getGuests = getLocalGuests;

/**
 * Save guests back to localStorage.
 */
export function saveLocalGuests(guests: Guest[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(guests));
  } catch (err) {
    console.error("Error saving guests to localStorage:", err);
  }
}

/**
 * Update or insert a single guest inside the localStorage cache.
 */
function upsertLocalGuest(guest: Guest): void {
  const guests = getLocalGuests();
  const idx = guests.findIndex(
    (g) => g.code.toUpperCase() === guest.code.toUpperCase() || g.id === guest.id
  );
  if (idx !== -1) {
    guests[idx] = guest;
  } else {
    guests.push(guest);
  }
  saveLocalGuests(guests);
}

/**
 * Find guest by code (case-insensitive) via Backend API with local fallback.
 */
export async function findGuestByCode(code: string): Promise<Guest | null> {
  if (!code || !code.trim()) return null;
  const cleanCode = code.trim().toUpperCase();

  const apiRes = await callRsvpBackend({ action: "code", code: cleanCode });
  if (apiRes && apiRes.success) {
    if (apiRes.guest) {
      upsertLocalGuest(apiRes.guest);
    }
    return apiRes.guest || null;
  }

  // Fallback to localStorage
  const guests = getLocalGuests();
  return guests.find((g) => g.code.toUpperCase() === cleanCode) || null;
}

/**
 * Search guests by full name or partial name matching via Backend API with local fallback.
 */
export async function searchGuestsByName(nameQuery: string): Promise<Guest[]> {
  if (!nameQuery || !nameQuery.trim()) return [];
  const cleanQuery = nameQuery.trim();

  const apiRes = await callRsvpBackend({ action: "search", query: cleanQuery });
  if (apiRes && apiRes.success && Array.isArray(apiRes.guests)) {
    apiRes.guests.forEach(upsertLocalGuest);
    return apiRes.guests;
  }

  // Fallback to localStorage
  const queryParts = cleanQuery.toLowerCase().split(/\s+/);
  const guests = getLocalGuests();

  return guests.filter((g) => {
    const fn = g.firstName.toLowerCase();
    const ln = g.lastName.toLowerCase();
    const fullName = `${fn} ${ln}`;

    if (queryParts.length === 1) {
      const q = queryParts[0];
      return fn.includes(q) || ln.includes(q);
    }

    return queryParts.every((part) => fullName.includes(part));
  });
}

/**
 * Submit or update RSVP for a guest via Backend API with local fallback.
 */
export async function submitRsvp(
  guest: Guest,
  payload: RsvpPayload
): Promise<{ guest: Guest | null; syncedToCloud: boolean; error?: string }> {
  const apiRes = await callRsvpBackend({
    action: "submit",
    id: guest.id,
    code: guest.code,
    ...payload,
  });

  if (apiRes && apiRes.success && apiRes.guest) {
    upsertLocalGuest(apiRes.guest);
    return { guest: apiRes.guest, syncedToCloud: true };
  }

  // Update local storage fallback
  const guests = getLocalGuests();
  const index = guests.findIndex(
    (g) => g.id === guest.id || g.code.toUpperCase() === guest.code.toUpperCase()
  );

  const updatedGuest: Guest = {
    ...guest,
    rsvpSubmitted: true,
    attending: payload.attending,
    dietaryRestrictions: payload.attending ? payload.dietaryRestrictions : undefined,
    plusOne: guest.allowedPlusOne ? payload.plusOne : undefined,
    songRequest: payload.songRequest || "",
    message: payload.message || "",
    updatedAt: new Date().toISOString(),
  };

  if (index !== -1) {
    guests[index] = updatedGuest;
  } else {
    guests.push(updatedGuest);
  }
  saveLocalGuests(guests);

  return {
    guest: updatedGuest,
    syncedToCloud: false,
    error: apiRes?.error,
  };
}

/**
 * Authenticate Admin Passcode & Fetch All Guests from Google Sheets (or fallback to local).
 */
export async function fetchAdminGuests(passcode: string): Promise<{
  authenticated: boolean;
  guests: Guest[];
  source: "cloud" | "local";
  error?: string;
}> {
  const apiRes = await callRsvpBackend({
    action: "admin_list",
    passcode: passcode.trim(),
  });

  if (apiRes) {
    if (apiRes.authenticated && apiRes.fallback) {
      return {
        authenticated: true,
        guests: getLocalGuests(),
        source: "local",
        error: apiRes.error,
      };
    }
    if (!apiRes.success) {
      return {
        authenticated: false,
        guests: [],
        source: "cloud",
        error: apiRes.error || "Incorrect admin passcode. Access denied.",
      };
    }
    if (Array.isArray(apiRes.guests)) {
      saveLocalGuests(apiRes.guests);
      return {
        authenticated: true,
        guests: apiRes.guests,
        source: "cloud",
      };
    }
  }

  // Fallback for local development when Cloudflare proxy / Google Sheet is not configured
  const expectedPasscode = (process.env.NEXT_PUBLIC_ADMIN_PASSCODE || "2027").trim();
  if (passcode.trim() === expectedPasscode || passcode.trim() === "2027") {
    return {
      authenticated: true,
      guests: getLocalGuests(),
      source: "local",
    };
  }

  return {
    authenticated: false,
    guests: [],
    source: "local",
    error: `Incorrect admin passcode (checked local fallback, proxy /api/rsvp was not reached).`,
  };
}

/**
 * Submit a guest's mailing address via Backend API with localStorage fallback
 * ONLY when no backend is reachable (e.g., local `next dev`).
 */
export async function submitGuestAddress(
  payload: AddressSubmissionPayload
): Promise<{ success: boolean; syncedToCloud: boolean; error?: string }> {
  const cleanPayload: AddressSubmissionPayload = {
    firstName: payload.firstName.trim(),
    lastName: payload.lastName.trim(),
    addressLine1: payload.addressLine1.trim(),
    addressLine2: payload.addressLine2?.trim() || undefined,
    city: payload.city.trim(),
    state: payload.state.trim(),
    postalCode: payload.postalCode.trim(),
    country: payload.country?.trim() || "United States",
    code: payload.code?.trim().toUpperCase() || undefined,
    website: payload.website?.trim() || undefined,
  };

  const apiRes = await callRsvpBackend({
    action: "submit_address",
    ...cleanPayload,
  });

  if (apiRes !== null) {
    if (apiRes.success) {
      return { success: true, syncedToCloud: true };
    }

    const errorMessage = apiRes.error || "";
    if (errorMessage.includes("Unknown action: submit_address")) {
      return {
        success: false,
        syncedToCloud: false,
        error:
          "The Google Apps Script webhook needs to be redeployed with the latest Code.gs version before addresses can be saved.",
      };
    }

    return {
      success: false,
      syncedToCloud: false,
      error: errorMessage || "Unable to save address. Please try again.",
    };
  }

  // Honeypot guard for local fallback
  if (cleanPayload.website) {
    return { success: true, syncedToCloud: false };
  }

  // Local development fallback when backend proxy is unreachable
  const guests = getLocalGuests();
  const addressObj: GuestAddress = {
    line1: cleanPayload.addressLine1,
    line2: cleanPayload.addressLine2,
    city: cleanPayload.city,
    state: cleanPayload.state,
    postalCode: cleanPayload.postalCode,
    country: cleanPayload.country,
  };
  addressObj.formatted = formatGuestAddress(addressObj);

  const nowIso = new Date().toISOString();
  let matchIdx = -1;
  if (cleanPayload.code) {
    matchIdx = guests.findIndex(
      (g) => g.code.trim().toUpperCase() === cleanPayload.code
    );
  }
  if (matchIdx === -1) {
    matchIdx = guests.findIndex(
      (g) =>
        g.firstName.trim().toLowerCase() === cleanPayload.firstName.toLowerCase() &&
        g.lastName.trim().toLowerCase() === cleanPayload.lastName.toLowerCase()
    );
  }

  if (matchIdx !== -1) {
    guests[matchIdx] = {
      ...guests[matchIdx],
      address: addressObj,
      updatedAt: nowIso,
    };
  } else {
    const newCode = generateNextLocalCode(guests);
    guests.push({
      id: `g-${Date.now()}`,
      code: newCode,
      firstName: cleanPayload.firstName,
      lastName: cleanPayload.lastName,
      address: addressObj,
      allowedPlusOne: false,
      maxPlusOnes: 0,
      rsvpSubmitted: false,
      updatedAt: nowIso,
    });
  }

  saveLocalGuests(guests);
  return { success: true, syncedToCloud: false };
}

/**
 * Add a new guest via Admin Dashboard (saves to Google Sheet if connected, or localStorage).
 */
export async function addNewGuest(
  passcode: string,
  newGuestInput: {
    firstName: string;
    lastName: string;
    email?: string;
    allowedPlusOne: boolean;
    code?: string;
    address?: Omit<GuestAddress, "formatted">;
  }
): Promise<{ success: boolean; guest?: Guest; guests?: Guest[]; error?: string }> {
  const addr = newGuestInput.address;
  const hasAddress = Boolean(
    addr && (addr.line1?.trim() || addr.city?.trim() || addr.state?.trim() || addr.postalCode?.trim())
  );

  const apiPayload: Record<string, unknown> = {
    action: "add_guest",
    passcode: passcode.trim(),
    firstName: newGuestInput.firstName,
    lastName: newGuestInput.lastName,
    email: newGuestInput.email,
    allowedPlusOne: newGuestInput.allowedPlusOne,
    code: newGuestInput.code,
  };

  if (hasAddress && addr) {
    apiPayload.addressLine1 = addr.line1?.trim() || "";
    apiPayload.addressLine2 = addr.line2?.trim() || "";
    apiPayload.city = addr.city?.trim() || "";
    apiPayload.state = addr.state?.trim() || "";
    apiPayload.postalCode = addr.postalCode?.trim() || "";
    apiPayload.country = addr.country?.trim() || "United States";
  }

  const apiRes = await callRsvpBackend(apiPayload);

  if (apiRes && apiRes.success && Array.isArray(apiRes.guests)) {
    saveLocalGuests(apiRes.guests);
    return {
      success: true,
      guest: apiRes.guest || undefined,
      guests: apiRes.guests,
    };
  }

  if (apiRes && !apiRes.success && !apiRes.fallback) {
    return {
      success: false,
      error: apiRes.error || "Failed to add guest.",
    };
  }

  // Local fallback
  const guests = getLocalGuests();
  const code = (newGuestInput.code || generateNextLocalCode(guests)).trim().toUpperCase();

  if (guests.some((g) => g.code.toUpperCase() === code)) {
    return { success: false, error: `Guest code ${code} already exists.` };
  }

  let addressObj: GuestAddress | undefined;
  if (hasAddress && addr) {
    addressObj = {
      line1: addr.line1.trim(),
      line2: addr.line2?.trim() || undefined,
      city: addr.city.trim(),
      state: addr.state.trim(),
      postalCode: addr.postalCode.trim(),
      country: addr.country?.trim() || "United States",
    };
    addressObj.formatted = formatGuestAddress(addressObj);
  }

  const created: Guest = {
    id: `g-${Date.now()}`,
    code,
    firstName: newGuestInput.firstName.trim(),
    lastName: newGuestInput.lastName.trim(),
    email: newGuestInput.email?.trim() || undefined,
    address: addressObj,
    allowedPlusOne: newGuestInput.allowedPlusOne,
    maxPlusOnes: newGuestInput.allowedPlusOne ? 1 : 0,
    rsvpSubmitted: false,
    updatedAt: new Date().toISOString(),
  };

  const updated = [...guests, created];
  saveLocalGuests(updated);
  return { success: true, guest: created, guests: updated };
}

/**
 * Reset local storage back to initial guest list (useful for testing & admin).
 */
export function resetGuestListToDefault(): Guest[] {
  if (typeof window !== "undefined") {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_GUEST_LIST));
  }
  return INITIAL_GUEST_LIST;
}
