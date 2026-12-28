import type { Metadata } from "next";
import { RecipientQaView } from "@/components/RecipientQaView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Offer Q&A — Show Me",
  description:
    "Ask questions about this offer in any Indian language and get strictly verified answers with exact citations.",
};

interface OfferPageProps {
  params: Promise<{ offerId: string }>;
}

export default async function OfferPage({ params }: OfferPageProps) {
  const { offerId } = await params;
  return <RecipientQaView offerId={offerId} />;
}
