/**
 * Company welcome letter (from the handwritten pages) — company-only text.
 * Membership / scheme / recruitment lines are intentionally left out.
 */

export interface CompanyWelcome {
  badge: string;
  title: string;
  subtitle: string;
  greeting: string;
  greetingClosing: string;
  adviceTitle: string;
  advice: string[];
  believeTitle: string;
  believePoints: { title: string; text: string }[];
  blessing: string;
  signature: string;
}

export const COMPANY_WELCOME_TA: CompanyWelcome = {
  badge: 'வரவேற்பு செய்தி',
  title: 'உங்கள் கனவை நனவாக்குவோம்',
  subtitle: 'ஸ்ரீ ராம் சிட்டி ஹோம் டெவலப்பர்ஸ் உங்களை அன்புடன் வரவேற்கிறது',
  greeting: 'பிரபஞ்சத்தில் முதன்மையாய், எழில்மிகு பூமிப்பந்தின் மீது தவழ்ந்து கொண்டிருக்கும் இந்தியாவின் அழகான தமிழ்நாட்டில், உன் வாழ்க்கையையும் உன் எதிர்கால வாழ்க்கையையும் சந்ததியினரையும் அனைவரும் வாழ்த்தும் வாழ்க்கையாக வாழ்ந்திட வேண்டும் என வாழ்த்துகிறோம்!',
  greetingClosing: 'இந்த அற்புத பிரபஞ்சத்தின் ஆசியோடு உங்களை வரவேற்கிறோம். வருக! வருக!! வாழ்த்துக்கள்!!!',
  adviceTitle: 'நினைவில் கொள்ளுங்கள்',
  advice: [
    'கடந்து போன வாழ்க்கையை நினைத்து வருந்தாதே!',
    'இனிவரும் நாளில் சொர்க்கம் போல வாழ்வேன் என தினம் தினம் ஏங்கித் துன்பப்படாதே!',
    'நிஜ வாழ்க்கையில் சொர்க்க வாழ்க்கையாக வாழ முயற்சி செய்! வெற்றி பெறு!!',
  ],
  believeTitle: 'வெற்றிக்கான நான்கு படிகள்',
  believePoints: [
    {
      title: 'முதலில் உன்னை நம்பு',
      text: 'உண்மையாக முதலில் உன்னை நம்பு; அப்போது பிறரும் உன்னை நம்புவார்கள்.',
    },
    {
      title: 'உழைப்பின் மீது நம்பிக்கை வை',
      text: 'உன் உழைப்பின் மீது நம்பிக்கை வை; அந்த உழைப்பு உன்னை நம்பிக்கைக்குரியவனாக மாற்றும்.',
    },
    {
      title: 'உண்மையும் உழைப்பும்',
      text: 'உண்மையும் உழைப்பும் இணைந்த பணிகளே வெற்றியாகும்.',
    },
    {
      title: 'ஒருமித்த சிந்தனையின் வலிமை',
      text: 'ஒருமித்த சிந்தனையுடையவர்கள் இணையும்போது மிகப் பெரிய வெற்றியை அடைந்து, உலகிற்கே அடையாளம் காட்டுவார்கள்.',
    },
  ],
  blessing: 'இவ்வையகம் வாழ்த்தும்படி உயர்ந்து வாழ, உங்களை "ஸ்ரீ ராம் சிட்டி ஹோம் டெவலப்பர்ஸ்" சார்பாக வாழ்த்துகிறோம்.',
  signature: 'இங்ஙனம் – ஸ்ரீ ராம் சிட்டி ஹோம் டெவலப்பர்ஸ்',
};

export const COMPANY_WELCOME_EN: CompanyWelcome = {
  badge: 'Welcome Message',
  title: 'Let’s Turn Your Dream Into Reality',
  subtitle: 'Sri Ram City Home Developers warmly welcomes you',
  greeting: 'Across the universe, upon the beautiful Earth, in the lovely Tamil Nadu of India — we bless you to live a life, today and in the years ahead, that your family and generations to come, and everyone around you, will celebrate.',
  greetingClosing: 'With the blessings of this wonderful universe, we welcome you. Welcome! Welcome!! Congratulations!!!',
  adviceTitle: 'Remember',
  advice: [
    'Do not grieve over the life that has already passed!',
    'Do not suffer every day longing to “live like heaven someday”!',
    'Strive to live a heavenly life in real life! Win it!!',
  ],
  believeTitle: 'Four Steps To Success',
  believePoints: [
    {
      title: 'Believe in yourself first',
      text: 'Sincerely believe in yourself first; then others will believe in you too.',
    },
    {
      title: 'Trust your hard work',
      text: 'Have faith in your effort; that effort will make you a person others can trust.',
    },
    {
      title: 'Truth and hard work',
      text: 'Work that joins truth and hard work is the work that becomes success.',
    },
    {
      title: 'The power of like-minded people',
      text: 'When people who think alike come together, they achieve a very big success and show it to the whole world.',
    },
  ],
  blessing: 'So that you rise and live a life the whole world applauds, we bless you on behalf of “Sri Ram City Home Developers”.',
  signature: 'Yours sincerely – Sri Ram City Home Developers',
};

export const COMPANY_WELCOME_HI: CompanyWelcome = {
  badge: 'स्वागत संदेश',
  title: 'आइए आपके सपने को हकीकत बनाएँ',
  subtitle: 'श्री राम सिटी होम डेवलपर्स आपका हार्दिक स्वागत करता है',
  greeting: 'ब्रह्मांड में, सुंदर पृथ्वी पर, भारत के मनमोहक तमिलनाडु में — हम आशीर्वाद देते हैं कि आप आज और आने वाले वर्षों में ऐसा जीवन जिएँ, जिसकी आपका परिवार, आने वाली पीढ़ियाँ और आपके आस-पास सभी लोग सराहना करें।',
  greetingClosing: 'इस अद्भुत ब्रह्मांड के आशीर्वाद के साथ हम आपका स्वागत करते हैं। स्वागत है! स्वागत है!! शुभकामनाएँ!!!',
  adviceTitle: 'याद रखें',
  advice: [
    'बीते हुए जीवन पर शोक न करें!',
    'किसी दिन “स्वर्ग जैसा जीवन जिऊँगा” इस चाहत में रोज़ दुखी न रहें!',
    'वास्तविक जीवन में स्वर्ग जैसा जीवन जीने का प्रयास करें! उसे जीतें!!',
  ],
  believeTitle: 'सफलता के चार चरण',
  believePoints: [
    {
      title: 'सबसे पहले स्वयं पर विश्वास करें',
      text: 'सच्चे मन से पहले स्वयं पर विश्वास करें; तब दूसरे भी आप पर विश्वास करेंगे।',
    },
    {
      title: 'अपनी मेहनत पर भरोसा रखें',
      text: 'अपने प्रयास पर विश्वास रखें; वही प्रयास आपको ऐसा व्यक्ति बनाएगा जिस पर दूसरे भरोसा कर सकें।',
    },
    {
      title: 'सच्चाई और मेहनत',
      text: 'जिस कार्य में सच्चाई और मेहनत मिलती हैं, वही कार्य सफलता बनता है।',
    },
    {
      title: 'समान सोच वालों की शक्ति',
      text: 'जब समान सोच वाले लोग एक साथ आते हैं, तो वे बहुत बड़ी सफलता पाते हैं और पूरी दुनिया को दिखाते हैं।',
    },
  ],
  blessing: 'ताकि आप ऐसे ऊँचे उठें और ऐसा जीवन जिएँ जिसकी पूरी दुनिया सराहना करे, हम “श्री राम सिटी होम डेवलपर्स” की ओर से आपको आशीर्वाद देते हैं।',
  signature: 'भवदीय – श्री राम सिटी होम डेवलपर्स',
};
