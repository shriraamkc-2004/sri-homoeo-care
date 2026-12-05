import React from 'react'
import {
  Smartphone,
  Video,
  CheckCircle2,
  ShieldCheck,
  FileText,
} from 'lucide-react'
import { useLanguage } from '../context/LanguageContext'
import { ButtonWithIcon } from './ui/button-with-icon'

interface HeroProps {
  onOpenBooking: () => void
  onOpenInstallation?: () => void
}

export const Hero: React.FC<HeroProps> = ({ onOpenBooking }) => {
  const { language } = useLanguage()

  return (
    <section id="about" className="relative isolate z-10 w-full overflow-hidden bg-transparent pt-16 pb-16 lg:pt-20 lg:pb-24">
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          {/* Left Column (lg:col-span-6): Copy & CTAs */}
          <div className="z-20 flex flex-col items-center text-center lg:items-start lg:text-left lg:col-span-6">
            {/* Top Pill Badge with animated moving border light */}
            <div className="mb-6 inline-flex justify-center lg:justify-start">
              <div className="relative inline-flex overflow-hidden rounded-full p-[1.5px] focus:outline-none shadow-inner shadow-neutral-800">
                {/* Rotating moving light beam around the rim */}
                <span className="absolute inset-[-1000%] animate-rotate-light bg-[conic-gradient(from_0deg_at_50%_50%,transparent_0%,transparent_65%,rgba(255,255,255,0.4)_85%,#ffffff_100%)]" />

                {/* Inner pill body */}
                <span className="inline-flex items-center gap-2 rounded-full bg-neutral-950 px-3.5 py-1.5 text-xs font-medium text-white backdrop-blur-xl ring-1 ring-neutral-800/80">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  {language === 'ta' ? 'அக்கறையான சிகிச்சை, எளிதான முறையில்' : 'Thoughtful care, made easier'}
                </span>
              </div>
            </div>

            {/* Main Headline */}
            <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl lg:text-6xl text-white leading-[1.08]">
              {language === 'ta' ? (
                <>
                  குணமடைதல் தொடங்கும்<br />வேரிலிருந்தே.
                </>
              ) : (
                <>
                  Healing begins<br />at the core.
                </>
              )}
            </h1>

            {/* Subtitle */}
            <p className="mt-4 max-w-md text-sm text-balance text-neutral-400 sm:mt-6 sm:max-w-lg sm:text-base leading-relaxed">
              {language === 'ta'
                ? 'தனிப்பயனாக்கப்பட்ட ஹோமியோபதி பராமரிப்பு, எளிய வழியில் ஆலோசனைகளை முன்பதிவு செய்து உங்கள் நலப்பயணத்தை எப்போதும் கைக்குள் வைத்திருங்கள்.'
                : 'Personalised homoeopathic care, with a simpler way to book visits and keep your care journey close.'}
            </p>

            {/* Doctor & Clinic Meta */}
            <div className="mt-5 flex flex-col gap-1 text-xs text-neutral-400 text-center lg:text-left">
              <span className="text-neutral-200 font-semibold text-sm">
                Dr. Sriindhuja C · BHMS, MSc (Psychology)
              </span>
              <span className="text-neutral-400 text-xs">
                {language === 'ta'
                  ? 'ஆன்லைன் மட்டுமே · தினமும் மாலை 6:00–8:00 IST · 15 நிமிட டோக்கன்'
                  : 'Online only · Every day · 6:00–8:00 p.m. IST · 15-min tokens'}
              </span>
            </div>

            {/* Action Buttons: 21st.dev Button with Icon Primary CTA */}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3 sm:mt-8 lg:justify-start">
              <ButtonWithIcon
                onClick={onOpenBooking}
              >
                {language === 'ta' ? 'தொடங்குங்கள்' : 'Get Started'}
              </ButtonWithIcon>
            </div>

            {/* Locked Chips Under Hero from Project Specification */}
            <div className="mt-8 flex flex-wrap items-center justify-center lg:justify-start gap-2 pt-6 border-t border-neutral-900/80 w-full">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-neutral-900/80 border border-neutral-800 text-xs text-neutral-300 font-medium hover:border-neutral-700 hover:bg-neutral-900 transition-all cursor-default">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                {language === 'ta' ? 'ஆன்லைன் மட்டுமே · ஆலோசனை' : 'Online only · Consultation modes'}
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-neutral-900/80 border border-neutral-800 text-xs text-neutral-300 font-medium hover:border-neutral-700 hover:bg-neutral-900 transition-all cursor-default">
                <span className="w-1.5 h-1.5 rounded-full bg-neutral-400" />
                {language === 'ta' ? '5-நிலை நேரலை · டோக்கன் டிராக்கர்' : '5-Stage Live · Queue & Token Tracker'}
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-neutral-900/80 border border-neutral-800 text-xs text-neutral-300 font-medium hover:border-neutral-700 hover:bg-neutral-900 transition-all cursor-default">
                <Smartphone className="w-3 h-3 text-neutral-400" />
                {language === 'ta' ? 'மொபைல் · APK' : 'Mobile · APK'}
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-neutral-900/80 border border-neutral-800 text-xs text-neutral-300 font-medium hover:border-neutral-700 hover:bg-neutral-900 transition-all cursor-default">
                {language === 'ta' ? 'இருமொழி · English & தமிழ்' : 'Bilingual Care · English & தமிழ்'}
              </span>
            </div>
          </div>

          {/* Right Column (lg:col-span-6): Live Evening Queue Mockup in 3D Perspective Tilt matching ForgeUI herosection06 */}
          <div className="relative z-10 w-full lg:col-span-6 flex justify-center" style={{ perspective: '1200px' }}>
            <div
              className="relative w-full max-w-md sm:max-w-lg rounded-2xl bg-neutral-900/90 p-2.5 sm:p-3 ring-1 ring-neutral-800/80 shadow-2xl transition-transform duration-700 hover:rotate-0"
              style={{
                transform: 'rotateX(10deg) rotateY(-12deg) rotateZ(3deg)',
                transformStyle: 'preserve-3d',
              }}
            >
              {/* Product UI Panel: Live Evening Queue & Consultation Console */}
              <div className="relative overflow-hidden rounded-xl border border-neutral-800 bg-neutral-950 p-4 sm:p-5 text-white">
                {/* Console Top Header */}
                <div className="flex items-center justify-between pb-3.5 border-b border-neutral-850">
                  <div className="flex items-center gap-2.5">
                    <img
                      src="/logo.jpg"
                      alt="Sri Homoeo Care"
                      className="w-8 h-8 rounded-lg bg-white p-0.5 object-contain border border-neutral-800 shrink-0 shadow-sm"
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-white">
                          Dr. Sriindhuja C
                        </span>
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-950/80 border border-emerald-800/60 text-[10px] font-medium text-emerald-400">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                          LIVE
                        </span>
                      </div>
                      <p className="text-[10px] text-neutral-400 font-mono">
                        Evening Clinic · 6:00–8:00 PM IST
                      </p>
                    </div>
                  </div>

                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-neutral-900 border border-neutral-800 text-neutral-300">
                    Online Portal
                  </span>
                </div>

                {/* Main Hero Card inside Console: Active Serving Token #03 */}
                <div className="my-4 rounded-xl border border-neutral-800 bg-gradient-to-b from-neutral-900/90 to-neutral-950 p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-[10px] uppercase font-mono tracking-wider text-neutral-400">
                        {language === 'ta' ? 'தற்போது ஆலோசனையில் உள்ளவர்' : 'Active In Session'}
                      </span>
                      <div className="flex items-baseline gap-2 mt-1">
                        <span className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white font-mono">
                          #03
                        </span>
                        <span className="text-xs font-medium text-emerald-400 flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                          {language === 'ta' ? 'ஆலோசனை நடக்கிறது' : 'In Consult'}
                        </span>
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="text-[10px] text-neutral-400 block">
                        {language === 'ta' ? 'அடுத்த முறை காத்திருப்பு' : 'Est. Wait for Next'}
                      </span>
                      <span className="text-xs font-semibold font-mono text-neutral-200 mt-0.5 block">
                        ~10 mins
                      </span>
                    </div>
                  </div>

                  {/* Mode & Privacy pill */}
                  <div className="mt-3 flex items-center gap-2 pt-2.5 border-t border-neutral-850 text-[11px] text-neutral-400">
                    <Video className="w-3.5 h-3.5 text-neutral-400" />
                    <span>WhatsApp 1-on-1 HD Channel · Private & Encrypted</span>
                  </div>
                </div>

                {/* 5-Stage Live Queue Stream */}
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between text-[11px] font-medium text-neutral-400 px-1">
                    <span>{language === 'ta' ? 'இன்றைய டோக்கன் வரிசை' : 'Evening Sequence'}</span>
                    <span className="font-mono text-[10px]">Slot: 15 mins</span>
                  </div>

                  {/* Token 1 */}
                  <div className="flex items-center justify-between p-2.5 rounded-lg bg-neutral-900/60 border border-neutral-800">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-bold text-neutral-400">#01</span>
                      <span className="text-neutral-300 text-[11px]">Intake & History Evaluated</span>
                    </div>
                    <span className="text-[10px] font-medium text-neutral-400 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-neutral-400" />
                      Completed
                    </span>
                  </div>

                  {/* Token 2 */}
                  <div className="flex items-center justify-between p-2.5 rounded-lg bg-neutral-900/60 border border-neutral-800">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-bold text-neutral-400">#02</span>
                      <span className="text-neutral-300 text-[11px]">Constitutional Repertory</span>
                    </div>
                    <span className="text-[10px] font-medium text-neutral-400 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-neutral-400" />
                      Completed
                    </span>
                  </div>

                  {/* Token 3 - Active */}
                  <div className="flex items-center justify-between p-2 rounded-lg bg-neutral-900 border border-neutral-700 shadow-sm">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-bold text-white">#03</span>
                      <span className="text-white text-[11px] font-medium">Psychological Intake & Video</span>
                    </div>
                    <span className="text-[10px] font-semibold text-emerald-400 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      In Consult
                    </span>
                  </div>

                  {/* Token 4 - Next */}
                  <div className="flex items-center justify-between p-2 rounded-lg bg-neutral-900/60 border border-neutral-800">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-medium text-neutral-300">#04</span>
                      <span className="text-neutral-300 text-[11px]">Your Appointment (Next)</span>
                    </div>
                    <span className="text-[10px] font-medium text-neutral-300 px-1.5 py-0.5 rounded bg-neutral-800 font-mono">
                      Ready
                    </span>
                  </div>
                </div>

                {/* Bottom Console Status Bar */}
                <div className="mt-3.5 pt-2.5 border-t border-neutral-850 flex items-center justify-between text-[10px] text-neutral-400">
                  <div className="flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-neutral-400" />
                    <span>Rx Vault Encrypted</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-neutral-400" />
                    <span>PDF Generation Instant</span>
                  </div>
                </div>
              </div>

              {/* Bottom Subtle Gradient Fade as in ForgeUI herosection06 */}
              <div className="absolute right-0 bottom-0 left-0 h-16 bg-gradient-to-t from-black/80 to-transparent pointer-events-none rounded-b-2xl" />
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
