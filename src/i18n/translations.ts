import type { LanguageCode } from '../types/domain';

export const LANGUAGE_LABELS: Record<LanguageCode, string> = {
  en: 'English',
  kn: 'ಕನ್ನಡ (Kannada)',
  hi: 'हिन्दी (Hindi)',
};

export interface TranslationDictionary {
  brandName: string;
  brandSubtitle: string;
  institutionName: string;
  heroHeadline: string;
  heroSupporting: string;
  exploreCta: string;
  loginCta: string;
  disclaimerBanner: string;
  offlineBanner: string;
  demoBanner: string;
  nav: {
    dashboard: string;
    alerts: string;
    map: string;
    sos: string;
    shelters: string;
    reports: string;
    preparedness: string;
    family: string;
    aiAssistant: string;
    notifications: string;
    profile: string;
    assignedIncidents: string;
    incidentMap: string;
    responseHistory: string;
    alertManagement: string;
    incidentManagement: string;
    responderManagement: string;
    shelterManagement: string;
    analytics: string;
    userManagement: string;
    roleManagement: string;
    systemConfig: string;
    integrationSettings: string;
    auditLogs: string;
    systemHealth: string;
    logout: string;
  };
  common: {
    search: string;
    save: string;
    cancel: string;
    submit: string;
    reset: string;
    loading: string;
    emergencyHelplineLabel: string;
    aiDisclaimer: string;
    translationNotice: string;
  };
}

export const TRANSLATIONS: Record<LanguageCode, TranslationDictionary> = {
  en: {
    brandName: 'DisasterGuard',
    brandSubtitle: 'Smart Disaster Preparedness and Emergency Response System',
    institutionName: 'K S Institute of Technology',
    heroHeadline: 'Be Prepared. Stay Informed. Stay Safe.',
    heroSupporting:
      'DisasterGuard brings disaster alerts, emergency assistance, shelter discovery, and preparedness resources together in one platform.',
    exploreCta: 'Explore DisasterGuard',
    loginCta: 'Login / Get Started',
    disclaimerBanner:
      'DisasterGuard is a disaster preparedness and coordination platform and does not replace official government emergency services. In immediate danger, call 112 or local emergency services.',
    offlineBanner:
      'Offline Mode — Live alerts and SOS dispatch are unavailable without network connectivity. Cached preparedness guides and saved emergency contacts remain accessible.',
    demoBanner:
      'Demo Mode Active (Simulated College Presentation Data) — Not connected to live emergency dispatch or official public alerts.',
    nav: {
      dashboard: 'Dashboard',
      alerts: 'Alerts',
      map: 'Disaster Map',
      sos: 'SOS Assistance',
      shelters: 'Shelters & Resources',
      reports: 'Community Reports',
      preparedness: 'Preparedness',
      family: 'Family Safety',
      aiAssistant: 'AI Assistant',
      notifications: 'Notifications',
      profile: 'Profile',
      assignedIncidents: 'Assigned Incidents',
      incidentMap: 'Incident Map',
      responseHistory: 'Response History',
      alertManagement: 'Alert Management',
      incidentManagement: 'Incident Management',
      responderManagement: 'Responder Management',
      shelterManagement: 'Shelter Management',
      analytics: 'Analytics',
      userManagement: 'User Management',
      roleManagement: 'Role Management',
      systemConfig: 'System Configuration',
      integrationSettings: 'Integration Settings',
      auditLogs: 'Audit Logs',
      systemHealth: 'System Health',
      logout: 'Sign Out',
    },
    common: {
      search: 'Search',
      save: 'Save',
      cancel: 'Cancel',
      submit: 'Submit',
      reset: 'Reset',
      loading: 'Loading...',
      emergencyHelplineLabel: 'Official Emergency Helplines',
      aiDisclaimer: 'AI-generated preparedness guidance — verify critical instructions with official authorities.',
      translationNotice: 'Interface translated for accessibility; safety-critical guidance should follow official bulletins.',
    },
  },
  kn: {
    brandName: 'DisasterGuard',
    brandSubtitle: 'ಸ್ಮಾರ್ಟ್ ವಿಪತ್ತು ಸಿದ್ಧತೆ ಮತ್ತು ತುರ್ತು ಪ್ರತಿಕ್ರಿಯೆ ವ್ಯವಸ್ಥೆ',
    institutionName: 'K S Institute of Technology',
    heroHeadline: 'ಸಿದ್ಧರಾಗಿರಿ. ಮಾಹಿತಿ ಪಡೆಯಿರಿ. ಸುರಕ್ಷಿತವಾಗಿರಿ.',
    heroSupporting:
      'DisasterGuard ವಿಪತ್ತು ಎಚ್ಚರಿಕೆಗಳು, ತುರ್ತು ನೆರವು, ಆಶ್ರಯ ಕೇಂದ್ರ ಹುಡುಕಾಟ ಮತ್ತು ಸಿದ್ಧತಾ ಮಾರ್ಗದರ್ಶಿಗಳನ್ನು ಒಂದೇ ವೇದಿಕೆಯಲ್ಲಿ ನೀಡುತ್ತದೆ.',
    exploreCta: 'DisasterGuard ವೀಕ್ಷಿಸಿ',
    loginCta: 'ಲಾಗಿನ್ / ಪ್ರಾರಂಭಿಸಿ',
    disclaimerBanner:
      'DisasterGuard ಒಂದು ಸಿದ್ಧತೆ ಮತ್ತು ಸಮನ್ವಯ ವೇದಿಕೆಯಾಗಿದ್ದು, ಅಧಿಕೃತ ತುರ್ತು ಸೇವೆಗಳಿಗೆ ಬದಲಿಯಾಗಿಲ್ಲ. ತಕ್ಷಣದ ಅಪಾಯದಲ್ಲಿ 112 ಗೆ ಕರೆ ಮಾಡಿ.',
    offlineBanner:
      'ಆಫ್‌ಲೈನ್ ಸ್ಥಿತಿ — ನೆಟ್‌ವರ್ಕ್ ಇಲ್ಲದೆ ಲೈವ್ ಎಚ್ಚರಿಕೆಗಳು ಮತ್ತು SOS ಲಭ್ಯವಿಲ್ಲ. ಸಂಗ್ರಹಿಸಿದ ಮಾರ್ಗದರ್ಶಿಗಳು ಮತ್ತು ತುರ್ತು ಸಂಪರ್ಕಗಳು ಲಭ್ಯವಿವೆ.',
    demoBanner:
      'ಡೆಮೊ ಮೋಡ್ ಸಕ್ರಿಯವಾಗಿದೆ (ಅನುಕರಿಸಿದ ಪ್ರದರ್ಶನ ಡೇಟಾ) — ನಿಜವಾದ ತುರ್ತು ರವಾನೆಗೆ ಸಂಪರ್ಕ ಹೊಂದಿಲ್ಲ.',
    nav: {
      dashboard: 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್',
      alerts: 'ಎಚ್ಚರಿಕೆಗಳು',
      map: 'ವಿಪತ್ತು ನಕ್ಷೆ',
      sos: 'SOS ನೆರವು',
      shelters: 'ಆಶ್ರಯಗಳು ಮತ್ತು ಸಂಪನ್ಮೂಲಗಳು',
      reports: 'ಸಮುದಾಯ ವರದಿಗಳು',
      preparedness: 'ಸಿದ್ಧತೆ',
      family: 'ಕುಟುಂಬ ಸುರಕ್ಷತೆ',
      aiAssistant: 'AI ಸಹಾಯಕ',
      notifications: 'ಸೂಚನೆಗಳು',
      profile: 'ಪ್ರೊಫೈಲ್',
      assignedIncidents: 'ನಿಯೋಜಿತ ಘಟನೆಗಳು',
      incidentMap: 'ಘಟನೆ ನಕ್ಷೆ',
      responseHistory: 'ಪ್ರತಿಕ್ರಿಯೆ ಇತಿಹಾಸ',
      alertManagement: 'ಎಚ್ಚರಿಕೆ ನಿರ್ವಹಣೆ',
      incidentManagement: 'ಘಟನೆ ನಿರ್ವಹಣೆ',
      responderManagement: 'ಪ್ರತಿಕ್ರಿಯೆದಾರರ ನಿರ್ವಹಣೆ',
      shelterManagement: 'ಆಶ್ರಯ ನಿರ್ವಹಣೆ',
      analytics: 'ವಿಶ್ಲೇಷಣೆ',
      userManagement: 'ಬಳಕೆದಾರ ನಿರ್ವಹಣೆ',
      roleManagement: 'ಪಾತ್ರ ನಿರ್ವಹಣೆ',
      systemConfig: 'ವ್ಯವಸ್ಥೆ ಸಂರಚನೆ',
      integrationSettings: 'ಸಂಯೋಜನೆ ಸೆಟ್ಟಿಂಗ್‌ಗಳು',
      auditLogs: 'ಲೆಕ್ಕಪರಿಶೋಧನಾ ದಾಖಲೆಗಳು',
      systemHealth: 'ವ್ಯವಸ್ಥೆಯ ಆರೋಗ್ಯ',
      logout: 'ಸೈನ್ ಔಟ್',
    },
    common: {
      search: 'ಹುಡುಕಿ',
      save: 'ಉಳಿಸಿ',
      cancel: 'ರದ್ದುಮಾಡಿ',
      submit: 'ಸಲ್ಲಿಸಿ',
      reset: 'ಮರುಹೊಂದಿಸಿ',
      loading: 'ಲೋಡ್ ಆಗುತ್ತಿದೆ...',
      emergencyHelplineLabel: 'ಅಧಿಕೃತ ತುರ್ತು ಸಹಾಯವಾಣಿಗಳು',
      aiDisclaimer: 'AI ಸಿದ್ಧತಾ ಮಾರ್ಗದರ್ಶನ — ಅಧಿಕೃತ ಪ್ರಕಟಣೆಗಳೊಂದಿಗೆ ದೃಢೀಕರಿಸಿ.',
      translationNotice: 'ಸುರಕ್ಷತಾ-ಮುಖ್ಯ ಮಾರ್ಗದರ್ಶನಗಳನ್ನು ಅಧಿಕೃತ ಬುಲೆಟಿನ್‌ಗಳೊಂದಿಗೆ ಪರಿಶೀಲಿಸಬೇಕು.',
    },
  },
  hi: {
    brandName: 'DisasterGuard',
    brandSubtitle: 'स्मार्ट आपदा तैयारी और आपातकालीन प्रतिक्रिया प्रणाली',
    institutionName: 'K S Institute of Technology',
    heroHeadline: 'तैयार रहें। सूचित रहें। सुरक्षित रहें।',
    heroSupporting:
      'DisasterGuard आपदा अलर्ट, आपातकालीन सहायता, आश्रय खोज और तैयारी संसाधनों को एक मंच पर एक साथ लाता है।',
    exploreCta: 'DisasterGuard देखें',
    loginCta: 'लॉगिन / शुरू करें',
    disclaimerBanner:
      'DisasterGuard एक तैयारी और समन्वय मंच है और आधिकारिक आपातकालीन सेवाओं का स्थान नहीं लेता। तत्काल खतरे में 112 पर कॉल करें।',
    offlineBanner:
      'ऑफ़लाइन मोड — नेटवर्क के बिना लाइव अलर्ट और SOS उपलब्ध नहीं हैं। सहेजी गई तैयारी मार्गदर्शिकाएँ और संपर्क उपलब्ध हैं।',
    demoBanner:
      'डेमो मोड सक्रिय (सिम्युलेटेड प्रस्तुति डेटा) — वास्तविक आपातकालीन प्रेषण से जुड़ा नहीं है।',
    nav: {
      dashboard: 'डैशबोर्ड',
      alerts: 'अलर्ट',
      map: 'आपदा मानचित्र',
      sos: 'SOS सहायता',
      shelters: 'आश्रय और संसाधन',
      reports: 'सामुदायिक रिपोर्ट',
      preparedness: 'तैयारी केंद्र',
      family: 'पारिवारिक सुरक्षा',
      aiAssistant: 'AI सहायक',
      notifications: 'सूचनाएँ',
      profile: 'प्रोफ़ाइल',
      assignedIncidents: 'निर्दिष्ट घटनाएँ',
      incidentMap: 'घटना मानचित्र',
      responseHistory: 'प्रतिक्रिया इतिहास',
      alertManagement: 'अलर्ट प्रबंधन',
      incidentManagement: 'घटना प्रबंधन',
      responderManagement: 'प्रतिक्रियाकर्ता प्रबंधन',
      shelterManagement: 'आश्रय प्रबंधन',
      analytics: 'विश्लेषण',
      userManagement: 'उपयोगकर्ता प्रबंधन',
      roleManagement: 'भूमिका प्रबंधन',
      systemConfig: 'सिस्टम कॉन्फ़िगरेशन',
      integrationSettings: 'एकीकरण सेटिंग्स',
      auditLogs: 'ऑडिट लॉग',
      systemHealth: 'सिस्टम स्वास्थ्य',
      logout: 'साइन आउट',
    },
    common: {
      search: 'खोजें',
      save: 'सहेजें',
      cancel: 'रद्द करें',
      submit: 'सबमिट करें',
      reset: 'रीसेट',
      loading: 'लोड हो रहा है...',
      emergencyHelplineLabel: 'आधिकारिक आपातकालीन हेल्पलाइन',
      aiDisclaimer: 'AI-जनित मार्गदर्शन — महत्वपूर्ण निर्देशों की आधिकारिक स्रोतों से पुष्टि करें।',
      translationNotice: 'सुरक्षा-संवेदनशील अनुवादों का आधिकारिक दिशानिर्देशों से सत्यापन आवश्यक है।',
    },
  },
};
