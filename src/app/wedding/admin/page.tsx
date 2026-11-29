"use client";

import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import {
  Users,
  CheckCircle2,
  XCircle,
  Clock,
  Utensils,
  Download,
  Copy,
  Check,
  RotateCcw,
  Search,
  ArrowLeft,
  Lock,
  LogOut,
  AlertCircle,
  KeyRound,
  Loader2,
  RefreshCw,
  UserPlus,
  Plus,
  MapPin,
} from "lucide-react";
import { Guest } from "@/data/guestList";
import {
  fetchAdminGuests,
  addNewGuest,
  formatGuestAddress,
  resetGuestListToDefault,
} from "@/lib/rsvpService";

const AUTH_KEY = "nolen_syrel_admin_auth_v1";
const PIN_KEY = "nolen_syrel_admin_pin_v1";

type GuestFilter =
  | "all"
  | "attending"
  | "declined"
  | "pending"
  | "has_address"
  | "needs_address";

function csvCell(value?: string): string {
  return `"${String(value || "").replace(/"/g, '""')}"`;
}

function AdminDashboardContent() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [passcode, setPasscode] = useState<string>("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [isAuthenticating, setIsAuthenticating] = useState<boolean>(false);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [dataSource, setDataSource] = useState<"cloud" | "local">("local");

  const [guests, setGuests] = useState<Guest[]>([]);
  const [filter, setFilter] = useState<GuestFilter>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [copiedAddressCode, setCopiedAddressCode] = useState<string | null>(null);
  const [copiedAddressFormLink, setCopiedAddressFormLink] = useState<boolean>(false);

  // Add Guest Modal / Form State
  const [showAddGuest, setShowAddGuest] = useState<boolean>(false);
  const [newFirstName, setNewFirstName] = useState<string>("");
  const [newLastName, setNewLastName] = useState<string>("");
  const [newEmail, setNewEmail] = useState<string>("");
  const [newCode, setNewCode] = useState<string>("");
  const [newAllowedPlusOne, setNewAllowedPlusOne] = useState<boolean>(true);
  const [newAddressLine1, setNewAddressLine1] = useState<string>("");
  const [newAddressLine2, setNewAddressLine2] = useState<string>("");
  const [newCity, setNewCity] = useState<string>("");
  const [newState, setNewState] = useState<string>("");
  const [newPostalCode, setNewPostalCode] = useState<string>("");
  const [newCountry, setNewCountry] = useState<string>("United States");
  const [isAddingGuest, setIsAddingGuest] = useState<boolean>(false);
  const [addGuestError, setAddGuestError] = useState<string | null>(null);

  useEffect(() => {
    // Check if session previously authenticated
    if (typeof window !== "undefined") {
      const stored = sessionStorage.getItem(AUTH_KEY);
      const savedPin = sessionStorage.getItem(PIN_KEY) || "";
      if (stored === "true" && savedPin) {
        fetchAdminGuests(savedPin).then((res) => {
          if (res.authenticated) {
            setPasscode(savedPin);
            setIsAuthenticated(true);
            setGuests(res.guests);
            setDataSource(res.source);
          } else {
            sessionStorage.removeItem(AUTH_KEY);
            sessionStorage.removeItem(PIN_KEY);
          }
        });
      }
    }
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setIsAuthenticating(true);

    const res = await fetchAdminGuests(passcode);
    setIsAuthenticating(false);

    if (res.authenticated) {
      setIsAuthenticated(true);
      setGuests(res.guests);
      setDataSource(res.source);
      if (typeof window !== "undefined") {
        sessionStorage.setItem(AUTH_KEY, "true");
        sessionStorage.setItem(PIN_KEY, passcode.trim());
      }
    } else {
      setAuthError(res.error || "Incorrect admin passcode. Access denied.");
    }
  };

  const handleRefresh = async () => {
    const savedPin =
      (typeof window !== "undefined" ? sessionStorage.getItem(PIN_KEY) : null) || passcode;
    if (!savedPin) return;
    setIsRefreshing(true);
    const res = await fetchAdminGuests(savedPin);
    setIsRefreshing(false);
    if (res.authenticated) {
      setGuests(res.guests);
      setDataSource(res.source);
    }
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    setPasscode("");
    if (typeof window !== "undefined") {
      sessionStorage.removeItem(AUTH_KEY);
      sessionStorage.removeItem(PIN_KEY);
    }
  };

  const handleResetData = () => {
    if (window.confirm("Reset all guest RSVP state back to default sample dataset?")) {
      const reset = resetGuestListToDefault();
      setGuests(reset);
    }
  };

  const handleAddGuestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddGuestError(null);
    if (!newFirstName.trim() || !newLastName.trim()) {
      setAddGuestError("First name and last name are required.");
      return;
    }

    const savedPin =
      (typeof window !== "undefined" ? sessionStorage.getItem(PIN_KEY) : null) || passcode;

    const hasNewAddress = Boolean(
      newAddressLine1.trim() || newCity.trim() || newState.trim() || newPostalCode.trim()
    );

    setIsAddingGuest(true);
    const res = await addNewGuest(savedPin, {
      firstName: newFirstName,
      lastName: newLastName,
      email: newEmail,
      allowedPlusOne: newAllowedPlusOne,
      code: newCode.trim() || undefined,
      address: hasNewAddress
        ? {
            line1: newAddressLine1.trim(),
            line2: newAddressLine2.trim() || undefined,
            city: newCity.trim(),
            state: newState.trim(),
            postalCode: newPostalCode.trim(),
            country: newCountry.trim() || "United States",
          }
        : undefined,
    });
    setIsAddingGuest(false);

    if (res.success && res.guests) {
      setGuests(res.guests);
      setNewFirstName("");
      setNewLastName("");
      setNewEmail("");
      setNewCode("");
      setNewAllowedPlusOne(true);
      setNewAddressLine1("");
      setNewAddressLine2("");
      setNewCity("");
      setNewState("");
      setNewPostalCode("");
      setNewCountry("United States");
      setShowAddGuest(false);
    } else {
      setAddGuestError(res.error || "Failed to add guest.");
    }
  };

  const handleCopyLink = (code: string) => {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const url = `${origin}/wedding/rsvp?code=${encodeURIComponent(code)}`;
    navigator.clipboard.writeText(url);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2500);
  };

  const handleCopyAddressLink = (code: string) => {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const url = `${origin}/wedding/address?code=${encodeURIComponent(code)}`;
    navigator.clipboard.writeText(url);
    setCopiedAddressCode(code);
    setTimeout(() => setCopiedAddressCode(null), 2500);
  };

  const handleCopyAddressFormLink = () => {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const url = `${origin}/wedding/address`;
    navigator.clipboard.writeText(url);
    setCopiedAddressFormLink(true);
    setTimeout(() => setCopiedAddressFormLink(false), 2500);
  };

  // PASSCODE LOCK SCREEN IF NOT AUTHENTICATED
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#FDFBF7] text-[#2E3834] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-[#FFFFFF] border border-[#E2D9CE] rounded-3xl p-8 sm:p-10 shadow-lg space-y-6 text-center">
          <div className="w-16 h-16 mx-auto rounded-full bg-[#EBF2ED] border border-[#38664F]/30 flex items-center justify-center text-[#1B3B2B] shadow-sm">
            <Lock className="w-7 h-7 text-[#1B3B2B]" />
          </div>

          <div className="space-y-1">
            <span className="font-script text-3xl text-[#C87A68] block">
              Couple Access Only
            </span>
            <h1 className="text-2xl font-serif font-bold text-[#1B3B2B]">
              Admin Security Passcode
            </h1>
            <p className="text-xs text-[#6B7C75] font-serif">
              Please enter the passcode to access guest RSVPs, dietary notes, and data downloads.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4 pt-2">
            <div className="space-y-2 text-left">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#1B3B2B] flex items-center space-x-1.5">
                <KeyRound className="w-3.5 h-3.5 text-[#C87A68]" />
                <span>Enter Admin PIN / Passcode</span>
              </label>
              <input
                type="password"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="e.g. 2027"
                required
                className="w-full px-4 py-3 rounded-2xl bg-[#FDFBF7] border border-[#E2D9CE] text-[#1B3B2B] text-center font-mono placeholder-[#6B7C75] focus:outline-none focus:border-[#C87A68] text-base"
              />
            </div>

            {authError && (
              <div className="p-3 rounded-xl bg-[#F9EBE8] border border-[#E8B4A8] text-[#A65747] text-xs flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-[#C87A68]" />
                <span>{authError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isAuthenticating}
              className="w-full py-3.5 rounded-full bg-[#1B3B2B] hover:bg-[#12281D] disabled:opacity-60 text-[#FDFBF7] font-semibold text-xs uppercase tracking-widest transition-colors cursor-pointer shadow flex items-center justify-center space-x-2"
            >
              {isAuthenticating && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{isAuthenticating ? "Verifying..." : "Unlock Dashboard"}</span>
            </button>
          </form>

          <div className="pt-4 border-t border-[#E2D9CE]">
            <Link
              href="/wedding"
              className="inline-flex items-center space-x-1 text-xs text-[#6B7C75] hover:text-[#C87A68] font-serif"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Return to Public Wedding Site</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Stats Calculations
  const totalSubmitted = guests.filter((g) => g.rsvpSubmitted).length;
  const attendingPrimaryCount = guests.filter((g) => g.rsvpSubmitted && g.attending).length;
  const attendingPlusOneCount = guests.filter(
    (g) => g.rsvpSubmitted && g.attending && g.plusOne?.attending
  ).length;
  const totalAttendingHeadcount = attendingPrimaryCount + attendingPlusOneCount;

  const totalDeclinedCount = guests.filter((g) => g.rsvpSubmitted && !g.attending).length;
  const totalPendingCount = guests.filter((g) => !g.rsvpSubmitted).length;

  const hasGuestAddress = (g: Guest) =>
    Boolean(g.address && (g.address.line1?.trim() || g.address.formatted?.trim()));
  const guestsWithAddressCount = guests.filter(hasGuestAddress).length;
  const missingAddressCount = guests.length - guestsWithAddressCount;

  // Dietary restrictions list
  const dietaryAlerts: { name: string; note: string }[] = [];
  guests.forEach((g) => {
    if (g.rsvpSubmitted && g.attending) {
      if (g.dietaryRestrictions && g.dietaryRestrictions.trim().toLowerCase() !== "none") {
        dietaryAlerts.push({ name: `${g.firstName} ${g.lastName}`, note: g.dietaryRestrictions });
      }
      if (
        g.plusOne?.attending &&
        g.plusOne.dietaryRestrictions &&
        g.plusOne.dietaryRestrictions.trim().toLowerCase() !== "none"
      ) {
        dietaryAlerts.push({
          name: `${g.plusOne.firstName || g.firstName + "'s +1"} ${g.plusOne.lastName || ""}`.trim(),
          note: g.plusOne.dietaryRestrictions,
        });
      }
    }
  });

  // Filtered list
  const filteredGuests = guests.filter((g) => {
    const matchesFilter =
      filter === "all"
        ? true
        : filter === "attending"
        ? g.rsvpSubmitted && g.attending
        : filter === "declined"
        ? g.rsvpSubmitted && !g.attending
        : filter === "pending"
        ? !g.rsvpSubmitted
        : filter === "has_address"
        ? hasGuestAddress(g)
        : !hasGuestAddress(g);

    const query = searchQuery.toLowerCase().trim();
    const formattedAddr = formatGuestAddress(g.address).toLowerCase();
    const nameMatch =
      !query ||
      `${g.firstName} ${g.lastName}`.toLowerCase().includes(query) ||
      g.code.toLowerCase().includes(query) ||
      (g.email && g.email.toLowerCase().includes(query)) ||
      (formattedAddr && formattedAddr.includes(query));

    return matchesFilter && nameMatch;
  });

  const filterOptions: { key: GuestFilter; label: string; count: number }[] = [
    { key: "all", label: "all", count: guests.length },
    {
      key: "attending",
      label: "attending",
      count: guests.filter((g) => g.rsvpSubmitted && g.attending).length,
    },
    {
      key: "declined",
      label: "declined",
      count: guests.filter((g) => g.rsvpSubmitted && !g.attending).length,
    },
    {
      key: "pending",
      label: "pending",
      count: guests.filter((g) => !g.rsvpSubmitted).length,
    },
    { key: "has_address", label: "Has Address", count: guestsWithAddressCount },
    { key: "needs_address", label: "Needs Address", count: missingAddressCount },
  ];

  // CSV Export
  const handleExportCsv = () => {
    const headers = [
      "Code",
      "First Name",
      "Last Name",
      "Email",
      "Address Line 1",
      "Address Line 2",
      "City",
      "State",
      "Postal Code",
      "Country",
      "Full Address",
      "Status",
      "Attending",
      "Dietary Notes",
      "Has +1",
      "+1 Attending",
      "+1 First Name",
      "+1 Last Name",
      "+1 Dietary Notes",
      "Message",
      "Updated At",
    ];

    const rows = guests.map((g) => [
      csvCell(g.code),
      csvCell(g.firstName),
      csvCell(g.lastName),
      csvCell(g.email),
      csvCell(g.address?.line1),
      csvCell(g.address?.line2),
      csvCell(g.address?.city),
      csvCell(g.address?.state),
      csvCell(g.address?.postalCode),
      csvCell(g.address?.country),
      csvCell(formatGuestAddress(g.address)),
      csvCell(g.rsvpSubmitted ? "Responded" : "Pending"),
      csvCell(g.attending ? "Yes" : g.rsvpSubmitted ? "No" : ""),
      csvCell(g.dietaryRestrictions),
      csvCell(g.allowedPlusOne ? "Yes" : "No"),
      csvCell(g.plusOne?.attending ? "Yes" : "No"),
      csvCell(g.plusOne?.firstName),
      csvCell(g.plusOne?.lastName),
      csvCell(g.plusOne?.dietaryRestrictions),
      csvCell(g.message),
      csvCell(g.updatedAt),
    ]);

    const csvBody = [headers.map(csvCell).join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = `data:text/csv;charset=utf-8,${encodeURIComponent(csvBody)}`;

    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `nolen-syrel-wedding-rsvps-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-h-screen bg-[#FDFBF7] text-[#2E3834] py-10 px-4 sm:px-8 space-y-10">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Navigation & Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E2D9CE] pb-6">
          <div className="space-y-1">
            <Link
              href="/wedding"
              className="inline-flex items-center space-x-1 text-xs text-[#C87A68] hover:text-[#1B3B2B] font-semibold uppercase tracking-wider"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Public Wedding Site</span>
            </Link>
            <h1 className="text-3xl font-serif font-bold text-[#1B3B2B] flex flex-wrap items-center gap-3">
              <span>RSVP Management Dashboard</span>
              <span className="text-xs font-mono font-normal px-3 py-1 rounded-full bg-[#EBF2ED] text-[#1B3B2B] border border-[#38664F]/30">
                {dataSource === "cloud" ? "Live • Google Sheets" : "Local Demo Mode"}
              </span>
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleCopyAddressFormLink}
              className="px-4 py-2.5 rounded-full bg-[#EBF2ED] hover:bg-[#DDE8E1] border border-[#38664F]/30 text-[#1B3B2B] text-xs font-semibold uppercase tracking-wider transition-colors flex items-center space-x-1.5 cursor-pointer"
            >
              {copiedAddressFormLink ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#1B3B2B]" />
                  <span>Copied Address Link!</span>
                </>
              ) : (
                <>
                  <MapPin className="w-3.5 h-3.5 text-[#C87A68]" />
                  <span>Copy Address Form Link</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => setShowAddGuest(!showAddGuest)}
              className="px-5 py-2.5 rounded-full bg-[#C87A68] hover:bg-[#B26756] text-[#FFFFFF] font-semibold text-xs uppercase tracking-widest transition-colors flex items-center space-x-2 shadow cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>Add Guest</span>
            </button>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="px-4 py-2.5 rounded-full bg-[#FFFFFF] hover:bg-[#F4EFEA] border border-[#E2D9CE] text-[#1B3B2B] text-xs font-semibold uppercase tracking-wider transition-colors flex items-center space-x-1.5 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#C87A68] ${isRefreshing ? "animate-spin" : ""}`} />
              <span>{isRefreshing ? "Syncing..." : "Sync Sheet"}</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-5 py-2.5 rounded-full bg-[#1B3B2B] hover:bg-[#12281D] text-[#FDFBF7] font-semibold text-xs uppercase tracking-widest transition-colors flex items-center space-x-2 shadow cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#C87A68]" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={handleResetData}
              className="px-4 py-2.5 rounded-full bg-[#FFFFFF] hover:bg-[#F4EFEA] border border-[#E2D9CE] text-[#6B7C75] hover:text-[#1B3B2B] text-xs font-semibold uppercase tracking-wider transition-colors flex items-center space-x-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Data</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="px-4 py-2.5 rounded-full bg-[#F9EBE8] hover:bg-[#E8B4A8] border border-[#E8B4A8] text-[#A65747] text-xs font-semibold uppercase tracking-wider transition-colors flex items-center space-x-1.5 cursor-pointer"
              title="Lock Admin Session"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Lock</span>
            </button>
          </div>
        </div>

        {/* Add New Guest Panel */}
        {showAddGuest && (
          <div className="bg-[#FFFFFF] border-2 border-[#C87A68]/40 rounded-3xl p-6 space-y-4 shadow-md">
            <div className="flex items-center justify-between border-b border-[#E2D9CE] pb-3">
              <div className="flex items-center space-x-2">
                <UserPlus className="w-5 h-5 text-[#C87A68]" />
                <h3 className="font-serif font-bold text-xl text-[#1B3B2B]">
                  Add New Guest to Invitation List
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAddGuest(false)}
                className="text-xs text-[#6B7C75] hover:text-[#1B3B2B] uppercase font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleAddGuestSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#1B3B2B]">First Name *</label>
                  <input
                    type="text"
                    required
                    value={newFirstName}
                    onChange={(e) => setNewFirstName(e.target.value)}
                    placeholder="e.g. Emily"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FDFBF7] border border-[#E2D9CE] text-xs text-[#1B3B2B] focus:outline-none focus:border-[#C87A68]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#1B3B2B]">Last Name *</label>
                  <input
                    type="text"
                    required
                    value={newLastName}
                    onChange={(e) => setNewLastName(e.target.value)}
                    placeholder="e.g. Clark"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FDFBF7] border border-[#E2D9CE] text-xs text-[#1B3B2B] focus:outline-none focus:border-[#C87A68]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#1B3B2B]">Email (Optional)</label>
                  <input
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="emily@example.com"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FDFBF7] border border-[#E2D9CE] text-xs text-[#1B3B2B] focus:outline-none focus:border-[#C87A68]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#1B3B2B]">Custom Code (Optional)</label>
                  <input
                    type="text"
                    value={newCode}
                    onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                    placeholder="Auto: NOLEN-SYREL-009"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FDFBF7] border border-[#E2D9CE] text-xs font-mono uppercase text-[#1B3B2B] focus:outline-none focus:border-[#C87A68]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4 pt-2 border-t border-[#E2D9CE]/60">
                <div className="space-y-1 lg:col-span-2">
                  <label className="block text-xs font-semibold text-[#1B3B2B]">
                    Street Address (Optional)
                  </label>
                  <input
                    type="text"
                    value={newAddressLine1}
                    onChange={(e) => setNewAddressLine1(e.target.value)}
                    placeholder="123 Maple Ave"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FDFBF7] border border-[#E2D9CE] text-xs text-[#1B3B2B] focus:outline-none focus:border-[#C87A68]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#1B3B2B]">
                    Apt / Unit (Optional)
                  </label>
                  <input
                    type="text"
                    value={newAddressLine2}
                    onChange={(e) => setNewAddressLine2(e.target.value)}
                    placeholder="Apt 4B"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FDFBF7] border border-[#E2D9CE] text-xs text-[#1B3B2B] focus:outline-none focus:border-[#C87A68]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#1B3B2B]">City</label>
                  <input
                    type="text"
                    value={newCity}
                    onChange={(e) => setNewCity(e.target.value)}
                    placeholder="Seattle"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FDFBF7] border border-[#E2D9CE] text-xs text-[#1B3B2B] focus:outline-none focus:border-[#C87A68]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#1B3B2B]">State / Province</label>
                  <input
                    type="text"
                    value={newState}
                    onChange={(e) => setNewState(e.target.value)}
                    placeholder="WA"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FDFBF7] border border-[#E2D9CE] text-xs text-[#1B3B2B] focus:outline-none focus:border-[#C87A68]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#1B3B2B]">ZIP / Postal</label>
                  <input
                    type="text"
                    value={newPostalCode}
                    onChange={(e) => setNewPostalCode(e.target.value)}
                    placeholder="98101"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FDFBF7] border border-[#E2D9CE] text-xs text-[#1B3B2B] focus:outline-none focus:border-[#C87A68]"
                  />
                </div>
                <div className="space-y-1 lg:col-span-2">
                  <label className="block text-xs font-semibold text-[#1B3B2B]">Country</label>
                  <input
                    type="text"
                    value={newCountry}
                    onChange={(e) => setNewCountry(e.target.value)}
                    placeholder="United States"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FDFBF7] border border-[#E2D9CE] text-xs text-[#1B3B2B] focus:outline-none focus:border-[#C87A68]"
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
                <label className="inline-flex items-center space-x-2 text-xs font-semibold text-[#1B3B2B] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newAllowedPlusOne}
                    onChange={(e) => setNewAllowedPlusOne(e.target.checked)}
                    className="rounded border-[#E2D9CE] text-[#1B3B2B] focus:ring-[#1B3B2B]"
                  />
                  <span>Include a Plus-One (+1) on this invitation</span>
                </label>

                <button
                  type="submit"
                  disabled={isAddingGuest}
                  className="px-6 py-2.5 rounded-full bg-[#1B3B2B] hover:bg-[#12281D] disabled:opacity-60 text-[#FDFBF7] text-xs font-semibold uppercase tracking-widest transition-colors flex items-center space-x-2 cursor-pointer"
                >
                  {isAddingGuest ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                  <span>{isAddingGuest ? "Adding..." : "Save Guest"}</span>
                </button>
              </div>

              {addGuestError && (
                <p className="text-xs text-[#A65747] font-semibold">{addGuestError}</p>
              )}
            </form>
          </div>
        )}

        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="bg-[#FFFFFF] border border-[#E2D9CE] rounded-3xl p-6 space-y-2 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-widest text-[#6B7C75]">
                Attending Headcount
              </span>
              <CheckCircle2 className="w-5 h-5 text-[#1B3B2B]" />
            </div>
            <p className="text-4xl font-bold font-serif text-[#1B3B2B]">
              {totalAttendingHeadcount}
            </p>
            <p className="text-xs text-[#6B7C75]">
              {attendingPrimaryCount} Primary + {attendingPlusOneCount} Plus-Ones
            </p>
          </div>

          <div className="bg-[#FFFFFF] border border-[#E2D9CE] rounded-3xl p-6 space-y-2 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-widest text-[#6B7C75]">
                Response Rate
              </span>
              <Users className="w-5 h-5 text-[#C87A68]" />
            </div>
            <p className="text-4xl font-bold font-serif text-[#C87A68]">
              {totalSubmitted} / {guests.length}
            </p>
            <p className="text-xs text-[#6B7C75]">
              {Math.round((totalSubmitted / (guests.length || 1)) * 100)}% Invitations Responded
            </p>
          </div>

          <div className="bg-[#FFFFFF] border border-[#E2D9CE] rounded-3xl p-6 space-y-2 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-widest text-[#6B7C75]">
                Declined Count
              </span>
              <XCircle className="w-5 h-5 text-[#A65747]" />
            </div>
            <p className="text-4xl font-bold font-serif text-[#A65747]">
              {totalDeclinedCount}
            </p>
            <p className="text-xs text-[#6B7C75]">Unable to attend</p>
          </div>

          <div className="bg-[#FFFFFF] border border-[#E2D9CE] rounded-3xl p-6 space-y-2 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-widest text-[#6B7C75]">
                Pending Responses
              </span>
              <Clock className="w-5 h-5 text-[#C87A68]" />
            </div>
            <p className="text-4xl font-bold font-serif text-[#1B3B2B]">
              {totalPendingCount}
            </p>
            <p className="text-xs text-[#6B7C75]">Awaiting guest response</p>
          </div>

          <div className="bg-[#FFFFFF] border border-[#E2D9CE] rounded-3xl p-6 space-y-2 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-widest text-[#6B7C75]">
                Addresses Collected
              </span>
              <MapPin className="w-5 h-5 text-[#1B3B2B]" />
            </div>
            <p className="text-4xl font-bold font-serif text-[#1B3B2B]">
              {guestsWithAddressCount} / {guests.length}
            </p>
            <p className="text-xs text-[#6B7C75]">
              {missingAddressCount} still needed
            </p>
          </div>
        </div>

        {/* Buffet Catering & Dietary Restrictions Summary */}
        <div className="bg-[#FFFFFF] border border-[#E2D9CE] rounded-3xl p-6 space-y-4 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Utensils className="w-5 h-5 text-[#C87A68]" />
              <h3 className="font-serif font-bold text-xl text-[#1B3B2B]">
                Buffet Catering &amp; Dietary Restrictions ({dietaryAlerts.length})
              </h3>
            </div>
            <span className="text-xs font-serif text-[#6B7C75]">
              Total Buffet Headcount: <strong className="text-[#1B3B2B]">{totalAttendingHeadcount}</strong>
            </span>
          </div>

          {dietaryAlerts.length === 0 ? (
            <p className="text-xs text-[#6B7C75] italic font-serif">
              No dietary restrictions or food allergies reported by attending guests yet.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {dietaryAlerts.map((item, idx) => (
                <div key={idx} className="bg-[#FDFBF7] p-3.5 rounded-2xl border border-[#E2D9CE] space-y-1">
                  <p className="text-xs font-serif font-bold text-[#1B3B2B]">{item.name}</p>
                  <p className="text-xs text-[#C87A68] font-semibold">{item.note}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Guest List Table */}
        <div className="bg-[#FFFFFF] border border-[#E2D9CE] rounded-3xl overflow-hidden shadow-sm space-y-4 p-6">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex flex-wrap gap-2 w-full sm:w-auto">
              {filterOptions.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setFilter(opt.key)}
                  className={`px-4 py-1.5 rounded-full text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer ${
                    filter === opt.key
                      ? "bg-[#1B3B2B] text-[#FDFBF7]"
                      : "bg-[#FDFBF7] text-[#2E3834] hover:text-[#C87A68] border border-[#E2D9CE]"
                  }`}
                >
                  {opt.label} ({opt.count})
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search guest, code, or address..."
                className="w-full pl-9 pr-4 py-2 rounded-2xl bg-[#FDFBF7] border border-[#E2D9CE] text-[#1B3B2B] text-xs placeholder-[#6B7C75] focus:outline-none focus:border-[#C87A68]"
              />
              <Search className="absolute left-3 top-2.5 w-3.5 h-3.5 text-[#6B7C75]" />
            </div>
          </div>

          <div className="overflow-x-auto border border-[#E2D9CE] rounded-2xl">
            <table className="w-full text-left text-xs text-[#2E3834]">
              <thead className="bg-[#F4EFEA] text-[#1B3B2B] font-serif uppercase tracking-wider border-b border-[#E2D9CE]">
                <tr>
                  <th className="p-3.5 font-bold">Guest Name</th>
                  <th className="p-3.5 font-bold">Invite Code</th>
                  <th className="p-3.5 font-bold">Status</th>
                  <th className="p-3.5 font-bold">Mailing Address</th>
                  <th className="p-3.5 font-bold">Plus-One (+1)</th>
                  <th className="p-3.5 font-bold">Dietary Notes</th>
                  <th className="p-3.5 font-bold">Message</th>
                  <th className="p-3.5 text-right font-bold">Links</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2D9CE]/60 bg-[#FFFFFF]">
                {filteredGuests.map((g) => {
                  const formattedAddr = formatGuestAddress(g.address);
                  return (
                    <tr key={g.id} className="hover:bg-[#FDFBF7] transition-colors">
                      <td className="p-3.5 font-serif font-bold text-[#1B3B2B]">
                        {g.firstName} {g.lastName}
                      </td>
                      <td className="p-3.5 font-mono text-[#C87A68] font-bold">{g.code}</td>
                      <td className="p-3.5">
                        {!g.rsvpSubmitted ? (
                          <span className="px-2 py-0.5 rounded-full bg-[#F4EFEA] text-[#6B7C75] text-[10px] font-semibold">
                            Pending
                          </span>
                        ) : g.attending ? (
                          <span className="px-2 py-0.5 rounded-full bg-[#EBF2ED] text-[#1B3B2B] border border-[#38664F]/30 text-[10px] font-bold">
                            Attending
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-[#F9EBE8] text-[#A65747] border border-[#E8B4A8] text-[10px] font-bold">
                            Declined
                          </span>
                        )}
                      </td>
                      <td className="p-3.5 text-[#2E3834] max-w-xs">
                        {formattedAddr ? (
                          <span className="block leading-relaxed">{formattedAddr}</span>
                        ) : (
                          <span className="text-[#6B7C75] italic">Not provided</span>
                        )}
                      </td>
                      <td className="p-3.5">
                        {g.allowedPlusOne ? (
                          g.plusOne?.attending ? (
                            <div className="space-y-0.5">
                              <span className="font-serif font-bold text-[#1B3B2B] block">
                                {g.plusOne.firstName} {g.plusOne.lastName}
                              </span>
                              {g.plusOne.dietaryRestrictions && (
                                <span className="text-[10px] text-[#6B7C75] block">
                                  Dietary: {g.plusOne.dietaryRestrictions}
                                </span>
                              )}
                            </div>
                          ) : g.rsvpSubmitted ? (
                            <span className="text-[#6B7C75]">Not bringing +1</span>
                          ) : (
                            <span className="text-[#C87A68] font-semibold">+1 Eligible</span>
                          )
                        ) : (
                          <span className="text-[#6B7C75]">None</span>
                        )}
                      </td>
                      <td className="p-3.5 text-[#2E3834] max-w-xs truncate">
                        {g.dietaryRestrictions || "—"}
                      </td>
                      <td className="p-3.5 text-[#2E3834] max-w-xs truncate">
                        {g.message || "—"}
                      </td>
                      <td className="p-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleCopyAddressLink(g.code)}
                            title="Copy personalized Address link"
                            className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full bg-[#EBF2ED] hover:bg-[#DDE8E1] text-[#1B3B2B] border border-[#38664F]/30 text-[11px] font-semibold transition-colors cursor-pointer"
                          >
                            {copiedAddressCode === g.code ? (
                              <>
                                <Check className="w-3 h-3 text-[#1B3B2B]" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <MapPin className="w-3 h-3 text-[#C87A68]" />
                                <span>Addr</span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopyLink(g.code)}
                            title="Copy personalized RSVP link"
                            className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full bg-[#F4EFEA] hover:bg-[#E2D9CE] text-[#1B3B2B] border border-[#E2D9CE] text-[11px] font-semibold transition-colors cursor-pointer"
                          >
                            {copiedCode === g.code ? (
                              <>
                                <Check className="w-3 h-3 text-[#1B3B2B]" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3 text-[#C87A68]" />
                                <span>RSVP</span>
                              </>
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AdminPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FDFBF7] text-[#1B3B2B] p-8 text-center font-serif">Loading Admin...</div>}>
      <AdminDashboardContent />
    </Suspense>
  );
}
