import { NextResponse } from 'next/server';
import { generatePayerReport } from "../../../services/pdfService";
import { sendReportEmail } from "../../../services/emailService";

// Mock Payer Data
const PAYERS = [
  { 
    id: "1", 
    name: "UnitedHealthcare", 
    strengths: ["general", "cardiology", "large-group"], 
    geo: "national", 
    reimbursement: 85, 
    telehealth: true,
    benefits: ["Largest network in the US", "Fast digital claims processing", "Strong telehealth support", "High patient volume"]
  },
  { 
    id: "2", 
    name: "Aetna", 
    strengths: ["dermatology", "mental-health", "solo"], 
    geo: "national", 
    reimbursement: 82, 
    telehealth: true,
    benefits: ["Efficient credentialing for solo practitioners", "Robust CVS-integrated network", "Competitive mental health rates"]
  },
  { 
    id: "3", 
    name: "Cigna", 
    strengths: ["orthopedics", "general", "group"], 
    geo: "national", 
    reimbursement: 88, 
    telehealth: true,
    benefits: ["Excellent support for group practices", "Predictable reimbursement cycles", "Global healthcare presence"]
  },
  { 
    id: "4", 
    name: "Humana", 
    strengths: ["geriatrics", "primary-care"], 
    geo: "regional", 
    reimbursement: 80, 
    telehealth: true,
    benefits: ["Leader in Medicare Advantage", "Comprehensive geriatrics programs", "Community-focused primary care initiatives"]
  },
  { 
    id: "5", 
    name: "Blue Cross Blue Shield", 
    strengths: ["all", "local", "hospital-based"], 
    geo: "state-specific", 
    reimbursement: 90, 
    telehealth: true,
    benefits: ["Deep local market penetration", "Highest reimbursement for many specialties", "Strong brand recognition with patients"]
  },
  { 
    id: "6", 
    name: "Kaiser Permanente", 
    strengths: ["hospital-based", "integrated"], 
    geo: "regional", 
    reimbursement: 86, 
    telehealth: false,
    benefits: ["Fully integrated care delivery", "Direct hospital-based partnerships", "Exclusively managed member base"]
  },
  { 
    id: "7", 
    name: "Molina Healthcare", 
    strengths: ["medicaid", "government-programs"], 
    geo: "regional", 
    reimbursement: 75, 
    telehealth: true,
    benefits: ["Streamlined Medicaid entry", "Focused on underserved populations", "Specialized government-contract tools"]
  },
  { 
    id: "8", 
    name: "Centene", 
    strengths: ["medicaid", "underserved"], 
    geo: "national", 
    reimbursement: 78, 
    telehealth: true,
    benefits: ["Largest Medicaid managed care provider", "Multi-state policy consistency", "Value-based care incentives"]
  },
  { 
    id: "9", 
    name: "Oscar Health", 
    strengths: ["telehealth", "modern-tech"], 
    geo: "regional", 
    reimbursement: 83, 
    telehealth: true,
    benefits: ["Modern tech-first platform", "Frictionless provider dashboard", "Targeted towards younger demographics"]
  },
  { 
    id: "10", 
    name: "Anthem", 
    strengths: ["group-practice", "specialty-care"], 
    geo: "national", 
    reimbursement: 87, 
    telehealth: true,
    benefits: ["Massive specialty-care network", "Data-driven reimbursement models", "Extensive employer group contracts"]
  },
];

export async function POST(request: Request) {
  try {
    const data = await request.json();
    console.log("[API/Match] Received data:", JSON.stringify(data, null, 2));

    const { 
      specialty = "General", 
      practiceType = "solo", 
      telehealthServices = false, 
      medicareMedicaidPreference = "none", 
      fullName = "Provider", 
      email 
    } = data;

    if (!email) {
      return NextResponse.json({ error: "Email is required" }, { status: 400 });
    }

    // Scoring Algorithm
    const scoredPayers = PAYERS.map(payer => {
      let score = 50; // Base score

      const safeSpecialty = String(specialty || "General").toLowerCase();
      const safePracticeType = String(practiceType || "solo");

      // Specialty check
      if (payer.strengths.includes(safeSpecialty) || payer.strengths.includes("all") || payer.strengths.includes("general")) {
        score += 20;
      }

      // Practice Type check
      if (payer.strengths.includes(safePracticeType)) {
        score += 10;
      }

      // Telehealth check
      if (telehealthServices && payer.telehealth) {
        score += 10;
      } else if (telehealthServices && !payer.telehealth) {
        score -= 15;
      }

      // Medicare/Medicaid check
      if ((medicareMedicaidPreference === "medicaid" || medicareMedicaidPreference === "both") && payer.strengths.includes("medicaid")) {
        score += 15;
      }

      // Clamp score
      score = Math.min(100, Math.max(0, score));

      return {
        ...payer,
        matchScore: score,
        reasoning: `Selected based on high ${payer.reimbursement}% reimbursement rate and strong support for ${safeSpecialty} ${safePracticeType} practices.`
      };
    })
    .sort((a, b) => b.matchScore - a.matchScore)
    .slice(0, 10);

    console.log("[API/Match] Generated matches:", scoredPayers.length);

    // Generate PDF
    let pdfBuffer: Buffer;
    try {
      pdfBuffer = await generatePayerReport(data, scoredPayers as any);
      console.log("[API/Match] PDF generated successfully, size:", pdfBuffer.length);
    } catch (pdfError: any) {
      console.error("[API/Match] PDF Generation Failed:", pdfError);
      throw new Error(`PDF Generation failed: ${pdfError.message}`);
    }
    
    // Send Email (Non-blocking in Next.js as well, but we should handle it carefully)
    sendReportEmail(email, fullName, pdfBuffer).then(() => {
      console.log("[API/Match] Background email sent to:", email);
    }).catch(err => {
      console.error("[API/Match] Background Email Error:", err.message);
    });

    return NextResponse.json({ matches: scoredPayers });
  } catch (error: any) {
    console.error("[API/Match] Server Error:", error);
    return NextResponse.json({ 
      error: "Failed to generate matches",
      details: error.message 
    }, { status: 500 });
  }
}
