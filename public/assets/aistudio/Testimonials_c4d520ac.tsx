import React from 'react'
import { useLanguage } from '../context/LanguageContext'

interface ReviewItem {
  id: number
  name: string
  handle: string
  initials: string
  avatar: string
  reviewEn: string
  reviewTa: string
}

export const Testimonials: React.FC = () => {
  const { language } = useLanguage()

  // Column 1 Testimonials
  const col1: ReviewItem[] = [
    {
      id: 1,
      name: language === 'ta' ? 'கார்த்திக் என்.' : 'Karthik N.',
      handle: language === 'ta' ? '@கார்த்திக்.சென்னை' : '@karthik.chennai',
      initials: 'KN',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=120&auto=format&fit=crop&q=80',
      reviewEn:
        'Suffering from debilitating migraines for 5 years. Dr. Sriindhuja’s combination of homoeopathy and psychological stress mapping cured the frequency within 3 months. No more painkillers or missed workdays.',
      reviewTa:
        '5 ஆண்டுகளாக ஒற்றைத் தலைவலியால் அவதிப்பட்டேன். டாக்டர் ஸ்ரீஇந்துஜாவின் ஹோமியோபதி மற்றும் மன அழுத்த சிகிச்சை 3 மாதங்களில் முழுமையான நிம்மதியைத் தந்தது. வலி மாத்திரைகள் எடுப்பது முற்றிலுமாக நின்றுவிட்டது.',
    },
    {
      id: 2,
      name: language === 'ta' ? 'அனன்யா & ரமேஷ்' : 'Ananya & Ramesh',
      handle: language === 'ta' ? '@அனன்யா.பெங்களூரு' : '@ananya.blr',
      initials: 'AR',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&auto=format&fit=crop&q=80',
      reviewEn:
        'Our 18-month-old baby had severe skin flare-ups. The sweet globules were so easy to feed, and the skin healed completely without steroids. Safe, gentle, and the courier arrived right on time.',
      reviewTa:
        'எங்கள் 18 மாத குழந்தைக்கு கடுமையான தோல் அரிப்பு இருந்தது. இனிப்பு உருண்டைகளை குழந்தைக்கு கொடுப்பது மிகவும் எளிதாக இருந்தது. ஸ்டீராய்டு இல்லாமல் தோல் முற்றிலும் குணமானது. கூரியரும் குறித்த நேரத்தில் வந்தது.',
    },
    {
      id: 3,
      name: language === 'ta' ? 'செல்வி எம்.' : 'Selvi M.',
      handle: language === 'ta' ? '@செல்வி.கோவை' : '@selvi.cbe',
      initials: 'SM',
      avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=120&auto=format&fit=crop&q=80',
      reviewEn:
        'Being able to express my emotional struggles in Tamil made all the difference. Dr. Sriindhuja listened with immense patience and addressed both my IBS and anxiety without any sedation.',
      reviewTa:
        'தமிழில் மனம் விட்டுப் பேச முடிந்தது எனக்கு மிகுந்த நிம்மதியைத் தந்தது. டாக்டர் ஸ்ரீஇந்துஜா மிகவும் பொறுமையுடன் என் உடல் உபாதைகளையும் மன கவலைகளையும் கேட்டு ஹோமியோபதி சிகிச்சை அளித்தார்.',
    },
  ]

  // Column 2 Testimonials
  const col2: ReviewItem[] = [
    {
      id: 4,
      name: language === 'ta' ? 'டாக்டர் ராஜேஷ் வி.' : 'Dr. Rajesh V.',
      handle: language === 'ta' ? '@டாக்டர்.ராஜேஷ்' : '@dr.rajesh.md',
      initials: 'RV',
      avatar: 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?w=120&auto=format&fit=crop&q=80',
      reviewEn:
        'Being a physician myself, I was deeply impressed by Dr. Sriindhuja’s classical repertorisation. The constitutional medicine cured my sinus attacks permanently without surgery.',
      reviewTa:
        'நானே ஒரு மருத்துவராக இருந்தும், டாக்டர் ஸ்ரீஇந்துஜாவின் தனிநபர் உடலமைப்பு பகுப்பாய்வு என்னை வியப்பில் ஆழ்த்தியது. 8 வருட சைனஸ் பிரச்சினை அறுவை சிகிச்சை இன்றி குணமானது.',
    },
    {
      id: 5,
      name: language === 'ta' ? 'பூஜா எஸ்.' : 'Pooja S.',
      handle: language === 'ta' ? '@பூஜா.ஹைதராபாத்' : '@pooja.hyd',
      initials: 'PS',
      avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=120&auto=format&fit=crop&q=80',
      reviewEn:
        'Irregular cycles and severe mood swings had drained me for 2 years. In 6 months of online consultations and regular globules, my cycles normalised naturally. Highly recommend!',
      reviewTa:
        '2 ஆண்டுகளாக ஒழுங்கற்ற மாதவிடாய் மற்றும் ஹார்மோன் பிரச்சினையால் பாதிக்கப்பட்டிருந்தேன். 6 மாத ஆன்லைன் ஆலோசனை மற்றும் தொடர் சிகிச்சையில் இயற்கை முறையில் சரியானது.',
    },
    {
      id: 6,
      name: language === 'ta' ? 'வெங்கடேஷ் கே.' : 'Venkatesh K.',
      handle: language === 'ta' ? '@வெங்கடேஷ்.திருச்சி' : '@venkat.trichy',
      initials: 'VK',
      avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=120&auto=format&fit=crop&q=80',
      reviewEn:
        'The live queue token system in the app made the entire consultation seamless. No waiting in clinic lobbies. The courier with medicines reached my house within 36 hours.',
      reviewTa:
        'செயலியில் உள்ள நேரலை டோக்கன் முறை மிகவும் பயனுள்ளதாக இருந்தது. எந்த கிளினிக்கிலும் காத்திருக்க வேண்டிய அவசியமில்லை. மருந்து பார்சலும் 36 மணி நேரத்திற்குள் வீடு வந்து சேர்ந்தது.',
    },
  ]

  // Column 3 Testimonials
  const col3: ReviewItem[] = [
    {
      id: 7,
      name: language === 'ta' ? 'மீனாட்சி சுந்தரம்' : 'Meenakshi Sundaram',
      handle: language === 'ta' ? '@மீனாட்சி.மதுரை' : '@meenakshi.madurai',
      initials: 'MS',
      avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=120&auto=format&fit=crop&q=80',
      reviewEn:
        'Severe osteoarthritis made climbing stairs impossible. Within 4 months of constitutional homoeopathy, joint inflammation and stiffness reduced by over 80% without any pain injections.',
      reviewTa:
        'மூட்டு வலியால் படிகள் ஏறுவதே கடினமாக இருந்தது. டாக்டர் ஸ்ரீஇந்துஜாவின் 4 மாத சிகிச்சையில் வலி மற்றும் வீக்கம் 80% மேல் குறைந்து இயல்பு வாழ்க்கைக்கு திரும்பினேன்.',
    },
    {
      id: 8,
      name: language === 'ta' ? 'அருண் பிரசாத்' : 'Arun Prasad',
      handle: language === 'ta' ? '@அருண்.சேலம்' : '@arun.salem',
      initials: 'AP',
      avatar: 'https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?w=120&auto=format&fit=crop&q=80',
      reviewEn:
        'Chronic allergic bronchitis every monsoon season. After Dr. Sriindhuja’s treatment last winter, I haven’t needed an inhaler or nebulizer even once this year.',
      reviewTa:
        'ஒவ்வொரு மழைக் காலத்திலும் மூச்சுத்திணறல் ஏற்படும். கடந்த குளிர்காலத்தில் டாக்டர் ஸ்ரீஇந்துஜாவிடம் சிகிச்சை பெற்ற பிறகு, இந்த ஆண்டு இன்ஹேலர் தேவையே ஏற்படவில்லை.',
    },
    {
      id: 9,
      name: language === 'ta' ? 'தீபா லட்சுமி' : 'Deepa Lakshmi',
      handle: language === 'ta' ? '@தீபா.சென்னை' : '@deepa.chennai',
      initials: 'DL',
      avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=120&auto=format&fit=crop&q=80',
      reviewEn:
        'My daughter had recurring tonsillitis every month with high fever. Dr. Sriindhuja treated the constitutional root cause, avoiding an unnecessary surgical removal.',
      reviewTa:
        'என் மகளுக்கு மாதந்தோறும் டான்சில்ஸ் வீங்கி காய்ச்சல் வரும். டாக்டர் ஸ்ரீஇந்துஜாவின் சிகிச்சையால் அறுவை சிகிச்சை செய்யாமல் முழுமையாகக் குணமடைந்தாள்.',
    },
  ]

  const renderCard = (item: ReviewItem, key: string | number) => (
    <div
      key={key}
      className="rounded-2xl border border-neutral-800 bg-[#0c0c0c] p-5 sm:p-6 transition-colors duration-300 hover:border-neutral-700 shadow-sm"
    >
      <div className="flex items-center gap-3">
        {/* Avatar */}
        <div className="w-10 h-10 rounded-xl overflow-hidden border border-neutral-800 bg-neutral-900 flex items-center justify-center font-bold text-white text-xs shrink-0">
          {item.avatar ? (
            <img
              src={item.avatar}
              alt={item.name}
              className="w-full h-full object-cover"
              loading="lazy"
            />
          ) : (
            <span className="text-neutral-300 font-mono text-xs">{item.initials}</span>
          )}
        </div>
        <div className="min-w-0">
          <h4 className="text-sm font-semibold text-white leading-tight truncate">
            {item.name}
          </h4>
          <p className="text-xs text-neutral-400 leading-tight mt-0.5 truncate">
            {item.handle}
          </p>
        </div>
      </div>
      <p className="text-sm text-neutral-300 leading-relaxed mt-3.5">
        "{language === 'ta' ? item.reviewTa : item.reviewEn}"
      </p>
    </div>
  )

  return (
    <section
      id="testimonials"
      className="relative isolate z-10 w-full overflow-hidden bg-transparent py-20 sm:py-28"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header - Exact ForgeUI testimonial01 */}
        <div className="text-center max-w-3xl mx-auto mb-12 sm:mb-16">
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-white mb-4">
            {language === 'ta' ? 'எங்கள் நோயாளிகளின் கருத்துக்கள்' : 'Words from our patients'}
          </h2>
          <p className="max-w-2xl mx-auto text-sm sm:text-base text-neutral-400 leading-relaxed">
            {language === 'ta'
              ? 'டாக்டர் ஸ்ரீஇந்துஜாவின் தனித்துவ ஹோமியோபதி சிகிச்சையில் நலம்பெற்றவர்களின் உண்மையான அனுபவங்கள்.'
              : 'Feedback from patients across Tamil Nadu and beyond who restored their health with constitutional homoeopathic care.'}
          </p>
        </div>

        {/* Marquee Vertical 3-Column Layout - Exact ForgeUI testimonial01 */}
        <div className="relative h-[560px] sm:h-[600px] overflow-hidden">
          {/* Top & Bottom Gradient Masks */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black via-black/80 to-transparent z-10" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black via-black/80 to-transparent z-10" />

          {/* Columns */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-6 h-full items-start">
            {/* Column 1: Scrolling Up */}
            <div className="flex flex-col gap-4 animate-marquee-vertical-1 cursor-grab active:cursor-grabbing">
              {[...col1, ...col1].map((item, idx) => renderCard(item, `col1-${idx}`))}
            </div>

            {/* Column 2: Scrolling Down (Reverse) */}
            <div className="hidden md:flex flex-col gap-4 animate-marquee-vertical-2 cursor-grab active:cursor-grabbing">
              {[...col2, ...col2].map((item, idx) => renderCard(item, `col2-${idx}`))}
            </div>

            {/* Column 3: Scrolling Up */}
            <div className="hidden lg:flex flex-col gap-4 animate-marquee-vertical-3 cursor-grab active:cursor-grabbing">
              {[...col3, ...col3].map((item, idx) => renderCard(item, `col3-${idx}`))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
