import React, { useState } from 'react'
import { Download, Smartphone } from 'lucide-react'
import { useLanguage } from '../context/LanguageContext'

interface FeaturesBentoProps {
  onOpenBooking: () => void
  onOpenInstallation: () => void
}

/* Corner Bracket Accents exactly matching ForgeUI feature03 */
const CornerBrackets = () => (
  <>
    <div className="absolute top-0 left-0 z-20 h-4 w-4 border-t border-l border-neutral-400 transition-colors duration-300 group-hover:border-neutral-900 dark:border-neutral-600 dark:group-hover:border-neutral-100" />
    <div className="absolute top-0 right-0 z-20 h-4 w-4 border-t border-r border-neutral-400 transition-colors duration-300 group-hover:border-neutral-900 dark:border-neutral-600 dark:group-hover:border-neutral-100" />
    <div className="absolute bottom-0 left-0 z-20 h-4 w-4 border-b border-l border-neutral-400 transition-colors duration-300 group-hover:border-neutral-900 dark:border-neutral-600 dark:group-hover:border-neutral-100" />
    <div className="absolute right-0 bottom-0 z-20 h-4 w-4 border-r border-b border-neutral-400 transition-colors duration-300 group-hover:border-neutral-900 dark:border-neutral-600 dark:group-hover:border-neutral-100" />
  </>
)

export const FeaturesBento: React.FC<FeaturesBentoProps> = ({
  onOpenBooking,
  onOpenInstallation,
}) => {
  const { t, language } = useLanguage()
  const [activeCodeTab, setActiveCodeTab] = useState<'intake' | 'repertory'>('intake')

  return (
    <section id="features" className="py-20 sm:py-28 relative isolate z-10 bg-transparent">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header - Exact ForgeUI style */}
        <div className="text-center max-w-3xl mx-auto mb-14">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-neutral-900 border border-neutral-800 text-neutral-300 text-xs font-medium uppercase tracking-wider mb-4">
            <span>{t.features.sectionBadge}</span>
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white mb-4">
            {t.features.heading}
          </h2>
          <p className="text-base sm:text-lg text-neutral-400">
            {t.features.subheading}
          </p>
        </div>

        {/* Exact ForgeUI feature03 5-Card Layout */}
        <div className="grid w-full max-w-7xl grid-cols-1 gap-4 md:grid-cols-6 md:gap-2 lg:gap-4 mx-auto">
          {/* ================= CARD 1: CLINICAL ARCHITECTURE · CASE TAKING ENGINE (md:col-span-2) ================= */}
          <div className="group relative col-span-1 min-h-80 md:col-span-2">
            <CornerBrackets />
            <div className="relative flex h-full w-full flex-col overflow-hidden border border-dashed border-neutral-300 bg-neutral-50 transition-colors duration-300 group-hover:border-neutral-400 dark:border-neutral-800/60 dark:bg-black/50 dark:backdrop-blur-md dark:group-hover:border-neutral-600">
              <div className="relative z-10 flex h-full flex-col">
                <div className="relative z-20 shrink-0 px-6 pt-6 pb-4">
                  <div className="mb-2 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="rounded-md border border-neutral-200 bg-white p-2 text-neutral-900 shadow-sm dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100">
                        {/* Clinical Engine SVG */}
                        <svg
                          stroke="currentColor"
                          fill="currentColor"
                          strokeWidth="0"
                          role="img"
                          viewBox="0 0 24 24"
                          height="16"
                          width="16"
                          xmlns="http://www.w3.org/2000/svg"
                        >
                          <path d="M8.78 14.147h8.914v1.657H8.78Zm0-2.94h7.355v1.657H8.78Zm0-2.943h8.914V9.92H8.78Zm13.203 9.195a.656.656 0 0 1 0-.638c.13-.238.252-.476.366-.728a.271.271 0 0 0-.249-.383h-2.166a.656.656 0 0 0-.552.297 7.59 7.59 0 0 1-.977 1.208 7.323 7.323 0 0 1-5.21 2.156 7.321 7.321 0 0 1-5.208-2.157 7.32 7.32 0 0 1-2.157-5.21c0-1.969.766-3.821 2.156-5.211a7.323 7.323 0 0 1 5.21-2.156c1.967 0 3.819.766 5.21 2.157.368.369.696.783.976 1.207.12.186.327.297.551.297H22.1a.273.273 0 0 0 .248-.383 9.894 9.894 0 0 0-.365-.728.665.665 0 0 1 0-.638l.735-1.332a.663.663 0 0 0-.11-.787l-1.836-1.836a.659.66 0 0 0-.787-.11l-1.335.738a.656.656 0 0 1-.638-.004 9.767 9.768 0 0 0-2.005-.824.657.657 0 0 1-.452-.449L15.131.48a.664.664 0 0 0-.635-.48h-2.598a.657.657 0 0 0-.634.48l-.421 1.46a.657.657 0 0 1-.452.448c-.697.203-1.37.48-2.005.828-.2.11-.438.11-.638.003L6.41 2.484a.663.663 0 0 0-.787.11L3.788 4.432a.659.66 0 0 0-.11.787l.737 1.335c.11.2.107.438-.003.638a9.767 9.768 0 0 0-.825 2.005.657.657 0 0 1-.448.452l-1.46.42a.664.664 0 0 0-.479.635v2.599c0 .293.193.556.48.635l1.459.42a.657.657 0 0 1 .448.453c.204.697.48 1.37.828 2.004.11.2.11.438.004.64l-.738 1.334a.663.663 0 0 0 .11.786l1.835 1.837a.659.66 0 0 0 .787.11l1.335-.738c.2-.11.438-.107.638.003a9.767 9.768 0 0 0 2.005.825c.217.062.39.23.452.448l.42 1.46c.083.283.342.48.635.48h2.598a.657.657 0 0 0 .635-.48l.421-1.46a.657.657 0 0 1 .452-.448 9.975 9.976 0 0 0 2.004-.828.67.67 0 0 1 .639-.004l1.335.739c.259.14.58.096.786-.11l1.836-1.837a.659.66 0 0 0 .11-.787z" />
                        </svg>
                      </div>
                      <h3 className="font-mono text-sm font-bold tracking-tight text-neutral-900 uppercase dark:text-neutral-100">
                        {language === 'ta' ? 'மருத்துவ ஆலோசனை கட்டமைப்பு' : 'Clinical Architecture'}
                      </h3>
                    </div>
                  </div>
                  <p className="max-w-[90%] text-sm leading-relaxed font-medium text-neutral-500 dark:text-neutral-400">
                    {language === 'ta'
                      ? 'நோயின் மூலக்காரணத்தை கண்டறிந்து மனநலத்துடன் கூடிய விரிவான தனிப்பயனாக்கப்பட்ட சிகிச்சை.'
                      : 'Personalised case taking synthesising classical Hahnemannian repertory analysis with psychological root cause exploration.'}
                  </p>
                </div>

                {/* Bottom Code Editor Visual with typing cursor animation */}
                <div className="relative mt-auto w-full flex-1 overflow-hidden border-t border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900/30">
                  <div className="flex h-full w-full flex-col p-4 font-mono text-[10px]">
                    <div className="mb-3 flex gap-1 border-b border-neutral-200 pb-2 dark:border-neutral-800" role="tablist">
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeCodeTab === 'intake'}
                        onClick={() => setActiveCodeTab('intake')}
                        className={`flex items-center gap-2 rounded-t-sm border px-3 py-1 transition-all outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${activeCodeTab === 'intake'
                          ? 'border-neutral-200 bg-neutral-100 text-neutral-900 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100'
                          : 'border-transparent bg-transparent text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300'
                          }`}
                      >
                        <svg
                          stroke="currentColor"
                          fill="none"
                          strokeWidth="2"
                          viewBox="0 0 24 24"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          height="10"
                          width="10"
                          xmlns="http://www.w3.org/2000/svg"
                        >
                          <polyline points="16 18 22 12 16 6" />
                          <polyline points="8 6 2 12 8 18" />
                        </svg>
                        <span>case_intake.ts</span>
                      </button>

                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeCodeTab === 'repertory'}
                        onClick={() => setActiveCodeTab('repertory')}
                        className={`flex items-center gap-2 rounded-t-sm border px-3 py-1 transition-all outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${activeCodeTab === 'repertory'
                          ? 'border-neutral-200 bg-neutral-100 text-neutral-900 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100'
                          : 'border-transparent bg-transparent text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300'
                          }`}
                      >
                        <svg
                          stroke="currentColor"
                          fill="none"
                          strokeWidth="2"
                          viewBox="0 0 24 24"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          height="10"
                          width="10"
                          xmlns="http://www.w3.org/2000/svg"
                        >
                          <polyline points="4 17 10 11 4 5" />
                          <line x1="12" y1="19" x2="20" y2="19" />
                        </svg>
                        <span>repertory.ts</span>
                      </button>
                    </div>

                    <div className="relative flex h-full gap-3">
                      <div className="flex flex-col gap-2 text-right text-neutral-300 select-none dark:text-neutral-700">
                        <span>1</span>
                        <span>2</span>
                        <span>3</span>
                        <span>4</span>
                        <span>5</span>
                      </div>
                      <div className="flex w-full flex-col gap-2 pt-1">
                        {activeCodeTab === 'intake' ? (
                          <>
                            <div className="flex gap-2">
                              <span className="font-bold text-neutral-800 dark:text-neutral-200">const</span>
                              <span className="text-neutral-400">consultation = new ClinicalIntake({'{'}</span>
                            </div>
                            <div className="text-neutral-400 dark:text-neutral-300 ml-4">
                              doctor: <span className="text-neutral-200">"Dr. Sriindhuja C · BHMS, MSc"</span>,
                            </div>
                            <div className="text-neutral-400 dark:text-neutral-300 ml-4">
                              // Mind-body root synthesis
                            </div>
                            <div className="text-neutral-400 dark:text-neutral-300 ml-4 flex items-center">
                              remedy: <span className="text-neutral-200 ml-1">"Gentle globules · Zero toxicity"</span>
                              <span className="inline-block w-1.5 h-3 bg-neutral-300 dark:bg-neutral-200 animate-pulse ml-1" />
                            </div>
                            <span className="font-bold text-neutral-800 dark:text-neutral-200">{'}'});</span>
                          </>
                        ) : (
                          <>
                            <div className="flex gap-2">
                              <span className="font-bold text-neutral-800 dark:text-neutral-200">const</span>
                              <span className="text-neutral-400">remedyMatch = analyzeRepertory({'{'}</span>
                            </div>
                            <div className="text-neutral-400 dark:text-neutral-300 ml-4">
                              mind: <span className="text-neutral-200">"Anxiety & psychosomatic stress"</span>,
                            </div>
                            <div className="text-neutral-400 dark:text-neutral-300 ml-4">
                              totality: <span className="text-neutral-200">"Hahnemannian Organon"</span>,
                            </div>
                            <div className="text-neutral-400 dark:text-neutral-300 ml-4 flex items-center">
                              potency: <span className="text-neutral-200 ml-1">"Centennial 200CH individual"</span>
                              <span className="inline-block w-1.5 h-3 bg-neutral-300 dark:bg-neutral-200 animate-pulse ml-1" />
                            </div>
                            <span className="font-bold text-neutral-800 dark:text-neutral-200">{'}'});</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ================= CARD 2: LIVE QUEUE & TRIAGE · RADAR SCAN (md:col-span-2) ================= */}
          <div className="group relative col-span-1 min-h-80 md:col-span-2">
            <CornerBrackets />
            <div className="relative flex h-full w-full flex-col overflow-hidden border border-dashed border-neutral-300 bg-neutral-50 transition-colors duration-300 group-hover:border-neutral-400 dark:border-neutral-800/60 dark:bg-black/50 dark:backdrop-blur-md dark:group-hover:border-neutral-600">
              <div className="relative z-10 flex h-full flex-col">
                <div className="relative z-20 shrink-0 px-6 pt-6 pb-4">
                  <div className="mb-2 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="rounded-md border border-neutral-200 bg-white p-2 text-neutral-900 shadow-sm dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100">
                        {/* Radar Scan Icon */}
                        <svg
                          stroke="currentColor"
                          fill="currentColor"
                          strokeWidth="0"
                          viewBox="0 0 1024 1024"
                          height="16"
                          width="16"
                          xmlns="http://www.w3.org/2000/svg"
                        >
                          <path d="M136 384h56c4.4 0 8-3.6 8-8V200h176c4.4 0 8-3.6 8-8v-56c0-4.4-3.6-8-8-8H196c-37.6 0-68 30.4-68 68v180c0 4.4 3.6 8 8 8zm512-184h176v176c0 4.4 3.6 8 8 8h56c4.4 0 8-3.6 8-8V196c0-37.6-30.4-68-68-68H648c-4.4 0-8 3.6-8 8v56c0 4.4 3.6 8 8 8zM376 824H200V648c0-4.4-3.6-8-8-8h-56c-4.4 0-8 3.6-8 8v180c0 37.6 30.4 68 68 68h180c4.4 0 8-3.6 8-8v-56c0-4.4-3.6-8-8-8zm512-184h-56c-4.4 0-8 3.6-8 8v176H648c-4.4 0-8 3.6-8 8v56c0 4.4 3.6 8 8 8h180c37.6 0 68-30.4 68-68V648c0-4.4-3.6-8-8-8zm16-164H120c-4.4 0-8 3.6-8 8v56c0 4.4 3.6 8 8 8h784c4.4 0 8-3.6 8-8v-56c0-4.4-3.6-8-8-8z" />
                        </svg>
                      </div>
                      <h3 className="font-mono text-sm font-bold tracking-tight text-neutral-900 uppercase dark:text-neutral-100">
                        {language === 'ta' ? 'நேரலை வரிசை & டோக்கன்' : 'Live Queue & Triage'}
                      </h3>
                    </div>
                  </div>
                  <p className="max-w-[90%] text-sm leading-relaxed font-medium text-neutral-500 dark:text-neutral-400">
                    {language === 'ta'
                      ? 'வீட்டிலிருந்தபடியே உங்கள் டோக்கன் எண்ணையும் உத்தேச காத்திருப்பு நேரத்தையும் துல்லியமாகக் கண்காணிக்கலாம்.'
                      : 'Real-time evening consultation slot sequence with live token tracker and estimated wait times.'}
                  </p>
                </div>

                {/* Radar Concentric Rings Visual with Sonar Animation and Sweeping Light */}
                <div className="relative mt-auto w-full flex-1 overflow-hidden border-t border-neutral-200 bg-white dark:border-neutral-800/60 dark:bg-neutral-900/30 flex items-center justify-center bg-neutral-50 dark:bg-black/40">
                  {/* Subtle crosshairs background */}
                  <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-[0.06] select-none dark:opacity-[0.04]">
                    <svg
                      className="h-full w-full text-neutral-900 dark:text-white"
                      viewBox="0 0 200 100"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path d="M 8 22 L 16 22 M 12 18 L 12 26" stroke="currentColor" strokeWidth="0.9" />
                      <path d="M 14 62 L 22 62 M 18 58 L 18 66" stroke="currentColor" strokeWidth="1" />
                      <path d="M 182 28 L 190 28 M 186 24 L 186 32" stroke="currentColor" strokeWidth="1.1" />
                      <path d="M 176 74 L 184 74 M 180 70 L 180 78" stroke="currentColor" strokeWidth="0.85" />
                    </svg>
                  </div>

                  {/* Rotating Sweeping Radar Beam */}
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="w-[240px] h-[240px] rounded-full animate-rotate-light bg-[conic-gradient(from_0deg_at_50%_50%,transparent_0%,transparent_75%,rgba(255,255,255,0.04)_90%,rgba(255,255,255,0.12)_100%)]" />
                  </div>

                  {/* Concentric Pulsing Radar Circles (Expanding with sonar animations) */}
                  <div className="relative flex h-full w-full items-center justify-center min-h-[160px]">
                    <div
                      className="rounded-full border border-[#b7b7b7] bg-[#f5f5f5] shadow-[0px_0px_15px_4px_#fff] dark:border-neutral-700/80 dark:bg-[#191919] dark:shadow-[0px_0px_20px_5px_#222222] absolute inset-x-0 top-1/2 mx-auto animate-sonar-4"
                      style={{ height: '240px', width: '240px', marginTop: '-120px' }}
                    />
                    <div
                      className="rounded-full border border-[#b7b7b7] bg-[#f5f5f5] shadow-[0px_0px_15px_4px_#fff] dark:border-neutral-700/80 dark:bg-[#191919] dark:shadow-[0px_0px_20px_5px_#222222] absolute inset-x-0 top-1/2 mx-auto animate-sonar-3"
                      style={{ height: '190px', width: '190px', marginTop: '-95px' }}
                    />
                    <div
                      className="rounded-full border border-[#b7b7b7] bg-[#f5f5f5] shadow-[0px_0px_15px_4px_#fff] dark:border-neutral-700/80 dark:bg-[#191919] dark:shadow-[0px_0px_20px_5px_#222222] absolute inset-x-0 top-1/2 mx-auto animate-sonar-2"
                      style={{ height: '140px', width: '140px', marginTop: '-70px' }}
                    />
                    <div
                      className="rounded-full border border-[#b7b7b7] bg-[#f5f5f5] shadow-[0px_0px_15px_4px_#fff] dark:border-neutral-700/80 dark:bg-[#191919] dark:shadow-[0px_0px_20px_5px_#222222] absolute inset-x-0 top-1/2 mx-auto animate-sonar-1"
                      style={{ height: '90px', width: '90px', marginTop: '-45px' }}
                    />

                    {/* Centered Shield with Lightning bolt badge */}
                    <div className="relative z-10 flex flex-col items-center justify-center p-3 rounded-xl bg-neutral-900/90 border border-neutral-700 shadow-xl backdrop-blur-md">
                      <svg
                        stroke="currentColor"
                        fill="currentColor"
                        strokeWidth="0"
                        viewBox="0 0 24 24"
                        className="w-9 h-9 text-neutral-200"
                        xmlns="http://www.w3.org/2000/svg"
                      >
                        <path d="M3.78307 2.82598L12 1L20.2169 2.82598C20.6745 2.92766 21 3.33347 21 3.80217V13.7889C21 15.795 19.9974 17.6684 18.3282 18.7812L12 23L5.6718 18.7812C4.00261 17.6684 3 15.795 3 13.7889V3.80217C3 3.33347 3.32553 2.92766 3.78307 2.82598ZM5 4.60434V13.7889C5 15.1263 5.6684 16.3752 6.7812 17.1171L12 20.5963L17.2188 17.1171C18.3316 16.3752 19 15.1263 19 13.7889V4.60434L12 3.04879L5 4.60434ZM13 10H16L11 17V12H8L13 5V10Z" />
                      </svg>
                      <div className="flex items-center gap-1.5 mt-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                        <span className="font-mono text-[9px] uppercase tracking-wider text-neutral-200 font-bold">
                          #03 SERVING
                        </span>
                      </div>
                      <span className="text-[8px] font-mono text-neutral-400 mt-0.5">
                        Est. wait ~10 mins
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ================= CARD 3: RX VAULT & COURIER DISPENSARY (md:col-span-2) ================= */}
          <div className="group relative col-span-1 min-h-80 md:col-span-2">
            <CornerBrackets />
            <div className="relative flex h-full w-full flex-col overflow-hidden border border-dashed border-neutral-300 bg-neutral-50 transition-colors duration-300 group-hover:border-neutral-400 dark:border-neutral-800/60 dark:bg-black/50 dark:backdrop-blur-md dark:group-hover:border-neutral-600">
              <div className="relative z-10 flex h-full flex-col">
                <div className="relative z-20 shrink-0 px-6 pt-6 pb-4">
                  <div className="mb-2 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="rounded-md border border-neutral-200 bg-white p-2 text-neutral-900 shadow-sm dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100">
                        {/* Server Rack Edge Icon */}
                        <svg
                          stroke="currentColor"
                          fill="none"
                          strokeWidth="2"
                          viewBox="0 0 24 24"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          height="16"
                          width="16"
                          xmlns="http://www.w3.org/2000/svg"
                        >
                          <line x1="22" y1="12" x2="2" y2="12" />
                          <path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
                          <line x1="6" y1="16" x2="6.01" y2="16" />
                          <line x1="10" y1="16" x2="10.01" y2="16" />
                        </svg>
                      </div>
                      <h3 className="font-mono text-sm font-bold tracking-tight text-neutral-900 uppercase dark:text-neutral-100">
                        {language === 'ta' ? 'மருந்து பெட்டகம் & கூரியர்' : 'Rx Vault & Courier'}
                      </h3>
                    </div>
                  </div>
                  <p className="max-w-[90%] text-sm leading-relaxed font-medium text-neutral-500 dark:text-neutral-400">
                    {language === 'ta'
                      ? 'உங்கள் மருத்துவக் குறிப்புகள் மற்றும் மருந்து சீட்டுகள் பாதுகாப்பாக சேமிக்கப்பட்டு கூரியர் மூலம் அனுப்பப்படும்.'
                      : 'Encrypted digital prescriptions and tamper-proof courier dispatch with real-time delivery tracking.'}
                  </p>
                </div>

                {/* Prescription Blades Dispensary Rack Visual with Sequential Flashing LEDs */}
                <div className="relative mt-auto w-full flex-1 overflow-hidden border-t border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900/30 flex items-center justify-center bg-neutral-50 p-5 dark:bg-neutral-900/10">
                  <div className="relative flex h-full w-full flex-col gap-2">
                    <div className="mb-1 flex items-center justify-between px-1">
                      <div className="flex gap-1.5">
                        <div className="w-1.5 h-1.5 rounded-full bg-neutral-400 dark:bg-neutral-600 animate-led-1" />
                        <div className="w-1.5 h-1.5 rounded-full bg-neutral-400 dark:bg-neutral-600 animate-led-2" />
                      </div>
                      <span className="font-mono text-[9px] text-neutral-400">DISPENSARY_VAULT_01</span>
                    </div>

                    {/* Rx Blade Slot 1 */}
                    <div className="flex w-full flex-1 items-center justify-between rounded-sm border border-neutral-200 bg-white px-3 py-2 shadow-sm transition-colors duration-300 group-hover:border-neutral-300 dark:border-neutral-800 dark:bg-neutral-900 dark:group-hover:border-neutral-700">
                      <div className="flex items-center gap-3">
                        <div className="flex gap-0.5">
                          <div className="h-1 w-1 rounded-full bg-white animate-led-1" />
                          <div className="h-1 w-1 rounded-full bg-neutral-400 dark:bg-neutral-600" />
                        </div>
                        <div className="flex flex-col gap-0.5">
                          <div className="h-0.5 w-8 bg-neutral-200 dark:bg-neutral-700" />
                          <div className="h-0.5 w-8 bg-neutral-200 dark:bg-neutral-700" />
                        </div>
                        <span className="font-mono text-[9px] text-neutral-300">
                          Rx #1042 · Arnica Mont. 200CH
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[8px] px-1.5 py-0.5 rounded bg-neutral-800 text-neutral-300 border border-neutral-700">
                          DISPATCHED
                        </span>
                        <div className="animate-pulse rounded bg-neutral-200/80 dark:bg-neutral-800/80 h-2 w-10 opacity-70" />
                        <svg
                          stroke="currentColor"
                          fill="none"
                          strokeWidth="2"
                          viewBox="0 0 24 24"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="text-neutral-500 dark:text-neutral-400"
                          height="10"
                          width="10"
                          xmlns="http://www.w3.org/2000/svg"
                        >
                          <rect x="2" y="2" width="20" height="8" rx="2" ry="2" />
                          <rect x="2" y="14" width="20" height="8" rx="2" ry="2" />
                          <line x1="6" y1="6" x2="6.01" y2="6" />
                          <line x1="6" y1="18" x2="6.01" y2="18" />
                        </svg>
                      </div>
                    </div>

                    {/* Rx Blade Slot 2 */}
                    <div className="flex w-full flex-1 items-center justify-between rounded-sm border border-neutral-200 bg-white px-3 py-2 shadow-sm transition-colors duration-300 group-hover:border-neutral-300 dark:border-neutral-800 dark:bg-neutral-900 dark:group-hover:border-neutral-700">
                      <div className="flex items-center gap-3">
                        <div className="flex gap-0.5">
                          <div className="h-1 w-1 rounded-full bg-neutral-400 dark:bg-neutral-600" />
                          <div className="h-1 w-1 rounded-full bg-white animate-led-2" />
                        </div>
                        <div className="flex flex-col gap-0.5">
                          <div className="h-0.5 w-8 bg-neutral-200 dark:bg-neutral-700" />
                          <div className="h-0.5 w-8 bg-neutral-200 dark:bg-neutral-700" />
                        </div>
                        <span className="font-mono text-[9px] text-neutral-300">
                          Rx #1043 · Kali Phos 6X
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[8px] px-1.5 py-0.5 rounded bg-neutral-800 text-neutral-300 border border-neutral-700">
                          PREPARING
                        </span>
                        <div className="animate-pulse rounded bg-neutral-200/80 dark:bg-neutral-800/80 h-2 w-10 opacity-70" />
                        <svg
                          stroke="currentColor"
                          fill="none"
                          strokeWidth="2"
                          viewBox="0 0 24 24"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="text-neutral-500 dark:text-neutral-400"
                          height="10"
                          width="10"
                          xmlns="http://www.w3.org/2000/svg"
                        >
                          <rect x="2" y="2" width="20" height="8" rx="2" ry="2" />
                          <rect x="2" y="14" width="20" height="8" rx="2" ry="2" />
                          <line x1="6" y1="6" x2="6.01" y2="6" />
                          <line x1="6" y1="18" x2="6.01" y2="18" />
                        </svg>
                      </div>
                    </div>

                    {/* Rx Blade Slot 3 */}
                    <div className="flex w-full flex-1 items-center justify-between rounded-sm border border-neutral-200 bg-white px-3 py-2 shadow-sm transition-colors duration-300 group-hover:border-neutral-300 dark:border-neutral-800 dark:bg-neutral-900 dark:group-hover:border-neutral-700">
                      <div className="flex items-center gap-3">
                        <div className="flex gap-0.5">
                          <div className="h-1 w-1 rounded-full bg-white animate-led-3" />
                          <div className="h-1 w-1 rounded-full bg-neutral-400 dark:bg-neutral-600" />
                        </div>
                        <div className="flex flex-col gap-0.5">
                          <div className="h-0.5 w-8 bg-neutral-200 dark:bg-neutral-700" />
                          <div className="h-0.5 w-8 bg-neutral-200 dark:bg-neutral-700" />
                        </div>
                        <span className="font-mono text-[9px] text-neutral-300">
                          Rx #1044 · Nux Vomica 200CH
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[8px] px-1.5 py-0.5 rounded bg-neutral-800 text-neutral-300 border border-neutral-700">
                          VERIFIED
                        </span>
                        <div className="animate-pulse rounded bg-neutral-200/80 dark:bg-neutral-800/80 h-2 w-10 opacity-70" />
                        <svg
                          stroke="currentColor"
                          fill="none"
                          strokeWidth="2"
                          viewBox="0 0 24 24"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="text-neutral-500 dark:text-neutral-400"
                          height="10"
                          width="10"
                          xmlns="http://www.w3.org/2000/svg"
                        >
                          <rect x="2" y="2" width="20" height="8" rx="2" ry="2" />
                          <rect x="2" y="14" width="20" height="8" rx="2" ry="2" />
                          <line x1="6" y1="6" x2="6.01" y2="6" />
                          <line x1="6" y1="18" x2="6.01" y2="18" />
                        </svg>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ================= CARD 4: PATIENT CARE ECOSYSTEM · EQUALIZER WAVE & UPWARD SCROLLING LOG STREAM ================= */}
          <div className="group relative col-span-1 min-h-80 md:col-span-3">
            <CornerBrackets />
            <div className="relative flex h-full w-full flex-col overflow-hidden border border-dashed border-neutral-300 bg-neutral-50 transition-colors duration-300 group-hover:border-neutral-400 dark:border-neutral-800/60 dark:bg-black/50 dark:backdrop-blur-md dark:group-hover:border-neutral-600">
              <div className="relative z-10 flex h-full flex-col">
                <div className="relative z-20 shrink-0 px-6 pt-6 pb-4">
                  <div className="mb-2 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="rounded-md border border-neutral-200 bg-white p-2 text-neutral-900 shadow-sm dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100">
                        {/* Pulse Activity Icon */}
                        <svg
                          stroke="currentColor"
                          fill="none"
                          strokeWidth="2"
                          viewBox="0 0 24 24"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          height="16"
                          width="16"
                          xmlns="http://www.w3.org/2000/svg"
                        >
                          <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
                        </svg>
                      </div>
                      <h3 className="font-mono text-sm font-bold tracking-tight text-neutral-900 uppercase dark:text-neutral-100">
                        {language === 'ta' ? 'நோயாளி செயலிகள் & தளம்' : 'Patient Care Ecosystem'}
                      </h3>
                    </div>
                  </div>
                  <p className="max-w-[90%] text-sm leading-relaxed font-medium text-neutral-500 dark:text-neutral-400">
                    {language === 'ta'
                      ? 'ஆண்ட்ராய்டு செயலி மூலம் நேரடி ஆலோசனை, டோக்கன் மற்றும் மருந்து சீட்டுகளைப் பெறலாம்.'
                      : 'Dedicated Android smartphone app for seamless queue tracking and consultation access.'}
                  </p>
                </div>

                {/* Histogram Equalizer Animated Bars & Infinite Scrolling Log Stream */}
                <div className="relative mt-auto w-full flex-1 overflow-hidden border-t border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900/30 flex flex-col bg-neutral-50 dark:bg-neutral-900/10">
                  {/* Top: 16 Vertical Equalizer / Audio Wave Telemetry Bars animating with pure CSS */}
                  <div className="relative flex h-24 w-full items-end justify-between gap-1 px-4 pt-4 pb-2 overflow-hidden">
                    <div className="pointer-events-none absolute inset-0 z-0 border-b border-neutral-200 dark:border-neutral-800" />
                    <div className="w-full rounded-t-sm bg-neutral-300 dark:bg-neutral-700 anim-bar-1" style={{ animationDelay: '0.1s' }} />
                    <div className="w-full rounded-t-sm bg-neutral-200 dark:bg-neutral-800 anim-bar-2" style={{ animationDelay: '0.4s' }} />
                    <div className="w-full rounded-t-sm bg-neutral-200 dark:bg-neutral-800 anim-bar-3" style={{ animationDelay: '0.7s' }} />
                    <div className="w-full rounded-t-sm bg-neutral-300 dark:bg-neutral-700 anim-bar-4" style={{ animationDelay: '0.2s' }} />
                    <div className="w-full rounded-t-sm bg-neutral-200 dark:bg-neutral-800 anim-bar-1" style={{ animationDelay: '0.9s' }} />
                    <div className="w-full rounded-t-sm bg-neutral-200 dark:bg-neutral-800 anim-bar-3" style={{ animationDelay: '0.3s' }} />
                    <div className="w-full rounded-t-sm bg-neutral-300 dark:bg-neutral-700 anim-bar-2" style={{ animationDelay: '1.1s' }} />
                    <div className="w-full rounded-t-sm bg-neutral-200 dark:bg-neutral-800 anim-bar-4" style={{ animationDelay: '0.5s' }} />
                    <div className="w-full rounded-t-sm bg-neutral-200 dark:bg-neutral-800 anim-bar-1" style={{ animationDelay: '1.3s' }} />
                    <div className="w-full rounded-t-sm bg-neutral-300 dark:bg-neutral-700 anim-bar-3" style={{ animationDelay: '0.6s' }} />
                    <div className="w-full rounded-t-sm bg-neutral-200 dark:bg-neutral-800 anim-bar-2" style={{ animationDelay: '0.15s' }} />
                    <div className="w-full rounded-t-sm bg-neutral-200 dark:bg-neutral-800 anim-bar-4" style={{ animationDelay: '0.85s' }} />
                    <div className="w-full rounded-t-sm bg-neutral-300 dark:bg-neutral-700 anim-bar-1" style={{ animationDelay: '0.35s' }} />
                    <div className="w-full rounded-t-sm bg-neutral-200 dark:bg-neutral-800 anim-bar-3" style={{ animationDelay: '1.05s' }} />
                    <div className="w-full rounded-t-sm bg-neutral-300 dark:bg-neutral-700 anim-bar-2" style={{ animationDelay: '0.55s' }} />
                    <div className="w-full rounded-t-sm bg-neutral-200 dark:bg-neutral-800 anim-bar-4" style={{ animationDelay: '0.25s' }} />
                  </div>

                  {/* Bottom: Smooth Infinitely Scrolling Live Clinical Log Stream */}
                  <div className="flex w-full flex-col border-t border-neutral-200 bg-white p-3.5 font-mono text-[9px] dark:border-neutral-800 dark:bg-neutral-950">
                    <div className="mb-2 flex items-center justify-between text-neutral-400">
                      <span className="flex items-center gap-1.5">
                        <svg
                          stroke="currentColor"
                          fill="none"
                          strokeWidth="2"
                          viewBox="0 0 24 24"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          height="10"
                          width="10"
                          xmlns="http://www.w3.org/2000/svg"
                        >
                          <polyline points="4 17 10 11 4 5" />
                          <line x1="12" y1="19" x2="20" y2="19" />
                        </svg>
                        LOG_STREAM
                      </span>
                      <span className="text-green-500 font-semibold flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                        LIVE
                      </span>
                    </div>

                    {/* Scrolling Log Window with Gradient Fade Out */}
                    <div className="relative h-28 overflow-hidden">
                      <div className="absolute inset-x-0 top-0 z-10 h-4 bg-gradient-to-b from-white to-transparent dark:from-neutral-950 pointer-events-none" />
                      <div className="absolute inset-x-0 bottom-0 z-10 h-3 bg-gradient-to-t from-white to-transparent dark:from-neutral-950 pointer-events-none" />

                      {/* Infinite looping stream of log entries */}
                      <div className="flex flex-col gap-1.5 animate-log-stream">
                        {/* Iteration 1 */}
                        <div className="flex items-center gap-2 text-neutral-400">
                          <span className="text-neutral-500 font-mono">18:02:14</span>
                          <span className="font-bold text-emerald-400">200</span>
                          <span>POST</span>
                          <span className="truncate opacity-75">/patient/token_03/session_init</span>
                        </div>
                        <div className="flex items-center gap-2 text-neutral-400">
                          <span className="text-neutral-500 font-mono">18:05:40</span>
                          <span className="font-bold text-emerald-400">200</span>
                          <span>GET</span>
                          <span className="truncate opacity-75">/intake/psychological_mapping</span>
                        </div>
                        <div className="flex items-center gap-2 text-neutral-400">
                          <span className="text-neutral-500 font-mono">18:14:05</span>
                          <span className="font-bold text-emerald-400">201</span>
                          <span>PUT</span>
                          <span className="truncate opacity-75">/prescription/vault/encrypt_and_sign</span>
                        </div>
                        <div className="flex items-center gap-2 text-neutral-400">
                          <span className="text-neutral-500 font-mono">18:15:22</span>
                          <span className="font-bold text-emerald-400">200</span>
                          <span>POST</span>
                          <span className="truncate opacity-75">/courier/safe_home_dispatch</span>
                        </div>
                        <div className="flex items-center gap-2 text-neutral-400">
                          <span className="text-neutral-500 font-mono">18:16:01</span>
                          <span className="font-bold text-emerald-400">200</span>
                          <span>GET</span>
                          <span className="truncate opacity-75">/companion_app/sync/token_#04</span>
                        </div>

                        {/* Iteration 2 (duplicate for seamless loop) */}
                        <div className="flex items-center gap-2 text-neutral-400">
                          <span className="text-neutral-500 font-mono">18:02:14</span>
                          <span className="font-bold text-emerald-400">200</span>
                          <span>POST</span>
                          <span className="truncate opacity-75">/patient/token_03/session_init</span>
                        </div>
                        <div className="flex items-center gap-2 text-neutral-400">
                          <span className="text-neutral-500 font-mono">18:05:40</span>
                          <span className="font-bold text-emerald-400">200</span>
                          <span>GET</span>
                          <span className="truncate opacity-75">/intake/psychological_mapping</span>
                        </div>
                        <div className="flex items-center gap-2 text-neutral-400">
                          <span className="text-neutral-500 font-mono">18:14:05</span>
                          <span className="font-bold text-emerald-400">201</span>
                          <span>PUT</span>
                          <span className="truncate opacity-75">/prescription/vault/encrypt_and_sign</span>
                        </div>
                        <div className="flex items-center gap-2 text-neutral-400">
                          <span className="text-neutral-500 font-mono">18:15:22</span>
                          <span className="font-bold text-emerald-400">200</span>
                          <span>POST</span>
                          <span className="truncate opacity-75">/courier/safe_home_dispatch</span>
                        </div>
                        <div className="flex items-center gap-2 text-neutral-400">
                          <span className="text-neutral-500 font-mono">18:16:01</span>
                          <span className="font-bold text-emerald-400">200</span>
                          <span>GET</span>
                          <span className="truncate opacity-75">/companion_app/sync/token_#04</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ================= CARD 5: CLASSICAL DISPENSARY · PURE POTENCIES VAULT (md:col-span-3) ================= */}
          <div className="group relative col-span-1 min-h-80 md:col-span-3">
            <CornerBrackets />
            <div className="relative flex h-full w-full flex-col overflow-hidden border border-dashed border-neutral-300 bg-neutral-50 transition-colors duration-300 group-hover:border-neutral-400 dark:border-neutral-800/60 dark:bg-black/50 dark:backdrop-blur-md dark:group-hover:border-neutral-600">
              <div className="relative z-10 flex h-full flex-col">
                <div className="relative z-20 shrink-0 px-6 pt-6 pb-4">
                  <div className="mb-2 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="rounded-md border border-neutral-200 bg-white p-2 text-neutral-900 shadow-sm dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100">
                        {/* Storage Drawers Icon */}
                        <svg
                          stroke="currentColor"
                          fill="currentColor"
                          strokeWidth="0"
                          viewBox="0 0 24 24"
                          height="16"
                          width="16"
                          xmlns="http://www.w3.org/2000/svg"
                        >
                          <path fill="none" d="M0 0h24v24H0z" />
                          <path d="M19 3H5c-1.1 0-2 .9-2 2v7c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2m0 6h-4c0 1.62-1.38 3-3 3s-3-1.38-3-3H5V5h14zm-4 7h6v3c0 1.1-.9 2-2 2H5c-1.1 0-2-.9-2-2v-3h6c0 1.66 1.34 3 3 3s3-1.34 3-3" />
                        </svg>
                      </div>
                      <h3 className="font-mono text-sm font-bold tracking-tight text-neutral-900 uppercase dark:text-neutral-100">
                        {language === 'ta' ? 'பாரம்பரிய மருந்தக இருப்பு' : 'Classical Dispensary'}
                      </h3>
                    </div>
                  </div>
                  <p className="max-w-[90%] text-sm leading-relaxed font-medium text-neutral-500 dark:text-neutral-400">
                    {language === 'ta'
                      ? 'ஜெர்மன் தரநிலைகளில் தூய சுக்ரோஸ் உருண்டைகளில் தயார் செய்யப்படும் பக்கவிளைவுகளற்ற இயற்கை மருந்துகள்.'
                      : 'Pure sucrose globules medicated with German-standard Hahnemannian potencies, safe for all ages.'}
                  </p>
                </div>

                {/* Storage Pool Visual with live gauges */}
                <div className="relative mt-auto w-full flex-1 overflow-hidden border-t border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900/30 flex flex-col bg-neutral-50 p-4 dark:bg-neutral-900/10">
                  <div className="mb-3 flex items-center justify-between border-b border-neutral-200 pb-2 dark:border-neutral-800">
                    <div className="flex items-center gap-2 text-neutral-500 dark:text-neutral-400">
                      <svg
                        stroke="currentColor"
                        fill="currentColor"
                        strokeWidth="0"
                        viewBox="0 0 24 24"
                        height="12"
                        width="12"
                        xmlns="http://www.w3.org/2000/svg"
                      >
                        <path fill="none" d="M0 0h24v24H0z" />
                        <path d="M2 20h20v-4H2zm2-3h2v2H4zM2 4v4h20V4zm4 3H4V5h2zm-4 7h20v-4H2zm2-3h2v2H4z" />
                      </svg>
                      <span className="font-mono text-[10px]">STORAGE_POOL_01 · MEDICINE_VAULT</span>
                    </div>
                    <div className="flex gap-1.5">
                      <div className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                      <div className="w-1.5 h-1.5 rounded-full bg-neutral-300 dark:bg-neutral-700" />
                    </div>
                  </div>

                  <div className="flex flex-col gap-3">
                    {/* Volume 1: Centennial 200CH Potency Vault */}
                    <div className="flex flex-col gap-1">
                      <div className="flex justify-between text-[10px]">
                        <span className="font-mono text-neutral-900 dark:text-neutral-200">
                          /potencies/centennial_200ch
                        </span>
                        <span className="font-mono text-neutral-400">84% In Stock</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
                        <div className="h-full bg-neutral-700 dark:bg-neutral-300 transition-all duration-1000" style={{ width: '84%' }} />
                      </div>
                      <div className="flex justify-between font-mono text-[8px] text-neutral-400">
                        <span>2,400 / 3,000 Globules</span>
                        <span>BATCH #SHC-92</span>
                      </div>
                    </div>

                    {/* Volume 2: Mother Tinctures & Extracts */}
                    <div className="flex flex-col gap-1">
                      <div className="flex justify-between text-[10px]">
                        <span className="font-mono text-neutral-900 dark:text-neutral-200">
                          /tinctures/mother_solutions
                        </span>
                        <span className="font-mono text-neutral-400">45% In Stock</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
                        <div className="h-full bg-neutral-700 dark:bg-neutral-300 transition-all duration-1000" style={{ width: '45%' }} />
                      </div>
                      <div className="flex justify-between font-mono text-[8px] text-neutral-400">
                        <span>1,200 / 3,000 Pure Extracts</span>
                        <span>BATCH #SHC-88</span>
                      </div>
                    </div>

                    {/* Provisioning New Batch Bar with Active Pulse */}
                    <div
                      className="relative flex flex-col gap-1 rounded border border-dashed border-neutral-300 bg-neutral-100 p-2 dark:border-neutral-700 dark:bg-neutral-800/50"
                      style={{ opacity: 0.85 }}
                    >
                      <div className="flex items-center gap-2 text-neutral-400">
                        <svg
                          stroke="currentColor"
                          fill="none"
                          strokeWidth="2"
                          viewBox="0 0 24 24"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          height="10"
                          width="10"
                          xmlns="http://www.w3.org/2000/svg"
                        >
                          <line x1="12" y1="5" x2="12" y2="19" />
                          <line x1="5" y1="12" x2="19" y2="12" />
                        </svg>
                        <span className="font-mono text-[9px] text-neutral-300">
                          PREPARING_NEW_BATCH... (100% Gentle · Safe for Infants & Elders)
                        </span>
                      </div>
                      <div className="h-1 w-2/3 animate-pulse rounded-full bg-neutral-300 dark:bg-neutral-700" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
