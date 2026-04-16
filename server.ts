import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";
import fs from "fs";
import { generatePayerReport } from "./services/pdfService";
import { sendReportEmail } from "./services/emailService";

// Mock Payer Data
const PAYERS = [
  { id: "1", name: "UnitedHealthcare", strengths: ["general", "cardiology", "large-group"], geo: "national", reimbursement: 85, telehealth: true },
  { id: "2", name: "Aetna", strengths: ["dermatology", "mental-health", "solo"], geo: "national", reimbursement: 82, telehealth: true },
  { id: "3", name: "Cigna", strengths: ["orthopedics", "general", "group"], geo: "national", reimbursement: 88, telehealth: true },
  { id: "4", name: "Humana", strengths: ["geriatrics", "primary-care"], geo: "regional", reimbursement: 80, telehealth: true },
  { id: "5", name: "Blue Cross Blue Shield", strengths: ["all", "local", "hospital-based"], geo: "state-specific", reimbursement: 90, telehealth: true },
  { id: "6", name: "Kaiser Permanente", strengths: ["hospital-based", "integrated"], geo: "regional", reimbursement: 86, telehealth: false },
  { id: "7", name: "Molina Healthcare", strengths: ["medicaid", "government-programs"], geo: "regional", reimbursement: 75, telehealth: true },
  { id: "8", name: "Centene", strengths: ["medicaid", "underserved"], geo: "national", reimbursement: 78, telehealth: true },
  { id: "9", name: "Oscar Health", strengths: ["telehealth", "modern-tech"], geo: "regional", reimbursement: 83, telehealth: true },
  { id: "10", name: "Anthem", strengths: ["group-practice", "specialty-care"], geo: "national", reimbursement: 87, telehealth: true },
];

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  app.post("/api/match", async (req, res) => {
    try {
      const data = req.body;
      const { specialty, practiceType, telehealthServices, medicareMedicaidPreference, fullName, email } = data;

      // Scoring Algorithm
      const scoredPayers = PAYERS.map(payer => {
        let score = 50; // Base score

        // Specialty check
        if (payer.strengths.includes(specialty.toLowerCase()) || payer.strengths.includes("all") || payer.strengths.includes("general")) {
          score += 20;
        }

        // Practice Type check
        if (payer.strengths.includes(practiceType)) {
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
          reasoning: `Selected based on high ${payer.reimbursement}% reimbursement rate and strong support for ${specialty} ${practiceType} practices.`
        };
      })
      .sort((a, b) => b.matchScore - a.matchScore)
      .slice(0, 10);

      // Generate PDF
      const pdfBuffer = await generatePayerReport(data, scoredPayers);
      
      // Send Email (Non-blocking)
      sendReportEmail(email, fullName, pdfBuffer).catch(err => {
        console.error("[Server] Background Email Error:", err.message);
      });

      res.json({ matches: scoredPayers });
    } catch (error) {
      console.error("Match error:", error);
      res.status(500).json({ error: "Failed to generate matches" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*", (req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
