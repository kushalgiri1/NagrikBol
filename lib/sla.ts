import type { Category, Language } from "./types";

export interface CategorySla {
  daysLabel: Record<Language, string>;
  minDays: number;
  maxDays: number;
  department: Record<Language, string>;
  howItIsFixed: Record<Language, string[]>;
}

export const CATEGORY_SLA: Record<Category, CategorySla> = {
  garbage: {
    minDays: 2,
    maxDays: 3,
    daysLabel: {
      en: "2–3 days",
      mr: "२–३ दिवस",
      hi: "2–3 दिन",
      hg: "2–3 din",
    },
    department: {
      en: "Solid Waste & Sanitation Wing",
      mr: "घनकचरा व स्वच्छता विभाग",
      hi: "ठोस अपशिष्ट एवं स्वच्छता विभाग",
      hg: "Safai & Garbage Department",
    },
    howItIsFixed: {
      en: [
        "Ward sanitation supervisor logs the spot & assigns a collection van.",
        "Garbage is cleared and the area is disinfected / swept.",
        "Photo-verified closure note is sent to your dashboard & email.",
      ],
      mr: [
        "प्रभाग स्वच्छता निरीक्षक ठिकाणाची नोंद करून कचरा गाडी पाठवतात.",
        "कचरा उचलून परिसर स्वच्छ व निर्जंतुक केला जातो.",
        "काम पूर्ण झाल्याची नोंद डॅशबोर्ड आणि ईमेलवर पाठवली जाते.",
      ],
      hi: [
        "वार्ड स्वच्छता निरीक्षक स्थान दर्ज कर कचरा वाहन भेजते हैं।",
        "कचरा हटाकर क्षेत्र की सफाई व कीटाणुशोधन किया जाता है।",
        "काम पूरा होने की सूचना डैशबोर्ड और ईमेल पर भेजी जाती है।",
      ],
      hg: [
        "Ward sanitation team spot log karke garbage van bhejti hai.",
        "Kachra saaf karke area ko sanitize kiya jata hai.",
        "Kaam complete hone ka update dashboard aur email par aata hai.",
      ],
    },
  },
  water: {
    minDays: 1,
    maxDays: 2,
    daysLabel: {
      en: "1–2 days",
      mr: "१–२ दिवस",
      hi: "1–2 दिन",
      hg: "1–2 din",
    },
    department: {
      en: "Water Supply & Pipeline Maintenance",
      mr: "पाणीपुरवठा व जलवाहिनी दुरुस्ती विभाग",
      hi: "जल आपूर्ति एवं पाइपलाइन विभाग",
      hg: "Water Supply & Pipe Repair Team",
    },
    howItIsFixed: {
      en: [
        "Valve operator isolates the leaking stretch to stop water loss.",
        "Plumbing crew repairs or replaces the damaged pipe joint.",
        "Pressure is restored and supply quality is checked.",
      ],
      mr: [
        "पाण्याचा अपव्यय थांबवण्यासाठी व्हॉल्व्ह बंद केला जातो.",
        "दुरुस्ती पथक खराब झालेला पाइप किंवा जोड दुरुस्त करते.",
        "पाणीपुरवठा पुन्हा सुरू करून दाब तपासला जातो.",
      ],
      hi: [
        "पानी की बर्बादी रोकने के लिए वाल्व बंद किया जाता है।",
        "मरम्मत टीम टूटे पाइप या जॉइंट को ठीक करती है।",
        "पानी की सप्लाई बहाल कर प्रेशर जांचा जाता है।",
      ],
      hg: [
        "Paani waste hone se rokne ke liye valve band kiya jata hai.",
        "Repair team toote pipe ya joint ko fix karti hai.",
        "Water supply wapas start karke pressure check kiya jata hai.",
      ],
    },
  },
  streetlight: {
    minDays: 2,
    maxDays: 4,
    daysLabel: {
      en: "2–4 days",
      mr: "२–४ दिवस",
      hi: "2–4 दिन",
      hg: "2–4 din",
    },
    department: {
      en: "Street Lighting & Electrical Cell",
      mr: "पथदिवे व विद्युत विभाग",
      hi: "स्ट्रीट लाइट एवं विद्युत विभाग",
      hg: "Streetlight & Bijli Vibhag",
    },
    howItIsFixed: {
      en: [
        "Electrical technician inspects the pole, timer, and feeder line.",
        "Faulty LED fixture, ballast, or cable is replaced.",
        "Night-time illumination check confirms the stretch is lit.",
      ],
      mr: [
        "विद्युत तंत्रज्ञ खांब, टायमर आणि वायरिंग तपासतो.",
        "बिघडलेला दिवा किंवा केबल बदलली जाते.",
        "रात्री प्रकाश सुरू असल्याची खात्री केली जाते.",
      ],
      hi: [
        "बिजली तकनीशियन पोल, टाइमर और वायरिंग की जांच करता है।",
        "खराब एलईडी लाइट या केबल बदली जाती है।",
        "रात में रोशनी चालू होने की पुष्टि की जाती है।",
      ],
      hg: [
        "Electrician pole, timer aur wiring check karta hai.",
        "Kharab LED light ya cable replace ki jati hai.",
        "Raat ko light chal rahi hai ya nahi, yeh verify hota hai.",
      ],
    },
  },
  drainage: {
    minDays: 3,
    maxDays: 5,
    daysLabel: {
      en: "3–5 days",
      mr: "३–५ दिवस",
      hi: "3–5 दिन",
      hg: "3–5 din",
    },
    department: {
      en: "Stormwater & Sewerage Maintenance",
      mr: "मलनिःसारण व गटार दुरुस्ती विभाग",
      hi: "नाली एवं सीवर रखरखाव विभाग",
      hg: "Drainage & Gutter Safai Team",
    },
    howItIsFixed: {
      en: [
        "Drainage crew locates the choke point or broken chamber cover.",
        "Jetting/desilting machine clears the blockage and removes silt.",
        "Flow is tested and the chamber is safely sealed.",
      ],
      mr: [
        "गटार तुंबलेले ठिकाण किंवा तुटलेले झाकण शोधले जाते.",
        "जेटिंग मशीनने गाळ काढून प्रवाह मोकळा केला जातो.",
        "पाण्याचा निचरा तपासून झाकण सुरक्षित बसवले जाते.",
      ],
      hi: [
        "नाली जाम होने का स्थान या टूटा ढक्कन चिन्हित किया जाता है।",
        "जेटिंग मशीन से गाद निकालकर बहाव खोला जाता है।",
        "पानी का निकास जांचकर चैंबर सुरक्षित बंद किया जाता है।",
      ],
      hg: [
        "Team choke point ya toota chamber cover check karti hai.",
        "Jetting machine se kachra/silt nikal kar flow khola jata hai.",
        "Paani ka flow test karke cover safe band kiya jata hai.",
      ],
    },
  },
  pothole: {
    minDays: 5,
    maxDays: 7,
    daysLabel: {
      en: "5–7 days",
      mr: "५–७ दिवस",
      hi: "5–7 दिन",
      hg: "5–7 din",
    },
    department: {
      en: "Roads & Traffic Engineering",
      mr: "रस्ते व वाहतूक अभियांत्रिकी विभाग",
      hi: "सड़क एवं यातायात अभियांत्रिकी विभाग",
      hg: "Road & Khadda Repair Department",
    },
    howItIsFixed: {
      en: [
        "Junior engineer inspects pothole depth and marks the road patch.",
        "Loose debris is cleared and filled with cold-mix / hot-mix asphalt.",
        "Surface is compacted and reopened safely for two-wheelers & traffic.",
      ],
      mr: [
        "कनिष्ठ अभियंता खड्ड्याची खोली तपासून दुरुस्तीची खूण करतो.",
        "खड्डा साफ करून डांबर/कोल्ड-मिक्सने भरला जातो.",
        "रस्ता समतल करून वाहतुकीसाठी सुरक्षित केला जातो.",
      ],
      hi: [
        "कनिष्ठ अभियंता गड्ढे की गहराई जांचकर मरम्मत चिन्हित करता है।",
        "गड्ढा साफ कर डामर/कोल्ड-मिक्स से भरा जाता है।",
        "सड़क समतल कर वाहनों के लिए सुरक्षित खोली जाती है।",
      ],
      hg: [
        "Engineer khadde ki depth check karke patch mark karta hai.",
        "Khadda saaf karke asphalt/cold-mix se bhara jata hai.",
        "Road level karke two-wheelers aur traffic ke liye safe kholi jati hai.",
      ],
    },
  },
  other: {
    minDays: 5,
    maxDays: 7,
    daysLabel: {
      en: "5–7 days",
      mr: "५–७ दिवस",
      hi: "5–7 दिन",
      hg: "5–7 din",
    },
    department: {
      en: "Ward Grievance Cell",
      mr: "प्रभाग तक्रार निवारण कक्ष",
      hi: "वार्ड शिकायत निवारण प्रकोष्ठ",
      hg: "Ward Grievance Team",
    },
    howItIsFixed: {
      en: [
        "Ward officer reviews your complaint and routes it to the right wing.",
        "Field staff inspects the site and schedules corrective action.",
        "Resolution update is posted to your reference ID & email.",
      ],
      mr: [
        "प्रभाग अधिकारी तक्रार तपासून योग्य विभागाकडे पाठवतात.",
        "क्षेत्रीय पथक जागेची पाहणी करून उपाययोजना करते.",
        "निराकरणाची माहिती संदर्भ क्रमांक व ईमेलवर दिली जाते.",
      ],
      hi: [
        "वार्ड अधिकारी शिकायत की समीक्षा कर संबंधित विभाग को भेजते हैं।",
        "फील्ड टीम मौके का निरीक्षण कर सुधारात्मक कार्रवाई करती है।",
        "समाधान का अपडेट आपकी संदर्भ आईडी और ईमेल पर भेजा जाता है।",
      ],
      hg: [
        "Ward officer complaint check karke sahi department ko bhejta hai.",
        "Field team spot visit karke action leti hai.",
        "Fix hone ka update aapke reference ID aur email par aata hai.",
      ],
    },
  },
};
