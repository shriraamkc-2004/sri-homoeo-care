import React from 'react'
import { Smartphone, Calendar, ArrowRight, ShieldCheck, Heart } from 'lucide-react'
import { useLanguage } from '../context/LanguageContext'
import { SoftMayflyButton } from './ui/soft-mayfly-button'

interface FinalCTAProps {
  onOpenBooking: () => void
  onOpenInstallation: () => void
}

export const FinalCTA: React.FC<FinalCTAProps> = ({
  onOpenBooking,
  onOpenInstallation,
}) => {
  const { language } = useLanguage()

  return (
    <section className="relative isolate z-10 w-full overflow-hidden bg-transparent py-20 sm:py-28">
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Main CTA Card */}
        <div className="relative mx-auto max-w-5xl overflow-hidden rounded-3xl border border-neutral-800 bg-gradient-to-b from-neutral-900/80 via-neutral-950 to-black p-8 sm:p-14 md:p-16 text-center shadow-2xl">
          {/* Subtle Background Glow */}
          <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 h-64 w-96 rounded-full bg-white/5 blur-3xl" />

          {/* Top Brand Badge */}
          <div className="mb-6 flex justify-center">
            <div className="inline-flex items-center gap-3 rounded-2xl bg-neutral-900/90 border border-neutral-800 p-2 pr-5 shadow-lg">
              <img
                src="/logo.jpg"
                alt="Sri Homoeo Care"
                className="w-11 h-11 rounded-xl object-contain bg-white p-0.5 shadow-sm shrink-0"
              />
              <div className="text-left">
                <span className="block text-sm font-bold text-white tracking-tight leading-tight">Sri Homoeo Care</span>
                <span className="block text-[11px] text-neutral-400 font-medium">Cure at the Core · Online Only</span>
              </div>
            </div>
          </div>

          {/* Headline */}
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-white max-w-2xl mx-auto leading-tight">
            {language === 'ta'
              ? 'உங்கள் உடல்நலப் பயணத்தை இன்றே தொடங்குங்கள்.'
              : 'Ready to begin your healing journey from the core?'}
          </h2>

          {/* Subtitle */}
          <p className="mt-4 text-sm sm:text-base text-neutral-400 max-w-xl mx-auto leading-relaxed">
            {language === 'ta'
              ? 'டாக்டர் ஸ்ரீஇந்துஜா சி (BHMS, MSc Psychology) வழிநடத்தும் தனிப்பயனாக்கப்பட்ட ஆலோசனை. தினமும் மாலை 6:00–8:00 IST. உங்கள் வீட்டிலிருந்தே சிகிச்சை பெறுங்கள்.'
              : 'Consult with Dr. Sriindhuja C from the comfort of your home. Appointments every day 6:00–8:00 p.m. IST with genuine Hahnemannian medicine delivery.'}
          </p>

          {/* Doctor Info */}
          <div className="mt-6 flex items-center justify-center gap-2 text-xs text-neutral-300 font-medium">
            <span>Dr. Sriindhuja C</span>
            <span className="text-neutral-600">·</span>
            <span className="text-neutral-400">BHMS, MSc (Psychology)</span>
            <span className="text-neutral-600">·</span>
            <span className="text-emerald-400">Online Only</span>
          </div>

          {/* Action Buttons */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <SoftMayflyButton
              onClick={onOpenBooking}
              icon={<Calendar className="w-4 h-4 text-white" />}
            >
              {language === 'ta' ? 'ஆலோசனை முன்பதிவு செய்க' : 'Book a consultation'}
            </SoftMayflyButton>

            <SoftMayflyButton
              onClick={onOpenInstallation}
              icon={<Smartphone className="w-4 h-4 text-white" />}
            >
              {language === 'ta' ? 'ஆண்ட்ராய்டு APK (16.9 MB)' : 'Download Android APK (16.9 MB)'}
            </SoftMayflyButton>
          </div>

          {/* Trust Guarantees */}
          <div className="mt-10 pt-6 border-t border-neutral-850/80 flex flex-wrap items-center justify-center gap-6 text-xs text-neutral-400">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-neutral-400" />
              <span>100% Confidential Tele-Consultation</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Heart className="w-4 h-4 text-neutral-400" />
              <span>Zero Side-Effects Holistic Remedies</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span>Express Doorstep Courier Delivery</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

