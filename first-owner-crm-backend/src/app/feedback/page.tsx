import type { Metadata } from "next";
import { Suspense } from "react";
import FeedbackClient from "./FeedbackClient";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Share Your Feedback — First Owner",
  description: "Aapka project kaisa raha? 1 minute me apna feedback dijiye.",
  robots: { index: false, follow: false },
};

export default function FeedbackPage() {
  return (
    <Suspense fallback={null}>
      <FeedbackClient />
    </Suspense>
  );
}
