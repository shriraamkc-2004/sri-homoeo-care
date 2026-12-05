import React, { useState, useEffect } from 'react'
import {
  Calendar,
  Check,
  Loader2,
  Folder,
  Brain,
  Video,
  ShieldCheck,
  Clock,
  ArrowRight,
  Package,
  FileText,
  Smartphone,
  Pill,
  FlaskConical,
  HeartPulse,
  Sparkles,
  Cpu,
} from 'lucide-react'
import { useLanguage } from '../context/LanguageContext'
import { SoftMayflyButton } from './ui/soft-mayfly-button'

interface HowItWorksProps {
  onOpenBooking: () => void
}

export const HowItWorks: React.FC<HowItWorksProps> = ({ onOpenBooking }) => {
  const { t, language } = useLanguage()

  // Card 1: Fast, rhythmic multi-stage intake analysis loop (~2.8s total cycle)
  const [cycleStep, setCycleStep] = useState(0) // 0: step1 in progress, 1: step1 done / step2 active, 2: step1&2 done / step3 active, 3: all 3 done
  useEffect(() => {
    const timer = setInterval(() => {
      setCycleStep((prev) => (prev + 1) % 4)
    }, 750)
    return () => clearInterval(timer)
  }, [])

  // Card 2: Expandable Log Stream matching ForgeUI feature01 & reference video
  const [isLogsExpanded, setIsLogsExpanded] = useState(true)
  const [isPaused, setIsPaused] = useState(false)
  const [cursorPos, setCursorPos] = useState({ top: 150, left: 255 })
  const [isCursorClicking, setIsCursorClicking] = useState(false)
  const [isClearPressed, setIsClearPressed] = useState(false)
  const [isPillPressed, setIsPillPressed] = useState(false)

  // Automatic animation sequence replicating the ForgeUI feature01 video loop:
  // 1. Expanded cards display (2.4s)
  // 2. Cursor glides to "Clear logs" button and clicks -> contracts cards
  // 3. Collapsed pill sits centered (1.8s)
  // 4. Cursor glides to centered pill and clicks -> expands cards back
  useEffect(() => {
    if (isPaused) return

    let isMounted = true
    const timeouts: NodeJS.Timeout[] = []

    const runCycle = () => {
      // Phase 1: Wait while expanded, then glide cursor to "Clear logs" button
      timeouts.push(
        setTimeout(() => {
          if (!isMounted || isPaused) return
          setCursorPos({ top: 150, left: 255 })
        }, 1200)
      )

      // Phase 2: Click "Clear logs"
      timeouts.push(
        setTimeout(() => {
          if (!isMounted || isPaused) return
          setIsCursorClicking(true)
          setIsClearPressed(true)
        }, 2300)
      )

      // Phase 3: Collapse logs and reset click state
      timeouts.push(
        setTimeout(() => {
          if (!isMounted || isPaused) return
          setIsCursorClicking(false)
          setIsClearPressed(false)
          setIsLogsExpanded(false)
        }, 2550)
      )

      // Phase 4: Glide cursor to centered pill (top: 74px, left: 165px)
      timeouts.push(
        setTimeout(() => {
          if (!isMounted || isPaused) return
          setCursorPos({ top: 74, left: 165 })
        }, 3400)
      )

      // Phase 5: Click centered pill
      timeouts.push(
        setTimeout(() => {
          if (!isMounted || isPaused) return
          setIsCursorClicking(true)
          setIsPillPressed(true)
        }, 4400)
      )

      // Phase 6: Expand logs back and release click
      timeouts.push(
        setTimeout(() => {
          if (!isMounted || isPaused) return
          setIsCursorClicking(false)
          setIsPillPressed(false)
          setIsLogsExpanded(true)
        }, 4650)
      )

      // Phase 7: Glide cursor away toward top-right resting position (top: 20px, left: 290px)
      timeouts.push(
        setTimeout(() => {
          if (!isMounted || isPaused) return
          setCursorPos({ top: 20, left: 290 })
        }, 5200)
      )
    }

    runCycle()
    const loopInterval = setInterval(() => {
      if (!isPaused) runCycle()
    }, 6200)

    return () => {
      isMounted = false
      clearInterval(loopInterval)
      timeouts.forEach(clearTimeout)
    }
  }, [isPaused])

  const handleManualToggle = (expand: boolean) => {
    setIsLogsExpanded(expand)
    setIsPaused(true)
    setTimeout(() => {
      setIsPaused(false)
    }, 6000)
  }

  // Event stream items
  const events = [
    {
      id: 1,
      title: language === 'ta' ? 'நேரலை டோக்கன் உறுதி' : 'Consultation Slot Confirmed',
      sub: language === 'ta' ? 'டோக்கன் #04 · மாலை 6:00–8:00 IST' : 'Token #04 · Daily 6:00–8:00 PM IST',
      time: 'Just now',
      icon: Calendar,
      primary: true,
    },
    {
      id: 2,
      title: language === 'ta' ? 'காணொளி அறை தயார்' : 'Virtual Room Ready',
      sub: language === 'ta' ? 'பாதுகாப்பான 1-on-1 இணைப்பு' : 'Private encrypted HD channel',
      time: '8s ago',
      icon: Video,
      primary: false,
    },
    {
      id: 3,
      title: language === 'ta' ? 'முன்விவரங்கள் ஆய்வு முடிந்தது' : 'Pre-Case Notes Evaluated',
      sub: language === 'ta' ? 'டாக்டர் ஸ்ரீஇந்துஜா சி மதிப்பாய்வு' : 'Dr. Sriindhuja C reviewed history',
      time: '15s ago',
      icon: ShieldCheck,
      primary: false,
    },
  ]

  return (
    <section id="how-it-works" className="relative isolate z-10 w-full bg-transparent overflow-hidden py-16 sm:py-24">
      {/* Anchor for #how */}
      <div id="how" className="absolute -top-24 left-0" />
      {/* Subtle border side textures matching ForgeUI */}
      <div className="pointer-events-none absolute inset-y-0 -left-px w-px bg-neutral-800" />
      <div className="pointer-events-none absolute inset-y-0 -right-px w-px bg-neutral-800" />

      <div className="absolute top-0 left-0 h-full w-0 overflow-hidden sm:w-6 md:w-12 pointer-events-none opacity-40">
        <div
          className="absolute inset-0 h-full text-neutral-800"
          style={{
            backgroundImage:
              'repeating-linear-gradient(-45deg, transparent, transparent 2px, currentColor 2px, currentColor 3px, transparent 3px, transparent 6px)',
          }}
        />
      </div>
      <div className="absolute top-0 right-0 h-full w-0 overflow-hidden sm:w-6 md:w-12 pointer-events-none opacity-40">
        <div
          className="absolute inset-0 h-full text-neutral-800"
          style={{
            backgroundImage:
              'repeating-linear-gradient(-45deg, transparent, transparent 2px, currentColor 2px, currentColor 3px, transparent 3px, transparent 6px)',
          }}
        />
      </div>

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="mx-auto max-w-3xl text-center mb-14 sm:mb-20">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-neutral-900 border border-neutral-800 text-neutral-300 text-xs font-medium uppercase tracking-wider mb-5">
            <span>{t.howItWorks.badge}</span>
          </div>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-medium tracking-tight text-white mb-4">
            {t.howItWorks.heading}
          </h2>
          <p className="mx-auto max-w-xl text-sm sm:text-base text-neutral-400 leading-relaxed">
            {t.howItWorks.subtitle}
          </p>
        </div>

        {/* 2x2 Grid Container with Dividing Borders - Exact ForgeUI feature01 */}
        <div className="mx-auto max-w-5xl rounded-xl border border-neutral-800 bg-neutral-950/80 divide-y divide-neutral-800 overflow-hidden shadow-2xl">
          {/* Row 1 */}
          <div className="grid w-full grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-neutral-800">
            {/* Card 1: Patient Intake & Case Synthesis (Data Sanitization Pipeline) */}
            <div className="col-span-1 p-6 sm:p-8 flex flex-col justify-between min-h-[360px] relative group bg-black/40">
              {/* Upper Visual Area */}
              <div className="relative flex h-52 w-full flex-col justify-center gap-1 overflow-hidden">
                <div className="mx-auto flex w-full max-w-[320px] items-center justify-between gap-1 px-1 sm:max-w-[380px]">
                  {/* Left: Input Intake Node - Glowing Emerald Accent matching ForgeUI feature01 */}
                  <div className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-2xl p-2.5 border-2 border-emerald-500 bg-neutral-900 shadow-[0_0_20px_rgba(16,185,129,0.35)] shrink-0">
                    <Folder className="w-6 h-6 text-emerald-400 fill-emerald-500/20" />
                  </div>

                  {/* Connecting Bar Dots - Animated Emerald Glow matching ForgeUI data-pipeline */}
                  <div className="flex gap-1.5 items-center">
                    <div className="h-4 w-1.5 bg-emerald-500 rounded-sm animate-pipeline-beam-1" />
                    <div className="h-4 w-1.5 bg-emerald-500 rounded-sm animate-pipeline-beam-2" />
                    <div className="h-4 w-1.5 bg-emerald-500 rounded-sm animate-pipeline-beam-3" />
                    <div className="h-4 w-1.5 bg-emerald-500 rounded-sm animate-pipeline-beam-4" />
                  </div>

                  {/* Center Checklist Card with ForgeUI Animated Circles */}
                  <div className="flex w-36 sm:w-44 flex-col divide-y divide-neutral-800 overflow-hidden rounded-xl shadow-xl border border-neutral-800 bg-neutral-950/95 backdrop-blur-md shrink-0">
                    {/* Header */}
                    <div className="flex items-center justify-between px-3 py-2 bg-neutral-900/90 border-b border-neutral-800 text-neutral-300">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Loader2 className="w-3.5 h-3.5 text-emerald-400 animate-spin shrink-0" />
                        <span className="text-[11px] font-medium text-neutral-200 truncate">
                          {language === 'ta' ? 'ஆய்வு நடக்கிறது' : 'Data Pipeline'}
                        </span>
                      </div>
                      <span className="text-[9px] font-mono px-1 py-0.5 rounded bg-emerald-950/80 text-emerald-400 border border-emerald-800/60 shrink-0">
                        {cycleStep >= 3 ? '3/3' : `${cycleStep + 1}/3`}
                      </span>
                    </div>

                    {/* Step 1: Symptom Intake */}
                    <div className="flex items-center justify-between px-3 py-2 text-xs font-medium text-white bg-neutral-950/70">
                      <span className="text-[11px] text-neutral-300">
                        {language === 'ta' ? 'அறிகுறிகள்' : 'Filter Symptoms'}
                      </span>
                      <div className="relative flex items-center justify-center w-5 h-5">
                        <svg width="20" height="20" className="-rotate-90">
                          <circle
                            cx="10"
                            cy="10"
                            r="4.5"
                            stroke="#10b981"
                            strokeWidth="1.8"
                            fill="transparent"
                            strokeDasharray="29"
                            strokeDashoffset={cycleStep >= 1 ? 0 : 20}
                            className="transition-all duration-500 ease-out"
                          />
                          <circle
                            cx="10"
                            cy="10"
                            r="4.5"
                            fill="#10b981"
                            className={`transition-opacity duration-300 ${cycleStep >= 1 ? 'opacity-100' : 'opacity-0'}`}
                          />
                        </svg>
                        <div
                          className={`absolute inset-0 flex items-center justify-center transition-opacity duration-300 ${cycleStep >= 1 ? 'opacity-100' : 'opacity-0'
                            }`}
                        >
                          <Check className="w-2.5 h-2.5 text-black stroke-[3.5]" />
                        </div>
                      </div>
                    </div>

                    {/* Step 2: Mind & Psychological State */}
                    <div className="flex items-center justify-between px-3 py-2 text-xs font-medium text-white bg-neutral-950/70">
                      <span className="text-[11px] text-neutral-300">
                        {language === 'ta' ? 'மனநிலை ஆய்வு' : 'Transform Mind'}
                      </span>
                      <div className="relative flex items-center justify-center w-5 h-5">
                        <svg width="20" height="20" className="-rotate-90">
                          <circle
                            cx="10"
                            cy="10"
                            r="4.5"
                            stroke="#10b981"
                            strokeWidth="1.8"
                            fill="transparent"
                            strokeDasharray="29"
                            strokeDashoffset={cycleStep >= 2 ? 0 : cycleStep === 1 ? 12 : 29}
                            className="transition-all duration-500 ease-out"
                          />
                          <circle
                            cx="10"
                            cy="10"
                            r="4.5"
                            fill="#10b981"
                            className={`transition-opacity duration-300 ${cycleStep >= 2 ? 'opacity-100' : 'opacity-0'}`}
                          />
                        </svg>
                        <div
                          className={`absolute inset-0 flex items-center justify-center transition-opacity duration-300 ${cycleStep >= 2 ? 'opacity-100' : 'opacity-0'
                            }`}
                        >
                          <Check className="w-2.5 h-2.5 text-black stroke-[3.5]" />
                        </div>
                      </div>
                    </div>

                    {/* Step 3: Miasmatic Match */}
                    <div className="flex items-center justify-between px-3 py-2 text-xs font-medium text-white bg-neutral-950/70">
                      <span className="text-[11px] text-neutral-300">
                        {language === 'ta' ? 'காரணி தீர்வு' : 'Refine Potency'}
                      </span>
                      <div className="relative flex items-center justify-center w-5 h-5">
                        <svg width="20" height="20" className="-rotate-90">
                          <circle
                            cx="10"
                            cy="10"
                            r="4.5"
                            stroke="#10b981"
                            strokeWidth="1.8"
                            fill="transparent"
                            strokeDasharray="29"
                            strokeDashoffset={cycleStep >= 3 ? 0 : cycleStep === 2 ? 14 : 29}
                            className="transition-all duration-500 ease-out"
                          />
                          <circle
                            cx="10"
                            cy="10"
                            r="4.5"
                            fill="#10b981"
                            className={`transition-opacity duration-300 ${cycleStep >= 3 ? 'opacity-100' : 'opacity-0'}`}
                          />
                        </svg>
                        <div
                          className={`absolute inset-0 flex items-center justify-center transition-opacity duration-300 ${cycleStep >= 3 ? 'opacity-100' : 'opacity-0'
                            }`}
                        >
                          <Check className="w-2.5 h-2.5 text-black stroke-[3.5]" />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Connecting Animated Dashed Line */}
                  <div className="w-6 flex items-center justify-center">
                    <svg width="24" height="2" className="overflow-visible">
                      <line
                        x1="0"
                        y1="1"
                        x2="24"
                        y2="1"
                        stroke="#10b981"
                        strokeWidth="1.5"
                        strokeDasharray="3 3"
                        className="animate-dash-flow"
                      />
                    </svg>
                  </div>

                  {/* Right: Synthesis Intelligence Node */}
                  <div
                    className={`flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-2xl p-2.5 border transition-all duration-500 bg-neutral-900 shrink-0 ${cycleStep >= 3
                      ? 'border-emerald-500 shadow-[0_0_24px_rgba(16,185,129,0.5)] scale-105'
                      : 'border-neutral-800 shadow-lg scale-100'
                      }`}
                  >
                    <Brain
                      className={`w-6 h-6 transition-colors duration-300 ${cycleStep >= 3 ? 'text-emerald-300 animate-pulse' : 'text-emerald-400'
                        }`}
                    />
                  </div>
                </div>
              </div>

              {/* Text Description */}
              <div className="pt-4 border-t border-neutral-900">
                <div className="flex items-center justify-between mb-1.5">
                  <h3 className="text-base font-semibold text-white">
                    {t.howItWorks.step1Title}
                  </h3>
                  <span className="text-[11px] font-mono text-neutral-500">01</span>
                </div>
                <p className="text-xs text-neutral-400 leading-relaxed">
                  {t.howItWorks.step1Desc}
                </p>
                <div className="mt-3 flex items-center gap-1.5 text-[11px] text-neutral-400">
                  <Clock className="w-3 h-3 text-neutral-400" />
                  <span>{t.howItWorks.step1Time}</span>
                </div>
              </div>
            </div>

            {/* Card 2: Consultation Queue & Token Stream (System Event Stream) */}
            <div
              className="col-span-1 p-6 sm:p-8 flex flex-col justify-between min-h-[360px] relative group bg-black/40"
              onMouseEnter={() => setIsPaused(true)}
              onMouseLeave={() => setIsPaused(false)}
            >
              {/* Upper Visual Area: Cascading Stacked Event Cards */}
              <div className="relative flex h-52 w-full flex-col justify-center items-center overflow-hidden">
                <div className="relative w-full max-w-[340px] h-48">
                  {/* 3 Cascading Cards with Solid Opaque Backgrounds & Dedicated Slots */}
                  {events.map((ev, idx) => {
                    const IconComp = ev.icon

                    const cardLayout = [
                      {
                        top: 6,
                        scale: 'scale-100',
                        zIndex: 15,
                        delay: 'delay-100',
                        shadow: 'shadow-xl shadow-black/80',
                      },
                      {
                        top: 50,
                        scale: 'scale-[0.97]',
                        zIndex: 10,
                        delay: 'delay-175',
                        shadow: 'shadow-lg shadow-black/60',
                      },
                      {
                        top: 94,
                        scale: 'scale-[0.94]',
                        zIndex: 5,
                        delay: 'delay-250',
                        shadow: 'shadow-md shadow-black/40',
                      },
                    ][idx]

                    return (
                      <div
                        key={ev.id}
                        style={{
                          top: `${cardLayout.top}px`,
                          zIndex: cardLayout.zIndex,
                        }}
                        className={`absolute inset-x-0 mx-auto flex items-center justify-between rounded-xl border border-neutral-800 bg-neutral-900 px-3 py-2 transition-all duration-400 ease-out origin-top ${cardLayout.shadow} ${cardLayout.scale} ${isLogsExpanded
                          ? `opacity-100 translate-y-0 ${cardLayout.delay}`
                          : 'opacity-0 -translate-y-4 pointer-events-none scale-90 duration-300'
                          }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-700 bg-neutral-800 text-neutral-200 shrink-0">
                            <IconComp className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-white leading-tight truncate">
                              {ev.title}
                            </p>
                            <p className="text-[10px] text-neutral-400 leading-tight mt-0.5 truncate">
                              {ev.sub}
                            </p>
                          </div>
                        </div>
                        <span className="text-[10px] font-mono text-neutral-400 shrink-0 ml-2">
                          {ev.time}
                        </span>
                      </div>
                    )
                  })}

                  {/* Expanded State: Bottom Control Bar */}
                  <div
                    className={`absolute inset-x-0 bottom-1 mx-auto flex h-9 w-full max-w-[340px] items-center justify-between rounded-xl border border-neutral-800 bg-neutral-900 px-3.5 z-20 shadow-sm transition-all duration-300 ease-out ${isLogsExpanded
                      ? 'opacity-100 translate-y-0 scale-100'
                      : 'opacity-0 translate-y-2 pointer-events-none scale-95'
                      }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.8)] animate-pulse" />
                      <span className="text-xs text-neutral-200 font-medium">
                        {language === 'ta' ? '3 நேரலை நிகழ்வுகள்' : '3 active events'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleManualToggle(false)}
                      className={`text-xs px-2.5 py-1 rounded-md border border-neutral-700 font-medium transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${isClearPressed
                        ? 'bg-neutral-700 text-white scale-95'
                        : 'bg-neutral-800 text-neutral-300 hover:text-white hover:bg-neutral-700'
                        }`}
                    >
                      {language === 'ta' ? 'அகற்று' : 'Clear logs'}
                    </button>
                  </div>

                  {/* Collapsed State: Centered Action Pill */}
                  <div
                    className={`absolute inset-x-0 top-[72px] mx-auto flex h-9 w-44 items-center justify-center gap-2 rounded-full border border-neutral-800 bg-neutral-900 px-4 z-20 shadow-xl transition-all duration-300 ease-out cursor-pointer hover:border-neutral-700 hover:text-white ${!isLogsExpanded
                      ? `opacity-100 scale-100 delay-200 ${isPillPressed ? 'scale-95 bg-neutral-800' : ''}`
                      : 'opacity-0 scale-90 pointer-events-none duration-150'
                      }`}
                    onClick={() => handleManualToggle(true)}
                  >
                    <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.8)] animate-pulse" />
                    <span className="text-xs text-neutral-200 font-medium">
                      {language === 'ta' ? '3 நேரலை நிகழ்வுகள்' : '3 active events'}
                    </span>
                  </div>

                  {/* Animated Mouse Cursor Floating and Clicking like ForgeUI Reference Video */}
                  <div
                    className="absolute pointer-events-none z-25 transition-all duration-700 ease-in-out"
                    style={{
                      top: `${cursorPos.top}px`,
                      left: `${cursorPos.left}px`,
                      transform: isCursorClicking ? 'scale(0.82)' : 'scale(1)',
                      opacity: isPaused ? 0 : 1,
                    }}
                  >
                    <svg
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                      className="drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]"
                    >
                      <path
                        d="M5 3L19 14.5L12.5 15.5L16 22L13 23.5L9.5 17L5 20.5V3Z"
                        fill="white"
                        stroke="#000000"
                        strokeWidth="1.4"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>
                </div>
              </div>

              {/* Text Description */}
              <div className="pt-4 border-t border-neutral-900">
                <div className="flex items-center justify-between mb-1.5">
                  <h3 className="text-base font-semibold text-white">
                    {t.howItWorks.step2Title}
                  </h3>
                  <span className="text-[11px] font-mono text-neutral-500">02</span>
                </div>
                <p className="text-xs text-neutral-400 leading-relaxed">
                  {t.howItWorks.step2Desc}
                </p>
                <div className="mt-3 flex items-center gap-1.5 text-[11px] text-neutral-400">
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-neutral-400" />
                  <span>{t.howItWorks.step2Notice}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Row 2 */}
          <div className="grid w-full grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-neutral-800">
            {/* Card 3: 1-on-1 Consultation & Structured Rx (Structured Output) */}
            <div className="col-span-1 p-6 sm:p-8 flex flex-col justify-between min-h-[360px] relative group bg-black/40">
              {/* Upper Visual Area: Structured Output with Top Inflow and Bottom Outflow Lines */}
              <div className="relative flex h-52 w-full flex-col justify-between items-center overflow-hidden">
                <div className="relative mx-auto h-48 w-full max-w-[340px] overflow-hidden">
                  {/* Top Incoming Lines to Badge */}
                  <div className="absolute top-0 left-0 h-[45%] w-full pointer-events-none">
                    <svg
                      className="h-full w-full text-neutral-800"
                      width="100%"
                      height="100%"
                      viewBox="0 0 200 100"
                      fill="none"
                    >
                      <g stroke="currentColor" strokeWidth="0.4">
                        <path d="M 92.5 71 v -70" />
                        <path d="M 96.5 71 v -70" />
                        <path d="M 100.5 71 v -70" />
                      </g>
                      <g mask="url(#shc-tp-mask-1)">
                        <circle className="exportdata tp-line-1" cx="0" cy="0" r="10" fill="url(#shc-lw-grad)" />
                      </g>
                      <g mask="url(#shc-tp-mask-2)">
                        <circle className="exportdata tp-line-2" cx="0" cy="0" r="10" fill="url(#shc-lw-grad)" />
                      </g>
                      <g mask="url(#shc-tp-mask-3)">
                        <circle className="exportdata tp-line-3" cx="0" cy="0" r="10" fill="url(#shc-lw-grad)" />
                      </g>
                      <defs>
                        <mask id="shc-tp-mask-1">
                          <path d="M 92.5 71 v -90" strokeWidth="0.6" stroke="white" />
                        </mask>
                        <mask id="shc-tp-mask-2">
                          <path d="M 96.5 71 v -90" strokeWidth="0.6" stroke="white" />
                        </mask>
                        <mask id="shc-tp-mask-3">
                          <path d="M 100.5 71 v -90" strokeWidth="0.6" stroke="white" />
                        </mask>
                      </defs>
                    </svg>
                  </div>

                  {/* Lower Branching SVG Lines to Documents */}
                  <div className="absolute bottom-8 left-0 h-[60%] w-full pointer-events-none">
                    <svg
                      className="h-full w-full text-neutral-800"
                      width="100%"
                      height="100%"
                      viewBox="0 0 200 100"
                      fill="none"
                    >
                      <g stroke="currentColor" strokeWidth="0.4">
                        <path d="M 14.5 98 v -35 q 0 -4 4 -4 h 74 q 4 0 4 -4" />
                        <path d="M 55.5 98 v -35 q 0 -4 4 -4" />
                        <path d="M 96.5 98 v -42" />
                        <path d="M 137.5 98 v -35 q 0 -4 -4 -4" />
                        <path d="M 178.5 98 v -35 q 0 -4 -4 -4 h -74 q -4 0 -4 -4 v -25" />
                      </g>
                      {/* Animated pulses moving down along 5 lines */}
                      <g mask="url(#shc-lw-mask-1)">
                        <circle className="exportdata lw-line-1" cx="0" cy="0" r="10" fill="url(#shc-lw-grad)" />
                      </g>
                      <g mask="url(#shc-lw-mask-2)">
                        <circle className="exportdata lw-line-2" cx="0" cy="0" r="10" fill="url(#shc-lw-grad)" />
                      </g>
                      <g mask="url(#shc-lw-mask-3)">
                        <circle className="exportdata lw-line-3" cx="0" cy="0" r="10" fill="url(#shc-lw-grad)" />
                      </g>
                      <g mask="url(#shc-lw-mask-4)">
                        <circle className="exportdata lw-line-4" cx="0" cy="0" r="10" fill="url(#shc-lw-grad)" />
                      </g>
                      <g mask="url(#shc-lw-mask-5)">
                        <circle className="exportdata lw-line-5" cx="0" cy="0" r="10" fill="url(#shc-lw-grad)" />
                      </g>
                      <defs>
                        <mask id="shc-lw-mask-1">
                          <path d="M 14.5 98 v -35 q 0 -4 4 -4 h 74 q 4 0 4 -4 v -50" strokeWidth="0.6" stroke="white" />
                        </mask>
                        <mask id="shc-lw-mask-2">
                          <path d="M 55.5 98 v -35 q 0 -4 4 -4 h 33 q 4 0 4 -4 v -50" strokeWidth="0.6" stroke="white" />
                        </mask>
                        <mask id="shc-lw-mask-3">
                          <path d="M 96.5 98 v -85" strokeWidth="0.6" stroke="white" />
                        </mask>
                        <mask id="shc-lw-mask-4">
                          <path d="M 137.5 98 v -35 q 0 -4 -4 -4 h -33 q -4 0 -4 -4 v -50" strokeWidth="0.6" stroke="white" />
                        </mask>
                        <mask id="shc-lw-mask-5">
                          <path d="M 178.5 98 v -35 q 0 -4 -4 -4 h -74 q -4 0 -4 -4 v -50" strokeWidth="0.6" stroke="white" />
                        </mask>
                        <radialGradient id="shc-lw-grad" fx="1">
                          <stop offset="0%" stopColor="#10b981" />
                          <stop offset="40%" stopColor="#34d399" />
                          <stop offset="100%" stopColor="transparent" />
                        </radialGradient>
                      </defs>
                    </svg>
                  </div>

                  {/* 5 Bottom Document Icons */}
                  <div className="absolute bottom-1 left-0 flex h-10 w-full items-center justify-between px-1">
                    {[
                      { label: 'Case Summary', icon: FileText },
                      { label: 'Potency Map', icon: FlaskConical },
                      { label: 'Dosage Sheet', icon: Pill },
                      { label: 'Diet Guide', icon: Sparkles },
                      { label: 'Follow-up', icon: Calendar },
                    ].map((doc, idx) => {
                      const DocIcon = doc.icon
                      return (
                        <div
                          key={idx}
                          title={doc.label}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-800 bg-neutral-900/90 text-neutral-300 shadow-sm transition-all hover:scale-110 hover:border-emerald-500/60 hover:text-white hover:shadow-[0_0_12px_rgba(16,185,129,0.35)] cursor-pointer"
                        >
                          <DocIcon className="w-4 h-4" />
                        </div>
                      )
                    })}
                  </div>

                  {/* Center Floating Pill: Structured Output in single straight line with Emerald Ring matching ForgeUI export-flow */}
                  <div className="absolute top-14 left-1/2 -translate-x-1/2 inline-flex items-center justify-center whitespace-nowrap min-w-max rounded-full px-3.5 py-1.5 border border-emerald-500/70 shadow-[0_0_18px_rgba(16,185,129,0.4)] text-xs font-semibold text-white bg-gradient-to-b from-neutral-900 to-black z-10 pointer-events-none select-none">
                    <span className="inline-flex items-center gap-2 whitespace-nowrap shrink-0">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                      <FileText className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span className="whitespace-nowrap shrink-0">{language === 'ta' ? 'டிஜிட்டல் மருந்துச் சீட்டு' : 'Structured Output'}</span>
                    </span>
                  </div>
                </div>
              </div>

              {/* Text Description */}
              <div className="pt-4 border-t border-neutral-900">
                <div className="flex items-center justify-between mb-1.5">
                  <h3 className="text-base font-semibold text-white">
                    {t.howItWorks.step3Title}
                  </h3>
                  <span className="text-[11px] font-mono text-neutral-500">03</span>
                </div>
                <p className="text-xs text-neutral-400 leading-relaxed">
                  {t.howItWorks.step3Desc}
                </p>
                <div className="mt-3 flex items-center gap-1.5 text-[11px] text-neutral-400">
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-neutral-400" />
                  <span>{t.howItWorks.step3Notice}</span>
                </div>
              </div>
            </div>

            {/* Card 4: Model Mesh Interconnect (ForgeUI @forgeui/model-mesh) */}
            <div className="col-span-1 p-6 sm:p-8 flex flex-col justify-between min-h-[360px] relative group bg-black/40">
              {/* Upper Visual Area: Exact Official ForgeUI Model Mesh */}
              <div className="relative flex h-52 w-full flex-col justify-center items-center overflow-hidden">
                <div className="relative mx-auto h-[220px] w-full max-w-[330px] min-w-[330px] overflow-hidden select-none">
                  {/* 3 Concentric Expanding Pulsing Rings from ForgeUI model-mesh */}
                  {[
                    { size: 200, offset: 100, opacity: 0.3, anim: 'animate-mm-ring-1' },
                    { size: 150, offset: 75, opacity: 0.35, anim: 'animate-mm-ring-2' },
                    { size: 100, offset: 50, opacity: 0.4, anim: 'animate-mm-ring-3' },
                  ].map(({ size, offset, opacity, anim }, idx) => (
                    <div
                      key={idx}
                      className={`rounded-full border border-neutral-700/80 bg-[#101010] shadow-[0px_0px_20px_5px_#111111] absolute inset-x-0 top-1/2 mx-auto ${anim}`}
                      style={{
                        height: `${size}px`,
                        width: `${size}px`,
                        marginTop: `-${offset}px`,
                        opacity,
                      }}
                    />
                  ))}

                  {/* Left SVG Connection Beams matching ForgeUI model-mesh */}
                  <div className="absolute top-0 left-6 h-full w-[120px] pointer-events-none">
                    <svg
                      className="h-full w-full text-neutral-800"
                      width="100%"
                      height="100%"
                      viewBox="0 0 70 90"
                      fill="none"
                    >
                      <g stroke="currentColor" strokeWidth="0.3">
                        <path d="M 30 3.4 h 13 q 4 0 8 4 l 24 28" />
                        <path d="M 5 44.8 h 60" />
                        <path d="M 30 86.2 h 13 q 4 0 8 -4 l 24 -28" />
                      </g>
                      <g mask="url(#mm-mask-1)">
                        <circle className="meshline mm-line-1" cx="0" cy="0" r="12" fill="url(#mm1-color-grad)" />
                      </g>
                      <g mask="url(#mm-mask-2)">
                        <circle className="meshline mm-line-2" cx="0" cy="0" r="12" fill="url(#mm1-color-grad)" />
                      </g>
                      <g mask="url(#mm-mask-3)">
                        <circle className="meshline mm-line-3" cx="0" cy="0" r="12" fill="url(#mm1-color-grad)" />
                      </g>
                      <defs>
                        <mask id="mm-mask-1">
                          <path d="M 30 3.4 h 13 q 4 0 8 4 l 24 28" strokeWidth="0.4" stroke="white" />
                        </mask>
                        <mask id="mm-mask-2">
                          <path d="M 5 44.8 h 60" strokeWidth="0.4" stroke="white" />
                        </mask>
                        <mask id="mm-mask-3">
                          <path d="M 30 86.2 h 13 q 4 0 8 -4 l 24 -28" strokeWidth="0.4" stroke="white" />
                        </mask>
                        <radialGradient id="mm1-color-grad" fx="1">
                          <stop offset="0%" stopColor="#10b981" />
                          <stop offset="30%" stopColor="#10b981" />
                          <stop offset="100%" stopColor="transparent" />
                        </radialGradient>
                      </defs>
                    </svg>
                  </div>

                  {/* Right SVG Connection Beams matching ForgeUI model-mesh */}
                  <div className="absolute top-0 right-6 h-full w-[120px] pointer-events-none">
                    <svg
                      className="h-full w-full text-neutral-800"
                      width="100%"
                      height="100%"
                      viewBox="0 0 70 90"
                      fill="none"
                    >
                      <g stroke="currentColor" strokeWidth="0.3">
                        <path d="M 40 3.4 h -13 q -4 0 -8 4 l -24 28" />
                        <path d="M 65 44.8 h -60" />
                        <path d="M 40 86.2 h -13 q -4 0 -8 -4 l -24 -28" />
                      </g>
                      <g mask="url(#mm-mask-4)">
                        <circle className="meshline mm-line-4" cx="0" cy="0" r="12" fill="url(#mm2-color-grad)" />
                      </g>
                      <g mask="url(#mm-mask-5)">
                        <circle className="meshline mm-line-5" cx="0" cy="0" r="12" fill="url(#mm2-color-grad)" />
                      </g>
                      <g mask="url(#mm-mask-6)">
                        <circle className="meshline mm-line-6" cx="0" cy="0" r="12" fill="url(#mm2-color-grad)" />
                      </g>
                      <defs>
                        <mask id="mm-mask-4">
                          <path d="M 40 3.4 h -13 q -4 0 -8 4 l -24 28" strokeWidth="0.4" stroke="white" />
                        </mask>
                        <mask id="mm-mask-5">
                          <path d="M 65 44.8 h -60" strokeWidth="0.4" stroke="white" />
                        </mask>
                        <mask id="mm-mask-6">
                          <path d="M 40 86.2 h -13 q -4 0 -8 -4 l -24 -28" strokeWidth="0.4" stroke="white" />
                        </mask>
                        <radialGradient id="mm2-color-grad" fx="1">
                          <stop offset="0%" stopColor="#10b981" />
                          <stop offset="30%" stopColor="#10b981" />
                          <stop offset="100%" stopColor="transparent" />
                        </radialGradient>
                      </defs>
                    </svg>
                  </div>

                  {/* 6 Outer Satellite Circular Badges with Exact ForgeUI model-mesh layout */}
                  {[
                    { class: 'top-1/2 left-2.5 sm:left-0', icon: FlaskConical, title: 'Remedy Potency Engine' },
                    { class: 'top-1/2 right-2.5 sm:right-0', icon: Smartphone, title: 'Mobile Telemetry App' },
                    { class: 'top-10 left-10', icon: Video, title: 'Video Consultation' },
                    { class: 'top-10 right-10', icon: Package, title: 'Home Doorstep Delivery' },
                    { class: 'bottom-0 left-10', icon: Pill, title: 'Sucrose Globules Prep' },
                    { class: 'bottom-0 right-10', icon: HeartPulse, title: 'Care & Wellness Sync' },
                  ].map(({ class: cls, icon: IconComponent, title }, idx) => (
                    <div
                      key={idx}
                      title={title}
                      className={`absolute -mt-5 flex h-10 w-10 items-center justify-center rounded-full border border-neutral-100 bg-gradient-to-b from-neutral-300 to-neutral-200/60 dark:border-neutral-800 dark:from-neutral-800 dark:to-neutral-950 shadow-md hover:border-emerald-500 hover:scale-110 transition-all cursor-pointer z-10 ${cls}`}
                    >
                      <IconComponent className="text-emerald-400 size-5" />
                    </div>
                  ))}

                  {/* Center Hub: Exact ForgeUI model-mesh Pulsing Hub */}
                  <div
                    title="Model Mesh Orchestrator"
                    className="absolute top-1/2 inset-x-0 mx-auto -mt-[35px] flex h-[70px] w-[70px] items-center justify-center rounded-full border border-neutral-100 bg-gradient-to-br from-neutral-300 to-neutral-50 dark:border-neutral-800 dark:from-neutral-700 dark:to-neutral-950 animate-mm-hub cursor-pointer z-10"
                  >
                    <Cpu className="text-emerald-400 size-8 animate-pulse" />
                  </div>
                </div>
              </div>

              {/* Text Description */}
              <div className="pt-4 border-t border-neutral-900">
                <div className="flex items-center justify-between mb-1.5">
                  <h3 className="text-base font-semibold text-white">
                    {t.howItWorks.step4Title}
                  </h3>
                  <span className="text-[11px] font-mono text-neutral-500">04</span>
                </div>
                <p className="text-xs text-neutral-400 leading-relaxed">
                  {t.howItWorks.step4Desc}
                </p>
                <div className="mt-3 flex items-center gap-1.5 text-[11px] text-neutral-400">
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-neutral-400" />
                  <span>{t.howItWorks.step4Notice}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Booking Action Button */}
        <div className="mt-14 text-center">
          <SoftMayflyButton
            onClick={onOpenBooking}
            icon={<ArrowRight className="w-4 h-4 text-white" />}
          >
            {t.hero.bookCta}
          </SoftMayflyButton>
        </div>
      </div>
    </section>
  )
}
