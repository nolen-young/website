import type { Metadata } from "next";
import { AddressPageView } from "@/components/wedding/AddressPageView";

export const metadata: Metadata = {
  title: "Mailing Address | Nolen & Syrel's Wedding",
  description:
    "Share your mailing address so Nolen & Syrel can send your wedding invitation.",
  openGraph: {
    title: "Mailing Address | Nolen & Syrel's Wedding",
    description:
      "Share your mailing address so Nolen & Syrel can send your wedding invitation.",
    type: "website",
  },
};

export default function Home() {
  return <AddressPageView />;
}
