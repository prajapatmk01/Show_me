import type { Metadata } from "next";
import { RecipientQaView } from "@/components/RecipientQaView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Offer Q&A — Show Me",
  description:
    "Ask questions about this offer by text or voice in any language worldwide — English, Spanish, Arabic, Hindi, French, Mandarin, and 100+ more — with strictly verified citations.",
};

interface OfferPageProps {
  params: Promise<{ offerId: string }>;
}

export default async function OfferPage({ params }: OfferPageProps) {
  const { offerId } = await params;
  return <RecipientQaView offerId={offerId} />;
}
