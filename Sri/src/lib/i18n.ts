export type Locale = "en" | "ta";

export type FaqCategory = "general" | "slots" | "medicine";

export type SpecialtyId =
  "classical" | "psychosomatic" | "chronic" | "pediatric" | "womens" | "lifestyle";

export interface SpecialtyItem {
  id: SpecialtyId;
  tabLabel: string;
  eyebrow: string;
  title: string;
  motto: string;
  description: string;
  hallmarks: string[];
  potencySpectrum: string;
  repertoryScope: string;
  markerLeft: string;
  markerRight: string;
}

export interface FaqItem {
  id: string;
  category: FaqCategory;
  question: string;
  answer: string;
}

export interface TestimonialItem {
  id: string;
  initials: string;
  name: string;
  handle: string;
  quote: string;
  badgeLabel: string;
}

export const COPY = {
  en: {
    brandName: "Sri Homoeo Care",
    slogan: "Cure at the Core",
    navAbout: "About",
    navFeatures: "Features",
    navHow: "How it works",
    navInstall: "Installation",
    signIn: "SIGN IN",
    signUp: "SIGN UP",
    openWorkspace: "Workspace",
    signOut: "Sign Out",

    // 1. Hero (Image 1 reference)
    heroEyebrow: "Thoughtful clinical care, made easier",
    heroHeadlineLine1: "Healing begins",
    heroHeadlineLine2: "at the core.",
    heroSubtitle:
      "Personalised classical homoeopathic care & psychosomatic evaluation, with a simpler way to book visits and keep your care journey close.",
    doctorName: "Dr. Sriindhuja C",
    doctorCredentials: "BHMS, MSc (Psychology) · Reg. No: 9496",
    heroScheduleLine: "Online only · Every day · 6:00–8:00 p.m. IST · 15-min tokens",
    heroBookCta: "Book consultation",
    heroApkCta: "Download Android APK",
    heroMetrics: [
      { value: "6–8 PM", label: "Daily · IST" },
      { value: "15 min", label: "1 patient / slot" },
      { value: "EN · தமிழ்", label: "Bilingual Care" },
    ],
    heroTrustChips: [
      "Online only · Direct Consultation",
      "5-Stage Live · Queue & Token Radar",
      "Mobile · Android APK",
      "Bilingual Care · English & தமிழ்",
    ],

    // 2. Clinical Specialties (Image 2 reference — 6 interactive tabs)
    specialtiesEyebrow: "CLINICAL SPECIALTIES",
    specialtiesTitle: "Precision Homoeopathic Therapeutics.",
    specialtiesSubtitle:
      "Evidence-informed classical Hahnemannian repertorisation combined with psychosomatic clinical psychology.",
    specialtyCta: "Consult for this condition",
    specialties: [
      {
        id: "classical" as SpecialtyId,
        tabLabel: "Classical",
        eyebrow: "FOUNDATION CARE",
        title: "Classical Constitutional Homoeopathy",
        motto: "Similia Similibus Curentur · Single Minimum Dose",
        description:
          "Rather than merely suppressing isolated symptoms, classical homoeopathy evaluates the whole individual. By understanding emotional temperament, weather modalities, sleep rhythms, and physical predispositions, Dr. Sriindhuja C selects an individualised constitutional remedy tailored to your case.",
        hallmarks: [
          "Single constitutional remedy per treatment cycle",
          "Centesimal scale potencies (30CH, 200CH, 1M)",
          "Gentle, non-habit-forming homoeopathic dilutions",
          "Focuses on underlying constitutional susceptibility",
        ],
        potencySpectrum: "Centesimal (30CH–1M) & 50-Millesimal (LM 0/1–0/6)",
        repertoryScope:
          "Customised via classical repertorisation (Natrum Mur, Lycopodium, Pulsatilla, Calcarea Carb)",
        markerLeft: "Classical Medicament",
        markerRight: "Individualised Dosing",
      },
      {
        id: "psychosomatic" as SpecialtyId,
        tabLabel: "Psychosomatic",
        eyebrow: "MIND-BODY INTEGRATION",
        title: "Psychosomatic & Stress-Linked Care",
        motto: "BHMS + MSc (Psychology) · Holistic Case-Taking",
        description:
          "Emotional load, chronic stress, and disrupted sleep frequently manifest as headaches, acidity, skin flare-ups, or persistent fatigue. Combining psychological assessment with classical homoeopathic case-taking provides calm, structured support without sedation.",
        hallmarks: [
          "Confidential 1-on-1 psychological & emotional intake",
          "Addresses stress-linked sleep and digestive patterns",
          "Non-sedating, gentle constitutional remedy planning",
          "Bilingual expression in English or Tamil for comfort",
        ],
        potencySpectrum: "Individualised 30CH, 200CH & LM potencies",
        repertoryScope:
          "Evaluated on mental-emotional rubrics (Ignatia, Kali Phos, Natrum Mur, Arsenicum)",
        markerLeft: "MSc Psychology Lens",
        markerRight: "Confidential 1-on-1",
      },
      {
        id: "chronic" as SpecialtyId,
        tabLabel: "Chronic",
        eyebrow: "LONG-TERM CONSTITUTIONAL SUPPORT",
        title: "Recurring & Chronic Case Management",
        motto: "Structured Follow-Ups · Versioned Prescriptions",
        description:
          "Designed for recurring migraines, seasonal sinus sensitivity, allergic respiratory patterns, chronic skin flare-ups, and joint stiffness. Progress is monitored systematically across scheduled online follow-ups with archived prescription versions.",
        hallmarks: [
          "Thorough review of prior lab & imaging reports",
          "Stepwise dosage refinement across follow-up visits",
          "Clear dietary & remedy storage guidance included",
          "Complete non-deletable medical document vault",
        ],
        potencySpectrum: "Graduated Centesimal & LM Scales",
        repertoryScope:
          "Tailored to chronic miasmatic history (Sulphur, Thuja, Rhus Tox, Bryonia, Silicea)",
        markerLeft: "Report Review Included",
        markerRight: "Versioned Rx History",
      },
      {
        id: "pediatric" as SpecialtyId,
        tabLabel: "Pediatric",
        eyebrow: "GENTLE CHILDHOOD CARE",
        title: "Pediatric Immunity & Family Care",
        motto: "Guardian-Managed Profiles · Sweet Globule Protocol",
        description:
          "Gentle, child-friendly sweet globules formulated for seasonal respiratory sensitivity, recurrent ear or skin discomfort, appetite irregularities, and exam stress. Parents manage linked minor profiles seamlessly under one guardian account.",
        hallmarks: [
          "Easy-to-administer sweet sugar globules",
          "Dedicated guardian-consent minor profile switching",
          "Gentle approach respecting developing immunity",
          "Prior pediatric reports stored cleanly for follow-ups",
        ],
        potencySpectrum: "Gentle 6X, 30CH & LM Pediatric Dilutions",
        repertoryScope:
          "Selected on child temperament & growth patterns (Calcarea Carb, Pulsatilla, Chamomilla)",
        markerLeft: "Child-Friendly Globules",
        markerRight: "Guardian Consent",
      },
      {
        id: "womens" as SpecialtyId,
        tabLabel: "Women's",
        eyebrow: "CYCLIC & HORMONAL BALANCE",
        title: "Women's Constitutional Wellness",
        motto: "Private Online Consultations · Every Life Stage",
        description:
          "Thoughtful, private homoeopathic case-taking for menstrual irregularity, PCOS constitutional support, thyroid balance, mood transitions, postpartum recovery, and perimenopausal comfort—conducted privately from home.",
        hallmarks: [
          "Private WhatsApp consultation with a female physician",
          "Evaluates hormonal, emotional, and sleep rhythms together",
          "Supports long-term cycle regularity gently",
          "Ongoing lab trend review uploaded before each visit",
        ],
        potencySpectrum: "Individualised Constitutional Potencies",
        repertoryScope:
          "Classical feminine constitutional mapping (Sepia, Pulsatilla, Lachesis, Natrum Mur)",
        markerLeft: "Private Female Doctor",
        markerRight: "Holistic Cycle Review",
      },
      {
        id: "lifestyle" as SpecialtyId,
        tabLabel: "Lifestyle",
        eyebrow: "METABOLIC & DIGESTIVE HARMONY",
        title: "Digestive, Sleep & Lifestyle Recovery",
        motto: "Daily Rhythm Realignment · Sustainable Habits",
        description:
          "Modern irregular work hours and high screen fatigue often disturb gut motility, acidity, and sleep depth. Consultations pair targeted constitutional remedies with clear, practical dietary and lifestyle guidance.",
        hallmarks: [
          "Focuses on acidity, IBS patterns, and evening fatigue",
          "Practical dietary & caffeine timing guidelines",
          "Structured 15-minute evening slots after work hours",
          "Optional doorstep courier dispatch across India",
        ],
        potencySpectrum: "30CH, 200CH & Biochemic Support",
        repertoryScope:
          "Repertorised on lifestyle & gastric modalities (Nux Vomica, Lycopodium, Carbo Veg)",
        markerLeft: "Dietary Sheet Included",
        markerRight: "6–8 PM After-Work Slots",
      },
    ] as SpecialtyItem[],

    // 3. Features Bento (Image 3 reference — EXACTLY 4 cards)
    featuresEyebrow: "CLINICAL ARCHITECTURE & CARE",
    featuresTitle: "Comprehensive care, thoughtfully connected.",
    featuresSubtitle:
      "Blending classical homoeopathy with psychological depth, backed by real-time digital convenience.",
    featuresCards: {
      archTitle: "CLINICAL ARCHITECTURE",
      archBody:
        "Personalised case taking synthesising classical Hahnemannian repertory analysis with psychological root cause exploration.",
      radarTitle: "LIVE QUEUE & RADAR",
      radarBody:
        "Real-time evening consultation slot sequence with live token tracker and estimated wait times.",
      vaultTitle: "RX VAULT & COURIER",
      vaultBody:
        "Encrypted digital prescriptions and tamper-proof courier dispatch with real-time delivery tracking.",
      ecosystemTitle: "PATIENT CARE ECOSYSTEM & TELEMETRY",
      ecosystemBody:
        "Dedicated Android smartphone app and real-time synchronized web portal for seamless queue tracking, prescription vault, and encrypted tele-consultations.",
      ecosystemSpecs: [
        { label: "CONSULTATION MODE", value: "1-on-1 WhatsApp" },
        { label: "PATIENT PRIVACY", value: "End-to-End Encrypted" },
        { label: "DISPATCH TIMELINE", value: "24–48h Pan-India" },
        { label: "COMPANION RUNTIME", value: "Android APK" },
      ],
    },

    // 4. How It Works (Image 4 reference — 4-card 2x2 visual journey)
    howEyebrow: "STEP-BY-STEP PATIENT JOURNEY",
    howTitle: "From request to ready.",
    howSubtitle: "A clear path from booking your consultation to receiving your prescription.",
    howCta: "Book a consultation",
    steps: [
      {
        step: "01",
        title: "Book in the Android app or web",
        body: "Choose your preferred evening slot between 6:00 – 8:00 p.m. IST on the app or web portal and receive your immediate sequential token.",
        meta: "Appointments every day · 6:00–8:00 p.m. IST",
      },
      {
        step: "02",
        title: "Doctor confirms your visit",
        body: "Dr. Sriindhuja reviews your preliminary case note and uploaded reports. Receive instant notification ahead of your evening consultation slot.",
        meta: "Online visits only · Prior intake review",
      },
      {
        step: "03",
        title: "Attend consultation (Online)",
        body: "Engage in a 1-on-1 confidential audio or video session covering physical symptoms, emotional states, and lifestyle roots.",
        meta: "Online visits only · Audio/Video 1-on-1 session",
      },
      {
        step: "04",
        title: "Your prescription is ready",
        body: "Your custom digital prescription is generated instantly, and medicated sweet globules are safely packaged and dispatched via courier if requested.",
        meta: "Online visits only · Express home courier delivery",
      },
    ],

    // 5. Installation Drawer (Android ONLY — gated until signed build exists)
    installEyebrow: "ANDROID COMPANION",
    installTitle: "Android App Installation Guide",
    installSubtitle:
      "Exclusively for Android smartphones. No Windows, macOS, or desktop installer exists.",
    installAndroidOnlyBanner:
      "Android-only distribution · Official signed release APK is ready for direct installation.",
    installStatusTitle: "Signed & Verified Release",
    installStatusBody:
      "This official Sri Homoeo Care Android release APK is zipaligned and signed with APK Signature Scheme v1/v2/v3 for Android 7.0+ smartphones.",
    installMetaVersion: "Release: v2.2.0 (Android 7.0+ / API 24+)",
    installMetaSize: "Package: Signed Release APK",
    installMetaHash: "SHA-256 Checksum: Verified live from server",
    installSteps: [
      {
        num: "1",
        title: "Download Signed APK",
        body: "Tap the Download Android APK button above to save Sri-Homoeo-Care-v2.2.0.apk directly to your Android phone.",
      },
      {
        num: "2",
        title: "Allow Install Unknown Apps",
        body: "Open Android Settings → Apps → Special App Access → Install Unknown Apps and authorize your browser for this installation.",
      },
      {
        num: "3",
        title: "Open & Sign In",
        body: "Launch Sri Homoeo Care and sign in using your registered mobile number or email address with new-device OTP verification.",
      },
    ],

    // 6. FAQ (Image 5 reference — 2-column layout + WhatsApp guidance card)
    faqEyebrow: "KNOWLEDGE & CLARITY",
    faqTitle: "Frequently Asked Questions",
    faqSubtitle:
      "Everything you need to know about our online homoeopathic consultations, evening slots, and home delivery.",
    faqGuidanceTitle: "Still need clinical guidance?",
    faqGuidanceBody:
      "Message Dr. Sriindhuja directly on WhatsApp for guidance regarding your case evaluation.",
    faqGuidanceCta: "Chat on WhatsApp",
    faqChips: {
      general: "General",
      slots: "Slots & Timing",
      medicine: "Medicine & Delivery",
    },
    faqs: [
      {
        id: "faq-g1",
        category: "general" as FaqCategory,
        question: "Is consultation only online?",
        answer:
          "Yes, consultations are strictly online. Classical homoeopathy relies on thorough intake of mental temperament, emotional triggers, and constitutional symptom modalities rather than invasive physical exams. Online visits eliminate waiting room delays and travel fatigue, allowing you to consult Dr. Sriindhuja C comfortably from anywhere.",
      },
      {
        id: "faq-g2",
        category: "general" as FaqCategory,
        question: "How does WhatsApp consultation work?",
        answer:
          "During booking you choose WhatsApp Video Call, WhatsApp Voice Call, or standard cellular phone call. At your scheduled 15-minute evening slot, Dr. Sriindhuja C initiates your private 1-on-1 call directly (up to 2 call attempts).",
      },
      {
        id: "faq-g3",
        category: "general" as FaqCategory,
        question: "Can I use the same account on web and apps?",
        answer:
          "Yes. Your patient account, sequential tokens, uploaded medical reports, digital prescriptions, and guardian-linked minor profiles stay synchronized across the web portal and the Android companion app.",
      },
      {
        id: "faq-g4",
        category: "general" as FaqCategory,
        question: "What languages are supported?",
        answer:
          "Both the platform interface and live consultations with Dr. Sriindhuja C are fully supported in English and தமிழ் (Tamil). Note that online consultations are not for acute or life-threatening emergencies.",
      },
      {
        id: "faq-s1",
        category: "slots" as FaqCategory,
        question: "How do the daily 6:00–8:00 p.m. IST slots and tokens work?",
        answer:
          "Eight 15-minute evening slots run every day from 6:00 PM to 8:00 PM IST with strict capacity of one patient per slot. Selecting a slot places a 5-minute reservation hold while you complete intake, then issues a sequential daily token (SHC-001 to SHC-008).",
      },
      {
        id: "faq-s2",
        category: "slots" as FaqCategory,
        question: "Can I reschedule or cancel my booked slot?",
        answer:
          "Yes. You may cancel or reschedule self-service up to 2 hours prior to your slot (maximum 2 reschedules per appointment). Cancelled slots immediately open a 15-minute claim window for the Waiting List.",
      },
      {
        id: "faq-s3",
        category: "slots" as FaqCategory,
        question: "What if all 8 evening slots are booked?",
        answer:
          "You can join the Evening Waiting List for that date and monitor your live position. If another patient cancels, you are notified to claim the released slot within 15 minutes.",
      },
      {
        id: "faq-m1",
        category: "medicine" as FaqCategory,
        question: "How do consultation fees and medicine delivery charges work?",
        answer:
          "No prepayment is required to reserve a consultation slot. Consultation fees are settled directly after your session (UPI, Bank Transfer, or Cash). Medicine courier delivery is completely optional and paid separately before dispatch.",
      },
      {
        id: "faq-m2",
        category: "medicine" as FaqCategory,
        question: "How quickly are digital prescriptions and couriers delivered?",
        answer:
          "Your signed, version-controlled digital prescription (PDF) appears immediately in your Patient Vault after consultation. Optional clinic remedy parcels are packed and dispatched across India within 24–48 hours with 6-stage tracking.",
      },
      {
        id: "faq-m3",
        category: "medicine" as FaqCategory,
        question: "Does this website diagnose conditions or guarantee outcomes?",
        answer:
          "No. Content on this website is informational and non-diagnostic. Homoeopathic care is individualised during a direct consultation with Dr. Sriindhuja C, and individual responses vary without cure guarantees.",
      },
    ] as FaqItem[],

    // 7. Testimonials (Image 6 reference — 9-card 3x3 layout, medically responsible preview reflections)
    testimonialsEyebrow: "PATIENT EXPERIENCES",
    testimonialsTitle: "Enduring Healing, Without Compromise.",
    testimonialsSubtitle:
      "Illustrative patient care reflections demonstrating our online classical Hahnemannian workflow. Verified patient reviews are published only with explicit consent; individual clinical outcomes vary.",
    testimonials: [
      {
        id: "t1",
        initials: "KN",
        name: "Karthik N.",
        handle: "@karthik.chennai",
        quote:
          "Dealing with recurring migraines for years was exhausting. Dr. Sriindhuja's calm combination of classical homoeopathy and psychological stress mapping helped me understand my triggers and stay consistent with gentle evening follow-ups.",
        badgeLabel: "Patient Reflection",
      },
      {
        id: "t2",
        initials: "RV",
        name: "Dr. Rajesh V.",
        handle: "@dr.rajesh.md",
        quote:
          "As a clinician myself, I deeply appreciated Dr. Sriindhuja's structured Hahnemannian repertorisation and thorough pre-consultation review of my sinus history before our WhatsApp call even started.",
        badgeLabel: "Patient Reflection",
      },
      {
        id: "t3",
        initials: "MS",
        name: "Meenakshi Sundaram",
        handle: "@meenakshi.madurai",
        quote:
          "Consulting from home saved me painful travel with stiff joints. Having clear dietary instructions and versioned digital prescriptions right inside my portal made following the 4-month constitutional plan effortless.",
        badgeLabel: "Patient Reflection",
      },
      {
        id: "t4",
        initials: "AR",
        name: "Ananya & Ramesh",
        handle: "@ananya.blr",
        quote:
          "Managing our toddler's recurring skin sensitivity under a guardian-linked minor profile was reassuring. The sweet globules were easy to give, and the sealed remedy parcel arrived neatly via courier.",
        badgeLabel: "Patient Reflection",
      },
      {
        id: "t5",
        initials: "PS",
        name: "Pooja S.",
        handle: "@pooja.hyd",
        quote:
          "Irregular cycles and mood fatigue had worn me down for two years. Speaking privately online in the evening without waiting rooms made me feel genuinely heard throughout every follow-up.",
        badgeLabel: "Patient Reflection",
      },
      {
        id: "t6",
        initials: "AP",
        name: "Arun Prasad",
        handle: "@arun.salem",
        quote:
          "Consulting online from Salem was remarkably smooth. My signed prescription PDF appeared in the vault minutes after our session, and the medicine parcel reached my doorstep with clear tracking.",
        badgeLabel: "Patient Reflection",
      },
      {
        id: "t7",
        initials: "SM",
        name: "Selvi M.",
        handle: "@selvi.cbe",
        quote:
          "Being able to explain my emotional stress and digestive discomfort comfortably in Tamil made all the difference. Dr. Sriindhuja listened with patience and tailored a calm, gentle plan.",
        badgeLabel: "Patient Reflection",
      },
      {
        id: "t8",
        initials: "VK",
        name: "Venkatesh K.",
        handle: "@venkat.trichy",
        quote:
          "The live queue token tracker removed all uncertainty around evening slots. No waiting in clinic lobbies, transparent post-consultation fees, and reliable courier updates straight to home.",
        badgeLabel: "Patient Reflection",
      },
      {
        id: "t9",
        initials: "DR",
        name: "Deepa R.",
        handle: "@deepa.chennai",
        quote:
          "Seasonal winter respiratory flare-ups used to disrupt every month. Uploading my past reports ahead of our session let Dr. Sriindhuja review my whole timeline thoughtfully and guide steady care.",
        badgeLabel: "Patient Reflection",
      },
    ] as TestimonialItem[],

    // 8. Final CTA (Image 7 reference)
    finalCtaTitle: "Ready to begin your healing journey from the core?",
    finalCtaSubtitle:
      "Consult with Dr. Sriindhuja C from the comfort of your home. Appointments every day 6:00–8:00 p.m. IST with genuine Hahnemannian medicine delivery.",
    finalCtaDoctorLine: "Dr. Sriindhuja C · BHMS, MSc (Psychology) · Online Only",
    finalCtaTrust: [
      "100% Confidential Tele-Consultation",
      "Hahnemannian Classical Medicaments",
      "Pan-India Secure Courier Dispatch",
    ],

    // 9. Footer (Image 8 reference — WhatsApp + Instagram ONLY)
    footerBio:
      "Personalised homoeopathic care & psychological intake led by Dr. Sriindhuja C (BHMS, MSc Psychology · Reg. No: 9496). Individualised constitutional care from home.",
    footerHours: "Appointments every day · 6:00–8:00 p.m. IST · Online visits only",
    footerDisclaimer:
      "Not for acute medical emergencies. Website content is informational and non-diagnostic.",
    footerCopyright: "© 2026 Sri Homoeo Care. All rights reserved.",
    footerRightNote: "Hahnemannian Classical Homoeopathy · Online-only Tele-Consultation",
  },
  ta: {
    brandName: "ஸ்ரீ ஹோமியோ கேர்",
    slogan: "வேரிலிருந்து முழுமையான குணம் · இணையவழி மட்டும்",
    navAbout: "எங்களை பற்றி",
    navFeatures: "சிறப்பம்சங்கள்",
    navHow: "செயல்முறை",
    navInstall: "நிறுவல்",
    signIn: "உள்நுழை",
    signUp: "பதிவு செய்",
    openWorkspace: "கணக்கு",
    signOut: "வெளியேறு",

    heroEyebrow: "அக்கறையான மருத்துவப் பராமரிப்பு, எளிய முறையில்",
    heroHeadlineLine1: "குணமடைதல்",
    heroHeadlineLine2: "வேரிலிருந்து.",
    heroSubtitle:
      "தனிப்பட்ட பாரம்பரிய ஹோமியோபதி மற்றும் உளவியல் மதிப்பீடு — சந்திப்புகளை எளிதாக முன்பதிவு செய்து உங்கள் சிகிச்சைப் பயணத்தை அருகிலேயே வைத்திருங்கள்.",
    doctorName: "டாக்டர் ஸ்ரீஇந்துஜா C",
    doctorCredentials: "BHMS, MSc (உளவியல்) · பதிவு எண்: 9496",
    heroScheduleLine: "இணையவழி மட்டும் · தினமும் மாலை 6:00–8:00 IST · 15-நிமிட டோக்கன்கள்",
    heroBookCta: "ஆலோசனை முன்பதிவு",
    heroApkCta: "ஆண்ட்ராய்டு APK",
    heroMetrics: [
      { value: "6–8 PM", label: "தினமும் · IST" },
      { value: "15 நிமிடம்", label: "1 நோயாளி / நேரம்" },
      { value: "EN · தமிழ்", label: "இருமொழி சேவை" },
    ],
    heroTrustChips: [
      "இணையவழி மட்டும் · நேரடி ஆலோசனை",
      "5-நிலை நேரலை · டோக்கன் & வரிசை",
      "மொபைல் · ஆண்ட்ராய்டு APK",
      "இருமொழி சேவை · ஆங்கிலம் & தமிழ்",
    ],

    specialtiesEyebrow: "மருத்துவ சிறப்புப் பிரிவுகள்",
    specialtiesTitle: "துல்லியமான ஹோமியோபதி சிகிச்சை முறை.",
    specialtiesSubtitle:
      "பாரம்பரிய ஹானிமானிய ஹோமியோபதி ஆய்வுடன் உளவியல் புரிதலை இணைத்த தனிப்பட்ட பராமரிப்பு.",
    specialtyCta: "இந்த நிலைக்கு ஆலோசனை பெறுக",
    specialties: [
      {
        id: "classical" as SpecialtyId,
        tabLabel: "பாரம்பரியம்",
        eyebrow: "அடிப்படைப் பராமரிப்பு",
        title: "பாரம்பரிய முழுமையான ஹோமியோபதி",
        motto: "Similia Similibus Curentur · தனிப்பயன் மென்மையான அளவு",
        description:
          "வெறும் அறிகுறிகளை மட்டும் அடக்காமல் மனிதரின் மனநிலை, தூக்க முறை, வானிலை தாக்கம் மற்றும் உடல் அமைப்பை முழுமையாக ஆய்வு செய்து ஒவ்வொருவருக்கும் ஏற்ற தனிப்பட்ட மருந்து பரிந்துரைக்கப்படுகிறது.",
        hallmarks: [
          "ஒவ்வொரு சிகிச்சை சுழற்சிக்கும் தனிப்பட்ட மருந்து",
          "Centesimal திறன்கள் (30CH, 200CH, 1M)",
          "பழக்கத்திற்கு அடிமையாக்காத மென்மையான மருந்துகள்",
          "மூலக்காரண உடல் அமைப்பை மையமாகக் கொண்ட அணுகுமுறை",
        ],
        potencySpectrum: "Centesimal (30CH–1M) & 50-Millesimal (LM 0/1–0/6)",
        repertoryScope: "முழுமையான ஆய்வு மூலம் தேர்வு (Natrum Mur, Lycopodium, Pulsatilla)",
        markerLeft: "பாரம்பரிய மருந்துகள்",
        markerRight: "தனிப்பட்ட அளவு",
      },
      {
        id: "psychosomatic" as SpecialtyId,
        tabLabel: "மனநலம்",
        eyebrow: "மனம்-உடல் இணைப்பு",
        title: "மன அழுத்தம் & தூக்கப் பராமரிப்பு",
        motto: "BHMS + MSc (உளவியல்) · ரகசிய 1-க்கு-1 ஆலோசனை",
        description:
          "நீண்டகால மன அழுத்தம், கவலை மற்றும் தூக்கமின்மை ஆகியவை தலைவலி, செரிமானம் மற்றும் தோல் பிரச்சினைகளாக வெளிப்படலாம். உளவியல் புரிதலுடன் மென்மையான ஹோமியோபதி ஆலோசனை வழங்கப்படுகிறது.",
        hallmarks: [
          "ரகசியமான 1-க்கு-1 உளவியல் மற்றும் மருத்துவ ஆய்வு",
          "தமிழ் அல்லது ஆங்கிலத்தில் எளிதாகப் பேசலாம்",
          "மயக்கம் ஏற்படுத்தாத மென்மையான அணுகுமுறை",
          "தூக்கம் மற்றும் அன்றாட ஒழுங்கிற்கான வழிகாட்டல்",
        ],
        potencySpectrum: "தனிப்பட்ட 30CH, 200CH & LM திறன்கள்",
        repertoryScope: "மன-உணர்வு சார்ந்த நுணுக்கமான தேர்வு",
        markerLeft: "உளவியல் பார்வை",
        markerRight: "முழு ரகசியம்",
      },
      {
        id: "chronic" as SpecialtyId,
        tabLabel: "நாள்பட்டவை",
        eyebrow: "தொடர் மருத்துவப் பராமரிப்பு",
        title: "நாள்பட்ட மற்றும் தொடர் பிரச்சினைகள்",
        motto: "திட்டமிட்ட தொடர் சந்திப்புகள் · பதிப்பு-கட்டுப்பாட்டு சீட்டு",
        description:
          "ஒற்றைத் தலைவலி, சைனஸ், ஒவ்வாமை, தோல் மற்றும் மூட்டு வலிகளுக்கு முந்தைய அறிக்கைகளை ஆய்வு செய்து தொடர் ஆலோசனைகளுடன் பராமரிப்பு வழங்கப்படுகிறது.",
        hallmarks: [
          "முந்தைய இரத்த & ஸ்கேன் அறிக்கைகளின் முழுமையான ஆய்வு",
          "தொடர் சந்திப்புகளில் துல்லியமான அளவு மேம்பாடு",
          "உணவு மற்றும் மருந்து பாதுகாப்பு வழிமுறைகள்",
          "நீக்க முடியாத பாதுகாப்பான ஆவணப் பெட்டகம்",
        ],
        potencySpectrum: "படிப்படியான Centesimal & LM திறன்கள்",
        repertoryScope: "நாள்பட்ட மருத்துவ வரலாற்றின் அடிப்படையில் தேர்வு",
        markerLeft: "அறிக்கை ஆய்வு",
        markerRight: "PDF வரலாறு",
      },
      {
        id: "pediatric" as SpecialtyId,
        tabLabel: "குழந்தைகள்",
        eyebrow: "மென்மையான குழந்தை பராமரிப்பு",
        title: "குழந்தை நலம் & நோய் எதிர்ப்பு சக்தி",
        motto: "பாதுகாவலர் கணக்கு · இனிப்பு உருண்டை மருந்துகள்",
        description:
          "குழந்தைகளுக்கு எளிதில் கொடுக்கக்கூடிய இனிப்பு உருண்டைகள் மூலம் பருவகால சளி, தோல் உணர்திறன் மற்றும் தேர்வு மன அழுத்தத்திற்கான மென்மையான பராமரிப்பு.",
        hallmarks: [
          "குழந்தைகள் எளிதில் சாப்பிடும் இனிப்பு உருண்டைகள்",
          "பெற்றோர் கணக்கின் கீழ் பாதுகாப்பான குழந்தை சுயவிவரம்",
          "வளரும் உடலுக்கு ஏற்ற மென்மையான அணுகுமுறை",
          "முந்தைய குழந்தை மருத்துவ அறிக்கைகளை சேமிக்கலாம்",
        ],
        potencySpectrum: "மென்மையான 6X, 30CH & LM அளவுகள்",
        repertoryScope: "குழந்தையின் இயல்பு மற்றும் வளர்ச்சிக்கு ஏற்ப தேர்வு",
        markerLeft: "இனிப்பு உருண்டைகள்",
        markerRight: "பாதுகாவலர் ஒப்புதல்",
      },
      {
        id: "womens" as SpecialtyId,
        tabLabel: "மகளிர்",
        eyebrow: "ஹார்மோன் & சுழற்சி சமநிலை",
        title: "மகளிர் முழுமையான ஆரோக்கியம்",
        motto: "வீட்டிலிருந்தே பெண் மருத்துவருடன் ரகசிய ஆலோசனை",
        description:
          "மாதவிடாய் ஒழுங்கின்மை, PCOS ஆதரவு, தைராய்டு சமநிலை மற்றும் மனநிலை மாற்றங்களுக்கு வீட்டிலிருந்தே பாதுகாப்பாக ஆலோசனை பெறலாம்.",
        hallmarks: [
          "பெண் மருத்துவருடன் ரகசிய WhatsApp ஆலோசனை",
          "ஹார்மோன், மனநிலை மற்றும் தூக்க சுழற்சி ஒருங்கிணைந்த ஆய்வு",
          "தொடர் பரிசோதனை அறிக்கைகளை முன்பே பதிவேற்றலாம்",
          "ஒவ்வொரு வாழ்க்கை கட்டத்திற்கும் தனிப்பயன் பராமரிப்பு",
        ],
        potencySpectrum: "தனிப்பயன் பாரம்பரிய திறன்கள்",
        repertoryScope: "மகளிர் உடல் அமைப்பு சார்ந்த நுணுக்கமான தேர்வு",
        markerLeft: "பெண் மருத்துவர்",
        markerRight: "முழுமையான ஆய்வு",
      },
      {
        id: "lifestyle" as SpecialtyId,
        tabLabel: "வாழ்வியல்",
        eyebrow: "செரிமானம் & அன்றாட ஒழுங்கு",
        title: "செரிமானம், தூக்கம் & வாழ்வியல் சமநிலை",
        motto: "அன்றாட ஒழுங்கு · நடைமுறை உணவு வழிகாட்டல்",
        description:
          "நவீன வேலை நேர அழுத்தம், அமிலத்தன்மை, IBS மற்றும் மாலை நேர சோர்விற்கு மருந்துகளுடன் எளிய உணவு மற்றும் வாழ்வியல் வழிகாட்டுதல்கள்.",
        hallmarks: [
          "அமிலத்தன்மை, செரிமானம் மற்றும் சோர்வுக்கான கவனம்",
          "தெளிவான உணவு மற்றும் காபி நேர வழிகாட்டல்",
          "வேலைக்குப் பின் மாலை 6–8 மணி நேர முன்பதிவு",
          "தேவைப்பட்டால் இந்தியா முழுவதும் கூரியர் வசதி",
        ],
        potencySpectrum: "30CH, 200CH & பயோகெமிக் ஆதரவு",
        repertoryScope: "வாழ்வியல் மற்றும் செரிமான முறைக்கேற்ப தேர்வு",
        markerLeft: "உணவு வழிகாட்டி",
        markerRight: "மாலை 6–8 மணி",
      },
    ] as SpecialtyItem[],

    featuresEyebrow: "மருத்துவக் கட்டமைப்பு & பராமரிப்பு",
    featuresTitle: "முழுமையான பராமரிப்பு, அக்கறையுடன் இணைக்கப்பட்டது.",
    featuresSubtitle: "பாரம்பரிய ஹோமியோபதி மற்றும் உளவியல் ஆழத்துடன் நிகழ்நேர டிஜிட்டல் வசதி.",
    featuresCards: {
      archTitle: "மருத்துவக் கட்டமைப்பு",
      archBody: "பாரம்பரிய ஹானிமானிய ஆய்வுடன் உளவியல் மூலக்காரண புரிதலை இணைக்கும் தனிப்பட்ட ஆலோசனை.",
      radarTitle: "நேரலை வரிசை & டோக்கன்",
      radarBody: "மாலை நேர சந்திப்பு வரிசை, நேரலை டோக்கன் கண்காணிப்பு மற்றும் காத்திருப்பு நேர மதிப்பீடு.",
      vaultTitle: "மருந்துச் சீட்டு & கூரியர்",
      vaultBody: "பாதுகாப்பான டிஜிட்டல் மருந்துச் சீட்டுகள் மற்றும் 6-நிலை கூரியர் கண்காணிப்பு.",
      ecosystemTitle: "நோயாளர் பராமரிப்பு அமைப்பு",
      ecosystemBody:
        "ஆண்ட்ராய்டு செயலி மற்றும் இணைய தளம் முழுவதும் நிகழ்நேர டோக்கன், மருந்துச் சீட்டு பெட்டகம் மற்றும் ரகசிய இணையவழி ஆலோசனை.",
      ecosystemSpecs: [
        { label: "ஆலோசனை முறை", value: "1-க்கு-1 WhatsApp" },
        { label: "தனியுரிமை", value: "முழு பாதுகாப்பு" },
        { label: "கூரியர் நேரம்", value: "24–48 மணி இந்தியா" },
        { label: "மொபைல் செயலி", value: "ஆண்ட்ராய்டு APK" },
      ],
    },

    howEyebrow: "படிப்படியான நோயாளர் பயணம்",
    howTitle: "முன்பதிவிலிருந்து தயாராகும் வரை.",
    howSubtitle: "ஆலோசனை முன்பதிவிலிருந்து மருந்துச் சீட்டு பெறுவது வரை தெளிவான பாதை.",
    howCta: "ஆலோசனை முன்பதிவு செய்க",
    steps: [
      {
        step: "01",
        title: "செயலி அல்லது தளத்தில் முன்பதிவு",
        body: "மாலை 6:00 – 8:00 IST இடையே உங்களுக்கு ஏற்ற நேரத்தைத் தேர்ந்தெடுத்து உடனடி டோக்கனைப் பெறுங்கள்.",
        meta: "தினமும் · மாலை 6:00–8:00 IST",
      },
      {
        step: "02",
        title: "மருத்துவர் உறுதிப்படுத்துவார்",
        body: "டாக்டர் ஸ்ரீஇந்துஜா உங்கள் ஆரம்ப குறிப்புகள் மற்றும் அறிக்கைகளை ஆய்வு செய்வார். உடனடி அறிவிப்பு கிடைக்கும்.",
        meta: "இணையவழி மட்டும் · முன்கூட்டிய ஆய்வு",
      },
      {
        step: "03",
        title: "இணையவழி ஆலோசனையில் பங்கேற்கவும்",
        body: "உடல் அறிகுறிகள், மனநிலை மற்றும் வாழ்வியல் காரணங்களைப் பற்றி 1-க்கு-1 ரகசிய அழைப்பில் கலந்துரையாடுங்கள்.",
        meta: "இணையவழி மட்டும் · குரல்/வீடியோ அழைப்பு",
      },
      {
        step: "04",
        title: "மருந்துச் சீட்டு தயாராகிறது",
        body: "உடனடியாக டிஜிட்டல் PDF மருந்துச் சீட்டு வழங்கப்படும்; விருப்பப்பட்டால் மருந்துகள் வீட்டுக்கே கூரியரில் அனுப்பப்படும்.",
        meta: "இணையவழி மட்டும் · விரைவு கூரியர்",
      },
    ],

    installEyebrow: "ஆண்ட்ராய்டு செயலி",
    installTitle: "ஆண்ட்ராய்டு செயலி நிறுவல் வழிகாட்டி",
    installSubtitle: "ஆண்ட்ராய்டு சாதனங்களுக்கு மட்டுமே. Windows அல்லது லேப்டாப் செயலி வழங்கப்படுவதில்லை.",
    installAndroidOnlyBanner:
      "ஆண்ட்ராய்டு மட்டும் · அதிகாரப்பூர்வ கையொப்பமிடப்பட்ட APK நேரடி பதிவிறக்கத்திற்கு தயாராக உள்ளது.",
    installStatusTitle: "கையொப்பமிடப்பட்ட அதிகாரப்பூர்வ பதிப்பு",
    installStatusBody:
      "ஸ்ரீ ஹோமியோ கேர் ஆண்ட்ராய்டு செயலி v1/v2/v3 டிஜிட்டல் கையொப்பத்துடன் சரிபார்க்கப்பட்டு நேரடி நிறுவலுக்கு தயாராக உள்ளது.",
    installMetaVersion: "பதிப்பு: v2.2.0 (Android 7.0+)",
    installMetaSize: "தொகுப்பு: கையொப்பமிடப்பட்ட Release APK",
    installMetaHash: "SHA-256 குறியீடு: சேவையகத்தில் சரிபார்க்கப்பட்டது",
    installSteps: [
      {
        num: "1",
        title: "கையொப்பமிட்ட APK பதிவிறக்கம்",
        body: "மேலே உள்ள பதிவிறக்க பொத்தானை அழுத்தி Sri-Homoeo-Care-v2.2.0.apk கோப்பை உங்கள் ஆண்ட்ராய்டு போனில் சேமிக்கவும்.",
      },
      {
        num: "2",
        title: "அறியப்படாத செயலிகளுக்கு அனுமதி",
        body: "Android Settings → Apps → Install Unknown Apps சென்று உங்கள் உலாவிக்கு அனுமதி வழங்கவும்.",
      },
      {
        num: "3",
        title: "திறந்து உள்நுழையவும்",
        body: "ஸ்ரீ ஹோமியோ கேர் செயலியைத் திறந்து பதிவு செய்த கைபேசி எண் அல்லது மின்னஞ்சல் மூலம் உள்நுழையவும்.",
      },
    ],

    faqEyebrow: "தெளிவான பதில்கள்",
    faqTitle: "அடிக்கடி கேட்கப்படும் கேள்விகள்",
    faqSubtitle:
      "இணையவழி ஹோமியோபதி ஆலோசனை, மாலை நேரங்கள் மற்றும் வீட்டுக்கே மருந்து அனுப்புதல் பற்றிய அனைத்து விவரங்களும்.",
    faqGuidanceTitle: "மேலும் மருத்துவ வழிகாட்டல் தேவையா?",
    faqGuidanceBody:
      "உங்கள் ஆலோசனை குறித்த சந்தேகங்களுக்கு டாக்டர் ஸ்ரீஇந்துஜாவுக்கு WhatsApp-இல் செய்தி அனுப்புங்கள்.",
    faqGuidanceCta: "WhatsApp-இல் பேசவும்",
    faqChips: {
      general: "பொது",
      slots: "நேரங்கள்",
      medicine: "மருந்து & கூரியர்",
    },
    faqs: [
      {
        id: "faq-g1",
        category: "general" as FaqCategory,
        question: "ஆலோசனை இணையவழியில் மட்டுமா?",
        answer:
          "ஆம், ஆலோசனைகள் முற்றிலும் இணையவழியில் மட்டுமே நடைபெறும். பாரம்பரிய ஹோமியோபதிக்கு மனநிலை, உணர்ச்சி மற்றும் உடல் அறிகுறிகளின் ஆழமான கலந்துரையாடலே முக்கியம். காத்திருப்பு மற்றும் பயணமின்றி வீட்டிலிருந்தே ஆலோசனை பெறலாம்.",
      },
      {
        id: "faq-g2",
        category: "general" as FaqCategory,
        question: "WhatsApp ஆலோசனை எவ்வாறு செயல்படும்?",
        answer:
          "முன்பதிவின் போது WhatsApp வீடியோ, குரல் அல்லது சாதாரண அழைப்பைத் தேர்ந்தெடுக்கலாம். உங்கள் மாலை நேரத்தில் டாக்டர் ஸ்ரீஇந்துஜா C உங்களை நேரடியாக அழைப்பார் (அதிகபட்சம் 2 அழைப்பு முயற்சிகள்).",
      },
      {
        id: "faq-g3",
        category: "general" as FaqCategory,
        question: "இணைய தளம் மற்றும் செயலியில் ஒரே கணக்கைப் பயன்படுத்தலாமா?",
        answer:
          "ஆம். உங்கள் டோக்கன்கள், அறிக்கைகள், மருந்துச் சீட்டுகள் மற்றும் குடும்ப சுயவிவரங்கள் இரண்டும் ஒரே கணக்கில் இணைக்கப்பட்டிருக்கும்.",
      },
      {
        id: "faq-g4",
        category: "general" as FaqCategory,
        question: "எந்த மொழிகள் ஆதரிக்கப்படுகின்றன?",
        answer:
          "இணைய தளமும் டாக்டர் ஸ்ரீஇந்துஜா C உடனான ஆலோசனையும் தமிழ் மற்றும் ஆங்கிலம் ஆகிய இரு மொழிகளிலும் கிடைக்கும்.",
      },
      {
        id: "faq-s1",
        category: "slots" as FaqCategory,
        question: "தினமும் மாலை 6:00–8:00 IST நேரங்கள் எப்படி செயல்படும்?",
        answer:
          "தினமும் 8 பதினைந்து நிமிட நேரங்கள் உள்ளன (ஒரு நேரத்திற்கு ஒரு நோயாளி). உறுதி செய்ததும் SHC-001 வரிசையில் டோக்கன் வழங்கப்படும்.",
      },
      {
        id: "faq-s2",
        category: "slots" as FaqCategory,
        question: "நேரத்தை மாற்றவோ ரத்து செய்யவோ முடியுமா?",
        answer:
          "ஆலோசனைக்கு 2 மணி நேரத்திற்கு முன் வரை ரத்து செய்யவோ (அதிகபட்சம் 2 முறை) நேரத்தை மாற்றவோ முடியும்.",
      },
      {
        id: "faq-s3",
        category: "slots" as FaqCategory,
        question: "அனைத்து 8 நேரங்களும் நிரம்பிவிட்டால் என்ன செய்வது?",
        answer:
          "காத்திருப்புப் பட்டியலில் (Waiting List) இணையலாம். ஏதேனும் சந்திப்பு ரத்தானால் 15 நிமிடங்களுக்குள் முன்பதிவு செய்யும் வாய்ப்பு வழங்கப்படும்.",
      },
      {
        id: "faq-m1",
        category: "medicine" as FaqCategory,
        question: "ஆலோசனை மற்றும் மருந்து கூரியர் கட்டணம் எப்படிச் செலுத்துவது?",
        answer:
          "முன்பதிவுக்கு முன்பணம் தேவையில்லை. ஆலோசனைக்குப் பின் நேரடியாக கட்டணம் செலுத்தலாம். மருந்து கூரியர் விருப்பப்பட்டால் அனுப்புவதற்கு முன் தனித்தனியாக செலுத்தலாம்.",
      },
      {
        id: "faq-m2",
        category: "medicine" as FaqCategory,
        question: "மருந்துச் சீட்டும் மருந்துகளும் எவ்வளவு விரைவில் கிடைக்கும்?",
        answer:
          "ஆலோசனை முடிந்தவுடன் PDF மருந்துச் சீட்டு உடனே கணக்கில் கிடைக்கும். கூரியர் மருந்துகள் 24–48 மணி நேரத்தில் பாதுகாப்பாக அனுப்பப்படும்.",
      },
      {
        id: "faq-m3",
        category: "medicine" as FaqCategory,
        question: "இந்த இணையதளம் நோயைக் கண்டறியுமா?",
        answer:
          "இல்லை. இந்தத் தளத்தின் தகவல்கள் பொதுவான தகவல் மட்டுமே; எந்த நோயையும் தானாகக் கண்டறியவோ குணப்படுத்துவதாக உத்தரவாதம் அளிக்கவோ செய்யாது.",
      },
    ] as FaqItem[],

    testimonialsEyebrow: "நோயாளர் அனுபவங்கள்",
    testimonialsTitle: "சமரசமில்லாத அமைதியான குணமடைதல்.",
    testimonialsSubtitle:
      "மாதிரி முன்னோட்டக் குறிப்புகள். சரிபார்க்கப்பட்ட கருத்துகள் வெளிப்படையான அனுமதியுடன் மட்டுமே வெளியிடப்படும்.",
    testimonials: [
      {
        id: "t1",
        initials: "KN",
        name: "கார்த்திக் N.",
        handle: "@karthik.chennai",
        quote:
          "நீண்டநாள் ஒற்றைத் தலைவலிக்கு டாக்டர் ஸ்ரீஇந்துஜாவின் ஹோமியோபதி மற்றும் உளவியல் அணுகுமுறை மிகவும் அமைதியான வழிகாட்டலைத் தந்தது.",
        badgeLabel: "அனுபவக் குறிப்பு",
      },
      {
        id: "t2",
        initials: "RV",
        name: "டாக்டர் ராஜேஷ் V.",
        handle: "@dr.rajesh.md",
        quote:
          "அழைப்பிற்கு முன்பே எனது சைனஸ் மருத்துவ அறிக்கைகளை முழுமையாகப் படித்து ஆலோசனை வழங்கியது மிகுந்த நம்பிக்கையைத் தந்தது.",
        badgeLabel: "அனுபவக் குறிப்பு",
      },
      {
        id: "t3",
        initials: "MS",
        name: "மீனாட்சி சுந்தரம்",
        handle: "@meenakshi.madurai",
        quote:
          "பயண சிரமமின்றி வீட்டிலிருந்தே ஆலோசனை பெற்றேன். உணவு வழிகாட்டலும் PDF மருந்துச் சீட்டும் எப்போதும் கணக்கில் இருந்தது.",
        badgeLabel: "அனுபவக் குறிப்பு",
      },
      {
        id: "t4",
        initials: "AR",
        name: "அனன்யா & ரமேஷ்",
        handle: "@ananya.blr",
        quote:
          "குழந்தைக்கான பாதுகாவலர் சுயவிவரம் மிகவும் எளிதாக இருந்தது. இனிப்பு உருண்டைகள் குழந்தைக்குக் கொடுக்க எளிதாகவும் கூரியர் பாதுகாப்பாகவும் வந்தது.",
        badgeLabel: "அனுபவக் குறிப்பு",
      },
      {
        id: "t5",
        initials: "PS",
        name: "பூஜா S.",
        handle: "@pooja.hyd",
        quote:
          "மாலை நேரத்தில் வீட்டிலிருந்தே ரகசியமாகப் பேசி தொடர் ஆலோசனை பெற்றது மனதிற்கு மிகுந்த நிம்மதியைத் தந்தது.",
        badgeLabel: "அனுபவக் குறிப்பு",
      },
      {
        id: "t6",
        initials: "AP",
        name: "அருண் பிரசாத்",
        handle: "@arun.salem",
        quote:
          "சேலத்திலிருந்து இணையவழி ஆலோசனை மிக எளிதாக இருந்தது. ஆலோசனை முடிந்த சிறிது நேரத்திலேயே PDF சீட்டு கிடைத்துவிட்டது.",
        badgeLabel: "அனுபவக் குறிப்பு",
      },
      {
        id: "t7",
        initials: "SM",
        name: "செல்வி M.",
        handle: "@selvi.cbe",
        quote:
          "தமிழிலேயே எனது மன அழுத்தம் மற்றும் செரிமானப் பிரச்சினைகளை முழுமையாகப் பகிர முடிந்தது பெரிய உதவியாக இருந்தது.",
        badgeLabel: "அனுபவக் குறிப்பு",
      },
      {
        id: "t8",
        initials: "VK",
        name: "வெங்கடேஷ் K.",
        handle: "@venkat.trichy",
        quote: "நேரலை டோக்கன் வரிசை காட்டியதால் காத்திருப்பு இல்லாமல் சரியான நேரத்தில் ஆலோசனை நடைபெற்றது.",
        badgeLabel: "அனுபவக் குறிப்பு",
      },
      {
        id: "t9",
        initials: "DR",
        name: "தீபா R.",
        handle: "@deepa.chennai",
        quote:
          "முந்தைய பரிசோதனை அறிக்கைகளை முன்பே பதிவேற்றியதால் மருத்துவர் எனது முழு வரலாற்றையும் கவனமாக ஆய்வு செய்தார்.",
        badgeLabel: "அனுபவக் குறிப்பு",
      },
    ] as TestimonialItem[],

    finalCtaTitle: "வேரிலிருந்து குணமடையும் பயணத்தைத் தொடங்கத் தயாரா?",
    finalCtaSubtitle:
      "வீட்டின் வசதியிலிருந்தே டாக்டர் ஸ்ரீஇந்துஜா C உடன் ஆலோசனை பெறுங்கள். தினமும் மாலை 6:00–8:00 IST மற்றும் பாதுகாப்பான மருந்து கூரியர்.",
    finalCtaDoctorLine: "டாக்டர் ஸ்ரீஇந்துஜா C · BHMS, MSc (உளவியல்) · இணையவழி மட்டும்",
    finalCtaTrust: [
      "100% ரகசிய இணையவழி ஆலோசனை",
      "பாரம்பரிய ஹானிமானிய மருந்துகள்",
      "இந்தியா முழுவதும் பாதுகாப்பான கூரியர்",
    ],

    footerBio:
      "டாக்டர் ஸ்ரீஇந்துஜா C (BHMS, MSc உளவியல் · பதிவு எண்: 9496) வழங்கும் தனிப்பட்ட ஹோமியோபதி மற்றும் உளவியல் ஆலோசனை.",
    footerHours: "தினமும் மாலை 6:00–8:00 IST · இணையவழி மட்டும்",
    footerDisclaimer: "அவசர மருத்துவ நிலைகளுக்கு அல்ல. இணையதள தகவல்கள் பொதுவான தகவல் மட்டுமே.",
    footerCopyright: "© 2026 ஸ்ரீ ஹோமியோ கேர். அனைத்து உரிமைகளும் பாதுகாக்கப்பட்டவை.",
    footerRightNote: "பாரம்பரிய ஹானிமானிய ஹோமியோபதி · இணையவழி ஆலோசனை",
  },
} as const;
