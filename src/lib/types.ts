export interface Offer {
  id: string;
  title: string;
  business_name: string;
  content: string;
  created_at: string;
  expires_at?: string;
  contact_whatsapp?: string;
  contact_email?: string;
  next_step_url?: string;
  next_step_label?: string;
}

export interface GapItem {
  id: string;
  offer_id: string;
  question: string;
  detected_language: string;
  created_at: string;
  resolved: boolean;
}

export type CustomerResponseAction = "accepted" | "callback_requested";

export interface CustomerResponse {
  id: string;
  offer_id: string;
  action: CustomerResponseAction;
  customer_name: string;
  customer_contact: string;
  note?: string;
  reference_code: string;
  created_at: string;
  followed_up: boolean;
}

export interface CreateCustomerResponseRequest {
  action: CustomerResponseAction;
  customer_name: string;
  customer_contact: string;
  note?: string;
}

export interface OfferWithGaps {
  offer: Offer;
  gaps: GapItem[];
  responses: CustomerResponse[];
  storage_mode: "firestore" | "local";
}

export interface AskRequest {
  question: string;
}

export interface AskResponse {
  status: "answered" | "gap";
  language: string;
  answer: string;
  cited_quote: string | null;
  gap_id?: string;
}

export interface VoiceAskResponse extends AskResponse {
  transcript: string;
}

export interface VoiceSpeakRequest {
  text: string;
  language?: string;
}

export interface CreateOfferRequest {
  title?: string;
  business_name?: string;
  content: string;
  expires_in_days?: number | null;
  contact_whatsapp?: string;
  contact_email?: string;
  next_step_url?: string;
  next_step_label?: string;
}

export interface CreateOfferResponse {
  id: string;
  offer: Offer;
  share_path: string;
  storage_mode: "firestore" | "local";
}

export type ExtractSourceType = "pdf" | "docx" | "doc" | "txt" | "md";

export interface ExtractOfferResponse {
  business_name: string;
  title: string;
  content: string;
  source_filename: string;
  source_type: ExtractSourceType;
  truncated: boolean;
  warning?: string;
}

export type OfferCategory =
  | "coaching_education"
  | "clinic_healthcare"
  | "freelance_services"
  | "local_business"
  | "custom";

export interface DraftOfferRequest {
  category: OfferCategory;
  business_name: string;
  offer_title?: string;
  summary: string;
  pricing_and_taxes?: string;
  schedule_or_validity?: string;
  refund_or_cancellation?: string;
  additional_terms?: string;
}

export interface DraftOfferResponse {
  business_name: string;
  title: string;
  content: string;
}
