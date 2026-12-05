import React from 'react'
import { useLanguage } from '../context/LanguageContext'
import { GentlePenguinSocial } from './ui/gentle-penguin-social'

interface FooterProps {
  onOpenBooking: () => void
  onOpenInstallation: () => void
  onOpenSignIn: () => void
  onOpenSignUp: () => void
}

export const Footer: React.FC<FooterProps> = ({
  onOpenInstallation,
  onOpenSignIn,
  onOpenSignUp,
}) => {
  const { language } = useLanguage()

  return (
    <footer className="w-full bg-neutral-950/90 backdrop-blur-sm text-white border-t border-neutral-800/60 pt-16 pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Main 2-Sided Layout matching ForgeUI footer01 */}
        <div className="flex flex-col md:flex-row justify-between items-start gap-12 mb-16">
          {/* Brand & Left content */}
          <div className="max-w-sm space-y-4">
            <div className="flex items-center gap-3.5">
              <img
                src="/logo.jpg"
                alt="Sri Homoeo Care"
                className="w-12 h-12 sm:w-14 sm:h-14 object-contain rounded-xl bg-white p-1 shadow-md border border-neutral-800 shrink-0"
              />
              <div className="flex flex-col">
                <span className="text-lg font-semibold tracking-tight text-white leading-tight">
                  {language === 'ta' ? 'ஸ்ரீ ஹோமியோ கேர்' : 'Sri Homoeo Care'}
                </span>
                <span className="text-xs text-neutral-400 font-normal mt-1">
                  Cure at the Core · Online Only
                </span>
              </div>
            </div>

            <p className="text-sm text-neutral-400 leading-relaxed">
              {language === 'ta'
                ? 'முழுமையான ஆரோக்கியம். டாக்டர் ஸ்ரீஇந்துஜா சி (BHMS, MSc Psychology) வழிநடத்தும் ஆன்லைன் கிளாசிக்கல் ஹோமியோபதி மற்றும் உளவியல் சிகிச்சை.'
                : 'Personalised homoeopathic care & psychological intake led by Dr. Sriindhuja C (BHMS, MSc Psychology). Restoring vibrant health without side-effects.'}
            </p>

            <div className="text-xs text-neutral-500">
              <span>{language === 'ta' ? 'தினமும் மாலை 6:00–8:00 IST · ஆன்லைன் ஆலோசனை மட்டுமே' : 'Appointments every day · 6:00–8:00 p.m. IST · Online visits only'}</span>
            </div>

            {/* Social Media: Gentle Penguin 3D Isometric Links (WhatsApp + Instagram) */}
            <div className="flex items-center gap-4 pt-3">
              <GentlePenguinSocial type="whatsapp" />
              <GentlePenguinSocial type="instagram" />
            </div>
          </div>

          {/* Right Navigation Columns: Explore & Resources (Locked in spec) */}
          <div className="flex gap-16 sm:gap-24 md:gap-28">
            {/* Column 1: Explore (About · Features · How it works · Installation) */}
            <div>
              <h3 className="text-sm font-medium text-white mb-4">
                {language === 'ta' ? 'ஆராய்க' : 'Explore'}
              </h3>
              <ul className="space-y-3 text-sm text-neutral-400">
                <li>
                  <a href="#about" className="hover:text-white transition-colors block rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500">
                    {language === 'ta' ? 'மருத்துவர் பற்றி' : 'About'}
                  </a>
                </li>
                <li>
                  <a href="#features" className="hover:text-white transition-colors block rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500">
                    {language === 'ta' ? 'சிறப்பம்சங்கள்' : 'Features'}
                  </a>
                </li>
                <li>
                  <a href="#how-it-works" className="hover:text-white transition-colors block rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500">
                    {language === 'ta' ? 'சிகிச்சை நெறிமுறை' : 'How it works'}
                  </a>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={onOpenInstallation}
                    className="hover:text-white transition-colors block text-left cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                  >
                    {language === 'ta' ? 'செயலி நிறுவல் (APK)' : 'Installation (APK)'}
                  </button>
                </li>
              </ul>
            </div>

            {/* Column 2: Resources (FAQ · Sign in · Sign up · Contact) */}
            <div>
              <h3 className="text-sm font-medium text-white mb-4">
                {language === 'ta' ? 'வளங்கள்' : 'Resources'}
              </h3>
              <ul className="space-y-3 text-sm text-neutral-400">
                <li>
                  <a href="#faq" className="hover:text-white transition-colors block rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500">
                    {language === 'ta' ? 'அடிக்கடி கேட்கப்படும் கேள்விகள்' : 'FAQ'}
                  </a>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={onOpenSignIn}
                    className="hover:text-white transition-colors block text-left cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                  >
                    {language === 'ta' ? 'நோயாளி உள்நுழைவு' : 'Sign in'}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={onOpenSignUp}
                    className="hover:text-white transition-colors block text-left cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                  >
                    {language === 'ta' ? 'புதிய பதிவு' : 'Sign up'}
                  </button>
                </li>
                <li>
                  <a
                    href="https://wa.me/919443000000?text=Hello%20Dr.%20Sriindhuja,%20I%20would%20like%20to%20consult%20with%20you"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-white transition-colors block rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                  >
                    {language === 'ta' ? 'தொடர்பு கொள்க' : 'Contact'}
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Bottom Sub-Footer: Divider line, Copyright on Left, Legal & Hours on Right */}
        <div className="border-t border-neutral-800 pt-8 flex flex-col sm:flex-row justify-between items-center gap-4 text-xs text-neutral-500">
          <p>
            © 2026 {language === 'ta' ? 'ஸ்ரீ ஹோமியோ கேர்' : 'Sri Homoeo Care'}. {language === 'ta' ? 'அனைத்து உரிமைகளும் பாதுகாக்கப்பட்டவை.' : 'All rights reserved.'}
          </p>
          <div className="flex items-center gap-6">
            <a href="#faq" className="hover:text-neutral-400 transition-colors">
              {language === 'ta' ? 'தனியுரிமைக் கொள்கை' : 'Privacy Policy'}
            </a>
            <a href="#faq" className="hover:text-neutral-400 transition-colors">
              {language === 'ta' ? 'சேவை விதிமுறைகள்' : 'Terms of Service'}
            </a>
            <a href="#faq" className="hover:text-neutral-400 transition-colors">
              {language === 'ta' ? 'குக்கீகள்' : 'Cookies'}
            </a>
            <span className="text-neutral-700 hidden md:inline">·</span>
            <span className="text-neutral-400 hidden md:inline">
              {language === 'ta' ? 'ஆன்லைன் மட்டுமே · மாலை 6:00–8:00 IST' : 'Online only · 6:00–8:00 PM IST'}
            </span>
          </div>
        </div>
      </div>
    </footer>
  )
}
