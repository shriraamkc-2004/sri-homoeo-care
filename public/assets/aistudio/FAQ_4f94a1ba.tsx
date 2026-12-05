import React, { useState } from 'react'
import {
  ChevronDown,
  MessageCircle,
  ExternalLink,
} from 'lucide-react'
import { useLanguage } from '../context/LanguageContext'

export const FAQ: React.FC = () => {
  const { language } = useLanguage()
  const [activeCategory, setActiveCategory] = useState<'all' | 'general' | 'slots' | 'medicine'>('all')
  const [openIndex, setOpenIndex] = useState<number | null>(0)

  // 6 Questions locked in Total Project Specification
  const faqs = [
    {
      id: 1,
      category: 'general',
      qEn: 'Is consultation only online?',
      qTa: 'ஆலோசனைகள் முற்றிலும் ஆன்லைனில் மட்டுமே நடைபெறுகின்றனவா?',
      aEn:
        'Yes, consultations are strictly online. Classical homoeopathy relies on thorough intake of mental temperament, emotional triggers, and constitutional symptom modalities rather than invasive physical exams. Online visits eliminate waiting room delays and travel fatigue, allowing you to consult Dr. Sriindhuja comfortably from anywhere.',
      aTa:
        'ஆம், ஆலோசனைகள் முற்றிலும் ஆன்லைனில் மட்டுமே நடைபெறுகின்றன. ஹோமியோபதி சிகிச்சை மனநிலை, உணர்ச்சித் தாக்கங்கள் மற்றும் உடல் அறிகுறிகளை நுணுக்கமாக ஆராய்வதை அடிப்படையாகக் கொண்டது. இதனால் கிளினிக்கில் காத்திருப்பதைத் தவிர்த்து, உங்கள் வீட்டிலிருந்தே அமைதியாக ஆலோசனை பெறலாம்.',
    },
    {
      id: 2,
      category: 'slots',
      qEn: 'When are slots available?',
      qTa: 'மருத்துவ ஆலோசனைக்கான நேரங்கள் எப்போது கிடைக்கும்?',
      aEn:
        'Consultations run every day from 6:00 p.m. to 8:00 p.m. IST, 7 days a week. Appointments are booked in 15-minute dedicated tokens, ensuring 1-on-1 private time with Dr. Sriindhuja C without overlap.',
      aTa:
        'வாரத்தின் அனைத்து நாட்களிலும் மாலை 6:00 மணி முதல் இரவு 8:00 மணி வரை ஆலோசனைகள் நடைபெறும். ஒவ்வொரு நோயாளிக்கும் 15 நிமிட பிரத்யேக டோக்கன் ஒதுக்கப்பட்டு, முழு கவனத்துடன் மருத்துவர் ஆலோசனை வழங்குவார்.',
    },
    {
      id: 3,
      category: 'general',
      qEn: 'How does WhatsApp consultation work?',
      qTa: 'வாட்ஸ்அப் ஆலோசனை எவ்வாறு செயல்படுகிறது?',
      aEn:
        'Once your slot is reserved, your token is queued on our live radar. At your confirmed time, Dr. Sriindhuja connects directly with you over a private, end-to-end encrypted WhatsApp audio or video call to conduct your clinical case evaluation.',
      aTa:
        'முன்பதிவு முடிந்ததும் உங்களுக்கு டோக்கன் எண் வழங்கப்படும். உங்கள் குறிப்பிட்ட நேரத்தில், டாக்டர் ஸ்ரீஇந்துஜா வாட்ஸ்அப் வீடியோ/ஆடியோ அழைப்பு மூலம் உங்களுடன் பாதுகாப்பாக இணைந்து முழுமையான ஆலோசனை வழங்குவார்.',
    },
    {
      id: 4,
      category: 'medicine',
      qEn: 'How do prescriptions and courier work?',
      qTa: 'மருந்துச் சீட்டு மற்றும் மருந்துகள் கூரியர் எவ்வாறு செயல்படுகிறது?',
      aEn:
        'Immediately after your session, your digital Rx is signed and uploaded to your secure patient portal as a downloadable PDF. Custom-medicated German Hahnemannian sweet globules are prepared in our dispensary and dispatched to your doorstep via express courier once the nominal delivery fee is confirmed.',
      aTa:
        'ஆலோசனை முடிந்தவுடன் உங்கள் டிஜிட்டல் மருந்துச் சீட்டு (Rx PDF) உங்கள் கணக்கில் கிடைக்கும். அதனைத் தொடர்ந்து, ஜெர்மன் தரத்திலான ஹோமியோபதி மருந்து உருண்டைகள் தயார் செய்யப்பட்டு, விரைவு கூரியர் மூலம் உங்கள் வீட்டு முகவரிக்கு பாதுகாப்பாக அனுப்பி வைக்கப்படும்.',
    },
    {
      id: 5,
      category: 'general',
      qEn: 'Can I use the same account on web and apps?',
      qTa: 'வலைத்தளம் மற்றும் ஆண்ட்ராய்டு செயலியில் ஒரே கணக்கைப் பயன்படுத்தலாமா?',
      aEn:
        'Yes. Your patient profile, booking history, live token counter, and prescription vault are fully synchronised in real time across the web portal and the Android APK using your registered mobile number.',
      aTa:
        'நிச்சயமாக. உங்கள் தொலைபேசி எண்ணைக் கொண்டு வலைத்தளம் மற்றும் ஆண்ட்ராய்டு செயலி இரண்டிலும் ஒரே கணக்கின் மூலம் நேரலை டோக்கன் மற்றும் மருந்துச் சீட்டுகளை அணுகலாம்.',
    },
    {
      id: 6,
      category: 'slots',
      qEn: 'What languages are supported?',
      qTa: 'எந்தெந்த மொழிகளில் ஆலோசனை பெறலாம்?',
      aEn:
        'Dr. Sriindhuja provides fluent, compassionate clinical consultations in both English and Tamil (தமிழ்). You can select your preferred consultation language during booking.',
      aTa:
        'டாக்டர் ஸ்ரீஇந்துஜா தமிழ் மற்றும் ஆங்கிலம் ஆகிய இரு மொழிகளிலும் சரளமாக ஆலோசனை வழங்குகிறார். முன்பதிவு செய்யும்போதே உங்கள் மொழி விருப்பத்தைத் தேர்ந்தெடுக்கலாம்.',
    },
  ]

  const filteredFaqs =
    activeCategory === 'all'
      ? faqs
      : faqs.filter((item) => item.category === activeCategory)

  const toggleAccordion = (index: number) => {
    setOpenIndex(openIndex === index ? null : index)
  }

  return (
    <section id="faq" className="py-16 sm:py-24 bg-transparent relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Exact ForgeUI faq01 Layout: Left side sticky intro, Right side accordion */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Left Column (lg:col-span-5): Sticky Title, Intro, Filter Chips, Help Desk */}
          <div className="lg:col-span-5 lg:sticky lg:top-28 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-neutral-900 border border-neutral-800 text-neutral-300 text-xs font-medium uppercase tracking-wider">
              <span>{language === 'ta' ? 'அறிவும் தெளிவும்' : 'Knowledge & Clarity'}</span>
            </div>

            <div>
              <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
                {language === 'ta' ? 'அடிக்கடி கேட்கப்படும் கேள்விகள்' : 'Frequently Asked Questions'}
              </h2>
              <p className="mt-3 text-sm sm:text-base text-neutral-400 leading-relaxed">
                {language === 'ta'
                  ? 'ஆன்லைன் ஆலோசனை, நேரலை டோக்கன் மற்றும் மருந்துகள் கூரியர் முறை குறித்த அனைத்து தகவல்களும் இங்கே.'
                  : 'Everything you need to know about our online homoeopathic consultations, evening slots, and home delivery.'}
              </p>
            </div>

            {/* Filter Category Chips from Specification (General · Slots · Medicine) */}
            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                onClick={() => setActiveCategory('all')}
                className={`min-h-[36px] px-4 py-2 rounded-full text-xs font-medium transition-all active:scale-[0.97] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 focus-visible:ring-offset-black ${activeCategory === 'all'
                  ? 'bg-white text-black font-semibold shadow-sm'
                  : 'bg-neutral-900 text-neutral-400 border border-neutral-800 hover:text-white hover:border-neutral-700 hover:bg-neutral-850'
                  }`}
              >
                {language === 'ta' ? 'அனைத்து கேள்விகள்' : 'All Questions'}
              </button>

              <button
                type="button"
                onClick={() => setActiveCategory('general')}
                className={`min-h-[36px] px-4 py-2 rounded-full text-xs font-medium transition-all active:scale-[0.97] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 focus-visible:ring-offset-black ${activeCategory === 'general'
                  ? 'bg-white text-black font-semibold shadow-sm'
                  : 'bg-neutral-900 text-neutral-400 border border-neutral-800 hover:text-white hover:border-neutral-700 hover:bg-neutral-850'
                  }`}
              >
                {language === 'ta' ? 'பொதுவானவை' : 'General'}
              </button>

              <button
                type="button"
                onClick={() => setActiveCategory('slots')}
                className={`min-h-[36px] px-4 py-2 rounded-full text-xs font-medium transition-all active:scale-[0.97] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 focus-visible:ring-offset-black ${activeCategory === 'slots'
                  ? 'bg-white text-black font-semibold shadow-sm'
                  : 'bg-neutral-900 text-neutral-400 border border-neutral-800 hover:text-white hover:border-neutral-700 hover:bg-neutral-850'
                  }`}
              >
                {language === 'ta' ? 'நேரம் & முன்பதிவு' : 'Slots'}
              </button>

              <button
                type="button"
                onClick={() => setActiveCategory('medicine')}
                className={`min-h-[36px] px-4 py-2 rounded-full text-xs font-medium transition-all active:scale-[0.97] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 focus-visible:ring-offset-black ${activeCategory === 'medicine'
                  ? 'bg-white text-black font-semibold shadow-sm'
                  : 'bg-neutral-900 text-neutral-400 border border-neutral-800 hover:text-white hover:border-neutral-700 hover:bg-neutral-850'
                  }`}
              >
                {language === 'ta' ? 'மருந்துகள் & கூரியர்' : 'Medicine'}
              </button>
            </div>

            {/* "Still need help? Contact us." Card as locked in spec */}
            <div className="p-4 sm:p-5 rounded-2xl border border-neutral-800 bg-neutral-950 text-white space-y-3 shadow-sm">
              <div className="flex items-center gap-2 text-white font-semibold text-sm">
                <MessageCircle className="w-4 h-4 text-emerald-400" />
                <span>{language === 'ta' ? 'இன்னும் சந்தேகம் உள்ளதா? தொடர்பு கொள்க' : 'Still need help? Contact us.'}</span>
              </div>
              <p className="text-xs text-neutral-400 leading-relaxed">
                {language === 'ta'
                  ? 'உங்கள் உடல் உபாதைகள் குறித்து டாக்டர் ஸ்ரீஇந்துஜாவிடம் வாட்ஸ்அப்பில் நேரடியாகக் கேட்கலாம்.'
                  : 'Message Dr. Sriindhuja directly on WhatsApp for guidance regarding your case evaluation.'}
              </p>
              <a
                href="https://wa.me/919443000000?text=Hello%20Dr.%20Sriindhuja,%20I%20have%20a%20question%20about%20online%20consultations"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-black hover:bg-neutral-200 hover:shadow-[0_0_20px_rgba(255,255,255,0.25)] text-xs font-semibold transition-all active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 focus-visible:ring-offset-black"
              >
                <span>{language === 'ta' ? 'வாட்ஸ்அப்பில் பேசுக' : 'Chat on WhatsApp'}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          {/* Right Column (lg:col-span-7): Accordion List */}
          <div className="lg:col-span-7 space-y-3">
            {filteredFaqs.map((faq, index) => {
              const isOpen = openIndex === index

              return (
                <div
                  key={faq.id}
                  className={`rounded-2xl border transition-all duration-200 overflow-hidden ${isOpen
                    ? 'border-neutral-700 bg-neutral-950/90 shadow-lg'
                    : 'border-neutral-850 bg-neutral-950/40 hover:border-neutral-800 hover:bg-neutral-950/70'
                    }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleAccordion(index)}
                    className="w-full py-4 sm:py-5 px-5 sm:px-6 flex items-center justify-between text-left gap-4 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/80 focus-visible:ring-inset rounded-2xl"
                    aria-expanded={isOpen}
                  >
                    <span className="text-sm sm:text-base font-semibold text-white tracking-tight leading-snug">
                      {language === 'ta' ? faq.qTa : faq.qEn}
                    </span>
                    <div
                      className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 border border-neutral-800 transition-transform duration-200 ${isOpen ? 'rotate-180 bg-neutral-900 text-white' : 'text-neutral-400 bg-neutral-950'
                        }`}
                    >
                      <ChevronDown className="w-4 h-4" />
                    </div>
                  </button>

                  {isOpen && (
                    <div className="px-5 sm:px-6 pb-5 pt-1 text-xs sm:text-sm text-neutral-400 leading-relaxed border-t border-neutral-900 animate-in fade-in duration-150">
                      <p>{language === 'ta' ? faq.aTa : faq.aEn}</p>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
