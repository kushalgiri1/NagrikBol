import type { Category, Language, Urgency } from "./types";

export interface ReportCopy {
  languageTitle: string;
  languageSubtitle: string;
  languageNote: string;
  back: string;
  stepSpeak: string;
  stepReview: string;
  stepConfirm: string;
  speakTitle: string;
  speakSubtitle: string;
  modeSpeak: string;
  modeText: string;
  typeTitle: string;
  typeSubtitle: string;
  exampleHeading: string;
  examples: string[];
  micIdle: string;
  micListening: string;
  micStop: string;
  micHint: string;
  typeInstead: string;
  useVoice: string;
  typeLabel: string;
  typePlaceholder: string;
  continue: string;
  clear: string;
  unsupportedTitle: string;
  unsupportedBody: string;
  micDenied: string;
  noSpeech: string;
  listenError: string;
  reading: string;
  reviewTitle: string;
  reviewSubtitle: string;
  reviewNote: string;
  edit: string;
  save: string;
  cancel: string;
  add: string;
  extractError: string;
  reviewHint: string;
  categoryLabel: string;
  descriptionLabel: string;
  locationLabel: string;
  durationLabel: string;
  urgencyLabel: string;
  missingTag: string;
  needCategory: string;
  needLocation: string;
  needDuration: string;
  needUrgency: string;
  needDescription: string;
  locationPlaceholder: string;
  durationPlaceholder: string;
  addPhoto: string;
  photoHint: string;
  photoLimit: string;
  photoFailed: string;
  removePhoto: string;
  continueToSummary: string;
  summaryTitle: string;
  summarySubtitle: string;
  summaryCheck: string;
  summaryHint: string;
  submit: string;
  submitting: string;
  disclaimer: string;
  successTitle: string;
  successBody: string;
  reference: string;
  copy: string;
  copied: string;
  goDashboard: string;
  reportAnother: string;
  successNote: string;
  noPhotos: string;
  durationOptions: string[];
}

const en: ReportCopy = {
  languageTitle: "Choose your language",
  languageSubtitle: "Speak or write in the language you are most comfortable with.",
  languageNote: "You can mix languages — we will understand it.",
  back: "Back",
  stepSpeak: "Speak",
  stepReview: "Review",
  stepConfirm: "Confirm",
  speakTitle: "What's the problem?",
  speakSubtitle: "Press the mic and describe the issue in your own words.",
  modeSpeak: "Speak",
  modeText: "Write",
  typeTitle: "Write your complaint",
  typeSubtitle: "Type it the way you would say it — one or two sentences is enough.",
  exampleHeading: "Try an example",
  examples: [
    "There is a large pothole outside the school gate, two-wheelers keep skidding.",
    "Garbage has been lying in our lane for a week and it smells terrible.",
    "The streetlight near the bus stop has been off for three days.",
  ],
  micIdle: "Tap to speak",
  micListening: "Listening…",
  micStop: "Tap to stop",
  micHint: "Speak naturally — a few sentences is enough.",
  typeInstead: "Can't speak? Type instead",
  useVoice: "Use voice instead",
  typeLabel: "Describe the complaint",
  typePlaceholder: "e.g. There is a large pothole near the school gate since last week.",
  continue: "Continue",
  clear: "Clear",
  unsupportedTitle: "Voice input isn't available in this browser",
  unsupportedBody:
    "No problem — type your complaint below. Voice works best in Chrome, Edge or Safari.",
  micDenied: "Microphone access was blocked. Allow it in your browser, or type instead.",
  noSpeech: "We didn't hear anything. Please try again or type your complaint.",
  listenError: "Voice input stopped unexpectedly. Try again or type instead.",
  reading: "Reading your complaint…",
  reviewTitle: "Here's what we understood",
  reviewSubtitle: "Everything is editable. Correct anything that isn't right.",
  reviewNote: "Extracted from your words — nothing is added on your behalf.",
  edit: "Edit",
  save: "Save",
  cancel: "Cancel",
  add: "Add",
  extractError: "We couldn't read that just now. Please try again.",
  reviewHint: "Answer the highlighted questions to continue.",
  categoryLabel: "Issue category",
  descriptionLabel: "Complaint",
  locationLabel: "Location",
  durationLabel: "Ongoing for",
  urgencyLabel: "Urgency",
  missingTag: "Needs your input",
  needCategory: "Which of these best describes the issue?",
  needLocation: "Where exactly is it? Add an area, street or landmark.",
  needDuration: "How long has this been happening?",
  needUrgency: "How urgent is it?",
  needDescription: "Please describe the problem in a few words.",
  locationPlaceholder: "e.g. Paud Road, near Kothrud bus stop",
  durationPlaceholder: "e.g. 3 days",
  addPhoto: "Add photographs",
  photoHint: "Optional · up to 3 photos · JPG or PNG",
  photoLimit: "You can add up to 3 photos.",
  photoFailed: "That photo could not be read. Please try a JPG or PNG image.",
  removePhoto: "Remove photo",
  continueToSummary: "Review summary",
  summaryTitle: "Check before submitting",
  summarySubtitle: "This is how your complaint will be recorded in this demo.",
  summaryCheck: "I confirm these details are correct.",
  summaryHint: "A reference ID is generated once you confirm.",
  submit: "Submit complaint",
  submitting: "Submitting…",
  disclaimer:
    "Hackathon prototype. This complaint is not officially filed with any municipal corporation.",
  successTitle: "Complaint recorded",
  successBody:
    "Your complaint is saved in the NagrikBol demo database and is visible to the authority dashboard.",
  reference: "Reference ID",
  copy: "Copy",
  copied: "Copied",
  goDashboard: "Go to my complaints",
  reportAnother: "Report another issue",
  successNote:
    "Simulated workflow: status changes are made by a demo authority account, not a real municipal body.",
  noPhotos: "No photographs added",
  durationOptions: ["Today", "2–3 days", "About a week", "More than a month", "Not sure"],
};

const mr: ReportCopy = {
  languageTitle: "तुमची भाषा निवडा",
  languageSubtitle: "ज्या भाषेत बोलायला किंवा लिहायला सोपे वाटते ती निवडा.",
  languageNote: "तुम्ही भाषा मिसळून बोलू शकता — आम्ही समजून घेऊ.",
  back: "मागे",
  stepSpeak: "बोला",
  stepReview: "तपासा",
  stepConfirm: "पुष्टी",
  speakTitle: "काय अडचण आहे?",
  speakSubtitle: "माइक दाबा आणि तुमच्या शब्दांत समस्या सांगा.",
  modeSpeak: "बोला",
  modeText: "लिहा",
  typeTitle: "तुमची तक्रार लिहा",
  typeSubtitle: "जसे बोलाल तसेच लिहा — दोन-तीन वाक्ये पुरेशी आहेत.",
  exampleHeading: "उदाहरण वापरून पहा",
  examples: [
    "शाळेच्या गेटसमोर मोठा खड्डा आहे, दुचाकी घसरते.",
    "आमच्या गल्लीत आठवड्यापासून कचरा साचला आहे, खूप दुर्गंध येतो.",
    "बस थांब्याजवळची स्ट्रीट लाइट तीन दिवसांपासून बंद आहे.",
  ],
  micIdle: "बोलण्यासाठी दाबा",
  micListening: "ऐकत आहे…",
  micStop: "थांबवण्यासाठी दाबा",
  micHint: "सहज बोला — दोन-तीन वाक्ये पुरेशी आहेत.",
  typeInstead: "बोलता येत नाही? लिहा",
  useVoice: "आवाजाने बोला",
  typeLabel: "तुमची तक्रार लिहा",
  typePlaceholder: "उदा. शाळेच्या गेटजवळ गेल्या आठवड्यापासून मोठा खड्डा आहे.",
  continue: "पुढे जा",
  clear: "साफ करा",
  unsupportedTitle: "या ब्राउझरमध्ये आवाज ओळख उपलब्ध नाही",
  unsupportedBody:
    "काळजी करू नका — खाली तुमची तक्रार लिहा. Chrome, Edge किंवा Safari मध्ये आवाज सुविधा चालते.",
  micDenied: "माइकची परवानगी नाकारली गेली. ब्राउझरमध्ये परवानगी द्या किंवा लिहा.",
  noSpeech: "आवाज ऐकू आला नाही. पुन्हा प्रयत्न करा किंवा तक्रार लिहा.",
  listenError: "आवाज ओळख अचानक थांबली. पुन्हा प्रयत्न करा किंवा लिहा.",
  reading: "तुमची तक्रार वाचत आहे…",
  reviewTitle: "आम्ही हे समजून घेतले",
  reviewSubtitle: "प्रत्येक माहिती बदलता येते. चूक असेल तर दुरुस्त करा.",
  reviewNote: "तुमच्या शब्दांतून माहिती काढली आहे — आम्ही काहीही स्वतः जोडले नाही.",
  edit: "बदला",
  save: "जतन करा",
  cancel: "रद्द",
  add: "जोडा",
  extractError: "आता तक्रार वाचता आली नाही. कृपया पुन्हा प्रयत्न करा.",
  reviewHint: "पुढे जाण्यासाठी खालील प्रश्नांची उत्तरे द्या.",
  categoryLabel: "समस्येचा प्रकार",
  descriptionLabel: "तक्रार",
  locationLabel: "ठिकाण",
  durationLabel: "किती दिवसांपासून",
  urgencyLabel: "तातडी",
  missingTag: "तुमची माहिती आवश्यक",
  needCategory: "खालीलपैकी कोणती समस्या आहे?",
  needLocation: "जागा नेमकी कुठे आहे? परिसर, रस्ता किंवा खुण सांगा.",
  needDuration: "ही समस्या किती दिवसांपासून आहे?",
  needUrgency: "किती तातडीचे आहे?",
  needDescription: "कृपया समस्या थोडक्यात सांगा.",
  locationPlaceholder: "उदा. पौड रोड, कोथरूड बस थांब्याजवळ",
  durationPlaceholder: "उदा. ३ दिवस",
  addPhoto: "फोटो जोडा",
  photoHint: "पर्यायी · जास्तीत जास्त ३ फोटो · JPG किंवा PNG",
  photoLimit: "जास्तीत जास्त ३ फोटो जोडता येतात.",
  photoFailed: "हा फोटो उघडता आला नाही. कृपया JPG किंवा PNG फोटो वापरा.",
  removePhoto: "फोटो काढा",
  continueToSummary: "माहिती तपासा",
  summaryTitle: "पाठवण्यापूर्वी तपासा",
  summarySubtitle: "या डेमोमध्ये तुमची तक्रार अशी नोंदवली जाईल.",
  summaryCheck: "वरील माहिती बरोबर असल्याची मी पुष्टी करतो/करते.",
  summaryHint: "पुष्टी केल्यावर संदर्भ क्रमांक तयार होईल.",
  submit: "तक्रार नोंदवा",
  submitting: "नोंदवत आहे…",
  disclaimer:
    "हॅकाथॉन प्रोटोटाइप. ही तक्रार कोणत्याही महानगरपालिकेकडे अधिकृतपणे दाखल होत नाही.",
  successTitle: "तक्रार नोंदवली गेली",
  successBody:
    "तुमची तक्रार नागरिकबोल डेमो डेटाबेसमध्ये साठवली आहे आणि प्राधिकरण डॅशबोर्डवर दिसते.",
  reference: "संदर्भ क्रमांक",
  copy: "कॉपी करा",
  copied: "कॉपी झाले",
  goDashboard: "माझ्या तक्रारी पहा",
  reportAnother: "अजून एक तक्रार नोंदवा",
  successNote:
    "सिम्युलेटेड प्रक्रिया: स्थिती बदल डेमो प्राधिकरण खात्याकडून होतात, खऱ्या महानगरपालिकेकडून नाही.",
  noPhotos: "फोटो जोडलेले नाहीत",
  durationOptions: ["आजपासून", "२–३ दिवस", "सुमारे आठवडा", "महिन्यापेक्षा जास्त", "माहित नाही"],
};

const hi: ReportCopy = {
  languageTitle: "अपनी भाषा चुनें",
  languageSubtitle: "जिस भाषा में बोलना या लिखना आसान हो, उसे चुनें.",
  languageNote: "आप भाषाएँ मिलाकर भी बोल सकते हैं — हम समझ लेंगे.",
  back: "पीछे",
  stepSpeak: "बोलें",
  stepReview: "जाँचें",
  stepConfirm: "पुष्टि",
  speakTitle: "क्या समस्या है?",
  speakSubtitle: "माइक दबाएँ और अपने शब्दों में समस्या बताएँ.",
  modeSpeak: "बोलें",
  modeText: "लिखें",
  typeTitle: "अपनी शिकायत लिखें",
  typeSubtitle: "जैसे बोलेंगे वैसे ही लिखें — दो-तीन वाक्य पर्याप्त हैं.",
  exampleHeading: "उदाहरण आज़माएँ",
  examples: [
    "स्कूल गेट के सामने बड़ा गड्ढा है, दोपहिया फिसलते हैं.",
    "हमारी गली में एक हफ्ते से कूड़ा पड़ा है, बहुत बदबू आ रही है.",
    "बस स्टॉप के पास स्ट्रीट लाइट तीन दिन से बंद है.",
  ],
  micIdle: "बोलने के लिए दबाएँ",
  micListening: "सुन रहे हैं…",
  micStop: "रोकने के लिए दबाएँ",
  micHint: "सहज बोलें — दो-तीन वाक्य पर्याप्त हैं.",
  typeInstead: "बोल नहीं सकते? लिखें",
  useVoice: "आवाज़ से बोलें",
  typeLabel: "अपनी शिकायत लिखें",
  typePlaceholder: "जैसे स्कूल गेट के पास पिछले हफ्ते से बड़ा गड्ढा है.",
  continue: "आगे बढ़ें",
  clear: "साफ़ करें",
  unsupportedTitle: "इस ब्राउज़र में आवाज़ पहचान उपलब्ध नहीं है",
  unsupportedBody:
    "चिंता न करें — नीचे अपनी शिकायत लिखें. Chrome, Edge या Safari में आवाज़ सुविधा चलती है.",
  micDenied: "माइक की अनुमति नहीं मिली. ब्राउज़र में अनुमति दें या लिखें.",
  noSpeech: "कुछ सुनाई नहीं दिया. फिर कोशिश करें या शिकायत लिखें.",
  listenError: "आवाज़ पहचान रुक गई. फिर कोशिश करें या लिखें.",
  reading: "आपकी शिकायत पढ़ रहे हैं…",
  reviewTitle: "हमने यह समझा",
  reviewSubtitle: "हर जानकारी बदली जा सकती है. गलती हो तो सुधारें.",
  reviewNote: "जानकारी आपके शब्दों से निकाली गई है — हमने कुछ जोड़ा नहीं है.",
  edit: "बदलें",
  save: "सहेजें",
  cancel: "रद्द करें",
  add: "जोड़ें",
  extractError: "अभी शिकायत पढ़ी नहीं जा सकी. कृपया फिर कोशिश करें.",
  reviewHint: "आगे बढ़ने के लिए नीचे दिए सवालों के जवाब दें.",
  categoryLabel: "समस्या का प्रकार",
  descriptionLabel: "शिकायत",
  locationLabel: "स्थान",
  durationLabel: "कितने समय से",
  urgencyLabel: "तात्कालिकता",
  missingTag: "आपकी जानकारी चाहिए",
  needCategory: "इनमें से कौन-सी समस्या है?",
  needLocation: "जगह ठीक कहाँ है? इलाका, सड़क या कोई निशान बताएँ.",
  needDuration: "यह समस्या कितने समय से है?",
  needUrgency: "कितनी जरूरी है?",
  needDescription: "कृपया समस्या थोड़े शब्दों में बताएँ.",
  locationPlaceholder: "जैसे पौड रोड, कोथरुड बस स्टॉप के पास",
  durationPlaceholder: "जैसे 3 दिन",
  addPhoto: "फोटो जोड़ें",
  photoHint: "वैकल्पिक · अधिकतम 3 फोटो · JPG या PNG",
  photoLimit: "अधिकतम 3 फोटो जोड़ सकते हैं.",
  photoFailed: "यह फोटो खुल नहीं सका. कृपया JPG या PNG फोटो आज़माएँ.",
  removePhoto: "फोटो हटाएँ",
  continueToSummary: "सारांश देखें",
  summaryTitle: "भेजने से पहले जाँचें",
  summarySubtitle: "इस डेमो में आपकी शिकायत ऐसे दर्ज होगी.",
  summaryCheck: "मैं पुष्टि करता/करती हूँ कि ये जानकारी सही है.",
  summaryHint: "पुष्टि करते ही संदर्भ आईडी बनेगी.",
  submit: "शिकायत दर्ज करें",
  submitting: "दर्ज हो रही है…",
  disclaimer:
    "हैकाथॉन प्रोटोटाइप. यह शिकायत किसी नगर निगम में आधिकारिक रूप से दर्ज नहीं होती.",
  successTitle: "शिकायत दर्ज हुई",
  successBody:
    "आपकी शिकायत नागरिकबोल डेमो डेटाबेस में सुरक्षित है और प्राधिकरण डैशबोर्ड पर दिखती है.",
  reference: "संदर्भ आईडी",
  copy: "कॉपी करें",
  copied: "कॉपी हो गया",
  goDashboard: "मेरी शिकायतें देखें",
  reportAnother: "एक और शिकायत दर्ज करें",
  successNote:
    "सिम्युलेटेड प्रक्रिया: स्थिति बदलाव डेमो प्राधिकरण खाते से होते हैं, किसी असली नगर निगम से नहीं.",
  noPhotos: "कोई फोटो नहीं जोड़ी गई",
  durationOptions: ["आज से", "2–3 दिन", "लगभग एक हफ्ता", "एक महीने से ज़्यादा", "पता नहीं"],
};

export const REPORT_COPY: Record<Language, ReportCopy> = {
  en,
  mr,
  hi,
  hg: {
    languageTitle: "Apni language chuno",
    languageSubtitle: "Jis bhasha mein bolna ya likhna easy lage, woh select karo.",
    languageNote: "Aap Hindi aur English mix karke bol sakte ho — hum samajh lenge.",
    back: "Peeche",
    stepSpeak: "Bolo",
    stepReview: "Check",
    stepConfirm: "Confirm",
    speakTitle: "Kya problem hai?",
    speakSubtitle: "Mic dabao aur apni language mein problem batao.",
    modeSpeak: "Bolo",
    modeText: "Likho",
    typeTitle: "Apni complaint likho",
    typeSubtitle: "Jaise bolte ho waise hi likho — 1-2 lines kaafi hain.",
    exampleHeading: "Example try karo",
    examples: [
      "School gate ke bahar bada khadda hai, two-wheelers slip ho rahe hain.",
      "Hamari gali mein 4 din se kachra pada hai, bahut badbu aa rahi hai.",
      "Bus stop ke paas streetlight 3 din se band hai.",
    ],
    micIdle: "Bolne ke liye tap karo",
    micListening: "Sun rahe hain…",
    micStop: "Stop karne ke liye tap karo",
    micHint: "Aaram se bolo — 2-3 sentences kaafi hain.",
    typeInstead: "Bol nahi sakte? Likho",
    useVoice: "Voice se bolo",
    typeLabel: "Apni complaint likho",
    typePlaceholder: "Jaise: Paud Road par school ke paas 3 din se bada khadda hai.",
    continue: "Aage badho",
    clear: "Clear",
    unsupportedTitle: "Is browser mein voice input available nahi hai",
    unsupportedBody:
      "Koi baat nahi — neeche likh kar complaint karo. Voice Chrome, Edge ya Safari mein chalta hai.",
    micDenied: "Mic permission block hai. Browser mein allow karo ya neeche likho.",
    noSpeech: "Kuch sunai nahi diya. Phir try karo ya likho.",
    listenError: "Voice input ruk gaya. Phir try karo ya likho.",
    reading: "Aapki complaint samajh rahe hain…",
    reviewTitle: "Humne yeh samjha",
    reviewSubtitle: "Sab fields edit kar sakte ho. Missing details bol kar ya likh kar bharo.",
    reviewNote: "Aapke words se hi extract kiya hai — kuch extra add nahi kiya.",
    edit: "Edit",
    save: "Save",
    cancel: "Cancel",
    add: "Add",
    extractError: "Abhi read nahi ho paya. Please dobara try karo.",
    reviewHint: "Aage badhne ke liye highlighted sawalon ke jawab do.",
    categoryLabel: "Problem type",
    descriptionLabel: "Complaint",
    locationLabel: "Location / Jagah",
    durationLabel: "Kitne din se",
    urgencyLabel: "Urgency",
    missingTag: "Detail chahiye",
    needCategory: "Inmein se kaunsi problem hai?",
    needLocation: "Yeh problem kahan par hai? Area, road ya landmark bolo ya likho.",
    needDuration: "Yeh problem kitne din se ho rahi hai?",
    needUrgency: "Kitna urgent hai?",
    needDescription: "Problem ko thode words mein batao.",
    locationPlaceholder: "Jaise: Paud Road, Kothrud bus stop ke paas",
    durationPlaceholder: "Jaise: 3 din",
    addPhoto: "Photo add karo",
    photoHint: "Optional · max 3 photos · JPG ya PNG",
    photoLimit: "Max 3 photos add kar sakte ho.",
    photoFailed: "Photo read nahi ho paya. JPG ya PNG try karo.",
    removePhoto: "Photo hatao",
    continueToSummary: "Summary dekho",
    summaryTitle: "Submit se pehle check karo",
    summarySubtitle: "Aapki complaint aur resolution timeline aise record hogi.",
    summaryCheck: "Main confirm karta/karti hoon ki yeh details sahi hain.",
    summaryHint: "Confirm karte hi Reference ID aur email update generate hoga.",
    submit: "Complaint submit karo",
    submitting: "Submit ho raha hai…",
    disclaimer:
      "Hackathon prototype. Yeh complaint kisi real municipal corporation mein file nahi hoti.",
    successTitle: "Complaint record ho gayi!",
    successBody:
      "Aapki complaint NagrikBol database mein save ho gayi hai aur authority dashboard par dikh rahi hai.",
    reference: "Reference ID",
    copy: "Copy",
    copied: "Copied",
    goDashboard: "Meri complaints dekho",
    reportAnother: "Ek aur complaint karo",
    successNote:
      "Simulated workflow: status updates demo authority console se hote hain.",
    noPhotos: "Koi photo add nahi ki",
    durationOptions: ["Aaj se", "2–3 din", "1 hafta", "1 mahine se zyada", "Pata nahi"],
  },
};

export interface NavCopy {
  home: string;
  report: string;
  complaints: string;
  howItWorks: string;
  authority: string;
  authorityPortal: string;
  start: string;
  help: string;
  languageLabel: string;
}

export const NAV_COPY: Record<Language, NavCopy> = {
  en: {
    home: "Home",
    report: "Report",
    complaints: "My Complaints",
    howItWorks: "How It Works",
    authority: "Authority",
    authorityPortal: "Authority Portal",
    start: "Start Reporting",
    help: "Help",
    languageLabel: "Language",
  },
  mr: {
    home: "मुख्यपृष्ठ",
    report: "तक्रार",
    complaints: "माझ्या तक्रारी",
    howItWorks: "कसे काम करते",
    authority: "प्राधिकरण",
    authorityPortal: "अधिकारी पोर्टल",
    start: "तक्रार नोंदवा",
    help: "मदत",
    languageLabel: "भाषा",
  },
  hi: {
    home: "होम",
    report: "शिकायत",
    complaints: "मेरी शिकायतें",
    howItWorks: "कैसे काम करता है",
    authority: "प्राधिकरण",
    authorityPortal: "अधिकारी पोर्टल",
    start: "शिकायत दर्ज करें",
    help: "मदद",
    languageLabel: "भाषा",
  },
  hg: {
    home: "Home",
    report: "Report",
    complaints: "Meri Complaints",
    howItWorks: "Kaise Kaam Karta Hai",
    authority: "Authority",
    authorityPortal: "Authority Portal",
    start: "Bolo & Report",
    help: "Madad",
    languageLabel: "Bhasha",
  },
};

export interface LanguageSectionCopy {
  eyebrow: string;
  title: string;
  body: string;
  select: string;
  selected: string;
  cta: string;
  note: string;
}

export const LANGUAGE_SECTION_COPY: Record<Language, LanguageSectionCopy> = {
  en: {
    eyebrow: "भाषा · भाषा · Language",
    title: "Choose your language",
    body: "Pick the language you think in. Your complaint is read, answered and recorded in it — and you can change it whenever you like.",
    select: "Select",
    selected: "Selected language",
    cta: "Start reporting in English",
    note: "Marathi, Hindi and Indian English are fully supported. Mixed sentences are expected, not errors.",
  },
  mr: {
    eyebrow: "भाषा · भाषा · Language",
    title: "तुमची भाषा निवडा",
    body: "ज्या भाषेत विचार करता ती निवडा. तुमची तक्रार त्याच भाषेत वाचली, समजली आणि नोंदवली जाते — भाषा कधीही बदलू शकता.",
    select: "निवडा",
    selected: "निवडलेली भाषा",
    cta: "मराठीत तक्रार नोंदवा",
    note: "मराठी, हिन्दी आणि भारतीय इंग्रजी — तिन्ही पूर्णपणे समर्थित. मिसळलेली वाक्ये चूक नाहीत.",
  },
  hi: {
    eyebrow: "भाषा · भाषा · Language",
    title: "अपनी भाषा चुनें",
    body: "जिस भाषा में आप सोचते हैं उसे चुनें. आपकी शिकायत उसी भाषा में पढ़ी, समझी और दर्ज की जाती है — भाषा कभी भी बदल सकते हैं.",
    select: "चुनें",
    selected: "चुनी गई भाषा",
    cta: "हिन्दी में शिकायत दर्ज करें",
    note: "मराठी, हिन्दी और भारतीय अंग्रेज़ी — तीनों पूरी तरह समर्थित. मिली-जुली बातें गलती नहीं हैं.",
  },
  hg: {
    eyebrow: "Bhasha · भाषा · Language",
    title: "Apni language chuno",
    body: "Hindi aur English mix karke bolo ya likho — NagrikBol aapki baat samajh kar structured complaint bana deta hai.",
    select: "Select",
    selected: "Selected",
    cta: "Hinglish mein report karo",
    note: "Marathi, Hindi, Hinglish aur Indian English — sab supported hain.",
  },
};

export const CATEGORY_OPTIONS: Record<Language, Array<{ value: Category; label: string }>> = {
  en: [
    { value: "pothole", label: "Potholes & roads" },
    { value: "garbage", label: "Garbage" },
    { value: "water", label: "Water leakage" },
    { value: "drainage", label: "Drainage" },
    { value: "streetlight", label: "Streetlight" },
    { value: "other", label: "Other" },
  ],
  mr: [
    { value: "pothole", label: "खड्डे व रस्ते" },
    { value: "garbage", label: "कचरा" },
    { value: "water", label: "पाणी गळती" },
    { value: "drainage", label: "गटार / सांडपाणी" },
    { value: "streetlight", label: "स्ट्रीट लाइट" },
    { value: "other", label: "इतर" },
  ],
  hi: [
    { value: "pothole", label: "गड्ढे व सड़कें" },
    { value: "garbage", label: "कूड़ा" },
    { value: "water", label: "पानी लीक" },
    { value: "drainage", label: "नाली / सीवर" },
    { value: "streetlight", label: "स्ट्रीट लाइट" },
    { value: "other", label: "अन्य" },
  ],
  hg: [
    { value: "pothole", label: "Khadda & Road" },
    { value: "garbage", label: "Kachra / Garbage" },
    { value: "water", label: "Paani Leak" },
    { value: "drainage", label: "Gutter / Naali" },
    { value: "streetlight", label: "Streetlight" },
    { value: "other", label: "Other" },
  ],
};

export const URGENCY_OPTIONS: Record<Language, Array<{ value: Urgency; label: string }>> = {
  en: [
    { value: "low", label: "Low" },
    { value: "medium", label: "Medium" },
    { value: "high", label: "Urgent" },
  ],
  mr: [
    { value: "low", label: "कमी" },
    { value: "medium", label: "मध्यम" },
    { value: "high", label: "तातडीचे" },
  ],
  hi: [
    { value: "low", label: "कमी" },
    { value: "medium", label: "सामान्य" },
    { value: "high", label: "तात्कालिक" },
  ],
  hg: [
    { value: "low", label: "Kam" },
    { value: "medium", label: "Normal" },
    { value: "high", label: "Turant / Urgent" },
  ],
};

export const CITIZEN_STATUS_SIMPLE: Record<Language, Record<string, string>> = {
  en: {
    pending: "Received · Someone is checking it",
    assigned: "Assigned to a team",
    in_progress: "Work has started",
    awaiting_verification: "Work marked completed · Please check if it is fixed",
    resolved: "Fixed and verified by you",
    disputed: "You reported that it is not fixed",
    under_review: "Sent to a higher officer",
    reopened: "Reopened for more work",
  },
  mr: {
    pending: "मिळाली · अधिकारी तपासत आहेत",
    assigned: "पथकाकडे सोपवली आहे",
    in_progress: "काम सुरू झाले आहे",
    awaiting_verification: "काम पूर्ण झाले सांगितले आहे · कृपया तपासून पहा",
    resolved: "समस्या सुटली आणि तुम्ही खात्री केली",
    disputed: "काम अजून झाले नाही असे तुम्ही सांगितले",
    under_review: "वरिष्ठ अधिकाऱ्याकडे पाठवली आहे",
    reopened: "पुढील कामासाठी पुन्हा सुरू केली",
  },
  hi: {
    pending: "मिल गई · कोई जांच कर रहा है",
    assigned: "टीम को सौंपी गई है",
    in_progress: "काम शुरू हो गया है",
    awaiting_verification: "काम पूरा बताया गया · कृपया जांचें कि ठीक हुआ या नहीं",
    resolved: "ठीक हो गया और आपने पुष्टि की",
    disputed: "आपने बताया कि समस्या अभी ठीक नहीं हुई",
    under_review: "उच्च अधिकारी को भेजी गई है",
    reopened: "अतिरिक्त काम के लिए फिर खोली गई",
  },
  hg: {
    pending: "Mil gayi · Koi check kar raha hai",
    assigned: "Team ko assign ho gayi hai",
    in_progress: "Kaam shuru ho gaya hai",
    awaiting_verification: "Kaam poora bataya hai · Please check karein ki fix hua ya nahi",
    resolved: "Fix ho gaya aur aapne confirm kiya",
    disputed: "Aapne bataya ki abhi fix nahi hua",
    under_review: "Higher officer ko bheji gayi hai",
    reopened: "Dobara kaam ke liye kholi gayi hai",
  },
};

export const VOICE_ASSISTANT_COPY: Record<
  Language,
  {
    speakPrompt: string;
    listeningNow: string;
    replayBtn: string;
    retryBtn: string;
    readBackQuestion: string;
    yesSubmit: string;
    noSpeakAgain: string;
    voiceCommandHint: string;
    unclearSpeech: string;
    categoryIntro: string;
    categoryExplanations: Record<Category, string>;
    reviewListen: string;
    confirmAndSubmit: string;
    changeLocation: string;
    changePhoto: string;
  }
> = {
  en: {
    speakPrompt: "Speak here",
    listeningNow: "Microphone is listening…",
    replayBtn: "Listen to what I said",
    retryBtn: "Speak again",
    readBackQuestion: "Is this what you wanted to report?",
    yesSubmit: "Yes, this is right",
    noSpeakAgain: "No, speak again",
    voiceCommandHint: "You can also say: 'Yes', 'No', 'Repeat', or 'Start again'.",
    unclearSpeech: "I did not catch that clearly. Please speak again slowly.",
    categoryIntro: "Tap a picture to pick the problem, or tap Listen to hear what it means.",
    categoryExplanations: {
      pothole: "Is the road damaged or is there a hole in the road? Select Potholes and roads.",
      garbage: "Is garbage piled up or not picked up in your street? Select Garbage.",
      water: "Is a water pipe leaking or is drinking water wasted? Select Water leakage.",
      drainage: "Is a drain blocked or dirty water overflowing? Select Drainage.",
      streetlight: "Is a street light off or broken at night? Select Streetlight.",
      other: "Is it another local problem in your area? Select Other problem.",
    },
    reviewListen: "Listen to full summary",
    confirmAndSubmit: "Confirm and Submit",
    changeLocation: "Change Location",
    changePhoto: "Change Photo",
  },
  mr: {
    speakPrompt: "बोलकर सांगा / येथे बोला",
    listeningNow: "मायक्रोफोन ऐकत आहे…",
    replayBtn: "मी काय बोललो ते ऐका",
    retryBtn: "पुन्हा बोला",
    readBackQuestion: "तुम्हाला हीच तक्रार नोंदवायची आहे का?",
    yesSubmit: "हो, हे बरोबर आहे",
    noSpeakAgain: "नाही, पुन्हा बोला",
    voiceCommandHint: "तुम्ही असेही म्हणू शकता: 'हो', 'नाही', 'पुन्हा सांगा'.",
    unclearSpeech: "आवाज स्पष्ट आला नाही. कृपया पुन्हा हळू बोला.",
    categoryIntro: "समस्येचे चित्र निवडा किंवा ऐकण्यासाठी 'ऐका' बटण दाबा.",
    categoryExplanations: {
      pothole: "रस्त्यावर खड्डा आहे किंवा रस्ता तुटला आहे का? 'खड्डे व रस्ते' निवडा.",
      garbage: "गल्लीत कचरा साचला आहे किंवा उचलला नाही का? 'कचरा' निवडा.",
      water: "पाण्याचा पाइप फुटला आहे किंवा पाणी गळत आहे का? 'पाणी गळती' निवडा.",
      drainage: "गटार तुंबले आहे किंवा सांडपाणी साचले आहे का? 'गटार' निवडा.",
      streetlight: "रात्री रस्त्याचा दिवा बंद आहे का? 'स्ट्रीट लाइट' निवडा.",
      other: "परिसरातील इतर कोणतीही समस्या असल्यास 'इतर समस्या' निवडा.",
    },
    reviewListen: "पूर्ण तक्रार ऐका",
    confirmAndSubmit: "खात्री करा आणि पाठवा",
    changeLocation: "ठिकाण बदला",
    changePhoto: "फोटो बदला",
  },
  hi: {
    speakPrompt: "बोलकर बताइए",
    listeningNow: "माइक्रोफ़ोन सुन रहा है…",
    replayBtn: "मैंने क्या बोला वह सुनें",
    retryBtn: "दोबारा बोलें",
    readBackQuestion: "क्या आप यही शिकायत दर्ज करना चाहते हैं?",
    yesSubmit: "हाँ, यह सही है",
    noSpeakAgain: "नहीं, दोबारा बोलें",
    voiceCommandHint: "आप बोल भी सकते हैं: 'हाँ', 'नहीं', 'दोहराएं', या 'फिर से शुरू करें'.",
    unclearSpeech: "आवाज़ साफ़ नहीं सुनाई दी। कृपया धीरे से दोबारा बोलें।",
    categoryIntro: "समस्या का चित्र चुनें, या सुनने के लिए 'सुनें' बटन दबाएं।",
    categoryExplanations: {
      pothole: "क्या सड़क टूटी है या सड़क पर गड्ढा है? 'गड्ढे व सड़कें' चुनें।",
      garbage: "क्या गली में कूड़ा जमा है या उठाया नहीं गया? 'कूड़ा' चुनें।",
      water: "क्या पानी की पाइप लीक हो रही है? 'पानी लीक' चुनें।",
      drainage: "क्या नाली जाम है या गंदा पानी बह रहा है? 'नाली / सीवर' चुनें।",
      streetlight: "क्या रात में स्ट्रीट लाइट बंद या खराब है? 'स्ट्रीट लाइट' चुनें।",
      other: "क्या आपके क्षेत्र में कोई और समस्या है? 'अन्य समस्या' चुनें।",
    },
    reviewListen: "पूरी शिकायत सुनें",
    confirmAndSubmit: "पुष्टि करें और भेजें",
    changeLocation: "स्थान बदलें",
    changePhoto: "फ़ोटो बदलें",
  },
  hg: {
    speakPrompt: "Bolkar batayein / Speak here",
    listeningNow: "Mic sun raha hai…",
    replayBtn: "Maine kya bola suno",
    retryBtn: "Dobara bolo",
    readBackQuestion: "Kya aap yahi complaint bhejna chahte hain?",
    yesSubmit: "Haan, yeh sahi hai",
    noSpeakAgain: "Nahi, dobara bolo",
    voiceCommandHint: "Aap bol bhi sakte hain: 'Haan', 'Nahi', 'Repeat', ya 'Start again'.",
    unclearSpeech: "Aawaz clear nahi aayi. Please aaram se dobara bolein.",
    categoryIntro: "Problem ka icon chuno, ya samajhne ke liye Listen dabao.",
    categoryExplanations: {
      pothole: "Kya road toot gaya hai ya khadda hai? Khadda & Road chuno.",
      garbage: "Kya gali mein kachra jama hai? Kachra / Garbage chuno.",
      water: "Kya paani ki pipe leak ho rahi hai? Paani Leak chuno.",
      drainage: "Kya naali ya gutter jaam hai? Gutter / Naali chuno.",
      streetlight: "Kya raat ko streetlight band hai? Streetlight chuno.",
      other: "Koi aur civic problem hai toh Other chuno.",
    },
    reviewListen: "Poori summary suno",
    confirmAndSubmit: "Confirm & Submit",
    changeLocation: "Location badlo",
    changePhoto: "Photo badlo",
  },
};
