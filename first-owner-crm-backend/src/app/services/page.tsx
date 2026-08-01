import type { Metadata } from "next";
import ServicesClient from "./ServicesClient";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Choose Your Service — First Owner Media",
  description:
    "Explore First Owner Media's service packages — websites, custom CRM & SaaS, video editing, Meta ads and SEO — and send your project requirement.",
  robots: { index: false, follow: false }, // shared by link with clients, not for search
};

export default function ServicesPage() {
  return <ServicesClient />;
}
