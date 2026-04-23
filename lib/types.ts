export interface Payer {
  id: string;
  name: string;
  strengths: string[];
  geo: string;
  reimbursement: number;
  telehealth: boolean;
  matchScore: number;
  reasoning: string;
  benefits: string[];
}

export interface LeadFormData {
  fullName: string;
  email: string;
  phone: string;
  practiceName: string;
  specialty: string;
  subSpecialty?: string;
  city: string;
  state: string;
  zip: string;
  practiceType: "solo" | "group" | "hospital-based" | "telehealth";
  yearsExperience: number;
  providerCount: number;
  monthlyPatientVolume: number;
  currentInsurance?: string;
  statesOperate: string;
  telehealthServices: boolean;
  medicareMedicaidPreference: "medicare" | "medicaid" | "both" | "none";
  specificPayerPreferences?: string;
}

export interface Lead extends LeadFormData {
  id: string;
  createdAt: string;
  reportSent: boolean;
  matches: Payer[];
}
