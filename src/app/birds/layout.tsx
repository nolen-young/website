import type { Metadata } from "next";
import { preconnect } from "react-dom";
import { Fraunces, DM_Sans, IBM_Plex_Mono } from "next/font/google";
import "./birds.css";

const fraunces = Fraunces({
  variable: "--font-nautical-display",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
});

const dmSans = DM_Sans({
  variable: "--font-nautical-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const ibmPlexMono = IBM_Plex_Mono({
  variable: "--font-nautical-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const OG_IMAGE_URL =
  "https://media.birdweather.com/species/377/BaldEagle-standard-4ac3587d855186084922ddb7e0ab5406.jpg";

export const metadata: Metadata = {
  title: "A Year on Nisqually Reach | Acoustic Field Report (PUC-20014)",
  description:
    "279,908 bird calls analyzed across a full year on Nisqually Reach in South Puget Sound, Washington — dawn chorus rhythms over Anderson Island, rain and wind correlations, tidal cycles, Pacific Flyway migrations, resident raptors, midnight owls, and conservation stories.",
  openGraph: {
    title: "A Year on Nisqually Reach | Acoustic Field Report",
    description:
      "One full year of birdsong where the Nisqually Delta meets Puget Sound: migration calendars, sunrise-tracking dawn chorus, resident owls, and rare coastal stopovers.",
    type: "website",
    images: [
      {
        url: OG_IMAGE_URL,
        alt: "Bald Eagle perched along the Pacific Northwest coast",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "A Year on Nisqually Reach | Acoustic Field Report",
    description:
      "One full year of birdsong where the Nisqually Delta meets Puget Sound: migration calendars, sunrise-tracking dawn chorus, resident owls, and rare coastal stopovers.",
    images: [OG_IMAGE_URL],
  },
};

export default function BirdsLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  preconnect("https://media.birdweather.com");
  return (
    <div
      className={`${fraunces.variable} ${dmSans.variable} ${ibmPlexMono.variable} birds-page birds-ui`}
    >
      {children}
    </div>
  );
}
