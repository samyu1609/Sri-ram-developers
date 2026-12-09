import type { Language } from '@/context/LanguageContext';

export interface ShowcasePlot {
  id: string;
  layout_project_id?: string;
  plot_number: string;
  survey_number?: string;
  layout_name: string;
  project_name: string;
  village?: string;
  location: string;
  city: string;
  total_area_sqft: number;
  area_sqft?: number;
  facing_direction?: string;
  price_per_sqft: number;
  total_valuation: number;
  total_price?: number;
  price_inr?: number;
  plot_dimensions: string;
  road_width_ft: number;
  road_access_width_ft?: number;
  water_facility: boolean;
  electricity_facility: boolean;
  status: string;
  dtcp_approval_number: string;
  rera_approval_number: string;
  tnrera_registration_number?: string;
  nearby_landmarks: string;
  boundaries?: string;
  description: string;
  site_photo_url?: string;
  is_fallback?: boolean;
}

export interface BusinessSectorItem {
  id: string;
  titleEn: string;
  titleTa: string;
  titleHi?: string;
  descEn: string;
  descTa: string;
  descHi?: string;
  image: string;
  tagEn: string;
  tagTa: string;
  tagHi?: string;
}

export interface TeamDeskMember {
  id: string;
  name: string;
  role: string;
  group: 'directors' | 'advisory';
  bio: string;
  tags: string[];
  initial: string;
}

export const HERO_BG_IMAGE = '/images/hero-house.jpg';

export const ABOUT_VILLA_IMAGE = '/images/about-masterplan-estate.jpg';

export const PROPERTY_IMAGES = [
  '/images/about-masterplan-estate.jpg',
  '/images/hero-luxury-estate.jpg',
  'https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=1000&q=80',
  'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1000&q=80',
];

/* The supplied company profile lists these activity areas; current offerings must be confirmed with the office. */
export const PDF_BUSINESS_SECTORS: BusinessSectorItem[] = [
  {
    id: 'agriculture',
    titleEn: 'Agriculture',
    titleTa: 'விவசாயப் பண்ணைகள் அமைத்தல்',
    tagEn: 'Sector 01 • Agro',
    tagTa: 'பிரிவு 01 • வேளாண்மை',
    descEn: 'Agriculture is listed in the supplied company profile. Contact the office for current project information.',
    descTa: 'வழங்கப்பட்ட நிறுவன சுயவிவரத்தில் விவசாயம் குறிப்பிடப்பட்டுள்ளது. நடப்பு திட்ட விவரங்களுக்கு அலுவலகத்தைத் தொடர்புகொள்ளவும்.',
    titleHi: 'कृषि और प्रबंधित फार्म',
    tagHi: 'क्षेत्र 01 • कृषि',
    descHi: 'दिए गए कंपनी प्रोफ़ाइल में कृषि का उल्लेख है। वर्तमान परियोजना की जानकारी के लिए कार्यालय से संपर्क करें।',
    image: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'solar',
    titleEn: 'Solar Power Plant',
    titleTa: 'சோலார் பேனல்கள் அமைத்தல்',
    tagEn: 'Sector 02 • Green Power',
    tagTa: 'பிரிவு 02 • சூரிய ஆற்றல்',
    descEn: 'Solar plants are listed in the supplied company profile. Contact the office for current project information.',
    descTa: 'வழங்கப்பட்ட நிறுவன சுயவிவரத்தில் சூரிய மின் நிலையங்கள் குறிப்பிடப்பட்டுள்ளன. நடப்பு திட்ட விவரங்களுக்கு அலுவலகத்தைத் தொடர்புகொள்ளவும்.',
    titleHi: 'सौर ऊर्जा संयंत्र',
    tagHi: 'क्षेत्र 02 • हरित ऊर्जा',
    descHi: 'दिए गए कंपनी प्रोफ़ाइल में सौर ऊर्जा संयंत्रों का उल्लेख है। वर्तमान परियोजना की जानकारी के लिए कार्यालय से संपर्क करें।',
    image: 'https://images.unsplash.com/photo-1509391366360-2e959784a276?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'windmill',
    titleEn: 'Wind Mills',
    titleTa: 'காற்றாலைகள் (Wind Mills)',
    tagEn: 'Sector 03 • Renewable',
    tagTa: 'பிரிவு 03 • காற்றாலை மின்சாரம்',
    descEn: 'Wind mills are listed in the supplied company profile. Contact the office for current project information.',
    descTa: 'வழங்கப்பட்ட நிறுவன சுயவிவரத்தில் காற்றாலைகள் குறிப்பிடப்பட்டுள்ளன. நடப்பு திட்ட விவரங்களுக்கு அலுவலகத்தைத் தொடர்புகொள்ளவும்.',
    titleHi: 'पवन चक्कियाँ',
    tagHi: 'क्षेत्र 03 • नवीकरणीय',
    descHi: 'दिए गए कंपनी प्रोफ़ाइल में पवन चक्कियों का उल्लेख है। वर्तमान परियोजना की जानकारी के लिए कार्यालय से संपर्क करें।',
    image: 'https://images.unsplash.com/photo-1466611653911-95081537e5b7?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'ev-chargers',
    titleEn: 'EV Charging Stations',
    titleTa: 'EV சார்ஜ் மையங்கள்',
    tagEn: 'Sector 04 • E-Mobility',
    tagTa: 'பிரிவு 04 • மின் சார்ஜிங்',
    descEn: 'EV chargers are listed in the supplied company profile. Contact the office for current service information.',
    descTa: 'வழங்கப்பட்ட நிறுவன சுயவிவரத்தில் EV சார்ஜர்கள் குறிப்பிடப்பட்டுள்ளன. நடப்பு சேவை விவரங்களுக்கு அலுவலகத்தைத் தொடர்புகொள்ளவும்.',
    titleHi: 'EV चार्जिंग स्टेशन',
    tagHi: 'क्षेत्र 04 • ई-मोबिलिटी',
    descHi: 'दिए गए कंपनी प्रोफ़ाइल में EV चार्जर का उल्लेख है। वर्तमान सेवा की जानकारी के लिए कार्यालय से संपर्क करें।',
    image: 'https://images.unsplash.com/photo-1593941707882-a5bba14938c7?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'ev-bike',
    titleEn: 'EV Two-Wheelers (EV Bike)',
    titleTa: 'மின்சார இருசக்கர வாகனங்கள்',
    tagEn: 'Sector 05 • Clean Commute',
    tagTa: 'பிரிவு 05 • EV பைக்',
    descEn: 'EV bikes are listed in the supplied company profile. Contact the office for current service information.',
    descTa: 'வழங்கப்பட்ட நிறுவன சுயவிவரத்தில் EV இருசக்கர வாகனங்கள் குறிப்பிடப்பட்டுள்ளன. நடப்பு சேவை விவரங்களுக்கு அலுவலகத்தைத் தொடர்புகொள்ளவும்.',
    titleHi: 'EV दोपहिया (EV बाइक)',
    tagHi: 'क्षेत्र 05 • स्वच्छ आवागमन',
    descHi: 'दिए गए कंपनी प्रोफ़ाइल में EV दोपहिया वाहनों का उल्लेख है। वर्तमान सेवा की जानकारी के लिए कार्यालय से संपर्क करें।',
    image: 'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'ev-car',
    titleEn: 'EV Four-Wheelers (EV Car)',
    titleTa: 'மின்சார கார்கள் (EV Car)',
    tagEn: 'Sector 06 • Smart Mobility',
    tagTa: 'பிரிவு 06 • EV கார்',
    descEn: 'EV cars are listed in the supplied company profile. Contact the office for current service information.',
    descTa: 'வழங்கப்பட்ட நிறுவன சுயவிவரத்தில் EV கார்கள் குறிப்பிடப்பட்டுள்ளன. நடப்பு சேவை விவரங்களுக்கு அலுவலகத்தைத் தொடர்புகொள்ளவும்.',
    titleHi: 'EV चौपहिया (EV कार)',
    tagHi: 'क्षेत्र 06 • स्मार्ट मोबिलिटी',
    descHi: 'दिए गए कंपनी प्रोफ़ाइल में EV कारों का उल्लेख है। वर्तमान सेवा की जानकारी के लिए कार्यालय से संपर्क करें।',
    image: 'https://images.unsplash.com/photo-1560958089-b8a1929cea89?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'farmhouse',
    titleEn: 'Plots, Villas & Farm Houses',
    titleTa: 'வீட்டுமனைகள், வீடுகள் & பண்ணை வீடுகள்',
    tagEn: 'Sector 07 • Core Real Estate',
    tagTa: 'பிரிவு 07 • ரியல் எஸ்டேட்',
    descEn: 'Farm houses are listed in the supplied company profile. Contact the office for current property and construction information.',
    descTa: 'வழங்கப்பட்ட நிறுவன சுயவிவரத்தில் பண்ணை வீடுகள் குறிப்பிடப்பட்டுள்ளன. நடப்பு சொத்து மற்றும் கட்டுமான விவரங்களுக்கு அலுவலகத்தைத் தொடர்புகொள்ளவும்.',
    titleHi: 'प्लॉट, विला और फार्म हाउस',
    tagHi: 'क्षेत्र 07 • मुख्य रियल एस्टेट',
    descHi: 'दिए गए कंपनी प्रोफ़ाइल में फार्म हाउस का उल्लेख है। वर्तमान संपत्ति और निर्माण जानकारी के लिए कार्यालय से संपर्क करें।',
    image: 'https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'exports',
    titleEn: 'Exports',
    titleTa: 'ஏற்றுமதி',
    tagEn: 'Sector 08 • Exports',
    tagTa: 'பிரிவு 08 • ஏற்றுமதி',
    descEn: 'Exports are listed in the supplied company profile. Contact the office for current business information.',
    descTa: 'வழங்கப்பட்ட நிறுவன சுயவிவரத்தில் ஏற்றுமதி குறிப்பிடப்பட்டுள்ளது. நடப்பு வணிக விவரங்களுக்கு அலுவலகத்தைத் தொடர்புகொள்ளவும்.',
    titleHi: 'निर्यात',
    tagHi: 'क्षेत्र 08 • निर्यात',
    descHi: 'दिए गए कंपनी प्रोफ़ाइल में निर्यात का उल्लेख है। वर्तमान व्यावसायिक जानकारी के लिए कार्यालय से संपर्क करें।',
    image: 'https://images.unsplash.com/photo-1578575437130-527eed3abbec?auto=format&fit=crop&w=800&q=80',
  },
];

export const getTeamMembers = (_language: Language): TeamDeskMember[] => [];

export const getSoilOverview = (language: Language) =>
  language === 'hi' ? [
        {
          name: 'लाल मिट्टी (செம்மண்)',
          bearing: '180 - 240 kN/m²',
          drainage: 'उत्कृष्ट',
          suitability: 'उच्च • सीधे RCC (प्रबलित सीमेंट कंक्रीट) स्ट्रिप फ़ुटिंग के लिए आदर्श',
          desc: 'क्रिस्टलीय रूपांतरित चट्टानों से बनी। इरोड और पेरुंदुरै में प्रमुख। गैर-प्रसारी और रासायनिक रूप से स्थिर।',
        },
        {
          name: 'काली कपास मिट्टी',
          bearing: '100 - 150 kN/m²',
          drainage: 'कमज़ोर (प्रसारी चिकनी मिट्टी)',
          suitability: 'अंडर-रीम्ड पाइल / राफ़्ट फ़ाउंडेशन आवश्यक',
          desc: 'उच्च मोंटमोरिलोनाइट चिकनी मिट्टी युक्त। गर्मियों में अधिक सिकुड़न और मानसून में फूलना; इंजीनियर्ड पाइल फ़ुटिंग आवश्यक।',
        },
        {
          name: 'बलुई दोमट मिट्टी',
          bearing: '200 - 280 kN/m²',
          drainage: 'तीव्र',
          suitability: 'बहुत उच्च • मानक आइसोलेटेड फ़ुटिंग',
          desc: 'उत्कृष्ट संघनन व्यवहार और मौसमी आयतन परिवर्तन लगभग शून्य वाला संतुलित रेत-गाद मिश्रण।',
        },
        {
          name: 'लैटेराइट मिट्टी',
          bearing: '250 - 350 kN/m²',
          drainage: 'श्रेष्ठ',
          suitability: 'असाधारण • उच्च भार वहन करने वाली चट्टानी परत',
          desc: 'आयरन और एल्युमीनियम ऑक्साइड से भरपूर। वायुमंडल के संपर्क में कठोर हो जाती है, जिससे चट्टान जैसी मज़बूत नींव मिलती है।',
        },
      ] : language === 'ta'
    ? [
        {
          name: 'செம்மண் (Red Soil)',
          bearing: '180 - 240 kN/m²',
          drainage: 'மிகச் சிறந்தது',
          suitability: 'மிக உகந்தது - நேரடி RCC (வலுவூட்டப்பட்ட சிமெண்ட் கான்கிரீட்) தூண் அஸ்திவாரம்',
          desc: 'படிக உருமாறிய பாறைகளிலிருந்து உருவானது. ஈரோடு மற்றும் பெருந்துறை பகுதியில் மிகுதியாக உள்ளது. விரிவடையாத மற்றும் வேதியியல் ரீதியாக நிலையானது.',
        },
        {
          name: 'கரிசல் மண் (Black Cotton)',
          bearing: '100 - 150 kN/m²',
          drainage: 'குறைவு (விரிவடையும்)',
          suitability: 'அண்டர்-ரீம்டு பைல்ஸ் / ராஃப்ட் அஸ்திவாரம்',
          desc: 'மான்ட்மோரிலோனைட் களிமண் அதிகம். கோடையில் சுருங்கி மழையில் விரிவடையும் தன்மை கொண்டது. ஆழமான பைல் அஸ்திவாரம் தேவைப்படும்.',
        },
        {
          name: 'மணல் கலந்த செம்மண் (Sandy Loam)',
          bearing: '200 - 280 kN/m²',
          drainage: 'விரைவானது',
          suitability: 'தலைசிறந்தது - தனித்தூண் அஸ்திவாரம்',
          desc: 'மணல் மற்றும் வண்டலின் சமவிகித கலவை. சிறந்த அழுத்த வலிமை கொண்டது; பருவநிலை மாற்றங்களால் பருமன் மாறுபடாது.',
        },
        {
          name: 'சரளை மண் (Laterite Soil)',
          bearing: '250 - 350 kN/m²',
          drainage: 'தலைசிறந்தது',
          suitability: 'மிக உறுதி - பாறை போன்ற அடித்தளம்',
          desc: 'இரும்பு மற்றும் அலுமினிய தாதுக்கள் நிறைந்தது. காற்றில் வெளிப்படும்போது பாறைபோல் இறுகி உறுதியான அஸ்திவாரத்தை அளிக்கிறது.',
        },
      ]
    : [
        {
          name: 'Red Soil (செம்மண்)',
          bearing: '180 - 240 kN/m²',
          drainage: 'Excellent',
          suitability: 'High • Ideal for direct RCC (Reinforced Cement Concrete) strip footings',
          desc: 'Formed from crystalline metamorphic rocks. Predominant across Erode and Perundurai. Non-expansive and chemically stable.',
        },
        {
          name: 'Black Cotton Soil',
          bearing: '100 - 150 kN/m²',
          drainage: 'Poor (Expansive Clay)',
          suitability: 'Requires Under-Reamed Piles / Raft Foundation',
          desc: 'Contains high montmorillonite clay. High shrinkage in summer and swelling in monsoon; demands engineered pile footings.',
        },
        {
          name: 'Sandy Loam',
          bearing: '200 - 280 kN/m²',
          drainage: 'Rapid',
          suitability: 'Very High • Standard isolated footings',
          desc: 'Balanced sand and silt matrix with excellent compaction behavior and near-zero seasonal volume change.',
        },
        {
          name: 'Laterite Soil',
          bearing: '250 - 350 kN/m²',
          drainage: 'Superior',
          suitability: 'Exceptional • High load-bearing rock stratum',
          desc: 'Rich in iron and aluminum oxides. Hardens on atmospheric exposure, offering rock-solid foundation anchoring.',
        },
      ];

export const getConstructionStages = (language: Language) =>
  language === 'hi' ? [
        { num: '01', title: 'भूमि सत्यापन और स्वामित्व जाँच', desc: '30 वर्ष के मूल विलेख की जाँच, पट्टा, भार प्रमाणपत्र (EC)।' },
        { num: '02', title: 'साइट स्थलाकृति और FMB सर्वे', desc: 'सीमांकन, कोने के पत्थर, FMB स्केच मिलान।' },
        { num: '03', title: 'NABL भू-तकनीकी मिट्टी परीक्षण', desc: 'बोरहोल, SPT परीक्षण, सुरक्षित भार वहन क्षमता (SBC) प्रमाणपत्र।' },
        { num: '04', title: 'आर्किटेक्ट और वास्तु योजना डिज़ाइन', desc: '2D वास्तु फ़्लोर प्लान, 3D संरचनात्मक बीम विवरण।' },
        { num: '05', title: 'वैधानिक स्थानीय निकाय स्वीकृति', desc: 'नगर पंचायत / निदेशालय (DTCP) से भवन अनुमति।' },
        { num: '06', title: 'मिट्टी खुदाई और चिह्नांकन', desc: 'केंद्र-रेखा डोरी लेआउट, कठोर बजरी परत तक गड्ढे की खुदाई।' },
        { num: '07', title: 'PCC बेड और फ़ुटिंग सुदृढ़ीकरण', desc: 'M15 लीन कंक्रीट बेड, Fe 550D TMT स्टील सरिया जाल।' },
        { num: '08', title: 'प्लिंथ बीम और दीमक-रोधी उपचार', desc: 'सभी स्तंभों को जोड़ने और असमान धँसाव रोकने के लिए RCC (प्रबलित सीमेंट कंक्रीट) प्लिंथ बेल्ट।' },
        { num: '09', title: 'सुपरस्ट्रक्चर ईंट / ब्लॉक कार्य', desc: 'परीक्षित वायर-कट या फ्लाई ऐश ईंटों से 9-इंच बाहरी परिधि दीवारें।' },
        { num: '10', title: 'छत शटरिंग और RCC (प्रबलित सीमेंट कंक्रीट) स्लैब ढलाई', desc: 'M20 ग्रेड डिज़ाइन मिक्स और 21 दिन निरंतर पानी भरकर क्योरिंग।' },
        { num: '11', title: 'छिपी MEP और प्लंबिंग', desc: 'CPVC पानी की लाइनें, अग्नि-प्रतिरोधी मल्टी-स्ट्रैंड वायरिंग कंड्यूट।' },
        { num: '12', title: 'आंतरिक और बाह्य प्लास्टर', desc: 'दो परत 12 मिमी-15 मिमी चिकना नदी/M-सैंड सीमेंट प्लास्टर।' },
        { num: '13', title: 'फ़र्श, ग्लेज़िंग और जॉइनरी', desc: 'विट्रिफ़ाइड टाइलें, पॉलिश सागौन मुख्य द्वार, UPVC स्लाइडिंग खिड़कियाँ।' },
        { num: '14', title: 'वेदरिंग कोर्स और फ़िनिशिंग', desc: 'छत ठंडी रखने वाली मिट्टी की टाइलें, बाहरी वेदर-शील्ड इमल्शन कोट।' },
        { num: '15', title: 'अंतिम निरीक्षण और हैंडओवर', desc: 'जल निकासी ढलान जाँच, EB मीटर कनेक्शन, गृह प्रवेश।' },
      ] : language === 'ta'
    ? [
        { num: '01', title: 'நில ஆவணங்கள் & மூலப் பத்திர சரிபார்ப்பு', desc: '30 ஆண்டுகால மூலப் பத்திரங்கள், பட்டா, வில்லங்கச் சான்றிதழ் (EC) வழக்கறிஞர் ஆய்வு.' },
        { num: '02', title: 'தளம் மற்றும் FMB எல்லை அளவீடு', desc: 'மனை எல்லை நிர்ணயம், எல்லைக் கற்கள் நடுதல், FMB வரைபட சரிபார்ப்பு.' },
        { num: '03', title: 'ஆய்வக மண் தாங்கும் திறன் பரிசோதனை', desc: 'போர்ஹோல் மாதிரிகள், SPT பரிசோதனை, பாதுகாப்பான தாங்கும் திறன் (SBC) அறிக்கை.' },
        { num: '04', title: 'கட்டிடக்கலை வரைபடம் & வாஸ்து வடிவமைப்பு', desc: '2D கட்டிட வரைபடம், 3D கட்டமைப்பு தூண் மற்றும் பீம் வடிவமைப்பு.' },
        { num: '05', title: 'உள்ளாட்சி கட்டிட அனுமதி (DTCP/பஞ்சாயத்து)', desc: 'கிராம பஞ்சாயத்து அல்லது நகராட்சி நிர்வாகத்திடம் முறைப்படி கட்டிட அனுமதி பெறுதல்.' },
        { num: '06', title: 'அஸ்திவார குழி தோண்டுதல் & மார்க்கிங்', desc: 'சுண்ணாம்பு மார்க்கிங் செய்து கடின மண் வரை அஸ்திவார குழி தோண்டுதல்.' },
        { num: '07', title: 'PCC கான்கிரீட் தளம் & கம்பி வலை அமைத்தல்', desc: 'M15 தர கான்கிரீட் தளம் அமைத்து, Fe 550D TMT இரும்புக் கம்பி வலை அமைத்தல்.' },
        { num: '08', title: 'ப்ளின்த் பீம் & கரையான் தடுப்பு மருந்து', desc: 'தூண்களை இணைக்கும் ப்ளின்த் பெல்ட் கான்கிரீட் மற்றும் வேதியியல் பூச்சி மருந்து செலுத்துதல்.' },
        { num: '09', title: 'மேல் தூண்கள் & செங்கல் கட்டுமானம்', desc: 'தரமான களிமண் செங்கற்கள் கொண்டு 9 அங்குல வெளிப்புறச் சுவர்கள் கட்டுதல்.' },
        { num: '10', title: 'கூரைத்தளம் சென்டரிங் & RCC (வலுவூட்டப்பட்ட சிமெண்ட் கான்கிரீட்) கான்கிரீட்', desc: 'M20 தர வடிவமைப்பு கான்கிரீட் தளம் அமைத்து 21 நாட்கள் தொடர் நீர் க்யூரிங் செய்தல்.' },
        { num: '11', title: 'மறைமுக மின்சாரம் & பிளம்பிங் வயரிங்', desc: 'சுவர்களில் பைப்லைன்கள் பதித்தல், CPVC குடிநீர் மற்றும் வடிகால் இணைப்புகள்.' },
        { num: '12', title: 'உட்புறம் மற்றும் வெளிப்புற சுவர் பூச்சு', desc: 'இரண்டு அடுக்கு 12-15 மிமீ சிமெண்ட் காரை பூச்சு வேலைகள் முடித்தல்.' },
        { num: '13', title: 'தரை டைல்ஸ் பதித்தல் & மர நிலவு ஜன்னல்கள்', desc: 'விட்ரிஃபைட் டைல்ஸ், தேக்கு மர கதவுகள், UPVC ஸ்லைடிங் ஜன்னல்கள் பொருத்துதல்.' },
        { num: '14', title: 'மொட்டை மாடி சுருக்கி ஓடுகள் & பெயிண்டிங்', desc: 'வெப்பம் தணிக்கும் மாடி ஓடுகள் பதித்து, வெளிப்புற வானிலை எதிர்ப்பு வண்ணப்பூச்சு.' },
        { num: '15', title: 'இறுதி ஆய்வு, EB மின் இணைப்பு & கிரகப்பிரவேசம்', desc: 'வடிகால் ஆய்வு, மின் மீட்டர் இணைப்பு பெற்று கிரகப்பிரவேசத்திற்கு சாவி ஒப்படைத்தல்.' },
      ]
    : [
        { num: '01', title: 'Land Verification & Title Audit', desc: '30-year parent deed trace, Patta, Encumbrance Certificate (EC).' },
        { num: '02', title: 'Site Topography & FMB Survey', desc: 'Boundary demarcation, corner stones, FMB sketch alignment.' },
        { num: '03', title: 'NABL Geotechnical Soil Testing', desc: 'Boreholes, SPT tests, Safe Bearing Capacity (SBC) certificate.' },
        { num: '04', title: 'Architect & Vastu Plan Design', desc: '2D architectural floor plan, 3D structural beam detailing.' },
        { num: '05', title: 'Statutory Local Body Approval', desc: 'Building permit from Town Panchayat / Directorate (DTCP).' },
        { num: '06', title: 'Earth Excavation & Marking', desc: 'Centerline string layout, pit digging to hard gravel stratum.' },
        { num: '07', title: 'PCC Bed & Footing Reinforcement', desc: 'M15 lean concrete bed, Fe 550D TMT steel rebar matting.' },
        { num: '08', title: 'Plinth Beam & Anti-Termite', desc: 'RCC (Reinforced Cement Concrete) plinth belt to tie all columns and prevent differential settlement.' },
        { num: '09', title: 'Superstructure Brick / Block Work', desc: '9-inch outer perimeter walls using tested wire-cut or fly ash bricks.' },
        { num: '10', title: 'Roof Centering & RCC (Reinforced Cement Concrete) Slab Casting', desc: 'M20 grade design mix with 21-day continuous ponding curing.' },
        { num: '11', title: 'Concealed MEP & Plumbing', desc: 'CPVC water lines, fire-resistant multi-strand wiring conduits.' },
        { num: '12', title: 'Internal & External Plastering', desc: 'Two-coat 12mm-15mm smooth river/M-sand cement plastering.' },
        { num: '13', title: 'Flooring, Glazing & Joinery', desc: 'Vitrified tiles, polished teak main door, UPVC sliding windows.' },
        { num: '14', title: 'Weathering Course & Finishing', desc: 'Terrace cooling clay tiles, exterior weather-shield emulsion coats.' },
        { num: '15', title: 'Final Inspection & Handover', desc: 'Drainage gradient check, EB meter connection, Griha Pravesham.' },
      ];

export const getBuildingMaterials = (language: Language) =>
  language === 'hi' ? [
        { name: 'सीमेंट', spec: 'OPC 53 ग्रेड / PPC', desc: 'संरचनात्मक RCC (प्रबलित सीमेंट कंक्रीट) बीम, स्तंभों और स्लैब के लिए उच्च प्रारंभिक संपीडन शक्ति।' },
        { name: 'TMT स्टील', spec: 'Fe 550D जंग-रोधी', desc: 'दीर्घकालिक संरचनात्मक मज़बूती सुनिश्चित करने वाली उच्च तन्यता और भूकंप प्रतिरोध क्षमता।' },
        { name: 'रेत (M-सैंड / P-सैंड)', spec: 'डबल-वॉश्ड IS 383', desc: 'IS 383 ग्रेडिंग ज़ोन II का कड़ाई से पालन करने वाली गाद-मुक्त निर्मित रेत।' },
        { name: 'गिट्टी (एग्रीगेट)', spec: '20 मिमी और 40 मिमी ब्लू मेटल', desc: 'उच्च घनत्व वाले M20/M25 कंक्रीट के लिए मशीन से कुचली गई कोणीय ग्रेनाइट गिट्टी।' },
        { name: 'ईंटें और ब्लॉक', spec: 'वायर-कट / फ्लाई ऐश (>3.5 N/mm²)', desc: 'तापीय इन्सुलेशन और <15% जल अवशोषण के साथ उच्च संपीडन शक्ति।' },
        { name: 'प्लंबिंग और कंड्यूट', spec: 'CPVC और SWR हेवी गेज', desc: 'UV-स्थिर बाहरी ड्रेनेज ड्रॉप के साथ पीने योग्य गर्म/ठंडा पाइपिंग।' },
      ] : language === 'ta'
    ? [
        { name: 'சிமெண்ட் (Cement)', spec: 'OPC 53 தரம் / PPC', desc: 'தூண்கள், பீம்கள் மற்றும் கூரைத்தள கான்கிரீட்டிற்கான அதிவேக வலிமை தரும் சிமெண்ட்.' },
        { name: 'TMT இரும்பு கம்பிகள்', spec: 'Fe 550D அரிப்பு எதிர்ப்பு', desc: 'உயர் நெகிழ்வுத்தன்மை மற்றும் பூகம்ப அதிர்வுகளைத் தாங்கும் தரமான கம்பிகள்.' },
        { name: 'மணல் (M-Sand & P-Sand)', spec: 'இரண்டு முறை கழுவப்பட்ட எம்-சாண்ட்', desc: 'களிமண் தூசிகள் இல்லாத IS 383 தரம் பெற்ற கான்கிரீட் மற்றும் பூச்சு மணல்.' },
        { name: 'ஜல்லி கற்கள் (Aggregates)', spec: '20 மிமீ & 40 மிமீ நீல கிரானைட்', desc: 'இயந்திரத்தால் உடைக்கப்பட்ட திடமான M20/M25 கான்கிரீட் நீல ஜல்லி கற்கள்.' },
        { name: 'செங்கற்கள் & பிளாக்குகள்', spec: 'முதல் தர களிமண் செங்கற்கள்', desc: '3.5 N/mm² தாங்கும் வலிமை மற்றும் வெப்பத் தடுப்பு திறன் கொண்ட செங்கற்கள்.' },
        { name: 'பிளம்பிங் & பைப்லைன்கள்', spec: 'CPVC & SWR தடிமனான பைப்', desc: 'பாதுகாப்பான குடிநீர் வழங்கல் மற்றும் UV-எதிர்ப்பு வெளிப்புற கழிவுநீர் குழாய்கள்.' },
      ]
    : [
        { name: 'Cement', spec: 'OPC 53 Grade / PPC', desc: 'High initial compressive strength for structural RCC (Reinforced Cement Concrete) beams, columns, and slabs.' },
        { name: 'TMT Steel', spec: 'Fe 550D Anti-Corrosion', desc: 'High elongation and seismic resistance ensuring long-term structural integrity.' },
        { name: 'Sand (M-Sand / P-Sand)', spec: 'Double-Washed IS 383', desc: 'Silt-free manufactured sand adhering strictly to IS 383 grading zone II.' },
        { name: 'Aggregates', spec: '20mm & 40mm Blue Metal', desc: 'Machine crushed angular granite aggregates for high-density M20/M25 concrete.' },
        { name: 'Bricks & Blocks', spec: 'Wire-Cut / Fly Ash (>3.5 N/mm²)', desc: 'High compressive strength with thermal insulation and <15% water absorption.' },
        { name: 'Plumbing & Conduits', spec: 'CPVC & SWR Heavy Gauge', desc: 'Potable hot/cold piping with UV-stabilized exterior drainage drops.' },
      ];

export const getFaqs = (language: Language) =>
  language === 'ta'
    ? [
        { q: 'வீட்டுமனை வாங்குவதற்கு முன் எந்த ஆவணங்களைச் சரிபார்க்க வேண்டும்?', a: 'சொத்து மற்றும் திட்ட ஆவணங்களைப் பார்வையிட்டு, சுயாதீன சட்ட ஆலோசனை பெறுங்கள். கிடைக்கும் விவரங்களுக்கு அலுவலகத்தைத் தொடர்பு கொள்ளுங்கள்.' },
        { q: 'தளப் பார்வையை எவ்வாறு பதிவு செய்வது?', a: 'தொடர்பு படிவத்தை நிரப்பவும் அல்லது பெருந்துறை அலுவலகத்தை அழைக்கவும்.' },
        { q: 'அலுவலகத்தை எங்கு தொடர்பு கொள்வது?', a: 'குமரன் பில்டிங், சின்ன மடத்துப்பாளையம், பெருந்துறை - 638 052, தமிழ்நாடு. தொலைபேசி: +91 97916 66137.' },
      ]
    : language === 'hi'
      ? [
          { q: 'प्लॉट खरीदने से पहले कौन से दस्तावेज़ जाँचने चाहिए?', a: 'संपत्ति और परियोजना दस्तावेज़ देखें और स्वतंत्र कानूनी सलाह लें। उपलब्ध जानकारी के लिए कार्यालय से संपर्क करें।' },
          { q: 'साइट विज़िट कैसे बुक करें?', a: 'संपर्क फ़ॉर्म भरें या पेरुंदुरै कार्यालय को कॉल करें।' },
          { q: 'कार्यालय से कहाँ संपर्क करें?', a: 'कुमारन बिल्डिंग, चिन्ना मदथुपालयम, पेरुंदुरै - 638 052, तमिलनाडु। फ़ोन: +91 97916 66137.' },
        ]
      : [
          { q: 'Which documents should I review before buying a plot?', a: 'Review the property and project documents and seek independent legal advice. Contact the office for available details.' },
          { q: 'How do I book a site visit?', a: 'Submit the contact form or call the Perundurai office.' },
          { q: 'How do I contact the office?', a: 'Kumaran Building, Chinna Madathupalayam, Perundurai - 638 052, Tamil Nadu. Phone: +91 97916 66137.' },
        ];
