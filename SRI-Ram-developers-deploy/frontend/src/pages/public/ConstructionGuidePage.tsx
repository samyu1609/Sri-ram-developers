import React, { useState } from 'react';
import {
  Hammer, CheckSquare, FileText, ShieldAlert, Sparkles, Building2,
  HardHat, ArrowRight, Compass, Wrench, Droplets, Zap, CheckCircle2, Layers
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Link } from 'react-router-dom';
import { useLanguage } from '@/context/LanguageContext';

export const ConstructionGuidePage: React.FC = () => {
  const { t, language } = useLanguage();
  const [activeTab, setActiveTab] = useState<'pre' | 'materials' | 'stages' | 'approvals'>('pre');

  const preConstructionSteps = language === 'hi' ? [
    { title: '1. भूमि स्वामित्व और मूल स्वामित्व सत्यापन', desc: 'कम से कम 30 वर्षों के मूल विलेखों की जाँच करें, भार प्रमाणपत्र (EC), पट्टा पासबुक और भूमि वर्गीकरण सत्यापित करें।' },
    { title: '2. भौतिक कैडस्ट्रल भूमि सर्वे', desc: 'टोटल स्टेशन सर्वे उपकरण से सीमांकन करें और सर्वे खूँटियों को आधिकारिक FMB (फ़ील्ड मेज़रमेंट बुक) स्केच से मिलाएँ।' },
    { title: '3. भू-तकनीकी मिट्टी जाँच', desc: 'उपयुक्त फ़ुटिंग डिज़ाइन के लिए सुरक्षित भार वहन क्षमता (SBC), भूजल गहराई और मिट्टी के फूलने का सूचकांक जाँचने हेतु टेस्ट पिट खोदें।' },
    { title: '4. साइट सफ़ाई और ज़मीन का निरीक्षण', desc: 'हाई-टेंशन ओवरहेड लाइनों, नगरपालिका नालियों की ढलान, पहुँच मार्ग की चौड़ाई (भारी वाहन प्रवेश हेतु न्यूनतम 20-30 फीट) और जल स्रोतों की पहचान करें।' },
    { title: '5. वास्तु और संरचनात्मक डिज़ाइन', desc: 'फ़्लोर प्लान, 3D एलिवेशन, संरचनात्मक स्तंभ-बीम लेआउट और प्लंबिंग ड्रॉइंग बनवाने के लिए काउंसिल-पंजीकृत आर्किटेक्ट और लाइसेंसशुदा स्ट्रक्चरल इंजीनियर से परामर्श करें।' },
    { title: '6. भवन योजना स्वीकृति और अनुमान', desc: 'विस्तृत बिल ऑफ़ क्वांटिटीज़ (BOQ) और सामग्री लागत अनुमान तैयार करें तथा वास्तु ब्लूप्रिंट स्थानीय नियोजन प्राधिकरण को जमा करें।' },
  ] : language === 'ta' ? [
    { title: '1. நில உரிமை & மூலப் பத்திரங்கள் சரிபார்த்தல்', desc: 'குறைந்தது 30 ஆண்டுகால வில்லங்கச் சான்றிதழ் (EC), பட்டா பாஸ்புக் மற்றும் வகைப்பாடுகளை வழக்கறிஞர் மூலம் சரிபார்த்தல்.' },
    { title: '2. மொத்த நிலைய கணக்கீட்டு நில அளவீடு (Total Station Survey)', desc: 'அரசு FMB வரைபடத்துடன் ஒத்துப்போகும் வகையில் எல்லைக் கற்களை உறுதிசெய்து மனை எல்லைகளை அளவிடுதல்.' },
    { title: '3. புவிநுட்ப மண் பரிசோதனை (Soil Investigation)', desc: 'அஸ்திவாரம் அமைப்பதற்கு மண்ணின் பாதுகாப்பான தாங்கும் திறன் (SBC) மற்றும் நிலத்தடி நீர் மட்டத்தை ஆய்வகத்தில் சோதித்தல்.' },
    { title: '4. தளம் சுத்தம் மற்றும் அணுகுசாலை ஆய்வு', desc: 'உயர் அழுத்த மின் கம்பிகள், மழைநீர் வடிகால் சரிவு மற்றும் கனரக வாகனங்கள் நுழையக்கூடிய 30 அடி சாலை உள்ளதா என ஆய்வு செய்தல்.' },
    { title: '5. கட்டிடக்கலை வரைபடம் & 3D வடிவமைப்பு', desc: 'அரசு அங்கீகாரம் பெற்ற கட்டிடக் கலைஞர் மற்றும் கட்டமைப்புப் பொறியாளரைக் கொண்டு அஸ்திவாரம் மற்றும் தளம் வரைபடங்களை உருவாக்குதல்.' },
    { title: '6. உள்ளாட்சி கட்டிட அனுமதி & செலவு மதிப்பீடு', desc: 'விரிவான திட்ட மதிப்பீடு (BOQ) தயாரித்து, கிராம பஞ்சாயத்து அல்லது நகராட்சியில் கட்டிட அனுமதி பெறுதல்.' },
  ] : [
    { title: '1. Land Ownership & Parent Title Verification', desc: 'Examine original parent deeds for minimum 30 years, verify Encumbrance Certificate (EC), Patta passbook, and land classification.' },
    { title: '2. Physical Cadastral Land Survey', desc: 'Conduct boundary demarcation using total station survey equipment, validating survey pegs against official FMB (Field Measurement Book) sketch.' },
    { title: '3. Geotechnical Soil Investigation', desc: 'Drill test pits to assess safe soil bearing capacity (SBC), groundwater depth, and soil swell index to design appropriate footings.' },
    { title: '4. Site Clearance & Ground Inspection', desc: 'Identify high-tension overhead lines, municipal drainage slopes, approach road width (min 20-30ft required for heavy vehicle entry), and water sources.' },
    { title: '5. Architectural & Structural Design', desc: 'Consult a council-registered architect and licensed structural engineer to prepare floor plans, 3D elevations, structural column beam layouts, and plumbing drawings.' },
    { title: '6. Building Plan Sanction & Estimation', desc: 'Prepare detailed Bill of Quantities (BOQ), material cost estimates, and submit architectural blueprints to the local planning authority.' },
  ];

  const buildingMaterials = language === 'hi' ? [
    { name: 'सीमेंट', spec: 'संरचनात्मक स्तंभों/छतों के लिए OPC 53 ग्रेड; ईंट-कार्य और प्लास्टर के लिए PPC।', icon: Building2 },
    { name: 'स्टील (TMT सरिया)', spec: 'Fe 550D / Fe 500 ग्रेड के थर्मो-मैकेनिकली उपचारित जंग-रोधी सरिया।', icon: Hammer },
    { name: 'रेत (M-सैंड और P-सैंड)', spec: 'IS 383 ज़ोन II के अनुरूप निर्मित रेत; प्लास्टर के लिए गाद-मुक्त धुली रेत।', icon: Sparkles },
    { name: 'मोटी गिट्टी', spec: 'RCC (प्रबलित सीमेंट कंक्रीट) के लिए 20 मिमी कुचली ब्लू मेटल ग्रेनाइट; PCC फ़ाउंडेशन बेड के लिए 40 मिमी।', icon: Layers },
    { name: 'ईंटें और AAC ब्लॉक', spec: 'प्रथम श्रेणी की वायर-कट मिट्टी की ईंटें (न्यूनतम 75 kg/cm² शक्ति) या हल्के AAC ब्लॉक।', icon: Building2 },
    { name: 'पानी', spec: 'जैविक पदार्थ, क्लोराइड (<500 ppm) और सल्फेट (<400 ppm) से मुक्त पीने योग्य पानी।', icon: Droplets },
    { name: 'विद्युत सामग्री', spec: 'FR/FRLS कॉपर वायरिंग, IS मानकों के अनुरूप कंड्यूट, मॉड्यूलर स्विचबोर्ड।', icon: Zap },
    { name: 'प्लंबिंग और जल निकासी', spec: 'गर्म/ठंडी आपूर्ति के लिए CPVC पाइप; ड्रेनेज और इंस्पेक्शन चेंबर के लिए UPVC पाइप।', icon: Wrench },
    { name: 'दरवाज़े और खिड़कियाँ', spec: 'ऊर्जा-कुशल UPVC डबल-ग्लेज़्ड खिड़की इकाइयों के साथ सागौन / इंजीनियर्ड हार्डवुड फ़्रेम।', icon: Building2 },
    { name: 'छत और जलरोधन', spec: 'RCC (प्रबलित सीमेंट कंक्रीट) स्लैब ढलाई के लिए इंटीग्रल क्रिस्टलीय जलरोधी मिश्रण + वेदरिंग कोर्स टाइलें।', icon: HardHat },
    { name: 'पेंट और फ़िनिश', spec: 'मौसम-रोधी बाहरी इलास्टोमेरिक इमल्शन; आलीशान कम-VOC आंतरिक एक्रेलिक इमल्शन।', icon: Sparkles },
  ] : language === 'ta' ? [
    { name: 'சிமெண்ட் (Cement)', spec: 'தூண்கள் மற்றும் கூரைக்கு OPC 53 தரம்; பூச்சு மற்றும் செங்கல் வேலைக்கு PPC தரம்.', icon: Building2 },
    { name: 'இரும்பு கம்பிகள் (TMT Steel)', spec: 'Fe 550D / Fe 500 தரம் கொண்ட அரிப்புத் தடுப்பு துருப்பிடிக்காத கம்பிகள்.', icon: Hammer },
    { name: 'எம்-சாண்ட் & பி-சாண்ட் (M-Sand)', spec: 'IS 383 தரம் பெற்ற கான்கிரீட் எம்-சாண்ட் மற்றும் மென்மையான பிளாஸ்டரிங் பி-சாண்ட்.', icon: Sparkles },
    { name: 'ஜல்லி கற்கள் (Coarse Aggregate)', spec: 'RCC (வலுவூட்டப்பட்ட சிமெண்ட் கான்கிரீட்) கான்கிரீட்டிற்கு 20 மிமீ நீல கிரானைட் ஜல்லி; அடித்தளத்திற்கு 40 மிமீ.', icon: Layers },
    { name: 'செங்கற்கள் & AAC பிளாக்குகள்', spec: 'முதல் தர களிமண் செங்கற்கள் (75 kg/cm² வலிமை) அல்லது எடைக் குறைவான AAC பிளாக்குகள்.', icon: Building2 },
    { name: 'தண்ணீர் (Curing Water)', spec: 'குளோரைடு மற்றும் உப்புத்தன்மை அற்ற குடிநீர் தரத்திலான கான்கிரீட் மற்றும் க்யூரிங் நீர்.', icon: Droplets },
    { name: 'மின் சாதன பொருட்கள்', spec: 'FR/FRLS தீப்பிடிக்காத செப்பு கம்பிகள் மற்றும் IS தரமுடைய மாடுலர் சுவிட்சுகள்.', icon: Zap },
    { name: 'பிளம்பிங் & வடிகால் குழாய்கள்', spec: 'குடிநீருக்கு CPVC குழாய்கள்; கழிவுநீர் வடிகாலுக்கு தரமான UPVC பைப்லைன்கள்.', icon: Wrench },
    { name: 'நிலவு & ஜன்னல்கள்', spec: 'தேக்கு மரம் அல்லது இன்ஜினியரிங் மர நிலவுகள் மற்றும் இரட்டை கண்ணாடி UPVC ஜன்னல்கள்.', icon: Building2 },
    { name: 'நீர்கசிவு தடுப்பு (Waterproofing)', spec: 'கூரைத்தளத்திற்கு கிரிஸ்டலின் வாட்டர்ப்ரூபிங் கலவை மற்றும் வெப்பத் தடுப்பு சுருக்கி ஓடுகள்.', icon: HardHat },
    { name: 'வண்ணப்பூச்சுகள் (Paints)', spec: 'வெளிப்புற வானிலை எதிர்ப்பு எமல்ஷன் பெயிண்ட் மற்றும் உட்புற பிரீமியம் அக்ரிலிக் பெயிண்ட்.', icon: Sparkles },
  ] : [
    { name: 'Cement', spec: 'OPC 53 Grade for structural columns/roofs; PPC for brickwork and plastering.', icon: Building2 },
    { name: 'Steel (TMT Bars)', spec: 'Fe 550D / Fe 500 grade thermo-mechanically treated anti-corrosive rebars.', icon: Hammer },
    { name: 'Sand (M-Sand & P-Sand)', spec: 'Manufactured sand conforming to IS 383 Zone II; plastering sand washed free of silt.', icon: Sparkles },
    { name: 'Coarse Aggregate', spec: '20mm crushed blue metal granite for RCC (Reinforced Cement Concrete); 40mm for PCC foundation bed.', icon: Layers },
    { name: 'Bricks & AAC Blocks', spec: 'First-class wire-cut clay bricks (min 75 kg/cm² strength) or lightweight AAC blocks.', icon: Building2 },
    { name: 'Water', spec: 'Potable drinking water free from organic matter, chlorides (<500 ppm), and sulfates (<400 ppm).', icon: Droplets },
    { name: 'Electrical Materials', spec: 'FR/FRLS copper wiring, conduits conforming to IS standards, modular switchboards.', icon: Zap },
    { name: 'Plumbing & Drainage', spec: 'CPVC pipes for hot/cold supply; UPVC pipes for drainage, inspection chambers.', icon: Wrench },
    { name: 'Doors & Windows', spec: 'Teak / Engineered hardwood frames with UPVC double-glazed energy-efficient window units.', icon: Building2 },
    { name: 'Roofing & Waterproofing', spec: 'Integral crystalline waterproofing admixtures for RCC (Reinforced Cement Concrete) slab casting + weathering coarse tiles.', icon: HardHat },
    { name: 'Paint & Finishes', spec: 'Weatherproof exterior elastomeric emulsion; luxury low-VOC interior acrylic emulsion.', icon: Sparkles },
  ];

  const constructionStages = language === 'hi' ? [
    { step: '01', title: 'साइट तैयारी और मिट्टी कार्य', desc: 'ऊपरी मिट्टी हटाना, लेआउट चिह्नांकन (चूना सीमांकन), स्तंभ फ़ुटिंग के लिए मिट्टी की खुदाई।' },
    { step: '02', title: 'प्लेन सीमेंट कंक्रीट (PCC) बेड', desc: 'स्टील सरिया जाल के लिए मज़बूत समतल आधार देने हेतु 1:4:8 अनुपात की ब्लाइंडिंग परत।' },
    { step: '03', title: 'फ़ुटिंग और स्तंभ ढलाई', desc: 'सुदृढ़ीकरण केज के साथ आइसोलेटेड ट्रेपेज़ॉइडल फ़ुटिंग; प्लिंथ तक स्तंभ स्टार्टर ढलाई।' },
    { step: '04', title: 'प्लिंथ बीम और दीमक-रोधी उपचार', desc: 'निरंतर टाई प्लिंथ बीम ढलाई; परिधि के चारों ओर क्लोरपाइरीफ़ॉस रासायनिक मिट्टी अवरोध।' },
    { step: '05', title: 'बैकफ़िलिंग और फ़र्श सोलिंग', desc: '20 सेमी परतों में संघनित बजरी बैकफ़िलिंग, पानी से भराई और 100 मिमी फ़र्श आधार PCC।' },
    { step: '06', title: 'सुपरस्ट्रक्चर स्तंभ और लिंटल', desc: 'लिंटल बीम और सनशेड प्रोजेक्शन के साथ छत स्तर तक RCC (प्रबलित सीमेंट कंक्रीट) फ़्रेम स्तंभों की ढलाई।' },
    { step: '07', title: 'ईंट चिनाई', desc: 'सीमेंट मसाला 1:6 अनुपात से 9-इंच बाहरी सीमा दीवारें और 4.5-इंच विभाजन दीवारें।' },
    { step: '08', title: 'छत स्लैब शटरिंग और ढलाई', desc: 'स्टील प्रॉप स्टेजिंग, सुदृढ़ीकरण जाल बिछाना, विद्युत कंड्यूट छिपाना और M25 ग्रेड RCC (प्रबलित सीमेंट कंक्रीट) ढलाई।' },
    { step: '09', title: 'छिपी विद्युत और प्लंबिंग', desc: 'कंड्यूट पाइप, जंक्शन बॉक्स, ड्रेनेज स्टैक के लिए दीवारों में खाँचे और दबाव परीक्षण।' },
    { step: '10', title: 'प्लास्टर और फ़र्श', desc: 'दो परत 12 मिमी आंतरिक और 20 मिमी बाह्य स्पंज फ़िनिश प्लास्टर, इसके बाद विट्रिफ़ाइड टाइल स्थापना।' },
    { step: '11', title: 'पेंटिंग, फ़िक्सचर और अंतिम निरीक्षण', desc: 'पुट्टी लगाना, इमल्शन पेंट के 2 कोट, सैनिटरी फ़िक्सचर फ़िटिंग और अंतिम संरचनात्मक आवास-योग्यता निरीक्षण।' },
  ] : language === 'ta' ? [
    { step: '01', title: 'தளம் தயார் செய்தல் & பூமி வெட்டுதல்', desc: 'மேல்மண் அகற்றுதல், சுண்ணாம்பு கொண்டு மனை எல்லை குறித்தல் மற்றும் அஸ்திவார குழி தோண்டுதல்.' },
    { step: '02', title: 'PCC கான்கிரீட் படுக்கை அமைத்தல்', desc: 'இரும்புக் கம்பிகளை அமைப்பதற்கு சமதளமாக 1:4:8 விகிதத்தில் சிமெண்ட் கான்கிரீட் தளம் போடுதல்.' },
    { step: '03', title: 'அஸ்திவாரம் & தூண் கான்கிரீட் (Footings)', desc: 'இரும்பு கூண்டு அமைத்து டிராப்சாய்டல் அஸ்திவாரம் மற்றும் ப்ளின்த் லெவல் வரை தூண்கள் அமைத்தல்.' },
    { step: '04', title: 'ப்ளின்த் பீம் & கரையான் தடுப்பு மருந்து', desc: 'பூமி மட்டத்தில் தொடர்ச்சியான டை பீம் கான்கிரீட் மற்றும் கரையான் வராமல் தடுக்க வேதியியல் மருந்து செலுத்துதல்.' },
    { step: '05', title: 'கிராவல் நிரப்புதல் & தரை கான்கிரீட்', desc: '20 செமீ அடுக்குகளாக கிராவல் மண் நிரப்பி நீர் பாய்ச்சி அழுத்தி, 100 மிமீ தரை PCC போடுதல்.' },
    { step: '06', title: 'மேல் தூண்கள் & சன்ஷேட் அமைத்தல்', desc: 'கூரை மட்டம் வரை தூண்கள் மற்றும் ஜன்னல் மட்டத்தில் லின்டல் பீம் சன்ஷேட் கான்கிரீட் அமைத்தல்.' },
    { step: '07', title: 'செங்கல் கட்டுமானம் (Masonry Work)', desc: '9 அங்குல வெளிப்புறச் சுவர்கள் மற்றும் 4.5 அங்குல உட்புற தடுப்புச் சுவர்கள் கட்டுதல்.' },
    { step: '08', title: 'கூரைத்தளம் சென்டரிங் & கான்கிரீட் (Slab)', desc: 'இரும்பு முட்டுகள், கம்பி வலை, மின்சார பைப்லைன்கள் பதித்து M25 தரத்தில் கான்கிரீட் போடுதல்.' },
    { step: '09', title: 'மறைமுக மின்சாரம் & பிளம்பிங் பணிகள்', desc: 'சுவர்களில் பள்ளம் வெட்டி சுவிட்ச் பாக்ஸ்கள், வயரிங் மற்றும் குடிநீர்/கழிவுநீர் பைப்லைன்கள் பதித்தல்.' },
    { step: '10', title: 'சுவர் பூச்சு & தரை டைல்ஸ் பதித்தல்', desc: 'இரண்டு அடுக்கு உள்பூச்சு, வெளிப்பூச்சு முடித்து தரமான விட்ரிஃபைடு டைல்ஸ் பதித்தல்.' },
    { step: '11', title: 'வண்ணப்பூச்சு, பிட்டிங் & திறப்பு விழா', desc: 'வால் புட்டி, 2 கோட் பெயிண்ட், கதவு ஜன்னல் பிட்டிங்ஸ் முடித்து கிரகப்பிரவேசத்திற்கு ஒப்படைத்தல்.' },
  ] : [
    { step: '01', title: 'Site Preparation & Earthwork', desc: 'Topsoil stripping, layout marking (choona demarcation), earth excavation for column footings.' },
    { step: '02', title: 'Plain Cement Concrete (PCC) Bed', desc: '1:4:8 ratio blinding layer poured to provide a firm horizontal platform for steel rebar mats.' },
    { step: '03', title: 'Footing & Column Casting', desc: 'Isolated trapezoidal footings with reinforcement cage; column starter casting up to plinth.' },
    { step: '04', title: 'Plinth Beam & Anti-Termite Treatment', desc: 'Continuous tie plinth beam casting; chlorpyrifos chemical soil barrier injected around perimeter.' },
    { step: '05', title: 'Backfilling & Floor Soling', desc: 'Compacted gravel backfilling in 20cm layers, water flooding, and 100mm floor base PCC.' },
    { step: '06', title: 'Superstructure Columns & Lintels', desc: 'Casting RCC (Reinforced Cement Concrete) framed columns up to roof level with lintel beams and sunshade projections.' },
    { step: '07', title: 'Masonry Brickwork', desc: '9-inch exterior boundary walls and 4.5-inch partition walls using cement mortar 1:6 ratio.' },
    { step: '08', title: 'Roof Slab Shuttering & Casting', desc: 'Steel prop staging, reinforcement mesh placement, electrical conduit concealment, and M25 grade RCC (Reinforced Cement Concrete) casting.' },
    { step: '09', title: 'Concealed Electrical & Plumbing', desc: 'Chasing walls for conduit pipes, junction boxes, drainage stacks, and pressure testing.' },
    { step: '10', title: 'Plastering & Flooring', desc: 'Two-coat 12mm internal and 20mm external sponge finish plastering followed by vitrified tile installation.' },
    { step: '11', title: 'Painting, Fixtures & Final Inspection', desc: 'Putty application, 2 coats of emulsion paint, sanitary fixture fitting, and final structural occupancy inspection.' },
  ];

  const approvals = language === 'hi' ? [
    { authority: 'DTCP / CMDA नियोजन अनुमति', desc: 'अनिवार्य लेआउट और आवासीय भूमि उपयोग ज़ोनिंग स्वीकृति। DTCP चेन्नई के बाहर की नगरपालिका/पंचायत सीमाओं पर लागू; CMDA चेन्नई महानगर के लिए।' },
    { authority: 'स्थानीय निकाय भवन अनुमति (पंचायत / नगरपालिका)', desc: 'निर्माण शुरू करने से पहले स्थानीय नगर पंचायत कार्यकारी अधिकारी या नगर आयुक्त द्वारा जारी भवन योजना स्वीकृति।' },
    { authority: 'संरचनात्मक स्थिरता प्रमाणपत्र', desc: 'लाइसेंसशुदा चार्टर्ड स्ट्रक्चरल इंजीनियर द्वारा हस्ताक्षरित प्रमाणपत्र और संरचनात्मक ड्रॉइंग ऑडिट।' },
    { authority: 'अग्निशमन एवं बचाव सेवा NOC', desc: '15 मीटर से अधिक ऊँचाई वाली आवासीय संरचनाओं या बहु-आवास परिसरों पर लागू।' },
    { authority: 'TANGEDCO बिजली सेवा कनेक्शन', desc: 'स्वीकृत भवन योजना और संपत्ति कर आकलन जमा करने के बाद स्थायी बिजली कनेक्शन हेतु आवेदन।' },
    { authority: 'TWAD / नगरपालिका पेयजल एवं सीवरेज NOC', desc: 'स्थानीय जल बोर्ड से पीने योग्य पानी कनेक्शन की स्वीकृति।' },
  ] : language === 'ta' ? [
    { authority: 'DTCP / CMDA திட்ட அனுமதி', desc: 'குடியிருப்பு நில வகைப்பாடு மற்றும் சாலை அமைப்புகளுக்கான தமிழ்நாடு நகர் ஊரமைப்பு இயக்ககத்தின் அனுமதி.' },
    { authority: 'உள்ளாட்சி கட்டிட அனுமதி (பஞ்சாயத்து / நகராட்சி)', desc: 'கட்டுமானத்தைத் தொடங்குவதற்கு முன் உள்ளாட்சி அமைப்பின் செயல் அலுவலரிடம் பெறப்படும் அனுமதி.' },
    { authority: 'கட்டமைப்பு நிலைத்தன்மை சான்றிதழ்', desc: 'அங்கீகரிக்கப்பட்ட சார்ட்டர்டு ஸ்ட்ரக்சுரல் இன்ஜினியர் வழங்கும் கட்டிட வடிவமைப்பு சான்றிதழ்.' },
    { authority: 'தீயணைப்பு & மீட்புத்துறை NOC', desc: '15 மீட்டருக்கு அதிகமான உயரமான அடுக்குமாடிக் குடியிருப்புகளுக்கான தடையில்லா சான்றிதழ்.' },
    { authority: 'TANGEDCO மின் இணைப்பு அனுமதி', desc: 'அங்கீகரிக்கப்பட்ட வரைபடம் மற்றும் சொத்து வரி விதிப்புடன் கூடிய நிரந்தர மின் இணைப்பு.' },
    { authority: 'குடிநீர் & கழிவுநீர் வாரிய அனுமதி', desc: 'உள்ளாட்சி அல்லது தமிழ்நாடு குடிநீர் வடிகால் வாரியத்தின் (TWAD) குடிநீர் இணைப்பு அனுமதி.' },
  ] : [
    { authority: 'DTCP / CMDA Planning Permission', desc: 'Mandatory layout and residential land use zoning clearance. DTCP applies for non-Chennai municipal/panchayat limits; CMDA for Chennai metropolitan.' },
    { authority: 'Local Body Building Permit (Panchayat / Municipality)', desc: 'Building plan approval issued by the local Town Panchayat Executive Officer or Municipal Commissioner before commencement.' },
    { authority: 'Structural Stability Certificate', desc: 'Signed certificate and structural drawing audit by a licensed Chartered Structural Engineer.' },
    { authority: 'Fire & Rescue Services NOC', desc: 'Applicable for residential structures exceeding 15 meters height or multi-dwelling complexes.' },
    { authority: 'TANGEDCO Electricity Service Connection', desc: 'Permanent power hookup application after submission of approved building plan and property tax assessment.' },
    { authority: 'TWAD / Municipal Drinking Water & Sewerage NOC', desc: 'Potable water connection sanction from local water works board.' },
  ];

  return (
    <div className="space-y-16 pb-24">
      {/* Hero Header */}
      <section className="bg-navy-gradient text-ivory-50 pt-16 pb-20 border-b border-emerald-500/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl space-y-4">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-xs font-semibold text-emerald-200 uppercase tracking-wider">
              <HardHat className="w-4 h-4 text-emerald-300" />
              Technical Construction & Engineering Masterclass
            </div>
            <h1 className="font-serif text-3xl sm:text-5xl font-bold leading-tight">
              {t('sec.construction_title')}
            </h1>
            <p className="text-sm sm:text-base text-ivory-300 leading-relaxed">
              A comprehensive blueprint covering every stage: from legal verification, material selection, and 11 civil engineering construction phases to statutory approvals.
            </p>
          </div>
        </div>
      </section>

      {/* Navigation Sub-Tabs */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-6">
        <div className="flex flex-wrap items-center justify-center gap-3 p-2 bg-white rounded-2xl shadow-luxury border border-navy-100 max-w-4xl mx-auto">
          {[
            { id: 'pre', label: 'A. Pre-Construction' },
            { id: 'materials', label: 'B. Required Materials' },
            { id: 'stages', label: 'C. 11 Construction Stages' },
            { id: 'approvals', label: 'D. Permissions & Approvals' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-midnight text-emerald-300 shadow-md scale-105'
                  : 'text-navy-700 hover:text-emerald-600'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {/* TAB A: Pre-Construction */}
      {activeTab === 'pre' && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="max-w-2xl">
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-midnight">
              Phase 1: Due Diligence Before Construction
            </h2>
            <p className="text-xs sm:text-sm text-navy-600 mt-1">
              Thorough groundwork saves up to 30% of total project expenditure and eliminates future legal hazards.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {preConstructionSteps.map((step, idx) => (
              <div key={idx} className="bg-white p-6 rounded-2xl border border-navy-100 shadow-sm hover:border-emerald-300 transition-all space-y-3">
                <div className="w-8 h-8 rounded-lg bg-white text-emerald-300 flex items-center justify-center text-xs font-bold">
                  0{idx + 1}
                </div>
                <h3 className="font-serif text-base font-bold text-midnight">
                  {step.title}
                </h3>
                <p className="text-xs sm:text-sm text-navy-600 leading-relaxed">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* TAB B: Required Materials */}
      {activeTab === 'materials' && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="max-w-2xl">
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-midnight">
              Phase 2: Standard Construction Materials Specifications
            </h2>
            <p className="text-xs sm:text-sm text-navy-600 mt-1">
              Adherence to Bureau of Indian Standards (BIS) codes ensures structural longevity exceeding 75+ years.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {buildingMaterials.map((mat, idx) => {
              const Icon = mat.icon;
              return (
                <div key={idx} className="bg-white p-6 rounded-2xl border border-navy-100 shadow-sm space-y-3 hover:shadow-md transition-all">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-700 flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-serif text-lg font-bold text-midnight">
                    {mat.name}
                  </h3>
                  <p className="text-xs sm:text-sm text-navy-600 leading-relaxed">
                    {mat.spec}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB C: 11 Construction Stages */}
      {activeTab === 'stages' && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="max-w-2xl">
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-midnight">
              Phase 3: The 11 Sequential Construction Stages
            </h2>
            <p className="text-xs sm:text-sm text-navy-600 mt-1">
              Step-by-step civil execution timeline for a standard G+1 residential bungalow.
            </p>
          </div>

          <div className="space-y-4">
            {constructionStages.map((stg) => (
              <div
                key={stg.step}
                className="bg-white p-6 rounded-2xl border border-navy-100 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 hover:border-emerald-300 transition-all"
              >
                <div className="flex items-start sm:items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-slate-50 text-emerald-300 font-serif text-lg font-bold flex items-center justify-center shrink-0">
                    {stg.step}
                  </div>
                  <div>
                    <h3 className="font-serif text-base sm:text-lg font-bold text-midnight">
                      {stg.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-navy-600 mt-0.5 leading-relaxed">
                      {stg.desc}
                    </p>
                  </div>
                </div>
                <div className="shrink-0 flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-semibold border border-emerald-200">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Quality Check</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* TAB D: Permissions & Approvals */}
      {activeTab === 'approvals' && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="max-w-2xl">
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-midnight">
              Phase 4: Statutory Permissions & Building Clearances
            </h2>
            <p className="text-xs sm:text-sm text-navy-600 mt-1">
              Understanding which approvals are mandatory based on your plot jurisdiction and property typology.
            </p>
          </div>

          {/* Location Applicability Disclaimer */}
          <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs sm:text-sm text-emerald-900 leading-relaxed">
            <strong>Applicability Notice:</strong> Not every approval is universally required. For instance, CMDA clearance applies exclusively within the Chennai Metropolitan planning boundary; elsewhere in Tamil Nadu, <strong>DTCP (Directorate of Town and Country Planning)</strong> along with Local Body (Town Panchayat / Village Panchayat) building permissions govern the construction sanction.
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {approvals.map((app, idx) => (
              <div key={idx} className="bg-white p-6 rounded-2xl border border-navy-100 shadow-sm space-y-2">
                <div className="flex items-center gap-2 text-midnight font-bold text-base">
                  <CheckSquare className="w-5 h-5 text-emerald-600" />
                  <span>{app.authority}</span>
                </div>
                <p className="text-xs sm:text-sm text-navy-600 leading-relaxed">
                  {app.desc}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Consultation CTA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-midnight rounded-3xl p-8 sm:p-12 text-ivory-50 flex flex-col md:flex-row items-center justify-between gap-6 border border-emerald-500/40">
          <div className="space-y-2 max-w-xl text-center md:text-left">
            <h3 className="font-serif text-2xl sm:text-3xl font-bold">
              Planning to Construct on Sri Ram City Layouts?
            </h3>
            <p className="text-xs sm:text-sm text-ivory-300 leading-relaxed">
              Our in-house architectural and civil engineering team provides complete turnkey assistance: plan sanctions, soil testing, DTCP compliance, and quality contractor referrals.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <Link to="/contact">
              <Button variant="gold" size="lg" rightIcon={<ArrowRight className="w-4 h-4" />}>
                Consult With Our Engineer
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};

// Helper component for icon
function LayersSquareIcon(props: any) {
  return <Building2 {...props} />;
}

