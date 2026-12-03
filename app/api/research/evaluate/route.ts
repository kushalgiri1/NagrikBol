import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { analyzeAccountability } from "@/lib/accountability";
import { isSessionActive, listResearchEvaluations, saveResearchEvaluation } from "@/lib/db";
import { scoreDuplicatePair } from "@/lib/duplicates";
import { verifyComplaintEvidence } from "@/lib/evidence";
import { readComplaint } from "@/lib/extract";
import { isAuthorityRole, SESSION_COOKIE, verifySameOrigin, verifySessionToken } from "@/lib/security";
import type { Category, Complaint, Language } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function computeClassificationEval() {
  const start = performance.now();
  const dataset: Array<{ text: string; lang: Language; expected: Category | null }> = [
    { text: "पौड रोडवर मोठा खड्डा आहे, दुचाकी घसरते.", lang: "mr", expected: "pothole" },
    { text: "आमच्या गल्लीत कचरा साचला आहे.", lang: "mr", expected: "garbage" },
    { text: "पाण्याची पाईप फुटली आहे.", lang: "mr", expected: "water" },
    { text: "रस्त्यावर गटार तुंबले आहे.", lang: "mr", expected: "drainage" },
    { text: "रात्री स्ट्रीट लाइट बंद असते.", lang: "mr", expected: "streetlight" },
    { text: "उद्यानातील बाक तुटलेले आहेत.", lang: "mr", expected: null },
    { text: "स्कूल गेट के सामने सड़क पर गड्ढे हैं।", lang: "hi", expected: "pothole" },
    { text: "गली में कूड़ा पड़ा है और बदबू आ रही है।", lang: "hi", expected: "garbage" },
    { text: "नल से पानी लीक हो रहा है।", lang: "hi", expected: "water" },
    { text: "मोहल्ले की नाली जाम है।", lang: "hi", expected: "drainage" },
    { text: "स्ट्रीट लाइट तीन दिन से बंद है।", lang: "hi", expected: "streetlight" },
    { text: "सार्वजनिक शौचालय का दरवाजा टूटा है।", lang: "hi", expected: null },
    { text: "School gate ke paas bada khadda hai.", lang: "hg", expected: "pothole" },
    { text: "Gali mein kachra pada hai bahut badbu aa rahi hai.", lang: "hg", expected: "garbage" },
    { text: "Main road par paani leak ho raha hai.", lang: "hg", expected: "water" },
    { text: "Colony ki naali jam hai gutter beh raha hai.", lang: "hg", expected: "drainage" },
    { text: "Street par light band hai andhera rehta hai.", lang: "hg", expected: "streetlight" },
    { text: "Park ka gate toot gaya hai.", lang: "hg", expected: null },
    { text: "Deep pothole outside hospital gate.", lang: "en", expected: "pothole" },
    { text: "Garbage pile near the market for 5 days.", lang: "en", expected: "garbage" },
    { text: "Water pipe burst near Deccan Gymkhana.", lang: "en", expected: "water" },
    { text: "Blocked drainage and sewage overflow.", lang: "en", expected: "drainage" },
    { text: "Streetlight near Sector 21 is off.", lang: "en", expected: "streetlight" },
    { text: "Stray dog menace near community hall.", lang: "en", expected: null },
  ];

  let tp = 0, fp = 0, fn = 0, tn = 0;
  for (const row of dataset) {
    const pred = readComplaint(row.text, row.lang).category;
    if (row.expected !== null && pred === row.expected) tp += 1;
    else if (row.expected !== null && pred !== row.expected) fn += 1;
    else if (row.expected === null && pred !== null) fp += 1;
    else tn += 1;
  }
  const precision = tp / (tp + fp || 1);
  const recall = tp / (tp + fn || 1);
  const f1 = (2 * precision * recall) / (precision + recall || 1);
  return {
    suite: "classification",
    datasetSize: dataset.length,
    tp, fp, fn, tn,
    precision: Number(precision.toFixed(3)),
    recall: Number(recall.toFixed(3)),
    f1: Number(f1.toFixed(3)),
    fpr: Number((fp / (fp + tn || 1)).toFixed(3)),
    fnr: Number((fn / (tp + fn || 1)).toFixed(3)),
    processingMs: Math.round((performance.now() - start) * 100) / 100,
  };
}

function computeDuplicateEval() {
  const start = performance.now();
  const base: Complaint = {
    id: "NB-BASE-1",
    citizen_id: "c0",
    language: "en",
    category: "pothole",
    description: "Deep pothole near Kothrud bus stand on Paud Road",
    location: "Paud Road, Kothrud, Pune",
    duration: "3 days",
    urgency: "high",
    status: "pending",
    resolution_note: null,
    photos: [],
    assigned_org: null,
    assigned_org_id: null,
    assigned_officer_id: null,
    assigned_officer_name: null,
    assigned_role: null,
    progress_notes: null,
    authority_photos: [],
    authority_resolved_at: null,
    citizen_verification_status: "none",
    citizen_verification_photo: null,
    citizen_dispute_note: null,
    citizen_verified_at: null,
    parent_complaint_id: null,
    supporting_count: 1,
    priority_score: 3,
    ward: "Paud Road",
    deadline_at: null,
    escalated_at: null,
    evidence_outcome: null,
    citizen_email: null,
    history: [],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  const pairs: Array<{
    name: string;
    target: {
      category: Category;
      location: string;
      description: string;
      coords?: { lat: number; lng: number } | null;
    };
    existingCoords?: { lat: number; lng: number } | null;
    expectedDuplicate: boolean;
  }> = [
    {
      name: "Same pothole, close GPS (40m), similar wording",
      target: {
        category: "pothole",
        location: "Paud Road, Kothrud",
        description: "Big pothole near Kothrud bus stand",
        coords: { lat: 18.5074, lng: 73.8077 },
      },
      existingCoords: { lat: 18.5077, lng: 73.8079 },
      expectedDuplicate: true,
    },
    {
      name: "Same pothole, same road, different wording",
      target: {
        category: "pothole",
        location: "Kothrud, Paud Road, Pune",
        description: "Two-wheelers skidding due to broken asphalt",
      },
      expectedDuplicate: true,
    },
    {
      name: "Different category (garbage) at exact same location",
      target: {
        category: "garbage",
        location: "Paud Road, Kothrud, Pune",
        description: "Garbage pile overflowing near bus stop",
      },
      expectedDuplicate: false,
    },
    {
      name: "Same category (pothole), geographically distant (12km away)",
      target: {
        category: "pothole",
        location: "Hadapsar, Pune",
        description: "Deep pothole near bus stand",
        coords: { lat: 18.5089, lng: 73.9259 },
      },
      existingCoords: { lat: 18.5074, lng: 73.8077 },
      expectedDuplicate: false,
    },
    {
      name: "Misleading description mentioning pothole but about water leak elsewhere",
      target: {
        category: "water",
        location: "Karve Nagar, Pune",
        description: "Water pipe leaking not a pothole",
      },
      expectedDuplicate: false,
    },
    {
      name: "Same category & ward within 24h",
      target: {
        category: "pothole",
        location: "Paud Road, Pune",
        description: "Road crater near Kothrud bus stand",
      },
      expectedDuplicate: true,
    },
  ];

  let tp = 0, fp = 0, fn = 0, tn = 0;
  for (const p of pairs) {
    const match = scoreDuplicatePair(p.target, { ...base, coords: p.existingCoords });
    const pred = match !== null;
    if (p.expectedDuplicate && pred) tp += 1;
    else if (p.expectedDuplicate && !pred) fn += 1;
    else if (!p.expectedDuplicate && pred) fp += 1;
    else tn += 1;
  }
  const precision = tp / (tp + fp || 1);
  const recall = tp / (tp + fn || 1);
  const f1 = (2 * precision * recall) / (precision + recall || 1);
  return {
    suite: "duplicate_detection",
    datasetSize: pairs.length,
    tp, fp, fn, tn,
    precision: Number(precision.toFixed(3)),
    recall: Number(recall.toFixed(3)),
    f1: Number(f1.toFixed(3)),
    fpr: Number((fp / (fp + tn || 1)).toFixed(3)),
    fnr: Number((fn / (tp + fn || 1)).toFixed(3)),
    processingMs: Math.round((performance.now() - start) * 100) / 100,
  };
}

function computeEvidenceEval() {
  const start = performance.now();
  const baseTime = new Date("2026-11-30T10:00:00Z").getTime();
  const make = (over: Partial<Complaint>): Complaint => ({
    id: "NB-EV-1",
    citizen_id: "c1",
    language: "en",
    category: "garbage",
    description: "Garbage pile",
    location: "Kothrud, Pune",
    duration: "3 days",
    urgency: "medium",
    status: "awaiting_verification",
    resolution_note: "Cleared",
    photos: ["data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2w=="],
    assigned_org: "Pune Municipal Works",
    assigned_org_id: "ORG-MUNI-PUNE",
    assigned_officer_id: null,
    assigned_officer_name: null,
    assigned_role: "municipal",
    progress_notes: null,
    authority_photos: ["data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2w=="],
    authority_resolved_at: new Date(baseTime + 5 * 3600_000).toISOString(),
    citizen_verification_status: "pending",
    citizen_verification_photo: null,
    citizen_dispute_note: null,
    citizen_verified_at: null,
    parent_complaint_id: null,
    supporting_count: 1,
    priority_score: 2,
    ward: "Kothrud",
    deadline_at: null,
    escalated_at: null,
    evidence_outcome: null,
    citizen_email: null,
    history: [],
    created_at: new Date(baseTime).toISOString(),
    updated_at: new Date(baseTime + 5 * 3600_000).toISOString(),
    ...over,
  });

  const cases: Array<{ c: Complaint; expectedFlag: boolean }> = [
    { c: make({ status: "resolved", citizen_verification_status: "verified" }), expectedFlag: false },
    { c: make({ authority_photos: [] }), expectedFlag: true },
    {
      c: make({
        authority_resolved_at: new Date(baseTime + 15 * 60_000).toISOString(),
      }),
      expectedFlag: true,
    },
    {
      c: make({
        status: "disputed",
        citizen_verification_status: "disputed",
        citizen_verification_photo: "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2w==",
      }),
      expectedFlag: true,
    },
    {
      c: make({
        status: "disputed",
        citizen_verification_status: "disputed",
      }),
      expectedFlag: true,
    },
  ];

  let tp = 0, fp = 0, fn = 0, tn = 0;
  for (const row of cases) {
    const acc = analyzeAccountability(row.c);
    const ev = verifyComplaintEvidence(row.c);
    const flagged = acc.recommendation === "Needs Review" || ev.outcome !== "Evidence appears consistent";
    if (row.expectedFlag && flagged) tp += 1;
    else if (row.expectedFlag && !flagged) fn += 1;
    else if (!row.expectedFlag && flagged) fp += 1;
    else tn += 1;
  }
  const precision = tp / (tp + fp || 1);
  const recall = tp / (tp + fn || 1);
  const f1 = (2 * precision * recall) / (precision + recall || 1);
  return {
    suite: "evidence_verification",
    datasetSize: cases.length,
    tp, fp, fn, tn,
    precision: Number(precision.toFixed(3)),
    recall: Number(recall.toFixed(3)),
    f1: Number(f1.toFixed(3)),
    fpr: Number((fp / (fp + tn || 1)).toFixed(3)),
    fnr: Number((fn / (tp + fn || 1)).toFixed(3)),
    processingMs: Math.round((performance.now() - start) * 100) / 100,
  };
}

export async function GET() {
  if (process.env.NODE_ENV === "production" && process.env.NAGRIKBOL_DEMO_MODE !== "true") {
    return NextResponse.json({ error: "Not available in production." }, { status: 404 });
  }
  const store = await cookies();
  const session = verifySessionToken(store.get(SESSION_COOKIE)?.value);
  if (!session || !isSessionActive(session.nonce) || !isAuthorityRole(session.role)) {
    return NextResponse.json({ error: "Authorised researcher/authority role required." }, { status: 401 });
  }

  const classification = computeClassificationEval();
  const duplicateDetection = computeDuplicateEval();
  const evidenceVerification = computeEvidenceEval();
  const savedRuns = listResearchEvaluations(10);

  return NextResponse.json({
    suites: [classification, duplicateDetection, evidenceVerification],
    savedRuns,
  });
}

export async function POST(request: Request) {
  if (process.env.NODE_ENV === "production" && process.env.NAGRIKBOL_DEMO_MODE !== "true") {
    return NextResponse.json({ error: "Not available in production." }, { status: 404 });
  }
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  }
  const store = await cookies();
  const session = verifySessionToken(store.get(SESSION_COOKIE)?.value);
  if (!session || !isSessionActive(session.nonce) || !isAuthorityRole(session.role)) {
    return NextResponse.json({ error: "Authorised researcher/authority role required." }, { status: 401 });
  }

  const suites = [computeClassificationEval(), computeDuplicateEval(), computeEvidenceEval()];
  for (const s of suites) {
    saveResearchEvaluation({
      suite: s.suite,
      datasetSize: s.datasetSize,
      metricsJson: JSON.stringify(s),
      createdBy: session.name,
    });
  }
  return NextResponse.json({ saved: suites.length, suites });
}
