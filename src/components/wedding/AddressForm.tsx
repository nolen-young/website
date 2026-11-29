"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import confetti from "canvas-confetti";
import {
  AlertCircle,
  CheckCircle2,
  Heart,
  Loader2,
  Mail,
  MapPin,
  PencilLine,
  RotateCcw,
} from "lucide-react";
import { WEDDING_CONFIG } from "@/data/weddingConfig";
import {
  findGuestByCode,
  formatGuestAddress,
  submitGuestAddress,
} from "@/lib/rsvpService";

interface AddressFormProps {
  initialCode?: string | null;
  initialFirstName?: string | null;
  initialLastName?: string | null;
}

export function AddressForm({
  initialCode,
  initialFirstName,
  initialLastName,
}: AddressFormProps) {
  const formRef = useRef<HTMLFormElement>(null);

  const [firstName, setFirstName] = useState<string>(initialFirstName?.trim() || "");
  const [lastName, setLastName] = useState<string>(initialLastName?.trim() || "");
  const [addressLine1, setAddressLine1] = useState<string>("");
  const [addressLine2, setAddressLine2] = useState<string>("");
  const [city, setCity] = useState<string>("");
  const [stateRegion, setStateRegion] = useState<string>("");
  const [postalCode, setPostalCode] = useState<string>("");
  const [country, setCountry] = useState<string>("United States");
  const [website, setWebsite] = useState<string>("");

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<boolean>(false);
  const [syncedToCloud, setSyncedToCloud] = useState<boolean>(true);

  useEffect(() => {
    if (!initialCode) return;
    let cancelled = false;
    findGuestByCode(initialCode).then((match) => {
      if (cancelled || !match) return;
      setFirstName((prev) => prev || match.firstName);
      setLastName((prev) => prev || match.lastName);
    });
    return () => {
      cancelled = true;
    };
  }, [initialCode]);

  useEffect(() => {
    if (submitted) return;
    const form = formRef.current;
    if (!form) return;

    const announcer = document.createElement("div");
    announcer.setAttribute("aria-live", "polite");
    announcer.classList.add("visually-hidden");
    document.body.append(announcer);

    let announceTimer: ReturnType<typeof setTimeout> | undefined;
    let announcedField: Element | undefined;

    const linkError = (el: HTMLElement, shown: boolean) => {
      const errorId = el.dataset.error;
      if (!errorId) return;
      const ids = (el.getAttribute("aria-describedby") || "")
        .split(/\s+/)
        .filter((id) => id && id !== errorId);
      if (shown) ids.push(errorId);
      if (ids.length) {
        el.setAttribute("aria-describedby", ids.join(" "));
      } else {
        el.removeAttribute("aria-describedby");
      }
    };

    const spokenText = (node: HTMLElement) => {
      const copy = node.cloneNode(true) as HTMLElement;
      copy.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
      copy.querySelectorAll('[role="img"][aria-label]').forEach((n) => {
        n.replaceWith(`${n.getAttribute("aria-label")}: `);
      });
      return (copy.textContent || "").replace(/\s+/g, " ").trim();
    };

    const announceError = (
      el: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    ) => {
      const errorId = el.dataset.error;
      if (!errorId) return;
      const error = document.getElementById(errorId);
      if (!error) return;
      const labelEl = el.labels?.[0];
      const label = labelEl ? `${spokenText(labelEl)}: ` : "";
      if (announceTimer) clearTimeout(announceTimer);
      announcer.textContent = "";
      announcedField = el;
      announceTimer = setTimeout(() => {
        announcer.textContent = label + spokenText(error);
      }, 500);
    };

    const isTrackedField = (
      target: EventTarget | null
    ): target is HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement => {
      if (!(target instanceof HTMLElement)) return false;
      if (!target.matches("input, select, textarea")) return false;
      if (target.closest('[aria-hidden="true"]')) return false;
      return true;
    };

    const syncWhitespaceValidity = (
      el: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    ) => {
      if ("setCustomValidity" in el && el.required) {
        if (el.value.length > 0 && el.value.trim().length === 0) {
          el.setCustomValidity("Please enter a non-blank value.");
        } else {
          el.setCustomValidity("");
        }
      }
    };

    const supportsUserInvalid =
      typeof CSS !== "undefined" &&
      typeof CSS.supports === "function" &&
      CSS.supports("selector(:user-invalid)");

    if (supportsUserInvalid) {
      const flagged = new WeakSet<Element>();
      const announced = new WeakSet<Element>();

      const syncAria = (el: EventTarget | null, announce = false) => {
        if (!isTrackedField(el)) return;
        const invalid = el.matches(":user-invalid");
        if (invalid) {
          if (announce && !announced.has(el)) {
            announceError(el);
            announced.add(el);
          }
          el.setAttribute("aria-invalid", "true");
          linkError(el, true);
          flagged.add(el);
        } else if (flagged.has(el) || el.getAttribute("aria-invalid") !== "true") {
          el.setAttribute("aria-invalid", "false");
          linkError(el, false);
          flagged.delete(el);
          announced.delete(el);
          if (announcedField === el) {
            if (announceTimer) clearTimeout(announceTimer);
            announcer.textContent = "";
          }
        }
      };

      form.querySelectorAll("input, select, textarea").forEach((el) => {
        if (isTrackedField(el)) syncAria(el);
      });

      const onBlur = (e: FocusEvent) => {
        if (isTrackedField(e.target)) syncWhitespaceValidity(e.target);
        syncAria(e.target, true);
      };
      const onInput = (e: Event) => {
        if (isTrackedField(e.target)) {
          syncWhitespaceValidity(e.target);
          if (e.target.hasAttribute("aria-invalid")) {
            syncAria(e.target);
          }
        }
      };
      const onChange = (e: Event) => {
        if (isTrackedField(e.target)) syncWhitespaceValidity(e.target);
        syncAria(e.target, true);
      };
      const onInvalid = (e: Event) => {
        if (isTrackedField(e.target)) {
          announced.add(e.target);
          syncAria(e.target);
        }
      };
      const onReset = () => {
        setTimeout(() => {
          form.querySelectorAll("input, select, textarea").forEach((el) => {
            if (isTrackedField(el)) syncAria(el);
          });
        });
      };

      form.addEventListener("blur", onBlur, true);
      form.addEventListener("input", onInput);
      form.addEventListener("change", onChange, true);
      form.addEventListener("invalid", onInvalid, true);
      form.addEventListener("reset", onReset, true);

      return () => {
        if (announceTimer) clearTimeout(announceTimer);
        announcer.remove();
        form.removeEventListener("blur", onBlur, true);
        form.removeEventListener("input", onInput);
        form.removeEventListener("change", onChange, true);
        form.removeEventListener("invalid", onInvalid, true);
        form.removeEventListener("reset", onReset, true);
      };
    }

    // Fallback for browsers without CSS :user-invalid support
    const dirtyState = new WeakMap<
      Element,
      { hasInteracted: boolean; hasBlurred: boolean }
    >();
    const announced = new WeakSet<Element>();

    const updateFallbackState = (
      input: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement,
      announce = false
    ) => {
      const isValid = input.validity.valid;
      input.classList.toggle("user-invalid-fallback", !isValid);
      input.classList.toggle("user-valid-fallback", isValid);
      input.setAttribute("aria-invalid", isValid ? "false" : "true");
      linkError(input, !isValid);
      if (!isValid) {
        if (announce && !announced.has(input)) {
          announceError(input);
          announced.add(input);
        }
      } else {
        announced.delete(input);
        if (announcedField === input) {
          if (announceTimer) clearTimeout(announceTimer);
          announcer.textContent = "";
        }
      }
    };

    form.querySelectorAll("input, select, textarea").forEach((el) => {
      if (isTrackedField(el) && !el.hasAttribute("aria-invalid")) {
        el.setAttribute("aria-invalid", "false");
      }
    });

    const onFallbackEvent = (event: Event) => {
      if (event.type === "reset") {
        form.querySelectorAll("input, select, textarea").forEach((control) => {
          if (!isTrackedField(control)) return;
          dirtyState.delete(control);
          announced.delete(control);
          control.classList.remove("user-invalid-fallback", "user-valid-fallback");
          control.setAttribute("aria-invalid", "false");
          linkError(control, false);
        });
        return;
      }

      const input = event.target;
      if (!isTrackedField(input)) return;
      syncWhitespaceValidity(input);

      if (event.type === "invalid") {
        dirtyState.set(input, { hasInteracted: true, hasBlurred: true });
        announced.add(input);
        updateFallbackState(input, false);
        return;
      }

      if (event.type === "input" || event.type === "change") {
        const state = dirtyState.get(input) || {
          hasInteracted: false,
          hasBlurred: false,
        };
        state.hasInteracted = true;
        dirtyState.set(input, state);
        if (state.hasBlurred) {
          updateFallbackState(input, event.type === "change");
        }
      } else if (event.type === "blur") {
        const state = dirtyState.get(input) || {
          hasInteracted: false,
          hasBlurred: false,
        };
        state.hasBlurred = true;
        dirtyState.set(input, state);
        if (state.hasInteracted || !input.validity.valid) {
          updateFallbackState(input, true);
        }
      }
    };

    form.addEventListener("blur", onFallbackEvent, true);
    form.addEventListener("input", onFallbackEvent);
    form.addEventListener("change", onFallbackEvent, true);
    form.addEventListener("invalid", onFallbackEvent, true);
    form.addEventListener("reset", onFallbackEvent, true);

    return () => {
      if (announceTimer) clearTimeout(announceTimer);
      announcer.remove();
      form.removeEventListener("blur", onFallbackEvent, true);
      form.removeEventListener("input", onFallbackEvent);
      form.removeEventListener("change", onFallbackEvent, true);
      form.removeEventListener("invalid", onFallbackEvent, true);
      form.removeEventListener("reset", onFallbackEvent, true);
    };
  }, [submitted]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitError(null);

    const form = formRef.current;
    if (!form) return;

    form.querySelectorAll("input, select, textarea").forEach((el) => {
      if (el instanceof HTMLInputElement && el.required) {
        if (el.value.length > 0 && el.value.trim().length === 0) {
          el.setCustomValidity("Please enter a non-blank value.");
        } else {
          el.setCustomValidity("");
        }
      }
    });

    if (!form.checkValidity()) {
      const firstInvalid = form.querySelector<HTMLElement>(":invalid");
      firstInvalid?.focus();
      return;
    }

    setIsSubmitting(true);
    const res = await submitGuestAddress({
      firstName,
      lastName,
      addressLine1,
      addressLine2,
      city,
      state: stateRegion,
      postalCode,
      country,
      code: initialCode || undefined,
      website,
    });
    setIsSubmitting(false);

    if (!res.success) {
      setSubmitError(
        res.error || "Something went wrong while saving your address. Please try again."
      );
      return;
    }

    setSyncedToCloud(res.syncedToCloud);
    setSubmitted(true);

    try {
      confetti({
        particleCount: 70,
        spread: 60,
        colors: ["#1B3B2B", "#C87A68", "#E8B4A8"],
        origin: { y: 0.6 },
      });
    } catch {}
  };

  const handleEditAddress = () => {
    setSubmitError(null);
    setSubmitted(false);
  };

  const handleResetAnother = () => {
    setFirstName("");
    setLastName("");
    setAddressLine1("");
    setAddressLine2("");
    setCity("");
    setStateRegion("");
    setPostalCode("");
    setCountry("United States");
    setWebsite("");
    setSubmitError(null);
    setSubmitted(false);
  };

  const formattedSummary = formatGuestAddress({
    line1: addressLine1,
    line2: addressLine2 || undefined,
    city,
    state: stateRegion,
    postalCode,
    country: country || "United States",
  });

  if (submitted) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="w-full max-w-xl mx-auto bg-[#FFFFFF] border border-[#E2D9CE] rounded-3xl p-6 sm:p-10 shadow-sm space-y-6"
      >
        <div className="text-center space-y-3">
          <div className="w-16 h-16 mx-auto rounded-full bg-[#EBF2ED] border border-[#38664F]/30 flex items-center justify-center text-[#1B3B2B] shadow-sm">
            <CheckCircle2 className="w-8 h-8 text-[#1B3B2B]" aria-hidden="true" />
          </div>

          <span className="font-script text-3xl text-[#C87A68] block">
            Thank You!
          </span>
          <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#1B3B2B]">
            Got it, {firstName.trim()}!
          </h2>
          <p className="text-sm text-[#2E3834] font-serif leading-relaxed max-w-md mx-auto">
            We&apos;ve saved your mailing address for {WEDDING_CONFIG.couple.groom} &amp;{" "}
            {WEDDING_CONFIG.couple.bride}&apos;s wedding invitations.
          </p>

          {!syncedToCloud && (
            <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#F4EFEA] border border-[#E2D9CE] text-[11px] font-mono text-[#5C6B64]">
              Local Demo Mode
            </span>
          )}
        </div>

        <div className="bg-[#FDFBF7] border border-[#E2D9CE] rounded-2xl p-5 space-y-3">
          <div className="flex items-center space-x-2 text-xs font-semibold uppercase tracking-wider text-[#5C6B64]">
            <Mail className="w-4 h-4 text-[#C87A68]" aria-hidden="true" />
            <span>Address on File</span>
          </div>
          <div className="space-y-1 font-serif text-[#1B3B2B]">
            <p className="font-bold text-base">
              {firstName.trim()} {lastName.trim()}
            </p>
            <p className="text-sm text-[#2E3834] leading-relaxed">
              {formattedSummary}
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-1">
          <button
            type="button"
            onClick={handleEditAddress}
            className="flex-1 min-h-12 px-5 py-3 rounded-full bg-[#F4EFEA] hover:bg-[#E2D9CE] border border-[#E2D9CE] text-[#1B3B2B] font-semibold text-xs uppercase tracking-widest transition-colors flex items-center justify-center space-x-2 cursor-pointer"
          >
            <PencilLine className="w-4 h-4 text-[#C87A68]" aria-hidden="true" />
            <span>Edit Address</span>
          </button>
          <button
            type="button"
            onClick={handleResetAnother}
            className="flex-1 min-h-12 px-5 py-3 rounded-full bg-[#FFFFFF] hover:bg-[#FDFBF7] border border-[#E2D9CE] text-[#5C6B64] hover:text-[#1B3B2B] font-semibold text-xs uppercase tracking-widest transition-colors flex items-center justify-center space-x-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Submit Another Household</span>
          </button>
        </div>

        <div className="text-center pt-2 border-t border-[#E2D9CE]">
          <Link
            href="/wedding"
            className="inline-flex items-center space-x-1.5 text-xs font-semibold uppercase tracking-wider text-[#1B3B2B] hover:text-[#C87A68] transition-colors"
          >
            <Heart className="w-3.5 h-3.5 text-[#C87A68] fill-[#C87A68]" aria-hidden="true" />
            <span>Visit Wedding Details</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-xl mx-auto bg-[#FFFFFF] border border-[#E2D9CE] rounded-3xl p-6 sm:p-10 shadow-sm space-y-6">
      <div className="space-y-1.5 border-b border-[#E2D9CE] pb-4">
        <div className="flex items-center space-x-2 text-xs font-semibold uppercase tracking-wider text-[#C87A68]">
          <MapPin className="w-4 h-4" aria-hidden="true" />
          <span>Invitation Mailing List</span>
        </div>
        <h2
          id="address-form-heading"
          className="text-2xl font-serif font-bold text-[#1B3B2B]"
        >
          Your Contact &amp; Mailing Details
        </h2>
        <p className="text-xs text-[#5C6B64]">
          Fields marked <span aria-hidden="true" className="text-[#C87A68] font-bold">*</span>{" "}
          are required.
        </p>
      </div>

      <form
        ref={formRef}
        method="POST"
        action="/api/rsvp"
        aria-labelledby="address-form-heading"
        onSubmit={handleSubmit}
        className="space-y-5"
      >
        {/* Honeypot field hidden from keyboard & assistive tech */}
        <div className="visually-hidden" aria-hidden="true">
          <label htmlFor="address-website">Website</label>
          <input
            id="address-website"
            name="website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />
        </div>

        <fieldset className="space-y-5">
          <legend className="visually-hidden">Your Name</legend>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="address-first-name"
              className="text-sm font-semibold text-[#1B3B2B]"
            >
              First Name{" "}
              <span aria-hidden="true" className="text-[#C87A68]">
                *
              </span>
            </label>
            <input
              id="address-first-name"
              name="firstName"
              type="text"
              autoComplete="given-name"
              enterKeyHint="next"
              required
              maxLength={100}
              aria-invalid="false"
              data-error="address-first-name-error"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className="address-field-input w-full px-4 py-3 rounded-2xl bg-[#FDFBF7] border border-[#5C6B64] text-[#1B3B2B] transition-colors"
            />
            <div
              id="address-first-name-error"
              className="address-field-error items-center gap-1.5 text-xs font-semibold text-[#A65747] mt-1"
            >
              <span role="img" aria-label="Error" className="inline-flex shrink-0">
                <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
              <span>Please enter your first name.</span>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="address-last-name"
              className="text-sm font-semibold text-[#1B3B2B]"
            >
              Last Name{" "}
              <span aria-hidden="true" className="text-[#C87A68]">
                *
              </span>
            </label>
            <input
              id="address-last-name"
              name="lastName"
              type="text"
              autoComplete="family-name"
              enterKeyHint="next"
              required
              maxLength={100}
              aria-invalid="false"
              data-error="address-last-name-error"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className="address-field-input w-full px-4 py-3 rounded-2xl bg-[#FDFBF7] border border-[#5C6B64] text-[#1B3B2B] transition-colors"
            />
            <div
              id="address-last-name-error"
              className="address-field-error items-center gap-1.5 text-xs font-semibold text-[#A65747] mt-1"
            >
              <span role="img" aria-label="Error" className="inline-flex shrink-0">
                <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
              <span>Please enter your last name.</span>
            </div>
          </div>
        </fieldset>

        <div className="border-t border-[#E2D9CE]" role="presentation" />

        <fieldset className="space-y-5">
          <legend className="text-base font-serif font-bold text-[#1B3B2B] mb-2">
            Mailing Address
          </legend>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="address-line1"
              className="text-sm font-semibold text-[#1B3B2B]"
            >
              Street Address{" "}
              <span aria-hidden="true" className="text-[#C87A68]">
                *
              </span>
            </label>
            <input
              id="address-line1"
              name="addressLine1"
              type="text"
              autoComplete="address-line1"
              enterKeyHint="next"
              required
              maxLength={200}
              aria-invalid="false"
              aria-describedby="address-line1-help"
              data-error="address-line1-error"
              value={addressLine1}
              onChange={(e) => setAddressLine1(e.target.value)}
              className="address-field-input w-full px-4 py-3 rounded-2xl bg-[#FDFBF7] border border-[#5C6B64] text-[#1B3B2B] transition-colors"
            />
            <div
              id="address-line1-error"
              className="address-field-error items-center gap-1.5 text-xs font-semibold text-[#A65747] mt-1"
            >
              <span role="img" aria-label="Error" className="inline-flex shrink-0">
                <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
              <span>Please enter your street address.</span>
            </div>
            <span id="address-line1-help" className="text-xs text-[#5C6B64]">
              Include street number and name (for example, 123 Maple Ave).
            </span>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="address-line2"
              className="text-sm font-semibold text-[#1B3B2B]"
            >
              Apartment, Suite, Unit, etc. (Optional)
            </label>
            <input
              id="address-line2"
              name="addressLine2"
              type="text"
              autoComplete="address-line2"
              enterKeyHint="next"
              maxLength={200}
              aria-invalid="false"
              value={addressLine2}
              onChange={(e) => setAddressLine2(e.target.value)}
              className="address-field-input w-full px-4 py-3 rounded-2xl bg-[#FDFBF7] border border-[#5C6B64] text-[#1B3B2B] transition-colors"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="address-city"
              className="text-sm font-semibold text-[#1B3B2B]"
            >
              City{" "}
              <span aria-hidden="true" className="text-[#C87A68]">
                *
              </span>
            </label>
            <input
              id="address-city"
              name="city"
              type="text"
              autoComplete="address-level2"
              enterKeyHint="next"
              required
              maxLength={100}
              aria-invalid="false"
              data-error="address-city-error"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="address-field-input w-full px-4 py-3 rounded-2xl bg-[#FDFBF7] border border-[#5C6B64] text-[#1B3B2B] transition-colors"
            />
            <div
              id="address-city-error"
              className="address-field-error items-center gap-1.5 text-xs font-semibold text-[#A65747] mt-1"
            >
              <span role="img" aria-label="Error" className="inline-flex shrink-0">
                <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
              <span>Please enter your city.</span>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="address-state"
              className="text-sm font-semibold text-[#1B3B2B]"
            >
              State / Province{" "}
              <span aria-hidden="true" className="text-[#C87A68]">
                *
              </span>
            </label>
            <input
              id="address-state"
              name="state"
              type="text"
              autoComplete="address-level1"
              enterKeyHint="next"
              required
              maxLength={100}
              aria-invalid="false"
              data-error="address-state-error"
              value={stateRegion}
              onChange={(e) => setStateRegion(e.target.value)}
              className="address-field-input w-full px-4 py-3 rounded-2xl bg-[#FDFBF7] border border-[#5C6B64] text-[#1B3B2B] transition-colors"
            />
            <div
              id="address-state-error"
              className="address-field-error items-center gap-1.5 text-xs font-semibold text-[#A65747] mt-1"
            >
              <span role="img" aria-label="Error" className="inline-flex shrink-0">
                <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
              <span>Please enter your state or province.</span>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="address-postal-code"
              className="text-sm font-semibold text-[#1B3B2B]"
            >
              ZIP / Postal Code{" "}
              <span aria-hidden="true" className="text-[#C87A68]">
                *
              </span>
            </label>
            <input
              id="address-postal-code"
              name="postalCode"
              type="text"
              autoComplete="postal-code"
              enterKeyHint="next"
              required
              maxLength={20}
              aria-invalid="false"
              data-error="address-postal-code-error"
              value={postalCode}
              onChange={(e) => setPostalCode(e.target.value)}
              className="address-field-input w-full px-4 py-3 rounded-2xl bg-[#FDFBF7] border border-[#5C6B64] text-[#1B3B2B] transition-colors"
            />
            <div
              id="address-postal-code-error"
              className="address-field-error items-center gap-1.5 text-xs font-semibold text-[#A65747] mt-1"
            >
              <span role="img" aria-label="Error" className="inline-flex shrink-0">
                <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
              <span>Please enter your ZIP or postal code.</span>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="address-country"
              className="text-sm font-semibold text-[#1B3B2B]"
            >
              Country (Optional)
            </label>
            <input
              id="address-country"
              name="country"
              type="text"
              autoComplete="country-name"
              enterKeyHint="done"
              maxLength={100}
              aria-invalid="false"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="address-field-input w-full px-4 py-3 rounded-2xl bg-[#FDFBF7] border border-[#5C6B64] text-[#1B3B2B] transition-colors"
            />
          </div>
        </fieldset>

        {submitError && (
          <div
            role="alert"
            className="p-3.5 rounded-2xl bg-[#F9EBE8] border border-[#E8B4A8] text-[#A65747] text-xs font-semibold flex items-start space-x-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#C87A68]" aria-hidden="true" />
            <span>{submitError}</span>
          </div>
        )}

        <div className="pt-2">
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full min-h-12 px-6 py-3.5 rounded-full bg-[#1B3B2B] hover:bg-[#12281D] disabled:opacity-60 text-[#FDFBF7] font-semibold text-xs uppercase tracking-widest transition-colors shadow-md flex items-center justify-center space-x-2 cursor-pointer"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Saving Mailing Address...</span>
              </>
            ) : (
              <>
                <Mail className="w-4 h-4 text-[#C87A68]" aria-hidden="true" />
                <span>Save Mailing Address</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
