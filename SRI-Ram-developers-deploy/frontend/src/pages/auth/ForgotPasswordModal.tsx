import React from 'react';
import { Mail } from 'lucide-react';
import { Modal } from '../../components/common/Modal';
import { Button } from '../../components/common/Button';
import { useLanguage } from '../../context/LanguageContext';

interface ForgotPasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ForgotPasswordModal: React.FC<ForgotPasswordModalProps> = ({ isOpen, onClose }) => {
  const { language } = useLanguage();
  const message = language === 'ta'
    ? { title: 'கடவுச்சொல் உதவி', subtitle: 'உங்கள் கணக்கை மீட்டெடுக்க உதவி', body: 'இந்த போர்ட்டலில் தானியங்கி கடவுச்சொல் மீட்டமைப்பு இன்னும் கிடைக்கவில்லை. அணுகலை மீட்டமைக்க நிறுவன நிர்வாகியைத் தொடர்புகொள்ளவும்.', action: 'சரி' }
    : language === 'hi'
      ? { title: 'पासवर्ड सहायता', subtitle: 'खाता पुनर्प्राप्ति में सहायता', body: 'इस पोर्टल में स्वचालित पासवर्ड रीसेट अभी उपलब्ध नहीं है। पहुँच रीसेट करने के लिए कंपनी प्रशासक से संपर्क करें।', action: 'ठीक है' }
      : { title: 'Password assistance', subtitle: 'Help recovering your account', body: 'Automated password recovery is not available in this portal yet. Please contact your company administrator to reset your access.', action: 'Understood' };

  return <Modal isOpen={isOpen} onClose={onClose} title={message.title} subtitle={message.subtitle} size="sm">
    <div className="space-y-5 py-2">
      <div className="flex h-12 w-12 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-[#065f46]"><Mail className="h-5 w-5" /></div>
      <p className="text-sm leading-relaxed text-slate-700">{message.body}</p>
      <div className="flex justify-end"><Button variant="gold" size="sm" onClick={onClose}>{message.action}</Button></div>
    </div>
  </Modal>;
};
