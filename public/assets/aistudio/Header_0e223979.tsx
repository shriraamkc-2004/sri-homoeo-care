import React, { useState, useEffect } from 'react'
import {
  Sun,
  Moon,
  Languages,
  Menu,
  X,
  Download,
  User,
  LogOut,
} from 'lucide-react'
import { useLanguage } from '../context/LanguageContext'
import { useTheme } from '../context/ThemeContext'
import { WickedEagleButton } from './ui/wicked-eagle-button'
import { clinicStore, type PatientUser } from '../lib/store'

interface HeaderProps {
  onOpenBooking?: () => void
  onOpenSignIn: () => void
  onOpenSignUp: () => void
  onOpenInstallation: () => void
}

export const Header: React.FC<HeaderProps> = ({
  onOpenSignIn,
  onOpenSignUp,
  onOpenInstallation,
}) => {
  const { t, language, toggleLanguage } = useLanguage()
  const { theme, toggleTheme } = useTheme()
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [activeSection, setActiveSection] = useState<string>('about')
  const [currentUser, setCurrentUser] = useState<PatientUser | null>(() => clinicStore.getUser())

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 15)

      // Active section scroll spy
      const sections = ['about', 'features', 'how-it-works']
      const scrollPos = window.scrollY + 120
      for (const section of sections) {
        const el = document.getElementById(section)
        if (el) {
          const top = el.offsetTop
          const height = el.offsetHeight
          if (scrollPos >= top && scrollPos < top + height) {
            setActiveSection(section)
            break
          }
        }
      }
    }
    const checkUser = () => {
      setCurrentUser(clinicStore.getUser())
    }
    window.addEventListener('scroll', handleScroll, { passive: true })
    window.addEventListener('storage', checkUser)
    return () => {
      window.removeEventListener('scroll', handleScroll)
      window.removeEventListener('storage', checkUser)
    }
  }, [])

  const handleSignOut = () => {
    clinicStore.setUser(null)
    setCurrentUser(null)
  }

  return (
    <header
      className={`sticky top-0 z-50 w-full transition-all duration-200 ${scrolled
        ? 'bg-black/90 backdrop-blur-md border-b border-zinc-800/80 py-2.5'
        : 'bg-black/80 backdrop-blur-sm border-b border-zinc-900 py-3.5'
        }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-4">
          {/* Logo & Slogan - Clean ForgeUI Monochrome */}
          <a
            href="#"
            className="flex items-center gap-3 group focus:outline-none focus-visible:ring-1 focus-visible:ring-zinc-400 rounded-lg p-1"
          >
            <img
              src="/logo.jpg"
              alt="Sri Homoeo Care"
              className="w-9 h-9 sm:w-10 sm:h-10 object-contain rounded-lg bg-white p-0.5 shadow transition-transform group-hover:scale-105 shrink-0"
            />
            <div className="flex flex-col text-left">
              <span className="text-base font-semibold tracking-tight text-white flex items-center gap-2 leading-none">
                Sri Homoeo Care
              </span>
              <span className="text-[11px] font-normal text-zinc-400 tracking-wide mt-1 leading-none flex items-center gap-1.5">
                <span>{t.nav.tagline}</span>
                <span className="inline-block w-1 h-1 rounded-full bg-zinc-600" />
                <span className="text-[10px] text-zinc-500 hidden sm:inline">Online Only</span>
              </span>
            </div>
          </a>

          {/* Desktop Navigation Links with Active Indicator */}
          <nav className="hidden lg:flex items-center gap-1.5 relative">
            <a
              href="#about"
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all ${activeSection === 'about'
                ? 'text-white bg-zinc-900 border border-zinc-800 shadow-sm'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-900/60'
                }`}
            >
              {t.nav.about}
            </a>

            <a
              href="#features"
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all ${activeSection === 'features'
                ? 'text-white bg-zinc-900 border border-zinc-800 shadow-sm'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-900/60'
                }`}
            >
              {t.nav.features}
            </a>

            <a
              href="#how-it-works"
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all ${activeSection === 'how-it-works'
                ? 'text-white bg-zinc-900 border border-zinc-800 shadow-sm'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-900/60'
                }`}
            >
              {t.nav.howItWorks}
            </a>

            <button
              type="button"
              onClick={onOpenInstallation}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium text-zinc-400 hover:text-white hover:bg-zinc-900/60 transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-zinc-400" />
              <span>{t.nav.installation}</span>
              <span className="text-[10px] font-medium uppercase px-1.5 py-0.5 rounded bg-zinc-900 text-zinc-400 border border-zinc-800">
                APK
              </span>
            </button>
          </nav>

          {/* Right Action Controls: Language, Theme, Auth & Booking */}
          <div className="hidden sm:flex items-center gap-2">
            {/* Language Toggle (EN / தமிழ்) */}
            <button
              type="button"
              onClick={toggleLanguage}
              title={language === 'en' ? 'Switch to Tamil (தமிழ்)' : 'Switch to English'}
              aria-label={language === 'en' ? 'Switch to Tamil language' : 'Switch to English language'}
              className="flex items-center gap-1.5 px-3 py-2 rounded-md border border-zinc-800 bg-zinc-950 text-xs font-medium text-zinc-300 hover:text-white hover:border-zinc-700 hover:bg-zinc-900 transition-all active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 focus-visible:ring-offset-black"
            >
              <Languages className="w-3.5 h-3.5 text-zinc-400" />
              <span>{language === 'en' ? 'தமிழ்' : 'EN'}</span>
            </button>

            {/* Theme Toggle (Light / Dark) */}
            <button
              type="button"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="p-2.5 rounded-md border border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-white hover:border-zinc-700 hover:bg-zinc-900 transition-all active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 focus-visible:ring-offset-black"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-zinc-200" />
              ) : (
                <Moon className="w-4 h-4 text-zinc-200" />
              )}
            </button>

            {currentUser ? (
              <div className="flex items-center gap-2 pl-1">
                <span className="px-3 py-1.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 text-xs font-semibold flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5" />
                  <span className="max-w-[100px] truncate">{currentUser.name}</span>
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  title="Sign Out"
                  aria-label="Sign Out"
                  className="p-2 rounded-md border border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-rose-400 hover:border-rose-900/40 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <>
                {/* Sign in Button: Wicked Eagle (uiverse.io/doniaskima/wicked-eagle-30) */}
                <WickedEagleButton
                  size="sm"
                  onClick={onOpenSignIn}
                  aria-label={t.nav.signIn}
                >
                  {t.nav.signIn}
                </WickedEagleButton>

                {/* Sign up Button: Wicked Eagle (uiverse.io/doniaskima/wicked-eagle-30) */}
                <WickedEagleButton
                  size="sm"
                  onClick={onOpenSignUp}
                  aria-label={t.nav.signUp}
                >
                  {t.nav.signUp}
                </WickedEagleButton>
              </>
            )}
          </div>

          {/* Mobile Menu Button */}
          <div className="flex sm:hidden items-center gap-2">
            <button
              type="button"
              onClick={toggleLanguage}
              aria-label={language === 'en' ? 'Switch to Tamil language' : 'Switch to English language'}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center px-2.5 py-1.5 rounded-lg border border-zinc-800 bg-zinc-950 text-xs font-medium text-zinc-300 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              {language === 'en' ? 'தமிழ்' : 'EN'}
            </button>
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center p-2 rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-300 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              aria-label="Toggle navigation menu"
              aria-expanded={isMobileMenuOpen}
            >
              {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Dropdown Menu */}
      {isMobileMenuOpen && (
        <div className="sm:hidden border-b border-zinc-800 bg-black/95 px-4 pt-3 pb-5 space-y-3">
          <nav className="flex flex-col gap-1">
            <a
              href="#about"
              onClick={() => setIsMobileMenuOpen(false)}
              className="px-3 py-2 rounded-md text-sm font-medium text-zinc-300 hover:text-white hover:bg-zinc-900"
            >
              {t.nav.about}
            </a>
            <a
              href="#features"
              onClick={() => setIsMobileMenuOpen(false)}
              className="px-3 py-2 rounded-md text-sm font-medium text-zinc-300 hover:text-white hover:bg-zinc-900"
            >
              {t.nav.features}
            </a>
            <a
              href="#how-it-works"
              onClick={() => setIsMobileMenuOpen(false)}
              className="px-3 py-2 rounded-md text-sm font-medium text-zinc-300 hover:text-white hover:bg-zinc-900"
            >
              {t.nav.howItWorks}
            </a>
            <button
              type="button"
              onClick={() => {
                setIsMobileMenuOpen(false)
                onOpenInstallation()
              }}
              className="text-left px-3 py-2 rounded-md text-sm font-medium text-zinc-300 hover:text-white hover:bg-zinc-900 flex items-center justify-between"
            >
              <span>{t.nav.installation}</span>
              <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-zinc-900 text-zinc-400 border border-zinc-800">
                APK
              </span>
            </button>
          </nav>

          <div className="pt-3 border-t border-zinc-800 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-zinc-400">Theme</span>
              <button
                type="button"
                onClick={toggleTheme}
                className="p-2 rounded-md border border-zinc-800 bg-zinc-950 text-zinc-300"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <WickedEagleButton
                size="sm"
                onClick={() => {
                  setIsMobileMenuOpen(false)
                  onOpenSignIn()
                }}
                className="w-full"
              >
                {t.nav.signIn}
              </WickedEagleButton>
              <WickedEagleButton
                size="sm"
                onClick={() => {
                  setIsMobileMenuOpen(false)
                  onOpenSignUp()
                }}
                className="w-full"
              >
                {t.nav.signUp}
              </WickedEagleButton>
            </div>
          </div>
        </div>
      )}
    </header>
  )
}
