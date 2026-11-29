"use client";

import React, { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Heart } from "lucide-react";
import { AddressForm } from "@/components/wedding/AddressForm";
import { WEDDING_CONFIG } from "@/data/weddingConfig";

function AddressPageContent() {
  const searchParams = useSearchParams();
  const code = searchParams.get("code");
  const firstName = searchParams.get("firstName");
  const lastName = searchParams.get("lastName");

  return (
    <div className="min-h-screen bg-[#FDFBF7] text-[#2E3834] py-12 px-4 flex flex-col justify-between">
      <div className="max-w-3xl mx-auto w-full space-y-8">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E2D9CE] pb-4">
          <Link
            href="/wedding"
            className="inline-flex items-center space-x-2 text-[#1B3B2B] hover:text-[#C87A68] transition-colors text-xs font-semibold uppercase tracking-wider"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Wedding Site</span>
          </Link>

          <div className="flex items-center space-x-2 font-serif text-xl font-bold text-[#1B3B2B]">
            <span>
              {WEDDING_CONFIG.couple.groom} &amp; {WEDDING_CONFIG.couple.bride}
            </span>
            <Heart className="w-4 h-4 text-[#C87A68] fill-[#C87A68]" aria-hidden="true" />
          </div>
        </div>

        {/* Title */}
        <div className="text-center space-y-1">
          <span className="font-script text-3xl text-[#C87A68] block">
            Save the Date &amp; Invitations
          </span>
          <h1 className="text-4xl sm:text-5xl font-serif font-bold text-[#1B3B2B]">
            Share Your Mailing Address
          </h1>
          <p className="text-[#2E3834] font-serif italic text-sm sm:text-base max-w-lg mx-auto">
            Drop your name and mailing address below so we know where to send your wedding invitation.
          </p>
        </div>

        {/* Embedded Address Form */}
        <AddressForm
          initialCode={code}
          initialFirstName={firstName}
          initialLastName={lastName}
        />
      </div>

      <footer className="text-center text-xs text-[#6B7C75] pt-12 font-serif">
        <p>
          {WEDDING_CONFIG.couple.groom} &amp; {WEDDING_CONFIG.couple.bride}&apos;s Wedding •{" "}
          {WEDDING_CONFIG.date.fullDate}
        </p>
      </footer>
    </div>
  );
}

export default function DedicatedAddressPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FDFBF7] text-[#1B3B2B] p-8 text-center font-serif">
          Loading Mailing Address Form...
        </div>
      }
    >
      <AddressPageContent />
    </Suspense>
  );
}
