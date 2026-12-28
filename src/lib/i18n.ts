"use client";

import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type Locale = "en" | "es" | "fr" | "ar" | "hi" | "te";

export interface LocaleOption {
  code: Locale;
  label: string;
  shortLabel: string;
  rtl: boolean;
}

export const LOCALE_OPTIONS: readonly LocaleOption[] = [
  { code: "en", label: "English", shortLabel: "EN", rtl: false },
  { code: "es", label: "Español", shortLabel: "ES", rtl: false },
  { code: "fr", label: "Français", shortLabel: "FR", rtl: false },
  { code: "ar", label: "العربية", shortLabel: "AR", rtl: true },
  { code: "hi", label: "हिन्दी", shortLabel: "हिं", rtl: false },
  { code: "te", label: "తెలుగు", shortLabel: "తె", rtl: false },
] as const;

export interface UiDictionary {
  brandBadge: string;
  forBusinesses: string;
  newOffer: string;
  heroPill: string;
  heroTitle: string;
  heroSubtitle: string;
  step1Title: string;
  step1Desc: string;
  step2Title: string;
  step2Desc: string;
  step3Title: string;
  step3Desc: string;
  newOfferDoc: string;
  newOfferSub: string;
  loadDemoOffer: string;
  loadingDemo: string;
  trySamplePresets: string;
  tabPaste: string;
  tabUpload: string;
  tabDraft: string;
  businessName: string;
  offerTitle: string;
  offerText: string;
  createShareableLink: string;
  creatingLink: string;
  followUpDetailsTitle: string;
  followUpDetailsSub: string;
  linkExpiration: string;
  expNever: string;
  exp7Days: string;
  exp30Days: string;
  exp90Days: string;
  linkReady: string;
  copyLink: string;
  copiedLink: string;
  previewAsCustomer: string;
  shareOnWhatsApp: string;
  readFullOffer: string;
  editAndRepublish: string;
  createAnother: string;
  deleteOfferData: string;
  confirmDeletePrompt: string;
  confirmDeleteButton: string;
  cancel: string;
  liveCustomerActivity: string;
  liveBadge: string;
  refresh: string;
  kpiAccepted: string;
  kpiCallbacks: string;
  kpiOpenGaps: string;
  followUpsTab: string;
  liveGapListTab: string;
  verifiedSourceDoc: string;
  voiceReply: string;
  voiceMuted: string;
  readyToProceed: string;
  confirmedBadge: string;
  callbackRequestedBadge: string;
  groundedChip: string;
  qaWelcomeTitle: string;
  qaWelcomeSubtitle: string;
  qaInputPlaceholder: string;
  listening: string;
  verifiedFromOffer: string;
  notMentionedInOffer: string;
  exactLineFromOffer: string;
  showInOffer: string;
  listen: string;
  speaking: string;
  stop: string;
  gapNotice: string;
  takeNextStep: string;
  acceptOfferProceed: string;
  requestCallback: string;
  confirmAcceptance: string;
  sendCallbackRequest: string;
  verifiedReceipt: string;
  offerAccepted: string;
  sendWhatsAppConfirmation: string;
  emailConfirmation: string;
  copyReceiptSummary: string;
  receiptCopied: string;
  backToQa: string;
  privacyNoticePrefix: string;
  privacyNoticeSuffix: string;
  offerExpiredTitle: string;
  offerExpiredBody: string;
  offerNotFoundTitle: string;
  goToShowMe: string;
}

const EN_DICT: UiDictionary = {
  brandBadge: "AI Offer Studio",
  forBusinesses: "For Businesses",
  newOffer: "New Offer",
  heroPill: "Zero-hallucination multilingual offer Q&A • 100+ languages",
  heroTitle: "Turn any offer into a verified multilingual Q&A link",
  heroSubtitle:
    "Customers ask by text or voice in English, Spanish, Arabic, Hindi, French, Mandarin, and 100+ languages—getting cited answers, instant next steps, and a live Gap List for your team.",
  step1Title: "Add Offer",
  step1Desc: "Paste, upload PDF/Word, or draft with AI",
  step2Title: "Share Link",
  step2Desc: "WhatsApp, email, or web—no login needed",
  step3Title: "Close & Catch Gaps",
  step3Desc: "Track acceptances, callbacks & gaps live",
  newOfferDoc: "New offer document",
  newOfferSub:
    "Paste text, upload a PDF/Word file, draft with AI, or try a sample offer.",
  loadDemoOffer: "Load Demo Offer",
  loadingDemo: "Loading Demo...",
  trySamplePresets: "Or try a global sample:",
  tabPaste: "Paste Text",
  tabUpload: "Upload File",
  tabDraft: "Draft with AI",
  businessName: "Business Name",
  offerTitle: "Offer Title",
  offerText: "Offer Text",
  createShareableLink: "Create Shareable Link",
  creatingLink: "Creating Link...",
  followUpDetailsTitle: "Follow-up, Next Steps & Expiration (Optional)",
  followUpDetailsSub:
    "Phone/WhatsApp, email, Stripe/Calendly/payment link & link expiry",
  linkExpiration: "Link Expiration",
  expNever: "Never expires",
  exp7Days: "7 days",
  exp30Days: "30 days",
  exp90Days: "90 days",
  linkReady: "Link ready to share",
  copyLink: "Copy Link",
  copiedLink: "Copied link",
  previewAsCustomer: "Preview as Customer",
  shareOnWhatsApp: "Share on WhatsApp",
  readFullOffer: "Read full offer",
  editAndRepublish: "Edit & Republish",
  createAnother: "Create Another",
  deleteOfferData: "Delete Offer & Data",
  confirmDeletePrompt:
    "Permanently delete this offer, all gap logs, and all customer responses?",
  confirmDeleteButton: "Yes, Delete All",
  cancel: "Cancel",
  liveCustomerActivity: "Live Customer Activity",
  liveBadge: "Live",
  refresh: "Refresh",
  kpiAccepted: "Accepted",
  kpiCallbacks: "Callbacks",
  kpiOpenGaps: "Open Gaps",
  followUpsTab: "Follow-Ups",
  liveGapListTab: "Live Gap List",
  verifiedSourceDoc: "Verified Source Document",
  voiceReply: "Voice Reply",
  voiceMuted: "Voice Muted",
  readyToProceed: "Ready to Proceed",
  confirmedBadge: "Confirmed",
  callbackRequestedBadge: "Callback Requested",
  groundedChip: "Grounded strictly in this offer",
  qaWelcomeTitle: "Ask anything about this offer",
  qaWelcomeSubtitle:
    "Type or tap the mic to speak in any language—English, Spanish, Arabic, Hindi, French, Mandarin, and 100+ more. Every answer cites the exact line from the document.",
  qaInputPlaceholder:
    "Ask or speak in any language — English, Spanish, Arabic, Hindi, French...",
  listening: "Listening...",
  verifiedFromOffer: "Verified from offer",
  notMentionedInOffer: "Not mentioned in offer",
  exactLineFromOffer: "Exact line from the offer",
  showInOffer: "Show in offer",
  listen: "Listen",
  speaking: "Speaking...",
  stop: "Stop",
  gapNotice:
    "The offer doesn't mention this. We've sent your question to the business so they can clarify.",
  takeNextStep: "Take the next step",
  acceptOfferProceed: "Accept Offer & Proceed",
  requestCallback: "Request a Callback",
  confirmAcceptance: "Confirm Acceptance",
  sendCallbackRequest: "Send Callback Request",
  verifiedReceipt: "Verified Confirmation Receipt",
  offerAccepted: "Offer Accepted",
  sendWhatsAppConfirmation: "Send Confirmation on WhatsApp",
  emailConfirmation: "Email Confirmation",
  copyReceiptSummary: "Copy Receipt Summary",
  receiptCopied: "Receipt Copied!",
  backToQa: "Back to Q&A",
  privacyNoticePrefix: "Shared only with",
  privacyNoticeSuffix: "No account required.",
  offerExpiredTitle: "This offer link has expired",
  offerExpiredBody:
    "This offer is no longer active. Please contact the business directly if you need an updated quote or proposal.",
  offerNotFoundTitle: "Offer link not found",
  goToShowMe: "Go to Show Me",
};

const DICTIONARIES: Record<Locale, UiDictionary> = {
  en: EN_DICT,
  es: {
    ...EN_DICT,
    brandBadge: "Estudio de Ofertas IA",
    forBusinesses: "Para Empresas",
    newOffer: "Nueva Oferta",
    heroPill: "Preguntas verificadas sin alucinaciones • 100+ idiomas",
    heroTitle: "Convierte cualquier oferta en un enlace multilingüe verificado",
    heroSubtitle:
      "Tus clientes preguntan por texto o voz en más de 100 idiomas, obtienen respuestas con citas exactas y pueden aceptar o pedir una llamada al instante.",
    step1Title: "Añadir Oferta",
    step1Desc: "Pega, sube PDF/Word o redacta con IA",
    step2Title: "Compartir Enlace",
    step2Desc: "WhatsApp, correo o web, sin registro",
    step3Title: "Cerrar y Detectar Dudas",
    step3Desc: "Sigue aceptaciones, llamadas y brechas",
    newOfferDoc: "Nuevo documento de oferta",
    newOfferSub:
      "Pega texto, sube un PDF/Word, redacta con IA o prueba una oferta de ejemplo.",
    loadDemoOffer: "Cargar Demo",
    loadingDemo: "Cargando...",
    trySamplePresets: "O prueba un ejemplo global:",
    tabPaste: "Pegar Texto",
    tabUpload: "Subir Archivo",
    tabDraft: "Redactar con IA",
    businessName: "Nombre de la Empresa",
    offerTitle: "Título de la Oferta",
    offerText: "Texto de la Oferta",
    createShareableLink: "Crear Enlace",
    creatingLink: "Creando enlace...",
    followUpDetailsTitle: "Seguimiento, Próximos Pasos y Vencimiento (Opcional)",
    followUpDetailsSub:
      "WhatsApp/teléfono, correo, enlace de pago/reserva y fecha límite",
    linkExpiration: "Vencimiento del Enlace",
    expNever: "Sin vencimiento",
    exp7Days: "7 días",
    exp30Days: "30 días",
    exp90Days: "90 días",
    linkReady: "Enlace listo para compartir",
    copyLink: "Copiar Enlace",
    copiedLink: "¡Enlace copiado!",
    previewAsCustomer: "Ver como Cliente",
    shareOnWhatsApp: "Compartir por WhatsApp",
    readFullOffer: "Leer oferta completa",
    editAndRepublish: "Editar y Republicar",
    createAnother: "Crear Otra",
    deleteOfferData: "Eliminar Oferta y Datos",
    confirmDeletePrompt:
      "¿Eliminar permanentemente esta oferta, las brechas y respuestas de clientes?",
    confirmDeleteButton: "Sí, Eliminar Todo",
    cancel: "Cancelar",
    liveCustomerActivity: "Actividad de Clientes en Vivo",
    liveBadge: "En vivo",
    refresh: "Actualizar",
    kpiAccepted: "Aceptadas",
    kpiCallbacks: "Llamadas",
    kpiOpenGaps: "Dudas Abiertas",
    followUpsTab: "Seguimientos",
    liveGapListTab: "Lista de Brechas",
    verifiedSourceDoc: "Documento Fuente Verificado",
    voiceReply: "Respuesta por Voz",
    voiceMuted: "Voz Silenciada",
    readyToProceed: "Listo para Continuar",
    confirmedBadge: "Confirmado",
    callbackRequestedBadge: "Llamada Solicitada",
    groundedChip: "Basado estrictamente en esta oferta",
    qaWelcomeTitle: "Pregunta lo que quieras sobre esta oferta",
    qaWelcomeSubtitle:
      "Escribe o toca el micrófono en cualquier idioma. Cada respuesta cita la línea exacta del documento, sin suposiciones.",
    qaInputPlaceholder:
      "Pregunta o habla en cualquier idioma — español, inglés, árabe, hindi...",
    listening: "Escuchando...",
    verifiedFromOffer: "Verificado en la oferta",
    notMentionedInOffer: "No mencionado en la oferta",
    exactLineFromOffer: "Línea exacta de la oferta",
    showInOffer: "Ver en la oferta",
    listen: "Escuchar",
    speaking: "Preparando...",
    stop: "Detener",
    gapNotice:
      "La oferta no menciona este detalle. Hemos enviado tu pregunta a la empresa para que pueda aclararlo.",
    takeNextStep: "Dar el siguiente paso",
    acceptOfferProceed: "Aceptar Oferta y Continuar",
    requestCallback: "Solicitar Llamada",
    confirmAcceptance: "Confirmar Aceptación",
    sendCallbackRequest: "Enviar Solicitud",
    verifiedReceipt: "Comprobante de Confirmación",
    offerAccepted: "Oferta Aceptada",
    sendWhatsAppConfirmation: "Enviar Confirmación por WhatsApp",
    emailConfirmation: "Confirmar por Correo",
    copyReceiptSummary: "Copiar Resumen",
    receiptCopied: "¡Resumen copiado!",
    backToQa: "Volver a Preguntas",
    privacyNoticePrefix: "Compartido solo con",
    privacyNoticeSuffix: "Sin necesidad de cuenta.",
    offerExpiredTitle: "Este enlace de oferta ha caducado",
    offerExpiredBody:
      "Esta oferta ya no está activa. Contacta directamente con la empresa si necesitas una propuesta actualizada.",
    offerNotFoundTitle: "Enlace de oferta no encontrado",
    goToShowMe: "Ir a Show Me",
  },
  fr: {
    ...EN_DICT,
    brandBadge: "Studio d'Offres IA",
    forBusinesses: "Pour Entreprises",
    newOffer: "Nouvelle Offre",
    heroPill: "Q&R vérifiées sans hallucination • 100+ langues",
    heroTitle: "Transformez toute offre en lien Q&R multilingue vérifié",
    heroSubtitle:
      "Vos clients posent leurs questions par texte ou voix dans plus de 100 langues et obtiennent des réponses sourcées, avec suivi en direct.",
    step1Title: "Ajouter l'Offre",
    step1Desc: "Collez, importez PDF/Word ou rédigez par IA",
    step2Title: "Partager le Lien",
    step2Desc: "WhatsApp, e-mail ou web, sans compte",
    step3Title: "Conclure & Suivre",
    step3Desc: "Acceptations, rappels et points manquants",
    newOfferDoc: "Nouveau document d'offre",
    newOfferSub:
      "Collez du texte, importez un PDF/Word, rédigez avec l'IA ou testez un exemple.",
    loadDemoOffer: "Charger la Démo",
    loadingDemo: "Chargement...",
    trySamplePresets: "Ou essayez un exemple :",
    tabPaste: "Coller le Texte",
    tabUpload: "Importer un Fichier",
    tabDraft: "Rédiger avec l'IA",
    businessName: "Nom de l'Entreprise",
    offerTitle: "Titre de l'Offre",
    offerText: "Texte de l'Offre",
    createShareableLink: "Créer le Lien",
    creatingLink: "Création du lien...",
    followUpDetailsTitle: "Suivi, Prochaines Étapes & Expiration (Optionnel)",
    followUpDetailsSub:
      "Téléphone/WhatsApp, e-mail, lien de paiement/réservation et expiration",
    linkExpiration: "Expiration du Lien",
    expNever: "N'expire jamais",
    exp7Days: "7 jours",
    exp30Days: "30 jours",
    exp90Days: "90 jours",
    linkReady: "Lien prêt à partager",
    copyLink: "Copier le Lien",
    copiedLink: "Lien copié !",
    previewAsCustomer: "Aperçu Client",
    shareOnWhatsApp: "Partager sur WhatsApp",
    readFullOffer: "Lire l'offre complète",
    editAndRepublish: "Modifier et Republier",
    createAnother: "Créer une Autre",
    deleteOfferData: "Supprimer l'Offre et les Données",
    confirmDeletePrompt:
      "Supprimer définitivement cette offre, les questions et les réponses clients ?",
    confirmDeleteButton: "Oui, Tout Supprimer",
    cancel: "Annuler",
    liveCustomerActivity: "Activité Client en Direct",
    liveBadge: "En direct",
    refresh: "Actualiser",
    kpiAccepted: "Acceptées",
    kpiCallbacks: "Rappels",
    kpiOpenGaps: "Points Ouverts",
    followUpsTab: "Suivis",
    liveGapListTab: "Points Manquants",
    verifiedSourceDoc: "Document Source Vérifié",
    voiceReply: "Réponse Vocale",
    voiceMuted: "Son Coupé",
    readyToProceed: "Prêt à Continuer",
    confirmedBadge: "Confirmé",
    callbackRequestedBadge: "Rappel Demandé",
    groundedChip: "Strictement basé sur cette offre",
    qaWelcomeTitle: "Posez toutes vos questions sur cette offre",
    qaWelcomeSubtitle:
      "Écrivez ou appuyez sur le micro dans n'importe quelle langue. Chaque réponse cite la ligne exacte du document.",
    qaInputPlaceholder:
      "Posez une question dans n'importe quelle langue — français, anglais, arabe...",
    listening: "Écoute en cours...",
    verifiedFromOffer: "Vérifié dans l'offre",
    notMentionedInOffer: "Non mentionné dans l'offre",
    exactLineFromOffer: "Ligne exacte de l'offre",
    showInOffer: "Voir dans l'offre",
    listen: "Écouter",
    speaking: "Lecture...",
    stop: "Arrêter",
    gapNotice:
      "L'offre ne mentionne pas ce point. Nous avons transmis votre question à l'entreprise.",
    takeNextStep: "Passer à l'étape suivante",
    acceptOfferProceed: "Accepter l'Offre et Continuer",
    requestCallback: "Demander un Rappel",
    confirmAcceptance: "Confirmer l'Acceptation",
    sendCallbackRequest: "Envoyer la Demande",
    verifiedReceipt: "Reçu de Confirmation Vérifié",
    offerAccepted: "Offre Acceptée",
    sendWhatsAppConfirmation: "Confirmer sur WhatsApp",
    emailConfirmation: "Confirmer par E-mail",
    copyReceiptSummary: "Copier le Résumé",
    receiptCopied: "Résumé copié !",
    backToQa: "Retour aux Questions",
    privacyNoticePrefix: "Partagé uniquement avec",
    privacyNoticeSuffix: "Aucun compte requis.",
    offerExpiredTitle: "Ce lien d'offre a expiré",
    offerExpiredBody:
      "Cette offre n'est plus active. Contactez directement l'entreprise pour un devis à jour.",
    offerNotFoundTitle: "Lien d'offre introuvable",
    goToShowMe: "Aller à Show Me",
  },
  ar: {
    ...EN_DICT,
    brandBadge: "استوديو العروض الذكي",
    forBusinesses: "للأعمال",
    newOffer: "عرض جديد",
    heroPill: "إجابات موثقة بلا تخمين • أكثر من 100 لغة",
    heroTitle: "حوّل أي عرض إلى رابط أسئلة وأجوبة موثق بعدة لغات",
    heroSubtitle:
      "يسأل العملاء بالكتابة أو الصوت بأكثر من 100 لغة ويحصلون على إجابات موثقة بالاقتباس الدقيق مع متابعة فورية للقبول أو طلب الاتصال.",
    step1Title: "أضف العرض",
    step1Desc: "الصق النص أو ارفع ملفًا أو أنشئ بالذكاء الاصطناعي",
    step2Title: "شارك الرابط",
    step2Desc: "عبر واتساب أو البريد دون تسجيل دخول",
    step3Title: "أغلق الصفقات وتابع النواقص",
    step3Desc: "تابع القبول والمكالمات والأسئلة غير المغطاة",
    newOfferDoc: "مستند عرض جديد",
    newOfferSub:
      "الصق النص، ارفع ملف PDF أو Word، اكتب بالذكاء الاصطناعي، أو جرّب عرضًا تجريبيًا.",
    loadDemoOffer: "تحميل عرض تجريبي",
    loadingDemo: "جارٍ التحميل...",
    trySamplePresets: "أو جرّب مثالًا عالميًا:",
    tabPaste: "لصق النص",
    tabUpload: "رفع ملف",
    tabDraft: "مسودة بالذكاء الاصطناعي",
    businessName: "اسم النشاط التجاري",
    offerTitle: "عنوان العرض",
    offerText: "نص العرض",
    createShareableLink: "إنشاء رابط للمشاركة",
    creatingLink: "جارٍ الإنشاء...",
    followUpDetailsTitle: "تفاصيل المتابعة والخطوة التالية وانتهاء الصلاحية (اختياري)",
    followUpDetailsSub:
      "واتساب أو الهاتف، البريد الإلكتروني، رابط الدفع أو الحجز، ومدة الصلاحية",
    linkExpiration: "صلاحية الرابط",
    expNever: "بلا انتهاء",
    exp7Days: "7 أيام",
    exp30Days: "30 يومًا",
    exp90Days: "90 يومًا",
    linkReady: "الرابط جاهز للمشاركة",
    copyLink: "نسخ الرابط",
    copiedLink: "تم نسخ الرابط",
    previewAsCustomer: "معاينة كعميل",
    shareOnWhatsApp: "مشاركة عبر واتساب",
    readFullOffer: "قراءة العرض كاملًا",
    editAndRepublish: "تعديل وإعادة نشر",
    createAnother: "إنشاء عرض آخر",
    deleteOfferData: "حذف العرض والبيانات",
    confirmDeletePrompt:
      "هل تريد حذف هذا العرض وجميع الأسئلة وردود العملاء نهائيًا؟",
    confirmDeleteButton: "نعم، احذف الكل",
    cancel: "إلغاء",
    liveCustomerActivity: "نشاط العملاء المباشر",
    liveBadge: "مباشر",
    refresh: "تحديث",
    kpiAccepted: "مقبولة",
    kpiCallbacks: "طلبات اتصال",
    kpiOpenGaps: "نواقص مفتوحة",
    followUpsTab: "المتابعات",
    liveGapListTab: "قائمة النواقص",
    verifiedSourceDoc: "مستند مصدر موثق",
    voiceReply: "الرد الصوتي",
    voiceMuted: "الصوت مكتوم",
    readyToProceed: "جاهز للمتابعة",
    confirmedBadge: "تم التأكيد",
    callbackRequestedBadge: "تم طلب اتصال",
    groundedChip: "مبني بدقة على هذا العرض فقط",
    qaWelcomeTitle: "اسأل أي شيء حول هذا العرض",
    qaWelcomeSubtitle:
      "اكتب أو اضغط الميكروفون للتحدث بأي لغة. كل إجابة تستشهد بالسطر الدقيق من المستند دون أي تخمين.",
    qaInputPlaceholder:
      "اسأل أو تحدث بأي لغة — العربية، الإنجليزية، الإسبانية، الهندية...",
    listening: "جارٍ الاستماع...",
    verifiedFromOffer: "موثق من العرض",
    notMentionedInOffer: "غير مذكور في العرض",
    exactLineFromOffer: "السطر الدقيق من العرض",
    showInOffer: "عرض في المستند",
    listen: "استماع",
    speaking: "جارٍ التجهيز...",
    stop: "إيقاف",
    gapNotice:
      "لا يذكر العرض هذه النقطة. لقد أرسلنا سؤالك إلى النشاط التجاري لتوضيحها.",
    takeNextStep: "الخطوة التالية",
    acceptOfferProceed: "قبول العرض والمتابعة",
    requestCallback: "طلب معاودة الاتصال",
    confirmAcceptance: "تأكيد القبول",
    sendCallbackRequest: "إرسال طلب الاتصال",
    verifiedReceipt: "إيصال تأكيد موثق",
    offerAccepted: "تم قبول العرض",
    sendWhatsAppConfirmation: "إرسال التأكيد عبر واتساب",
    emailConfirmation: "تأكيد عبر البريد",
    copyReceiptSummary: "نسخ ملخص الإيصال",
    receiptCopied: "تم نسخ الإيصال!",
    backToQa: "العودة إلى الأسئلة",
    privacyNoticePrefix: "تُشارك هذه البيانات فقط مع",
    privacyNoticeSuffix: "لا حاجة لإنشاء حساب.",
    offerExpiredTitle: "انتهت صلاحية رابط هذا العرض",
    offerExpiredBody:
      "لم يعد هذا العرض نشطًا. يرجى التواصل مباشرة مع النشاط التجاري للحصول على عرض محدّث.",
    offerNotFoundTitle: "لم يتم العثور على رابط العرض",
    goToShowMe: "الانتقال إلى Show Me",
  },
  hi: {
    ...EN_DICT,
    brandBadge: "AI ऑफ़र स्टूडियो",
    forBusinesses: "व्यवसायों के लिए",
    newOffer: "नया ऑफ़र",
    heroPill: "बिना अनुमान के सटीक बहुभाषी Q&A • 100+ भाषाएँ",
    heroTitle: "किसी भी ऑफ़र को सत्यापित बहुभाषी Q&A लिंक में बदलें",
    heroSubtitle:
      "ग्राहक 100+ भाषाओं में लिखकर या बोलकर सवाल पूछ सकते हैं, सटीक उद्धरण के साथ उत्तर पाते हैं और तुरंत स्वीकार या कॉलबैक अनुरोध भेज सकते हैं।",
    step1Title: "ऑफ़र जोड़ें",
    step1Desc: "पेस्ट करें, PDF/Word अपलोड करें या AI से बनाएँ",
    step2Title: "लिंक साझा करें",
    step2Desc: "WhatsApp, ईमेल या वेब — बिना लॉगिन",
    step3Title: "डील पक्की करें और कमी जानें",
    step3Desc: "स्वीकृति, कॉलबैक और छूटे सवाल लाइव देखें",
    newOfferDoc: "नया ऑफ़र दस्तावेज़",
    newOfferSub:
      "टेक्स्ट पेस्ट करें, PDF/Word अपलोड करें, AI से ड्राफ्ट करें, या डेमो आज़माएँ।",
    loadDemoOffer: "डेमो ऑफ़र लोड करें",
    loadingDemo: "लोड हो रहा है...",
    trySamplePresets: "या वैश्विक उदाहरण चुनें:",
    tabPaste: "टेक्स्ट पेस्ट करें",
    tabUpload: "फ़ाइल अपलोड करें",
    tabDraft: "AI से ड्राफ्ट करें",
    businessName: "व्यवसाय का नाम",
    offerTitle: "ऑफ़र का शीर्षक",
    offerText: "ऑफ़र का विवरण",
    createShareableLink: "लिंक बनाएँ",
    creatingLink: "लिंक बन रहा है...",
    followUpDetailsTitle: "फ़ॉलो-अप, अगला कदम और समय-सीमा (वैकल्पिक)",
    followUpDetailsSub:
      "WhatsApp/फ़ोन, ईमेल, भुगतान/बुकिंग लिंक और लिंक समाप्ति",
    linkExpiration: "लिंक समाप्ति",
    expNever: "कभी समाप्त नहीं",
    exp7Days: "7 दिन",
    exp30Days: "30 दिन",
    exp90Days: "90 दिन",
    linkReady: "लिंक साझा करने के लिए तैयार",
    copyLink: "लिंक कॉपी करें",
    copiedLink: "लिंक कॉपी हो गया",
    previewAsCustomer: "ग्राहक के रूप में देखें",
    shareOnWhatsApp: "WhatsApp पर साझा करें",
    readFullOffer: "पूरा ऑफ़र पढ़ें",
    editAndRepublish: "संपादित करें और पुनः बनाएँ",
    createAnother: "नया बनाएँ",
    deleteOfferData: "ऑफ़र और डेटा हटाएँ",
    confirmDeletePrompt:
      "क्या आप इस ऑफ़र, सभी छूटे सवालों और ग्राहक उत्तरों को स्थायी रूप से हटाना चाहते हैं?",
    confirmDeleteButton: "हाँ, सब हटाएँ",
    cancel: "रद्द करें",
    liveCustomerActivity: "लाइव ग्राहक गतिविधि",
    liveBadge: "लाइव",
    refresh: "रिफ़्रेश",
    kpiAccepted: "स्वीकृत",
    kpiCallbacks: "कॉलबैक",
    kpiOpenGaps: "खुले सवाल",
    followUpsTab: "फ़ॉलो-अप",
    liveGapListTab: "लाइव गैप सूची",
    verifiedSourceDoc: "सत्यापित मूल दस्तावेज़",
    voiceReply: "वॉइस उत्तर",
    voiceMuted: "आवाज़ बंद",
    readyToProceed: "आगे बढ़ने के लिए तैयार",
    confirmedBadge: "पुष्टि हुई",
    callbackRequestedBadge: "कॉलबैक अनुरोधित",
    groundedChip: "केवल इस ऑफ़र पर आधारित",
    qaWelcomeTitle: "इस ऑफ़र के बारे में कुछ भी पूछें",
    qaWelcomeSubtitle:
      "किसी भी भाषा में लिखें या माइक पर बोलें। हर उत्तर दस्तावेज़ की सटीक पंक्ति दिखाता है — बिना किसी अनुमान के।",
    qaInputPlaceholder:
      "किसी भी भाषा में पूछें या बोलें — हिन्दी, अंग्रेज़ी, स्पैनिश, अरबी...",
    listening: "सुन रहे हैं...",
    verifiedFromOffer: "ऑफ़र से सत्यापित",
    notMentionedInOffer: "ऑफ़र में उल्लेख नहीं",
    exactLineFromOffer: "ऑफ़र की सटीक पंक्ति",
    showInOffer: "ऑफ़र में देखें",
    listen: "सुनें",
    speaking: "तैयार हो रहा है...",
    stop: "रोकें",
    gapNotice:
      "ऑफ़र में इसका उल्लेख नहीं है। हमने आपका सवाल व्यवसाय को भेज दिया है ताकि वे स्पष्ट कर सकें।",
    takeNextStep: "अगला कदम उठाएँ",
    acceptOfferProceed: "ऑफ़र स्वीकार करें और आगे बढ़ें",
    requestCallback: "कॉलबैक का अनुरोध करें",
    confirmAcceptance: "स्वीकृति की पुष्टि करें",
    sendCallbackRequest: "कॉलबैक अनुरोध भेजें",
    verifiedReceipt: "सत्यापित पुष्टि रसीद",
    offerAccepted: "ऑफ़र स्वीकृत",
    sendWhatsAppConfirmation: "WhatsApp पर पुष्टि भेजें",
    emailConfirmation: "ईमेल से पुष्टि करें",
    copyReceiptSummary: "रसीद सारांश कॉपी करें",
    receiptCopied: "रसीद कॉपी हो गई!",
    backToQa: "सवाल-जवाब पर लौटें",
    privacyNoticePrefix: "केवल इसके साथ साझा किया जाएगा:",
    privacyNoticeSuffix: "किसी खाते की आवश्यकता नहीं।",
    offerExpiredTitle: "यह ऑफ़र लिंक समाप्त हो गया है",
    offerExpiredBody:
      "यह ऑफ़र अब सक्रिय नहीं है। कृपया अद्यतन विवरण के लिए सीधे व्यवसाय से संपर्क करें।",
    offerNotFoundTitle: "ऑफ़र लिंक नहीं मिला",
    goToShowMe: "Show Me पर जाएँ",
  },
  te: {
    ...EN_DICT,
    brandBadge: "AI ఆఫర్ స్టూడియో",
    forBusinesses: "వ్యాపారాల కోసం",
    newOffer: "కొత్త ఆఫర్",
    heroPill: "ఖచ్చితమైన బహుభాషా Q&A • 100+ భాషలు",
    heroTitle: "ఏ ఆఫర్‌నైనా ధృవీకరించిన బహుభాషా Q&A లింక్‌గా మార్చండి",
    heroSubtitle:
      "కస్టమర్లు 100+ భాషల్లో టైప్ చేసి లేదా మాట్లాడి ప్రశ్నలు అడగవచ్చు, ఖచ్చితమైన లైన్‌తో సమాధానాలు పొంది తక్షణమే అంగీకరించవచ్చు లేదా కాల్‌బ్యాక్ కోరవచ్చు.",
    step1Title: "ఆఫర్ జోడించండి",
    step1Desc: "పేస్ట్, PDF/Word అప్‌లోడ్ లేదా AI డ్రాఫ్ట్",
    step2Title: "లింక్ షేర్ చేయండి",
    step2Desc: "WhatsApp, ఇమెయిల్ లేదా వెబ్ — లాగిన్ అవసరం లేదు",
    step3Title: "కస్టమర్ స్పందన & గ్యాప్స్",
    step3Desc: "అంగీకారాలు, కాల్‌బ్యాక్‌లు, మిస్ అయిన వివరాలు",
    newOfferDoc: "కొత్త ఆఫర్ డాక్యుమెంట్",
    newOfferSub:
      "టెక్స్ట్ పేస్ట్ చేయండి, PDF/Word అప్‌లోడ్ చేయండి, AI తో డ్రాఫ్ట్ చేయండి లేదా డెమో ప్రయత్నించండి.",
    loadDemoOffer: "డెమో ఆఫర్ లోడ్ చేయండి",
    loadingDemo: "లోడ్ అవుతోంది...",
    trySamplePresets: "లేదా గ్లోబల్ ఉదాహరణ ఎంచుకోండి:",
    tabPaste: "టెక్స్ట్ పేస్ట్",
    tabUpload: "ఫైల్ అప్‌లోడ్",
    tabDraft: "AI తో డ్రాఫ్ట్",
    businessName: "వ్యాపారం పేరు",
    offerTitle: "ఆఫర్ శీర్షిక",
    offerText: "ఆఫర్ వివరాలు",
    createShareableLink: "షేర్ లింక్ సృష్టించండి",
    creatingLink: "సృష్టిస్తోంది...",
    followUpDetailsTitle: "ఫాలో-అప్, తదుపరి దశ & గడువు (ఐచ్ఛికం)",
    followUpDetailsSub:
      "WhatsApp/ఫోన్, ఇమెయిల్, పేమెంట్/బుకింగ్ లింక్ మరియు గడువు",
    linkExpiration: "లింక్ గడువు",
    expNever: "ఎప్పుడూ ముగియదు",
    exp7Days: "7 రోజులు",
    exp30Days: "30 రోజులు",
    exp90Days: "90 రోజులు",
    linkReady: "లింక్ షేర్ చేయడానికి సిద్ధంగా ఉంది",
    copyLink: "లింక్ కాపీ చేయండి",
    copiedLink: "లింక్ కాపీ అయింది",
    previewAsCustomer: "కస్టమర్‌గా చూడండి",
    shareOnWhatsApp: "WhatsApp లో షేర్ చేయండి",
    readFullOffer: "పూర్తి ఆఫర్ చదవండి",
    editAndRepublish: "సవరించి మళ్ళీ ప్రచురించండి",
    createAnother: "మరొకటి సృష్టించండి",
    deleteOfferData: "ఆఫర్ & డేటా తొలగించండి",
    confirmDeletePrompt:
      "ఈ ఆఫర్, గ్యాప్ ప్రశ్నలు మరియు కస్టమర్ స్పందనలన్నింటినీ శాశ్వతంగా తొలగించాలా?",
    confirmDeleteButton: "అవును, అన్నీ తొలగించు",
    cancel: "రద్దు చేయి",
    liveCustomerActivity: "లైవ్ కస్టమర్ యాక్టివిటీ",
    liveBadge: "లైవ్",
    refresh: "రిఫ్రెష్",
    kpiAccepted: "అంగీకరించినవి",
    kpiCallbacks: "కాల్‌బ్యాక్‌లు",
    kpiOpenGaps: "తెరిచిన గ్యాప్స్",
    followUpsTab: "ఫాలో-అప్‌లు",
    liveGapListTab: "లైవ్ గ్యాప్ లిస్ట్",
    verifiedSourceDoc: "ధృవీకరించిన అసలు డాక్యుమెంట్",
    voiceReply: "వాయిస్ సమాధానం",
    voiceMuted: "వాయిస్ మ్యూట్",
    readyToProceed: "ముందుకు వెళ్ళడానికి సిద్ధం",
    confirmedBadge: "ధృవీకరించబడింది",
    callbackRequestedBadge: "కాల్‌బ్యాక్ కోరబడింది",
    groundedChip: "ఈ ఆఫర్ ఆధారంగా మాత్రమే",
    qaWelcomeTitle: "ఈ ఆఫర్ గురించి ఏదైనా అడగండి",
    qaWelcomeSubtitle:
      "ఏ భాషలోనైనా టైప్ చేయండి లేదా మైక్‌తో మాట్లాడండి. ప్రతి సమాధానం ఆఫర్‌లోని ఖచ్చితమైన లైన్‌ను చూపుతుంది.",
    qaInputPlaceholder:
      "ఏ భాషలోనైనా అడగండి లేదా మాట్లాడండి — తెలుగు, ఇంగ్లీష్, హిందీ, స్పానిష్...",
    listening: "వింటోంది...",
    verifiedFromOffer: "ఆఫర్ నుండి ధృవీకరించబడింది",
    notMentionedInOffer: "ఆఫర్‌లో పేర్కొనలేదు",
    exactLineFromOffer: "ఆఫర్‌లోని ఖచ్చితమైన లైన్",
    showInOffer: "ఆఫర్‌లో చూడండి",
    listen: "వినండి",
    speaking: "సిద్ధమవుతోంది...",
    stop: "ఆపండి",
    gapNotice:
      "ఈ విషయం ఆఫర్‌లో పేర్కొనలేదు. వ్యాపారానికి మీ ప్రశ్నను పంపించాము, త్వరలో స్పష్టత ఇస్తారు.",
    takeNextStep: "తదుపరి దశ",
    acceptOfferProceed: "ఆఫర్ అంగీకరించి కొనసాగండి",
    requestCallback: "కాల్‌బ్యాక్ అభ్యర్థించండి",
    confirmAcceptance: "అంగీకారాన్ని ధృవీకరించండి",
    sendCallbackRequest: "కాల్‌బ్యాక్ అభ్యర్థన పంపండి",
    verifiedReceipt: "ధృవీకరించిన రసీదు",
    offerAccepted: "ఆఫర్ అంగీకరించబడింది",
    sendWhatsAppConfirmation: "WhatsApp లో నిర్ధారణ పంపండి",
    emailConfirmation: "ఇమెయిల్ ద్వారా నిర్ధారించండి",
    copyReceiptSummary: "రసీదు సారాంశం కాపీ చేయండి",
    receiptCopied: "రసీదు కాపీ అయింది!",
    backToQa: "ప్రశ్నలకు తిరిగి వెళ్ళండి",
    privacyNoticePrefix: "ఈ వివరాలు వీరితో మాత్రమే పంచుకోబడతాయి:",
    privacyNoticeSuffix: "ఖాతా అవసరం లేదు.",
    offerExpiredTitle: "ఈ ఆఫర్ లింక్ గడువు ముగిసింది",
    offerExpiredBody:
      "ఈ ఆఫర్ ఇకపై యాక్టివ్‌గా లేదు. కొత్త ఆఫర్ కోసం నేరుగా వ్యాపారాన్ని సంప్రదించండి.",
    offerNotFoundTitle: "ఆఫర్ లింక్ కనుగొనబడలేదు",
    goToShowMe: "Show Me కు వెళ్ళండి",
  },
};

const LOCALE_STORAGE_KEY = "show_me_ui_locale";

function isValidLocale(value: string): value is Locale {
  return (
    value === "en" ||
    value === "es" ||
    value === "fr" ||
    value === "ar" ||
    value === "hi" ||
    value === "te"
  );
}

interface LanguageContextValue {
  locale: Locale;
  isRtl: boolean;
  setLocale: (next: Locale) => void;
  t: UiDictionary;
}

const LanguageContext = createContext<LanguageContextValue>({
  locale: "en",
  isRtl: false,
  setLocale: () => {},
  t: EN_DICT,
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  // Always start with "en" on SSR to guarantee zero hydration mismatch,
  // then hydrate persisted user selection on mount.
  const [locale, setLocaleState] = useState<Locale>("en");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
      if (saved && isValidLocale(saved)) {
        setLocaleState(saved);
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const isRtl = locale === "ar";

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = isRtl ? "rtl" : "ltr";
  }, [locale, isRtl]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
    } catch {
      // Ignore storage write errors
    }
  }, []);

  const value = useMemo<LanguageContextValue>(
    () => ({
      locale,
      isRtl,
      setLocale,
      t: DICTIONARIES[locale] ?? EN_DICT,
    }),
    [locale, isRtl, setLocale]
  );

  return createElement(
    LanguageContext.Provider,
    { value },
    createElement("div", { dir: isRtl ? "rtl" : "ltr", lang: locale }, children)
  );
}

export function useLocale(): LanguageContextValue {
  return useContext(LanguageContext);
}
