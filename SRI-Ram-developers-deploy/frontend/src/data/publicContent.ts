import type { Language } from '@/context/LanguageContext';

/** Text in English and Tamil (Hindi optional; falls back to English). */
export type L10n = { en: string; ta: string; hi?: string };
export const pick = (t: L10n, lang: Language): string => (lang === 'ta' ? t.ta : lang === 'hi' ? t.hi ?? t.en : t.en);

export type PlanStatus = 'ACTIVE' | 'PROPOSED';
export interface FuturePlan {
  id: string;
  image?: string;
  icon: 'building' | 'leaf' | 'sun' | 'wind' | 'zap' | 'bike' | 'car' | 'home' | 'ship' | 'fish';
  status: PlanStatus;
  title: L10n;
  summary: L10n;
}

/** Areas listed in the company profile (SRI RAM CITY, 16.10.2026). Only real estate and construction are current services. */
export const FUTURE_PLANS: FuturePlan[] = [
  { id: 'real-estate', image: '/images/plans/brochure-villa.jpg', icon: 'building', status: 'ACTIVE',
    title: { en: 'Real estate & construction', ta: 'ரியல் எஸ்டேட் & கட்டுமானம்', hi: 'रियल एस्टेट और निर्माण' },
    summary: { en: 'Residential plots, layouts and home construction from the Perundurai office: the company’s current core service.', ta: 'பெருந்துறை அலுவலகத்திலிருந்து குடியிருப்பு மனைகள், லேஅவுட்கள் மற்றும் வீடு கட்டுமானம் — நிறுவனத்தின் தற்போதைய முதன்மைச் சேவை.', hi: 'पेरुंदुरै कार्यालय से आवासीय प्लॉट, लेआउट और घर निर्माण — कंपनी की वर्तमान मुख्य सेवा।' } },
  { id: 'agriculture', image: '/images/plans/agriculture.jpg', icon: 'leaf', status: 'PROPOSED',
    title: { en: 'Agriculture', ta: 'விவசாயம்', hi: 'कृषि' },
    summary: { en: 'Managed cultivation on company land, so that the land stays productive and green.', ta: 'நிறுவன நிலத்தில் மேலாண்மை செய்யப்பட்ட சாகுபடி — நிலம் பசுமையாகவும் பயனுள்ளதாகவும் இருக்க.', hi: 'कंपनी की भूमि पर प्रबंधित खेती, ताकि भूमि उपजाऊ और हरी-भरी रहे।' } },
  { id: 'solar', image: '/images/plans/solar.jpg', icon: 'sun', status: 'PROPOSED',
    title: { en: 'Solar plant', ta: 'சூரிய மின் நிலையம்', hi: 'सौर संयंत्र' },
    summary: { en: 'Rooftop and ground-mounted solar generation for the company’s developments.', ta: 'நிறுவன மேம்பாடுகளுக்கான கூரை மற்றும் தரை சூரிய மின் உற்பத்தி.', hi: 'कंपनी की परियोजनाओं के लिए छत और ज़मीन पर सौर बिजली उत्पादन।' } },
  { id: 'wind', image: '/images/plans/wind.jpg', icon: 'wind', status: 'PROPOSED',
    title: { en: 'Wind mills', ta: 'காற்றாலைகள்', hi: 'पवन चक्कियाँ' },
    summary: { en: 'Wind energy, which suits the open terrain of western Tamil Nadu.', ta: 'மேற்குத் தமிழ்நாட்டின் திறந்த நிலப்பகுதிக்கு ஏற்ற காற்றாலை மின்சாரம்.', hi: 'पश्चिमी तमिलनाडु के खुले इलाके के अनुकूल पवन ऊर्जा।' } },
  { id: 'ev-charging', image: '/images/plans/ev-charging.jpg', icon: 'zap', status: 'PROPOSED',
    title: { en: 'EV chargers', ta: 'EV சார்ஜர்கள்', hi: 'EV चार्जर' },
    summary: { en: 'Charging points for electric vehicles at the company’s layouts.', ta: 'நிறுவன லேஅவுட்களில் மின்சார வாகனங்களுக்கான சார்ஜிங் மையங்கள்.', hi: 'कंपनी के लेआउट पर इलेक्ट्रिक वाहनों के लिए चार्जिंग पॉइंट।' } },
  { id: 'ev-bike', image: '/images/plans/ev-bike.jpg', icon: 'bike', status: 'PROPOSED',
    title: { en: 'EV bikes', ta: 'EV பைக்குகள்', hi: 'EV बाइक' },
    summary: { en: 'Electric two-wheelers for everyday travel.', ta: 'அன்றாடப் பயணத்திற்கான மின்சார இருசக்கர வாகனங்கள்.', hi: 'रोज़मर्रा की यात्रा के लिए इलेक्ट्रिक दोपहिया।' } },
  { id: 'ev-car', image: '/images/plans/ev-car.jpg', icon: 'car', status: 'PROPOSED',
    title: { en: 'EV cars', ta: 'EV கார்கள்', hi: 'EV कारें' },
    summary: { en: 'Electric cars, linked with the charging network.', ta: 'சார்ஜிங் வலையமைப்புடன் இணைந்த மின்சார கார்கள்.', hi: 'चार्जिंग नेटवर्क से जुड़ी इलेक्ट्रिक कारें।' } },
  { id: 'farmhouse', image: '/images/plans/farmhouse.jpg', icon: 'home', status: 'PROPOSED',
    title: { en: 'Farm houses', ta: 'பண்ணை வீடுகள்', hi: 'फार्म हाउस' },
    summary: { en: 'Farm house living close to managed farmland.', ta: 'மேலாண்மை செய்யப்பட்ட விவசாய நிலத்தருகே பண்ணை வீட்டு வாழ்க்கை.', hi: 'प्रबंधित कृषि भूमि के पास फार्म हाउस जीवन।' } },
  { id: 'exports', image: '/images/plans/exports.jpg', icon: 'ship', status: 'PROPOSED',
    title: { en: 'Exports', ta: 'ஏற்றுமதி', hi: 'निर्यात' },
    summary: { en: 'Export of produce and goods by sea, air and road.', ta: 'கடல், வான் மற்றும் சாலை வழியாக விளைபொருட்கள் மற்றும் பொருட்கள் ஏற்றுமதி.', hi: 'समुद्र, हवाई और सड़क मार्ग से उपज और सामान का निर्यात।' } },
  { id: 'aquaculture', icon: 'fish', status: 'PROPOSED',
    title: { en: 'Aquaculture', ta: 'மீன் வளர்ப்பு', hi: 'जलीय कृषि' },
    summary: { en: 'Fish and water-based farming alongside the agriculture plans.', ta: 'விவசாயத் திட்டங்களுடன் இணைந்த மீன் மற்றும் நீர்சார் வளர்ப்பு.', hi: 'कृषि योजनाओं के साथ मछली और जल-आधारित खेती।' } },
];

export type GalleryCategory = 'homes' | 'plans' | 'architecture';
export interface GalleryItem { src: string; category: GalleryCategory; caption: L10n }

export const GALLERY_ITEMS: GalleryItem[] = [
  { src: '/images/hero-house.jpg', category: 'architecture', caption: { en: 'Contemporary villa at dusk', ta: 'மாலை நேர நவீன வில்லா', hi: 'शाम को आधुनिक विला' } },
  { src: '/images/plans/brochure-villa.jpg', category: 'homes', caption: { en: 'Two-storey family home (company profile)', ta: 'இரண்டு மாடி குடும்ப வீடு (நிறுவன சுயவிவரம்)', hi: 'दो मंज़िला पारिवारिक घर (कंपनी प्रोफ़ाइल)' } },
  { src: '/images/hero-villa.jpg', category: 'architecture', caption: { en: 'Villa with landscaped garden', ta: 'தோட்டத்துடன் கூடிய வில்லா', hi: 'बगीचे वाला विला' } },
  { src: '/images/plans/brochure-house.jpg', category: 'homes', caption: { en: 'Independent house design (company profile)', ta: 'தனி வீட்டு வடிவமைப்பு (நிறுவன சுயவிவரம்)', hi: 'स्वतंत्र मकान डिज़ाइन (कंपनी प्रोफ़ाइल)' } },
  { src: '/images/hero-luxury-estate.jpg', category: 'architecture', caption: { en: 'Estate entrance and avenue', ta: 'எஸ்டேட் நுழைவாயில் மற்றும் சாலை', hi: 'एस्टेट प्रवेश और मार्ग' } },
  { src: '/images/plans/farmhouse.jpg', category: 'homes', caption: { en: 'Farm house', ta: 'பண்ணை வீடு', hi: 'फार्म हाउस' } },
  { src: '/images/about-masterplan-estate.jpg', category: 'architecture', caption: { en: 'Master-planned estate', ta: 'திட்டமிட்ட எஸ்டேட்', hi: 'नियोजित एस्टेट' } },
  { src: '/images/hero-estate-fresh.jpg', category: 'architecture', caption: { en: 'Green residential layout', ta: 'பசுமையான குடியிருப்பு லேஅவுட்', hi: 'हरित आवासीय लेआउट' } },
  { src: '/images/plans/agriculture.jpg', category: 'plans', caption: { en: 'Agriculture', ta: 'விவசாயம்', hi: 'कृषि' } },
  { src: '/images/plans/solar.jpg', category: 'plans', caption: { en: 'Solar plant', ta: 'சூரிய மின் நிலையம்', hi: 'सौर संयंत्र' } },
  { src: '/images/plans/wind.jpg', category: 'plans', caption: { en: 'Wind mills', ta: 'காற்றாலைகள்', hi: 'पवन चक्कियाँ' } },
  { src: '/images/plans/ev-charging.jpg', category: 'plans', caption: { en: 'EV charging', ta: 'EV சார்ஜிங்', hi: 'EV चार्जिंग' } },
  { src: '/images/plans/ev-car.jpg', category: 'plans', caption: { en: 'EV car', ta: 'EV கார்', hi: 'EV कार' } },
  { src: '/images/plans/ev-bike.jpg', category: 'plans', caption: { en: 'EV bike', ta: 'EV பைக்', hi: 'EV बाइक' } },
  { src: '/images/plans/exports.jpg', category: 'plans', caption: { en: 'Exports', ta: 'ஏற்றுமதி', hi: 'निर्यात' } },
];

export interface FaqGroup { id: string; title: L10n; items: { q: L10n; a: L10n }[] }

export const FAQ_GROUPS: FaqGroup[] = [
  { id: 'buying', title: { en: 'Buying a plot', ta: 'மனை வாங்குதல்', hi: 'प्लॉट खरीदना' }, items: [
    { q: { en: 'Which documents should I check before buying a plot?', ta: 'மனை வாங்கும் முன் எந்த ஆவணங்களைச் சரிபார்க்க வேண்டும்?' },
      a: { en: 'Ask for the parent documents, encumbrance certificate, patta/chitta and the layout approval for the plot, and have them reviewed by your own lawyer. Documents the company has published are listed on the Approvals page.', ta: 'மூலப் பத்திரங்கள், வில்லங்கச் சான்றிதழ், பட்டா/சிட்டா மற்றும் லேஅவுட் அனுமதியைக் கேட்டு, உங்கள் சொந்த வழக்கறிஞரிடம் சரிபார்க்கவும். நிறுவனம் வெளியிட்ட ஆவணங்கள் அங்கீகாரங்கள் பக்கத்தில் உள்ளன.' } },
    { q: { en: 'How do I book a site visit?', ta: 'தளப் பார்வையை எவ்வாறு பதிவு செய்வது?' },
      a: { en: 'Use “Request a site visit” on the home or Properties page, or call the office. The office confirms the date and time with you.', ta: 'முகப்பு அல்லது மனைகள் பக்கத்தில் “தளப் பார்வை கோருங்கள்” என்பதைப் பயன்படுத்தவும் அல்லது அலுவலகத்தை அழைக்கவும். தேதி மற்றும் நேரத்தை அலுவலகம் உறுதிசெய்யும்.' } },
    { q: { en: 'Is the plot availability on the website live?', ta: 'இணையதளத்தில் உள்ள மனை கிடைப்பு நேரடித் தகவலா?' },
      a: { en: 'Plot status comes from the company’s land records. Always confirm availability with the office before you make a payment.', ta: 'மனை நிலை நிறுவனத்தின் நிலப் பதிவுகளிலிருந்து வருகிறது. பணம் செலுத்தும் முன் அலுவலகத்தில் உறுதிசெய்யவும்.' } },
  ] },
  { id: 'payments', title: { en: 'Payments & receipts', ta: 'பணம் & ரசீதுகள்', hi: 'भुगतान और रसीद' }, items: [
    { q: { en: 'How do I pay?', ta: 'எவ்வாறு பணம் செலுத்துவது?' },
      a: { en: 'Pay only by bank transfer to the company’s account and keep the UTR/reference number. Enter the reference in your portal or give it to the office.', ta: 'நிறுவனத்தின் வங்கிக் கணக்கிற்கு வங்கிப் பரிமாற்றம் மூலம் மட்டுமே செலுத்தி, UTR/குறிப்பு எண்ணை வைத்துக்கொள்ளுங்கள். அதை உங்கள் போர்ட்டலில் உள்ளிடவும் அல்லது அலுவலகத்திடம் கொடுக்கவும்.' } },
    { q: { en: 'When do I get a receipt?', ta: 'ரசீது எப்போது கிடைக்கும்?' },
      a: { en: 'After the Accounts team matches your payment with the bank statement, an official receipt is issued and can be downloaded from your portal.', ta: 'கணக்குக் குழு உங்கள் பணத்தை வங்கி அறிக்கையுடன் சரிபார்த்த பின், அதிகாரப்பூர்வ ரசீது வழங்கப்பட்டு உங்கள் போர்ட்டலில் பதிவிறக்கலாம்.' } },
    { q: { en: 'Does the company promise returns or commissions?', ta: 'நிறுவனம் வருமானம் அல்லது கமிஷனை உறுதியளிக்கிறதா?' },
      a: { en: 'No. The website and portals do not offer guaranteed returns, guaranteed income or automatic payouts.', ta: 'இல்லை. இணையதளமும் போர்ட்டல்களும் உறுதியான வருமானம், உறுதியான வருவாய் அல்லது தானியங்கி பணவழங்கலை வழங்குவதில்லை.' } },
  ] },
  { id: 'accounts', title: { en: 'Portals & login', ta: 'போர்ட்டல்கள் & உள்நுழைவு', hi: 'पोर्टल और लॉगिन' }, items: [
    { q: { en: 'Which portals are there?', ta: 'எந்தெந்த போர்ட்டல்கள் உள்ளன?' },
      a: { en: 'There are four sign-in portals: Admin, Staff, Leader and Member. Each person sees only the pages their role allows.', ta: 'நான்கு உள்நுழைவு போர்ட்டல்கள் உள்ளன: நிர்வாகி, பணியாளர், லீடர் மற்றும் உறுப்பினர். ஒவ்வொருவரும் தங்கள் பங்கிற்கு அனுமதிக்கப்பட்ட பக்கங்களை மட்டுமே பார்ப்பார்கள்.' } },
    { q: { en: 'How do I get my Member ID?', ta: 'எனது உறுப்பினர் அடையாள எண் எப்படி கிடைக்கும்?' },
      a: { en: 'Your Member ID is created when the office approves your registration, and it is sent to your e-mail. You then sign in with it and the password you chose.', ta: 'அலுவலகம் உங்கள் பதிவை அங்கீகரிக்கும்போது உறுப்பினர் அடையாள எண் உருவாக்கப்பட்டு உங்கள் மின்னஞ்சலுக்கு அனுப்பப்படும். அதையும் நீங்கள் தேர்ந்த கடவுச்சொல்லையும் கொண்டு உள்நுழையலாம்.' } },
    { q: { en: 'Will anyone ask for my password or OTP?', ta: 'யாராவது எனது கடவுச்சொல் அல்லது OTP-ஐக் கேட்பார்களா?' },
      a: { en: 'Never. Company staff will not ask for your password or one-time code. Report any such request to the office.', ta: 'ஒருபோதும் இல்லை. நிறுவனப் பணியாளர்கள் உங்கள் கடவுச்சொல் அல்லது ஒருமுறைக் குறியீட்டைக் கேட்க மாட்டார்கள். அத்தகைய கோரிக்கையை அலுவலகத்திற்குத் தெரிவிக்கவும்.' } },
  ] },
  { id: 'plans', title: { en: 'Future plans', ta: 'எதிர்காலத் திட்டங்கள்', hi: 'भविष्य की योजनाएँ' }, items: [
    { q: { en: 'Are the solar, wind, EV and export plans running today?', ta: 'சூரிய, காற்று, EV மற்றும் ஏற்றுமதித் திட்டங்கள் இன்று செயல்படுகின்றனவா?' },
      a: { en: 'They are proposals listed in the company profile. Real estate and construction are the current services. Ask the office for the latest status of any plan.', ta: 'அவை நிறுவன சுயவிவரத்தில் பட்டியலிடப்பட்ட முன்மொழிவுகள். ரியல் எஸ்டேட் மற்றும் கட்டுமானமே தற்போதைய சேவைகள். எந்தத் திட்டத்தின் சமீபத்திய நிலைக்கும் அலுவலகத்தைக் கேளுங்கள்.' } },
  ] },
];

export const OFFICE = {
  phone: '+91 97916 66137',
  phoneHref: 'tel:+919791666137',
  email: 'contact@sriramcityhomedevelper.com',
  address: { en: 'Kumaran Building, Chinna Madathupalayam, Perundurai – 638 052, Erode District, Tamil Nadu', ta: 'குமரன் பில்டிங், சின்ன மடத்துப்பாளையம், பெருந்துறை – 638 052, ஈரோடு மாவட்டம், தமிழ்நாடு' } as L10n,
};
