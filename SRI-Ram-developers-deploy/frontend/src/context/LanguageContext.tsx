import React, { createContext, useContext, useState, useEffect } from 'react';

export type Language = 'en' | 'ta' | 'hi';

export const SUPPORTED_LANGUAGES: { code: Language; label: string; short: string }[] = [
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'ta', label: 'தமிழ்', short: 'TA' },
  { code: 'hi', label: 'हिन्दी', short: 'HI' },
];

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
}

const translations: Record<Language, Record<string, string>> = {
  en: {
    // Brand & Navigation
    'brand.name': 'SRI RAM CITY',
    'brand.sub': 'Home Developers',
    'brand.tagline': 'Building Your World With Integrity & Institutional Excellence',
    'nav.home': 'Home',
    'nav.about': 'About Us',
    'nav.projects': 'Projects',
    'nav.properties': 'Properties',
    'nav.land_soil': 'Land & Soil',
    'nav.soil_info': 'Soil Guide',
    'nav.buying_guide': 'Land Guide',
    'nav.construction': 'Construction',
    'nav.construction_timeline': 'Civil Stages',
    'nav.materials_guide': 'Materials',
    'nav.approvals': 'Approvals',
    'nav.schemes': 'Properties',
    'nav.interiors': 'Interiors & MEP',
    'nav.contact': 'Contact Us',
    'nav.login': 'Member Login',
    'nav.book_visit': 'Book Visit',
    'nav.replay_intro': 'Replay Intro',
    'nav.future_plans': 'Future Plans',
    'nav.gallery': 'Gallery',
    'nav.faq': 'FAQ',
    'nav.privacy': 'Privacy',
    'nav.terms': 'Terms',

    // Company Credentials
    'company.reg': '',
    'company.phone': '+91 97916 66137',
    'company.website': 'sriramcityhomedevelper.com',
    'company.address': 'Kumaran Building, Chinna Madathupalayam, Perundurai - 638 052, Erode Dist.',
    'company.city': 'TN-Erode',
    'company.sectors': 'Agriculture • Solar Plant • Wind Mills • EV Chargers • EV Bike & Car • Farm House & Plots • Exports',

    // 3D Solar Intro
    'intro.badge': 'Deep Space Planetary Journey',
    'intro.title': 'From The Cosmos To Your Dream Home',
    'intro.desc': 'Witness our Solar System and journey towards our planet Earth, leading to Sri Ram City’s master-planned living spaces in Perundurai.',
    'intro.explore': 'Explore Our World',
    'intro.skip': 'Skip Solar Intro',
    'intro.replay': 'Replay Experience',

    // Section 1: Hero
    'hero.badge': 'Residential properties and construction services',
    'hero.title': 'Crafting Secure Living Spaces & High-Value Land Assets',
    'hero.desc': 'Explore residential plots in Perundurai and Erode district. Review project records and available infrastructure details, and ask the office about lender-specific financing requirements.',
    'hero.cta_plots': 'Explore Available Plots',
    'hero.cta_visit': 'Request a Site Visit',
    'hero.cta_guide': 'Read Land Buying Guide',

    // Section 2: About Company
    'sec.about_title': 'About Sri Ram City Home Developers',
    'sec.about_sub': 'Based in Perundurai, Sri Ram City develops property and infrastructure projects across its business sectors.',
    'sec.about_p1': 'Sri Ram City Home Developers is headquartered at Kumaran Building, Chinna Madathupalayam, Perundurai, Erode District, Tamil Nadu.',
    'sec.about_p2': 'The supplied company profile lists property development, construction, agriculture, solar plants, wind mills, EV chargers and vehicles, farm houses, and exports. Ask the office about current projects and services.',

    // Section 3: Vision & Mission
    'sec.vm_title': 'Our Vision & Strategic Mission',
    'sec.vm_sub': 'Committed to empowering families and investors through legally sound real estate.',
    'vision.title': 'Our Vision',
    'vision.desc': 'To be Tamil Nadu’s most trusted real estate enterprise, setting benchmark standards in legal documentation, ecological harmony, and planned urban growth.',
    'mission.title': 'Our Mission',
    'mission.desc': 'Deliver properties reviewed against available documents with clear parent titles, scientific soil assessment, transparent customer engagement, and sustainable community infrastructure.',

    // Section 4: Why Choose Us
    'sec.why_title': 'Why Choose Sri Ram City',
    'sec.why_sub': 'Uncompromising legal transparency, strategic highway corridors, and verified government approvals.',
    'why.f1_title': 'Document review',
    'why.f1_desc': 'Review available land records with qualified professionals before making a purchase decision.',
    'why.f2_title': 'Project-specific approval documents',
    'why.f2_desc': 'Ask for the approval documents and current status for the specific property or project you are considering.',
    'why.f3_title': 'Rapid Growth Corridor',
    'why.f3_desc': 'Strategically situated along the Salem-Coimbatore NH-544 corridor with direct connectivity to Perundurai SIPCOT.',
    'why.f4_title': 'Geotechnical Soil Testing',
    'why.f4_desc': 'Scientific soil investigation to determine safe foundation depth and bearing capacity before laying a single brick.',

    // Section 5: Services
    'sec.services_title': 'Our Enterprise Services',
    'sec.services_sub': 'Comprehensive land development and green infrastructure across Western Tamil Nadu.',
    'svc.s1_title': 'Residential Plotted Layouts',
    'svc.s1_desc': 'Gated residential communities with tar roads, avenue plantations, sweet water supply, and street illumination.',
    'svc.s2_title': 'Farm Houses & Agricultural Land',
    'svc.s2_desc': 'Serene agricultural retreats, drip-irrigated groves, and fertile farmland estates for sustainable living.',
    'svc.s3_title': 'Turnkey House Construction',
    'svc.s3_desc': 'Contact the office to confirm the current construction scope, materials and project schedule.',
    'svc.s4_title': 'Green Energy Infrastructure',
    'svc.s4_desc': 'Commercial solar installations and wind energy generation ventures driving Tamil Nadu’s renewable transition.',

    // Section 5.1: Turnkey Living, Custom Furniture, Smart Appliances & Wiring
    'sec.interiors_badge': 'Turnkey Living & MEP Solutions',
    'sec.interiors_title': 'Premium Interiors, Smart Appliances & Certified Electrical Wiring',
    'sec.interiors_sub': 'Transform your plot into a fully habitable luxury residence with architectural interior joinery, energy-saving smart appliances, and fire-safe concealed wiring.',
    'interiors.furniture_title': 'Custom Teak & Modular Furniture',
    'interiors.furniture_desc': 'Bespoke solid teakwood living sets, ergonomic dining suites, hydraulic storage beds, and German-hardware modular kitchens built to withstand tropical conditions.',
    'interiors.appliances_title': 'Smart Energy-Efficient Appliances',
    'interiors.appliances_desc': '5-Star Inverter AC climate systems, auto-clean kitchen chimneys, solar water heating arrays, RO purification plants, and smart IoT (Sensors) home automation hubs.',
    'interiors.wiring_title': 'Certified MEP & Concealed Electrical Wiring',
    'interiors.wiring_desc': 'IS-compliant FRLS copper conduits, separate MCB circuit boards per room, dual earth-leakage RCCB trip safety, EV fast-charge lines, and surge-protected chemical earthing.',

    // Section 6: Featured Plots
    'sec.plots_title': 'Featured Land & Plotted Properties',
    'sec.plots_sub': 'Live inventory from our master-planned townships in Perundurai and Erode.',
    'plot.reserve_btn': 'Reserve Plot',
    'plot.visit_btn': 'Book Site Visit',

    // Section 7: Soil Information
    'sec.soil_title': 'Geotechnical Soil Information Centre',
    'sec.soil_sub': 'Understand the engineering characteristics, water retention, and foundation requirements of Tamil Nadu soils.',

    // Section 8: Soil Testing Guide
    'sec.soiltest_title': 'Comprehensive Soil Testing Procedure',
    'sec.soiltest_sub': 'Why laboratory soil investigation is mandatory prior to foundation design.',
    'soiltest.step1': 'Core Borehole Sampling at Multiple Grid Points',
    'soiltest.step2': 'Standard Penetration Test (SPT) & Moisture Profiling',
    'soiltest.step3': 'Laboratory Shear Strength & Atterberg Limits Determination',
    'soiltest.step4': 'Chartered Structural Engineer Safe Bearing Capacity (SBC) Certificate',

    // Section 9: Land Buying Guide
    'sec.buying_title': 'Essential Land Buying & Document Audit Guide',
    'sec.buying_sub': 'A step-by-step checklist to verify authentic ownership and statutory approvals in Tamil Nadu.',

    // Section 10: Construction Timeline
    'sec.construction_title': 'Complete Technical Construction & Engineering Guide',
    'sec.const_title': 'Complete 15-Stage House Construction Roadmap',
    'sec.const_sub': 'From soil investigation and plan sanction to turnkey handover.',

    // Section 11: Materials Guide
    'sec.materials_title': 'Essential Building Materials Guide',
    'sec.materials_sub': 'Engineering specifications for cement, steel, aggregates, and structural elements.',

    // Section 12: Government Approvals
    'sec.approvals_title': 'Statutory Government Approvals in Tamil Nadu',
    'sec.approvals_sub': 'Understanding DTCP, CMDA, TNRERA, and Local Body building permissions.',

    // Section 13: Planning Checklist
    'sec.plan_title': 'Home Construction Planning & Estimation Checklist',
    'sec.plan_sub': 'Key pre-requisites to finalize before commencing civil excavation.',

    // Section 14: FAQ
    'sec.faq_title': 'Frequently Asked Questions',
    'sec.faq_sub': 'Clear, authoritative answers regarding land purchases, approvals, and construction.',

    // Section 15: Contact Form
    'sec.contact_title': 'Build Your Dream Home With Confidence',
    'sec.contact_sub': 'Connect with our senior property advisors in Perundurai for transparent guidance.',
    'form.name': 'Full Name',
    'form.phone': 'Mobile Number',
    'form.email': 'Official / Personal Email',
    'form.location': 'Preferred Location',
    'form.requirement': 'Requirement / Budget',
    'form.message': 'Message or Specific Plot Inquiry',
    'form.submit': 'Request a Call Back',
    'form.success': 'Thank you! Your inquiry has been registered in our Perundurai central office. Our relationship manager will connect shortly.',

    // Compliance Disclaimer
    'compliance.disclaimer': 'Property availability, specifications and approvals are subject to project records and applicable statutory documents. Soil suitability must be certified by site-specific engineering analysis.',

    // Missing keys (previously rendered as raw key names)
    'cta.request_soil_test': 'Request a Soil Test',
    'sec.schemes_title': 'Land and Property Projects',
    'sec.schemes_sub': 'Explore residential plots, managed farmland and property development projects.',
  },
  ta: {
    // Brand & Navigation
    'brand.name': 'ஸ்ரீ ராம் சிட்டி',
    'brand.sub': 'ஹோம் டெவலப்பர்ஸ்',
    'brand.tagline': 'நேர்மை மற்றும் சட்டப் பாதுகாப்புடன் உங்கள் கனவு இல்லத்தை உருவாக்குதல்',
    'nav.home': 'முகப்பு',
    'nav.about': 'எங்களைப்பற்றி',
    'nav.projects': 'திட்டங்கள்',
    'nav.properties': 'மனைகள்',
    'nav.land_soil': 'நிலம் & மண்',
    'nav.soil_info': 'மண் வகைகள்',
    'nav.buying_guide': 'நில வழிகாட்டி',
    'nav.construction': 'கட்டுமானம்',
    'nav.construction_timeline': 'கட்டுமான நிலைகள்',
    'nav.materials_guide': 'கட்டுமானப் பொருட்கள்',
    'nav.approvals': 'அங்கீகாரங்கள்',
    'nav.schemes': 'சொத்துகள்',
    'nav.interiors': 'உட்புறம் & MEP',
    'nav.contact': 'தொடர்புக்கு',
    'nav.login': 'உள்நுழைவு',
    'nav.book_visit': 'தளப்பார்வை',
    'nav.replay_intro': 'அறிமுகம்',
    'nav.future_plans': 'எதிர்காலத் திட்டங்கள்',
    'nav.gallery': 'படங்கள்',
    'nav.faq': 'கேள்விகள்',
    'nav.privacy': 'தனியுரிமை',
    'nav.terms': 'விதிமுறைகள்',

    // Company Credentials
    'company.reg': '',
    'company.phone': '+91 97916 66137',
    'company.website': 'sriramcityhomedevelper.com',
    'company.address': 'குமரன் பில்டிங், சின்ன மடத்துப்பாளையம், பெருந்துறை - 638 052, ஈரோடு மாவட்டம்.',
    'company.city': 'TN-ஈரோடு',
    'company.sectors': 'குடியிருப்பு மனைகள் • பண்ணை வீடுகள் • சோலார் மின் உற்பத்தி • காற்றாலைகள் • விவசாயப் பண்ணைகள் • கட்டிடக் கட்டுமானம்',

    // 3D Solar Intro
    'intro.badge': 'பிரபஞ்சப் பேரண்டப் பயணம்',
    'intro.title': 'விண்வெளியில் இருந்து உங்கள் கனவு இல்லம் வரை',
    'intro.desc': 'சூரியக் குடும்பத்தின் கோள்களைக் கடந்து, பூமிப்பந்தின் பெருந்துறை மாநகரில் அமைந்துள்ள ஸ்ரீ ராம் சிட்டியின் எழில்மிகு குடியிருப்பை நோக்கி ஒரு அரிய பயணம்.',
    'intro.explore': 'எங்கள் உலகத்தை அறியுங்கள்',
    'intro.skip': 'அறிமுகத்தைத் தவிர்க்க',
    'intro.replay': 'மீண்டும் பார்க்க',

    // Section 1: Hero
    'hero.badge': 'குடியிருப்பு வீட்டுமனைகள் மற்றும் கட்டுமான சேவைகள்',
    'hero.title': 'பாதுகாப்பான நில முதலீடு & எழில்மிகு வாழ்விடங்கள்',
    'hero.desc': 'பெருந்துறை மற்றும் ஈரோடு மாவட்டங்களில் உள்ள வீட்டுமனைகள் மற்றும் திட்டப் பதிவுகளைப் பாருங்கள். வங்கி நிதி வசதிகள் கடன் வழங்குநரின் விதிமுறைகளுக்கு உட்பட்டவை.',
    'hero.cta_plots': 'விற்பனைக்கு உள்ள மனைகள்',
    'hero.cta_visit': 'இலவச தளப் பார்வை பதிவு',
    'hero.cta_guide': 'நிலம் வாங்குவோர் வழிகாட்டி',

    // Section 2: About Company
    'sec.about_title': 'ஸ்ரீ ராம் சிட்டி ஹோம் டெவலப்பர்ஸ் பற்றி',
    'sec.about_sub': 'பெருந்துறையைத் தலைமையிடமாகக் கொண்டு ஸ்ரீ ராம் சிட்டி சொத்து மற்றும் உள்கட்டமைப்பு திட்டங்களை மேம்படுத்துகிறது.',
    'sec.about_p1': 'ஸ்ரீ ராம் சிட்டி ஹோம் டெவலப்பர்ஸ் நிறுவனத்தின் தலைமையகம் தமிழ்நாடு, ஈரோடு மாவட்டம், பெருந்துறை, சின்ன மடத்துப்பாளையம், குமரன் பில்டிங்கில் அமைந்துள்ளது.',
    'sec.about_p2': 'வழங்கப்பட்ட நிறுவன சுயவிவரத்தில் சொத்து மேம்பாடு, கட்டுமானம், விவசாயம், சூரிய மின் நிலையங்கள், காற்றாலைகள், EV சார்ஜர்கள்/வாகனங்கள், பண்ணை வீடுகள் மற்றும் ஏற்றுமதி பட்டியலிடப்பட்டுள்ளன. நடப்பு திட்டங்கள் மற்றும் சேவைகளுக்கு அலுவலகத்தில் கேட்கவும்.',

    // Section 3: Vision & Mission
    'sec.vm_title': 'எங்கள் தொலைநோக்கு & செயல் நோக்கம்',
    'sec.vm_sub': 'மக்களுக்கு சட்டபூர்வமான பாதுகாப்பான நில உடைமையை வழங்குவதே எங்கள் குறிக்கோள்.',
    'vision.title': 'எங்கள் தொலைநோக்கு (Vision)',
    'vision.desc': 'தமிழ்நாட்டின் மிக நம்பகமான ரியல் எஸ்டேட் நிறுவனமாகத் திகழ்ந்து, தரமான உள்கட்டமைப்பு மற்றும் சட்டப் பாதுகாப்பில் முன்னணியில் இருப்பது.',
    'mission.title': 'எங்கள் செயல் நோக்கம் (Mission)',
    'mission.desc': 'கிடைக்கும் நில ஆவணங்களை மதிப்பாய்வு செய்தல், அறிவியல் பூர்வ மண் ஆய்வு மற்றும் வெளிப்படையான வாடிக்கையாளர் தொடர்பை வழங்குவது.',

    // Section 4: Why Choose Us
    'sec.why_title': 'ஸ்ரீ ராம் சிட்டியை ஏன் தேர்ந்தெடுக்க வேண்டும்?',
    'sec.why_sub': 'சட்டரீதியான பாதுகாப்பு, பிரதான நெடுஞ்சாலை இணைப்பு மற்றும் முறையான அரசு அனுமதிகள்.',
    'why.f1_title': 'நில ஆவண மதிப்பாய்வு',
    'why.f1_desc': 'வாங்கும் முடிவுக்கு முன் கிடைக்கும் நில ஆவணங்களைத் தகுதியான நிபுணர்களுடன் மதிப்பாய்வு செய்யுங்கள்.',
    'why.f2_title': 'திட்ட ஆவணங்கள்',
    'why.f2_desc': 'நீங்கள் பரிசீலிக்கும் குறிப்பிட்ட சொத்து அல்லது திட்டத்திற்கான அனுமதி ஆவணங்களையும் நடப்பு நிலையையும் கேட்டு சரிபார்க்கவும்.',
    'why.f3_title': 'வேகமாக வளரும் பெருந்துறை பகுதி',
    'why.f3_desc': 'சேலம் - கோவை NH-544 தேசிய நெடுஞ்சாலை மற்றும் சிப்காட் (SIPCOT) தொழிற்பேட்டைக்கு மிக அருகில் அமைந்துள்ளது.',
    'why.f4_title': 'மண் தாங்கும் திறன் பரிசோதனை',
    'why.f4_desc': 'நிலத்தின் தாங்கும் திறனை ஆய்வகத்தில் பரிசோதித்து, உறுதியான அஸ்திவாரம் அமைப்பதற்கான வழிகாட்டுதல் வழங்கப்படுகிறது.',

    // Section 5: Services
    'sec.services_title': 'எங்களின் முதன்மை சேவைகள்',
    'sec.services_sub': 'நில மேம்பாடு முதல் பசுமை ஆற்றல் உள்கட்டமைப்பு வரை விரிவான சேவைகள்.',
    'svc.s1_title': 'குடியிருப்பு வீட்டுமனைகள்',
    'svc.s1_desc': 'தார்ச் சாலைகள், தெருவிளக்குகள், குடிநீர் மற்றும் சுற்றுச்சுவர் வசதியுடன் கூடிய பாதுகாப்பான மனைகள்.',
    'svc.s2_title': 'பண்ணை வீடுகள் & விவசாய நிலங்கள்',
    'svc.s2_desc': 'சொட்டு நீர்ப்பாசனம், மரக்கன்றுகள் மற்றும் அமைதியான சூழலில் அமைந்த விவசாயப் பண்ணை நிலங்கள்.',
    'svc.s3_title': 'முழுமையான வீட்டுக் கட்டுமானம்',
    'svc.s3_desc': 'நடப்பு கட்டுமானப் பணி வரம்பு, பொருட்கள் மற்றும் திட்ட அட்டவணையை அலுவலகத்தில் உறுதிசெய்யவும்.',
    'svc.s4_title': 'சூரிய ஒளி & காற்றாலை மின் உற்பத்தி',
    'svc.s4_desc': 'வணிக ரீதியான சோலார் மின் உற்பத்தி மற்றும் காற்றாலைகள் அமைக்கும் பசுமை ஆற்றல் திட்டங்கள்.',

    // Section 5.1: Turnkey Living, Custom Furniture, Smart Appliances & Wiring
    'sec.interiors_badge': 'முழுமையான வீட்டு அலங்காரம் & மின் உள்கட்டமைப்பு',
    'sec.interiors_title': 'மரத் தளவாடங்கள், ஸ்மார்ட் மின்சாதனங்கள் & பாதுகாப்பான மின் வயரிங்',
    'sec.interiors_sub': 'உங்கள் மனையில் அதிநவீன தேக்கு மர உட்புற வடிவமைப்பு, ஆற்றல் சேமிக்கும் ஸ்மார்ட் உபகரணங்கள் மற்றும் தீத்தடுப்பு சான்றளிக்கப்பட்ட மின் வயரிங் மூலம் உடனடியாகக் குடியேறத் தயார் செய்கிறோம்.',
    'interiors.furniture_title': 'தேக்குமரத் தளவாடங்கள் & மாடுலர் உட்புறம்',
    'interiors.furniture_desc': 'முழுமையான தேக்கு மர சோபா மற்றும் டைனிங் செட்கள், ஹைட்ராலிக் கட்டில்கள், ஜெர்மன் பொருத்துதல்களுடன் கூடிய மாடுலர் கிச்சன் மற்றும் பிரத்யேக வார்ட்ரோப் அலமாரிகள்.',
    'interiors.appliances_title': 'ஸ்மார்ட் மின்சாதனங்கள் & வாழ்வியல் வசதிகள்',
    'interiors.appliances_desc': '5-ஸ்டார் இன்வெர்ட்டர் ஏர் கண்டிஷனர்கள், ஆட்டோ-க்ளீன் சமையலறை புகைபோக்கிகள் (Chimney), சோலார் வாட்டர் ஹீட்டர், RO குடிநீர் சுத்திகரிப்பு மற்றும் ஸ்மார்ட் IoT (சென்சார்கள்) பாதுகாப்பு சாதனங்கள்.',
    'interiors.wiring_title': 'சான்றளிக்கப்பட்ட மின் வயரிங் & MEP உள்கட்டமைப்பு',
    'interiors.wiring_desc': 'தீத்தடுப்பு FRLS காப்பர் வயரிங், ஒவ்வொரு அறைக்கும் தனித்தனி MCB பாதுகாப்பு, எர்த்-லீக்கேஜ் RCCB சர்க்யூட், எலக்ட்ரிக் வாகன (EV) சார்ஜிங் பாயிண்ட் மற்றும் கெமிக்கல் எர்த்திங் பாதுகாப்பு.',

    // Section 6: Featured Plots
    'sec.plots_title': 'விற்பனைக்கு உள்ள சிறப்பான வீட்டுமனைகள்',
    'sec.plots_sub': 'பெருந்துறை மற்றும் ஈரோடு பகுதிகளில் உடனடியாக வீடு கட்ட உகந்த இடங்கள்.',
    'plot.reserve_btn': 'மனையை முன்பதிவு செய்ய',
    'plot.visit_btn': 'இலவச நேரில் பார்வை',

    // Section 7: Soil Information
    'sec.soil_title': 'மண் வகைகள் & புவிநுட்ப வழிகாட்டி',
    'sec.soil_sub': 'தமிழ்நாட்டின் 8 முக்கிய மண் வகைகள், அவற்றின் தாங்கும் திறன் மற்றும் அஸ்திவார முறைகள்.',

    // Section 8: Soil Testing Guide
    'sec.soiltest_title': 'மண் பரிசோதனை செய்யும் முறைகள்',
    'sec.soiltest_sub': 'அஸ்திவாரம் அமைப்பதற்கு முன் ஆய்வக மண் பரிசோதனை ஏன் அவசியம்?',
    'soiltest.step1': 'தளத்தில் பல இடங்களில் மாதிரி மண் சேகரித்தல் (Core Sampling)',
    'soiltest.step2': 'நிலத்தடி நீர்மட்டம் மற்றும் ஈரப்பதம் கண்டறிதல்',
    'soiltest.step3': 'ஆய்வகத்தில் தாங்கும் திறன் (Shear Strength) சோதனை',
    'soiltest.step4': 'பொறியாளர் வழங்கும் பாதுகாப்பான தாங்கும் திறன் (SBC) அறிக்கை',

    // Section 9: Land Buying Guide
    'sec.buying_title': 'நிலம் வாங்குவோர் சரிபார்க்க வேண்டிய முக்கிய ஆவணங்கள்',
    'sec.buying_sub': 'பட்டா, சிட்டா, EC, FMB வரைபடம் மற்றும் மூலப் பத்திரங்களைச் சரிபார்க்கும் முழு வழிகாட்டி.',

    // Section 10: Construction Timeline
    'sec.construction_title': 'முழுமையான வீட்டுக் கட்டுமான தொழில்நுட்ப வழிகாட்டி',
    'sec.const_title': 'வீடு கட்டும் 15 முக்கிய நிலைகள்',
    'sec.const_sub': 'மண் பரிசோதனை முதல் வீடு கிரகப்பிரவேசம் வரை முறையான வழிமுறைகள்.',

    // Section 11: Materials Guide
    'sec.materials_title': 'தரமான கட்டுமானப் பொருட்கள் தேர்வு',
    'sec.materials_sub': 'சிமெண்ட், இரும்பு, மணல், ஜல்லி மற்றும் செங்கற்களின் தரக் குறியீடுகள்.',

    // Section 12: Government Approvals
    'sec.approvals_title': 'தமிழ்நாடு அரசு அங்கீகாரங்கள் & அனுமதிகள்',
    'sec.approvals_sub': 'DTCP, TNRERA, CMDA மற்றும் உள்ளாட்சி அமைப்புகளின் சட்டரீதியான வழிமுறைகள்.',

    // Section 13: Planning Checklist
    'sec.plan_title': 'கட்டுமான திட்டமிடல் & செலவு மதிப்பீடு',
    'sec.plan_sub': 'வேலையைத் தொடங்குவதற்கு முன் திட்டமிட வேண்டிய முக்கிய அம்சங்கள்.',

    // Section 14: FAQ
    'sec.faq_title': 'அடிக்கடி கேட்கப்படும் கேள்விகள் (FAQ)',
    'sec.faq_sub': 'வீட்டுமனை வாங்குதல் மற்றும் கட்டுமானம் தொடர்பான சந்தேகங்களுக்கான பதில்கள்.',

    // Section 15: Contact Form
    'sec.contact_title': 'உங்கள் கனவு இல்லத்தை நனவாக்க, எங்களுடன் இணையுங்கள்!',
    'sec.contact_sub': 'பெருந்துறை தலைமை அலுவலகத்துடன் தொடர்புகொண்டு நேர்மையான ஆலோசனைகளைப் பெறுங்கள்.',
    'form.name': 'முழு பெயர்',
    'form.phone': 'கைபேசி எண்',
    'form.email': 'மின்னஞ்சல் முகவரி',
    'form.location': 'விரும்பும் பகுதி',
    'form.requirement': 'தேவை / பட்ஜெட்',
    'form.message': 'உங்கள் தகவல் அல்லது சந்தேகங்கள்',
    'form.submit': 'அழைப்பை வேண்டுகிறேன் (Request a Call Back)',
    'form.success': 'நன்றி! உங்கள் தகவல் பதிவு செய்யப்பட்டது. எங்களின் பெருந்துறை அலுவலக அதிகாரி விரைவில் உங்களைத் தொடர்புகொள்வார்.',

    // Compliance Disclaimer
    'compliance.disclaimer': 'சொத்து கிடைப்பது, விவரக்குறிப்புகள் மற்றும் அனுமதிகள் திட்டப் பதிவுகள் மற்றும் பொருந்தும் சட்ட ஆவணங்களுக்கு உட்பட்டவை. மண் தகுதி தளத்திற்குரிய பொறியியல் ஆய்வின் மூலம் உறுதிப்படுத்தப்பட வேண்டும்.',

    // Missing keys (previously rendered as raw key names)
    'cta.request_soil_test': 'மண் பரிசோதனைக்கு கோரிக்கை',
    'sec.schemes_title': 'நிலம் மற்றும் சொத்து திட்டங்கள்',
    'sec.schemes_sub': 'வீட்டுமனைகள், பராமரிக்கப்படும் விவசாய நிலங்கள் மற்றும் சொத்து மேம்பாட்டு திட்டங்களைப் பாருங்கள்.',
  },
  hi: {
    // Brand & Navigation
    'brand.name': 'श्री राम सिटी',
    'brand.sub': 'होम डेवलपर्स',
    'brand.tagline': 'ईमानदारी और कानूनी सुरक्षा के साथ आपके सपनों का घर बनाना',
    'nav.home': 'मुख्य पृष्ठ',
    'nav.about': 'हमारे बारे में',
    'nav.projects': 'परियोजनाएँ',
    'nav.properties': 'संपत्तियाँ',
    'nav.land_soil': 'भूमि और मिट्टी',
    'nav.soil_info': 'मिट्टी गाइड',
    'nav.buying_guide': 'भूमि गाइड',
    'nav.construction': 'निर्माण',
    'nav.construction_timeline': 'निर्माण चरण',
    'nav.materials_guide': 'निर्माण सामग्री',
    'nav.approvals': 'अनुमतियाँ',
    'nav.schemes': 'संपत्तियाँ',
    'nav.interiors': 'इंटीरियर और MEP',
    'nav.contact': 'संपर्क करें',
    'nav.login': 'सदस्य लॉगिन',
    'nav.book_visit': 'साइट विज़िट बुक करें',
    'nav.replay_intro': 'इंट्रो फिर से देखें',
    'nav.future_plans': 'भविष्य की योजनाएँ',
    'nav.gallery': 'गैलरी',
    'nav.faq': 'प्रश्न',
    'nav.privacy': 'गोपनीयता',
    'nav.terms': 'शर्तें',

    // Company Credentials
    'company.reg': '',
    'company.phone': '+91 97916 66137',
    'company.website': 'sriramcityhomedevelper.com',
    'company.address': 'कुमारन बिल्डिंग, चिन्ना मदथुपालयम, पेरुंदुरै - 638 052, इरोड जिला।',
    'company.city': 'TN-इरोड',
    'company.sectors': 'कृषि • सौर संयंत्र • पवन चक्की • EV चार्जर • EV बाइक व कार • फार्म हाउस व प्लॉट • निर्यात',

    // 3D Solar Intro
    'intro.badge': 'अंतरिक्ष की ग्रहीय यात्रा',
    'intro.title': 'ब्रह्मांड से आपके सपनों के घर तक',
    'intro.desc': 'हमारे सौर मंडल को देखें और पृथ्वी की ओर यात्रा करें, जो पेरुंदुरै में श्री राम सिटी के सुनियोजित आवासीय क्षेत्रों तक पहुँचती है।',
    'intro.explore': 'हमारी दुनिया देखें',
    'intro.skip': 'सौर इंट्रो छोड़ें',
    'intro.replay': 'अनुभव फिर से देखें',

    // Section 1: Hero
    'hero.badge': 'TNRERA और DTCP से स्वीकृत आवासीय प्लॉट वाली कॉलोनियाँ',
    'hero.title': 'सुरक्षित आवास और बेहतरीन मूल्य वाली भूमि संपत्तियाँ',
    'hero.desc': 'पेरुंदुरै और इरोड जिले की आवासीय संपत्तियाँ और परियोजना रिकॉर्ड देखें। बैंक वित्तपोषण ऋणदाता की पात्रता और शर्तों पर निर्भर है।',
    'hero.cta_plots': 'उपलब्ध प्लॉट देखें',
    'hero.cta_visit': 'निःशुल्क साइट विज़िट बुक करें',
    'hero.cta_guide': 'भूमि खरीद गाइड पढ़ें',

    // Section 2: About Company
    'sec.about_title': 'श्री राम सिटी होम डेवलपर्स के बारे में',
    'sec.about_sub': 'पेरुंदुरै स्थित श्री राम सिटी अपने व्यावसायिक क्षेत्रों में संपत्ति और बुनियादी ढाँचा परियोजनाएँ विकसित करती है।',
    'sec.about_p1': 'श्री राम सिटी होम डेवलपर्स का पता कुमारन बिल्डिंग, चिन्ना मदथुपालयम, पेरुंदुरै, इरोड जिला, तमिलनाडु में है।',
    'sec.about_p2': 'दिए गए कंपनी प्रोफ़ाइल में संपत्ति विकास, निर्माण, कृषि, सौर संयंत्र, पवन चक्कियाँ, EV चार्जर व वाहन, फार्म हाउस और निर्यात सूचीबद्ध हैं। वर्तमान परियोजनाओं और सेवाओं के लिए कार्यालय से पूछें।',

    // Section 3: Vision & Mission
    'sec.vm_title': 'हमारा विज़न और रणनीतिक मिशन',
    'sec.vm_sub': 'कानूनी रूप से सुदृढ़ रियल एस्टेट के माध्यम से परिवारों और निवेशकों को सशक्त बनाने के लिए प्रतिबद्ध।',
    'vision.title': 'हमारा विज़न',
    'vision.desc': 'तमिलनाडु का सबसे भरोसेमंद रियल एस्टेट उद्यम बनना, जो कानूनी दस्तावेज़ीकरण, पारिस्थितिक संतुलन और नियोजित शहरी विकास में मानक स्थापित करे।',
    'mission.title': 'हमारा मिशन',
    'mission.desc': 'उपलब्ध भूमि अभिलेखों की समीक्षा, वैज्ञानिक मिट्टी जाँच और पारदर्शी ग्राहक संवाद उपलब्ध कराना।',

    // Section 4: Why Choose Us
    'sec.why_title': 'श्री राम सिटी को क्यों चुनें',
    'sec.why_sub': 'पूर्ण कानूनी पारदर्शिता, रणनीतिक राजमार्ग गलियारे और सत्यापित सरकारी अनुमतियाँ।',
    'why.f1_title': 'भूमि अभिलेख समीक्षा',
    'why.f1_desc': 'खरीद निर्णय से पहले उपलब्ध भूमि अभिलेखों की योग्य पेशेवरों के साथ समीक्षा करें।',
    'why.f2_title': 'परियोजना दस्तावेज़',
    'why.f2_desc': 'जिस विशेष संपत्ति या परियोजना पर आप विचार कर रहे हैं, उसके स्वीकृति दस्तावेज़ और वर्तमान स्थिति की पुष्टि करें।',
    'why.f3_title': 'तेज़ विकास गलियारा',
    'why.f3_desc': 'सेलम-कोयंबटूर NH-544 गलियारे के किनारे रणनीतिक स्थान, पेरुंदुरै SIPCOT से सीधी कनेक्टिविटी के साथ।',
    'why.f4_title': 'भू-तकनीकी मिट्टी परीक्षण',
    'why.f4_desc': 'एक भी ईंट रखने से पहले सुरक्षित नींव की गहराई और भार वहन क्षमता तय करने के लिए वैज्ञानिक मिट्टी जाँच।',

    // Section 5: Services
    'sec.services_title': 'हमारी एंटरप्राइज़ सेवाएँ',
    'sec.services_sub': 'पश्चिमी तमिलनाडु में व्यापक भूमि विकास और हरित बुनियादी ढाँचा।',
    'svc.s1_title': 'आवासीय प्लॉट लेआउट',
    'svc.s1_desc': 'तारकोल सड़कों, वृक्षारोपण, मीठे पानी की आपूर्ति और स्ट्रीट लाइटिंग वाली गेटेड आवासीय कॉलोनियाँ।',
    'svc.s2_title': 'फार्म हाउस और कृषि भूमि',
    'svc.s2_desc': 'टिकाऊ जीवन के लिए शांत कृषि आश्रय, ड्रिप सिंचाई वाले बाग और उपजाऊ कृषि भूमि।',
    'svc.s3_title': 'टर्नकी गृह निर्माण',
    'svc.s3_desc': 'वर्तमान निर्माण दायरे, सामग्री और परियोजना समय-सारणी की जानकारी के लिए कार्यालय से संपर्क करें।',
    'svc.s4_title': 'हरित ऊर्जा अवसंरचना',
    'svc.s4_desc': 'तमिलनाडु के नवीकरणीय ऊर्जा परिवर्तन को गति देने वाली व्यावसायिक सौर स्थापनाएँ और पवन ऊर्जा परियोजनाएँ।',

    // Section 5.1: Turnkey Living, Custom Furniture, Smart Appliances & Wiring
    'sec.interiors_badge': 'टर्नकी आवास और MEP समाधान',
    'sec.interiors_title': 'प्रीमियम इंटीरियर, स्मार्ट उपकरण और प्रमाणित इलेक्ट्रिकल वायरिंग',
    'sec.interiors_sub': 'अपने प्लॉट को वास्तुशिल्पीय इंटीरियर जॉइनरी, ऊर्जा-बचत वाले स्मार्ट उपकरणों और अग्नि-सुरक्षित छिपी वायरिंग के साथ पूरी तरह रहने योग्य आलीशान घर में बदलें।',
    'interiors.furniture_title': 'कस्टम सागौन और मॉड्यूलर फर्नीचर',
    'interiors.furniture_desc': 'उष्णकटिबंधीय मौसम के अनुकूल बने ठोस सागौन के लिविंग सेट, आरामदायक डाइनिंग सेट, हाइड्रोलिक स्टोरेज बेड और जर्मन हार्डवेयर वाले मॉड्यूलर किचन।',
    'interiors.appliances_title': 'स्मार्ट ऊर्जा-कुशल उपकरण',
    'interiors.appliances_desc': '5-स्टार इन्वर्टर AC, ऑटो-क्लीन किचन चिमनी, सोलर वॉटर हीटिंग, RO प्यूरीफिकेशन प्लांट और स्मार्ट IoT (सेंसर) होम ऑटोमेशन हब।',
    'interiors.wiring_title': 'प्रमाणित MEP और छिपी इलेक्ट्रिकल वायरिंग',
    'interiors.wiring_desc': 'IS-अनुरूप FRLS कॉपर कंड्यूट, प्रत्येक कमरे के लिए अलग MCB बोर्ड, दोहरी अर्थ-लीकेज RCCB सुरक्षा, EV फास्ट-चार्ज लाइनें और सर्ज-सुरक्षित केमिकल अर्थिंग।',

    // Section 6: Featured Plots
    'sec.plots_title': 'विशेष भूमि और प्लॉट संपत्तियाँ',
    'sec.plots_sub': 'पेरुंदुरै और इरोड में हमारी सुनियोजित टाउनशिप की लाइव उपलब्धता।',
    'plot.reserve_btn': 'प्लॉट आरक्षित करें',
    'plot.visit_btn': 'साइट विज़िट बुक करें',

    // Section 7: Soil Information
    'sec.soil_title': 'भू-तकनीकी मिट्टी सूचना केंद्र',
    'sec.soil_sub': 'तमिलनाडु की मिट्टियों की इंजीनियरिंग विशेषताएँ, जल धारण क्षमता और नींव की आवश्यकताएँ समझें।',

    // Section 8: Soil Testing Guide
    'sec.soiltest_title': 'व्यापक मिट्टी परीक्षण प्रक्रिया',
    'sec.soiltest_sub': 'नींव डिज़ाइन से पहले प्रयोगशाला मिट्टी जाँच अनिवार्य क्यों है।',
    'soiltest.step1': 'कई ग्रिड बिंदुओं पर कोर बोरहोल नमूना संग्रह',
    'soiltest.step2': 'स्टैंडर्ड पेनिट्रेशन टेस्ट (SPT) और नमी प्रोफ़ाइलिंग',
    'soiltest.step3': 'प्रयोगशाला में शियर स्ट्रेंथ और एटरबर्ग सीमा का निर्धारण',
    'soiltest.step4': 'चार्टर्ड स्ट्रक्चरल इंजीनियर का सुरक्षित भार वहन क्षमता (SBC) प्रमाणपत्र',

    // Section 9: Land Buying Guide
    'sec.buying_title': 'भूमि खरीद और दस्तावेज़ जाँच की आवश्यक गाइड',
    'sec.buying_sub': 'तमिलनाडु में वास्तविक स्वामित्व और वैधानिक अनुमतियों की पुष्टि के लिए चरण-दर-चरण चेकलिस्ट।',

    // Section 10: Construction Timeline
    'sec.construction_title': 'संपूर्ण तकनीकी निर्माण और इंजीनियरिंग गाइड',
    'sec.const_title': '15 चरणों वाला संपूर्ण गृह निर्माण रोडमैप',
    'sec.const_sub': 'मिट्टी जाँच और नक्शा स्वीकृति से लेकर टर्नकी हैंडओवर तक।',

    // Section 11: Materials Guide
    'sec.materials_title': 'आवश्यक निर्माण सामग्री गाइड',
    'sec.materials_sub': 'सीमेंट, स्टील, एग्रीगेट और स्ट्रक्चरल तत्वों के लिए इंजीनियरिंग विनिर्देश।',

    // Section 12: Government Approvals
    'sec.approvals_title': 'तमिलनाडु में वैधानिक सरकारी अनुमतियाँ',
    'sec.approvals_sub': 'DTCP, CMDA, TNRERA और स्थानीय निकाय की निर्माण अनुमतियों को समझें।',

    // Section 13: Planning Checklist
    'sec.plan_title': 'गृह निर्माण योजना और अनुमान चेकलिस्ट',
    'sec.plan_sub': 'सिविल खुदाई शुरू करने से पहले तय की जाने वाली मुख्य पूर्व-आवश्यकताएँ।',

    // Section 14: FAQ
    'sec.faq_title': 'अक्सर पूछे जाने वाले प्रश्न',
    'sec.faq_sub': 'भूमि खरीद, अनुमतियों और निर्माण से जुड़े स्पष्ट और प्रामाणिक उत्तर।',

    // Section 15: Contact Form
    'sec.contact_title': 'विश्वास के साथ अपने सपनों का घर बनाएँ',
    'sec.contact_sub': 'पारदर्शी मार्गदर्शन के लिए पेरुंदुरै में हमारे वरिष्ठ संपत्ति सलाहकारों से जुड़ें।',
    'form.name': 'पूरा नाम',
    'form.phone': 'मोबाइल नंबर',
    'form.email': 'आधिकारिक / व्यक्तिगत ईमेल',
    'form.location': 'पसंदीदा स्थान',
    'form.requirement': 'आवश्यकता / बजट',
    'form.message': 'संदेश या किसी विशेष प्लॉट की पूछताछ',
    'form.submit': 'कॉल बैक का अनुरोध करें',
    'form.success': 'धन्यवाद! आपकी पूछताछ हमारे पेरुंदुरै मुख्य कार्यालय में दर्ज कर ली गई है। हमारे रिलेशनशिप मैनेजर जल्द ही आपसे संपर्क करेंगे।',

    // Compliance Disclaimer
    'compliance.disclaimer': 'संपत्ति की उपलब्धता, विवरण और अनुमोदन परियोजना अभिलेखों तथा लागू वैधानिक दस्तावेज़ों के अधीन हैं। मिट्टी की उपयुक्तता साइट-विशिष्ट इंजीनियरिंग विश्लेषण से प्रमाणित होनी चाहिए।',

    // Missing keys (previously rendered as raw key names)
    'cta.request_soil_test': 'मिट्टी परीक्षण का अनुरोध करें',
    'sec.schemes_title': 'भूमि और संपत्ति परियोजनाएँ',
    'sec.schemes_sub': 'आवासीय प्लॉट, प्रबंधित कृषि भूमि और संपत्ति विकास परियोजनाएँ देखें।',
  },
};

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    const saved = localStorage.getItem('sriram_lang');
    return SUPPORTED_LANGUAGES.some((l) => l.code === saved) ? (saved as Language) : 'en';
  });

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem('sriram_lang', lang);
  };

  const t = (key: string): string => {
    return translations[language][key] || translations['en'][key] || key;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};
