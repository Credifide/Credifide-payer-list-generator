import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Stethoscope, 
  MapPin, 
  Users, 
  TrendingUp, 
  Mail, 
  Phone, 
  ChevronRight, 
  ChevronLeft, 
  CheckCircle2, 
  ShieldCheck,
  FileText,
  Activity,
  History,
  LayoutDashboard
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import axios from 'axios';
import { db } from './lib/firebase';
import { collection, addDoc, getDocs, query, orderBy } from 'firebase/firestore';
import { Payer, Lead, LeadFormData } from './types';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// Helper for tailwind class merging
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Form Schema
const formSchema = z.object({
  fullName: z.string().min(2, "Name is too short"),
  email: z.string().email("Invalid email address"),
  phone: z.string().min(10, "Invalid phone number"),
  practiceName: z.string().min(2, "Practice name required"),
  specialty: z.string().min(1, "Specialty required"),
  subSpecialty: z.string().optional(),
  city: z.string().min(2, "City required"),
  state: z.string().min(2, "State required"),
  zip: z.string().min(5, "Valid ZIP required"),
  practiceType: z.enum(["solo", "group", "hospital-based", "telehealth"]),
  yearsExperience: z.number().min(0),
  providerCount: z.number().min(1),
  monthlyPatientVolume: z.number().min(0),
  currentInsurance: z.string().optional(),
  statesOperate: z.string().min(2, "Required"),
  telehealthServices: z.boolean(),
  medicareMedicaidPreference: z.enum(["medicare", "medicaid", "both", "none"]),
  specificPayerPreferences: z.string().optional(),
});

export default function App() {
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [matches, setMatches] = useState<Payer[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);
  const [leads, setLeads] = useState<Lead[]>([]);

  const { register, handleSubmit, watch, formState: { errors }, trigger } = useForm<LeadFormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      telehealthServices: false,
      medicareMedicaidPreference: "none",
      practiceType: "solo",
      yearsExperience: 1,
      providerCount: 1,
      monthlyPatientVolume: 100
    }
  });

  const nextStep = async () => {
    const fields = getStepFields(step);
    const isValid = await trigger(fields as any);
    if (isValid) setStep(s => s + 1);
  };

  const prevStep = () => setStep(s => s - 1);

  const getStepFields = (s: number) => {
    switch (s) {
      case 1: return ["fullName", "email", "phone"];
      case 2: return ["practiceName", "specialty", "subSpecialty"];
      case 3: return ["city", "state", "zip", "statesOperate"];
      default: return [];
    }
  };

  const onSubmit = async (data: LeadFormData) => {
    setLoading(true);
    try {
      const response = await axios.post('/api/match', data);
      const payerMatches = response.data.matches;
      setMatches(payerMatches);

      await addDoc(collection(db, 'leads'), {
        ...data,
        matches: payerMatches,
        createdAt: new Date().toISOString(),
        reportSent: true 
      });

      setSubmitted(true);
      setStep(5);
    } catch (error) {
      console.error("Submission failed:", error);
      alert("Failed to submit. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const fetchLeads = async () => {
    const q = query(collection(db, 'leads'), orderBy('createdAt', 'desc'));
    const snapshot = await getDocs(q);
    const leadsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Lead));
    setLeads(leadsData);
  };

  useEffect(() => {
    if (showAdmin) fetchLeads();
  }, [showAdmin]);

  const stepTitles = ["Welcome", "Contact Details", "Practice Identity", "Geography", "Care Delivery", "Matches"];
  const stepSubtitles = [
    "",
    "Step 1 of 4: Help us identify you.",
    "Step 2 of 4: Tell us about your primary specialty.",
    "Step 3 of 4: Where do you provide services?",
    "Step 4 of 4: Help us understand your volume.",
    "Behold your top-tier insurance matches."
  ];

  return (
    <div className="flex flex-col lg:flex-row h-screen w-full selection:bg-accent/20">
      {/* Sidebar */}
      <aside className="w-full lg:w-[400px] sidebar-main text-white p-8 lg:p-12 flex flex-col justify-between border-b lg:border-r border-white/10 flex-shrink-0">
        <div className="space-y-8 lg:space-y-12">
          <div className="flex items-center cursor-pointer group select-none" onClick={() => { setStep(0); setShowAdmin(false); setSubmitted(false); }}>
            <div className="font-display font-extrabold text-3xl tracking-tight flex items-center">
              <span className="text-white">Credi</span>
              <div className="bg-accent text-ink px-1.5 py-0.5 rounded-lg ml-1 flex items-center justify-center">
                <span className="text-white">fide</span>
              </div>
              <span className="text-accent ml-0.5">.</span>
            </div>
          </div>
          
          <div className={cn("space-y-6 transition-all duration-500", step === 0 ? "opacity-100 translate-y-0" : "opacity-40 -translate-y-4")}>
            <h1 className="font-display font-extrabold text-[36px] lg:text-[48px] leading-[1.1] tracking-tight">
              {step === 0 ? "Find the payers that pay your practice back." : "Your Payer Match journey starts here."}
            </h1>
            <p className="text-text-muted text-[15px] lg:text-[17px] leading-relaxed">
              Our intelligent matching engine analyzes your specialty, volume, and geography to identify high-reimbursement contracts.
            </p>
          </div>

          <div className="p-6 bg-white/5 rounded-2xl flex items-start gap-4 ring-1 ring-white/10">
            <div className="text-accent text-2xl pt-1">✦</div>
            <div className="text-[13px] leading-relaxed">
              <span className="font-bold text-white">1,240+ Providers</span> matched with better payers this month.
            </div>
          </div>
        </div>

        <div className="hidden lg:flex flex-col gap-6">
          <div className="flex gap-4">
             <button onClick={() => setShowAdmin(!showAdmin)} className="text-[12px] font-bold uppercase tracking-widest text-text-muted hover:text-white transition-colors flex items-center gap-2">
              <Activity size={14} /> {showAdmin ? "App View" : "Admin Panel"}
            </button>
          </div>
          <div className="text-[11px] text-text-muted font-medium">© 2026 Credifide Health Solutions. All rights reserved.</div>
        </div>
      </aside>

      {/* Main Content */}
      <main className={cn("flex-1 overflow-y-auto bg-paper flex flex-col", showAdmin ? "p-8 lg:p-12" : "justify-center p-6 md:p-12 lg:p-24")}>
        {showAdmin ? (
          <AdminPanel leads={leads} />
        ) : (
          <div className="max-w-2xl w-full mx-auto">
            <AnimatePresence mode="wait">
              {step === 0 ? (
                <Hero onStart={() => setStep(1)} />
              ) : (
                <motion.div
                  key="form-container"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                >
                  {/* Progress Bar */}
                  {step > 0 && step < 5 && (
                    <div className="flex gap-2 mb-10 lg:mb-12">
                      {[1, 2, 3, 4].map(s => (
                        <div key={s} className={cn("step-dot", s <= step && "step-dot-active")} />
                      ))}
                    </div>
                  )}

                  <div className="mb-10">
                    <h2 className="text-[28px] lg:text-[32px] font-display font-bold tracking-tight mb-2">{stepTitles[step]}</h2>
                    <p className="text-text-muted text-[15px] lg:text-[16px]">{stepSubtitles[step]}</p>
                  </div>

                  <form onSubmit={handleSubmit(onSubmit)}>
                    {step === 1 && (
                      <div className="grid grid-cols-1 gap-6">
                        <Input label="Full Name" placeholder="Dr. Jane Doe" {...register("fullName")} error={errors.fullName?.message} />
                        <Input label="Professional Email" type="email" placeholder="jane.doe@example.com" {...register("email")} error={errors.email?.message} />
                        <Input label="Phone Number" placeholder="+1 (555) 000-0000" {...register("phone")} error={errors.phone?.message} />
                      </div>
                    )}

                    {step === 2 && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="md:col-span-2">
                          <Input label="Practice Name" placeholder="Wellness Clinic LLC" {...register("practiceName")} error={errors.practiceName?.message} />
                        </div>
                        <Select label="Primary Specialty" {...register("specialty")} error={errors.specialty?.message}>
                          <option value="">Select Specialty</option>
                          <option value="cardiology">Cardiology</option>
                          <option value="dermatology">Dermatology</option>
                          <option value="pediatrics">Pediatrics</option>
                          <option value="general_physician">General Physician</option>
                          <option value="orthopedics">Orthopedics</option>
                          <option value="telehealth">Viritual Care</option>
                        </Select>
                        <Input label="Sub-specialty" placeholder="Interventional" {...register("subSpecialty")} />
                        <Input label="Years Experience" type="number" {...register("yearsExperience", { valueAsNumber: true })} />
                        <Input label="No. Providers" type="number" {...register("providerCount", { valueAsNumber: true })} />
                      </div>
                    )}

                    {step === 3 && (
                      <div className="grid grid-cols-1 md:grid-cols-6 gap-6">
                        <div className="md:col-span-3">
                          <Input label="City" {...register("city")} error={errors.city?.message} />
                        </div>
                        <div className="md:col-span-1">
                          <Input label="State" {...register("state")} error={errors.state?.message} />
                        </div>
                        <div className="md:col-span-2">
                          <Input label="ZIP" {...register("zip")} error={errors.zip?.message} />
                        </div>
                        <div className="md:col-span-6">
                          <Input label="Target States of Operation" placeholder="TX, NY, CA" {...register("statesOperate")} error={errors.statesOperate?.message} />
                        </div>
                        <div className="md:col-span-6">
                          <Select label="Practice Type" {...register("practiceType")}>
                            <option value="solo">Solo Practice</option>
                            <option value="group">Group Practice</option>
                            <option value="hospital-based">Hospital-Based</option>
                            <option value="telehealth">Telehealth Only</option>
                          </Select>
                        </div>
                      </div>
                    )}

                    {step === 4 && (
                      <div className="grid grid-cols-1 gap-6">
                        <Input label="Monthly Patient Volume" type="number" {...register("monthlyPatientVolume", { valueAsNumber: true })} />
                        <div className="flex items-center justify-between p-5 rounded-xl border border-soft-gray bg-white shadow-sm">
                          <div>
                            <p className="font-bold text-sm">Telehealth Provider</p>
                            <p className="text-xs text-text-muted">Do you offer virtual visits?</p>
                          </div>
                          <input type="checkbox" className="w-5 h-5 rounded border-soft-gray text-accent focus:ring-accent" {...register("telehealthServices")} />
                        </div>
                        <Select label="Medicare/Medicaid Focus" {...register("medicareMedicaidPreference")}>
                          <option value="none">Private Only</option>
                          <option value="medicare">Medicare Focused</option>
                          <option value="medicaid">Medicaid Focused</option>
                          <option value="both">Both Combined</option>
                        </Select>
                        <div className="space-y-2">
                           <label className="label-artistic">Specific Payer Preferences</label>
                           <textarea 
                             className="w-full input-artistic min-h-[120px]" 
                             placeholder="Any specific companies you want to match with?"
                             {...register("specificPayerPreferences")}
                           />
                        </div>
                      </div>
                    )}

                    {step === 5 && (
                      <div className="space-y-6">
                        <div className="grid grid-cols-1 gap-4">
                          {matches.map((payer, idx) => (
                            <PayerCard key={payer.id} payer={payer} rank={idx + 1} />
                          ))}
                        </div>
                        <div className="p-8 bg-accent text-white rounded-2xl space-y-4">
                          <h3 className="text-xl font-bold italic">Ready to accelerate credentialing?</h3>
                          <p className="text-white/80 text-[15px]">Credifide helps providers get in-network 40% faster. Let's build your practice revenue.</p>
                          <button className="bg-white text-accent px-8 py-3 rounded-lg font-bold text-[14px] hover:bg-paper transition-all">
                            Book Onboarding Strategy
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="mt-12 flex items-center justify-between">
                      {step > 0 && step < 5 ? (
                        <button type="button" onClick={prevStep} className="btn-artistic-back">
                          <ChevronLeft size={16} /> Back
                        </button>
                      ) : <div></div>}

                      {step > 0 && step < 4 && (
                        <button type="button" onClick={nextStep} className="btn-artistic-primary">
                          Next <ChevronRight size={18} />
                        </button>
                      )}

                      {step === 4 && (
                        <button type="submit" disabled={loading} className="btn-artistic-primary">
                          {loading ? "Matching..." : "Get Matches"} <TrendingUp size={18} />
                        </button>
                      )}
                    </div>
                  </form>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </main>
    </div>
  );
}

const Hero: React.FC<{ onStart: () => void }> = ({ onStart }) => {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 30 }} 
      animate={{ opacity: 1, y: 0 }}
      className="space-y-12"
    >
      <div className="lg:hidden flex items-center mb-8 cursor-pointer group select-none" onClick={() => window.location.reload()}>
        <div className="font-display font-extrabold text-3xl tracking-tight flex items-center">
          <span className="text-ink">Credi</span>
          <div className="bg-accent text-white px-1.5 py-0.5 rounded-lg ml-1 flex items-center justify-center">
            <span>fide</span>
          </div>
          <span className="text-ink ml-0.5">.</span>
        </div>
      </div>

      <div className="space-y-6">
        <h2 className="text-4xl md:text-5xl lg:text-6xl font-display font-extrabold leading-[1.1] tracking-tighter">
          Find the payers that <br />
          <span className="text-accent">pay your practice back.</span>
        </h2>
        <p className="text-lg lg:text-xl text-text-muted max-w-xl leading-relaxed">
          The industry's most accurate insurance matching engine. Identify high-reimbursement contracts for your specific profile in seconds.
        </p>
      </div>

      <div className="flex flex-wrap gap-4 pt-4">
        <button 
          onClick={onStart}
          className="btn-artistic-primary shadow-2xl shadow-accent/20"
        >
          Generate My Match Report <ChevronRight size={18} />
        </button>
        <button className="px-8 py-4 rounded-lg font-bold text-[15px] border border-soft-gray hover:bg-white hover:shadow-sm transition-all text-text-muted hover:text-ink">
          View Example Report
        </button>
      </div>
      
      <div className="pt-12 grid grid-cols-2 md:grid-cols-4 gap-8 opacity-40">
        <FeatureItem icon={<Stethoscope size={20} />} label="Provider First" />
        <FeatureItem icon={<Activity size={20} />} label="RCM Integrated" />
        <FeatureItem icon={<ShieldCheck size={20} />} label="Data Secure" />
        <FeatureItem icon={<FileText size={20} />} label="Auto Reports" />
      </div>
    </motion.div>
  );
}

function FeatureItem({ icon, label }: { icon: React.ReactNode, label: string }) {
  return (
    <div className="flex items-center gap-3 text-ink">
      <div className="text-accent">{icon}</div>
      <span className="font-bold text-[11px] uppercase tracking-widest leading-none mt-1">{label}</span>
    </div>
  );
}

const PayerCard: React.FC<{ payer: Payer; rank: number }> = ({ payer, rank }) => {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white p-6 rounded-xl border border-soft-gray shadow-sm group hover:border-accent transition-all relative overflow-hidden"
    >
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-paper rounded flex items-center justify-center text-accent font-black text-xl border border-soft-gray group-hover:border-accent/20 transition-colors">
            {payer.name[0]}
          </div>
          <div>
            <h4 className="font-bold text-lg">{payer.name}</h4>
            <div className="flex items-center gap-2 text-[11px] text-text-muted uppercase tracking-widest font-bold">
              <MapPin size={12} /> {payer.geo}
            </div>
          </div>
        </div>
        <div className="text-right">
          <div className="text-[11px] uppercase font-black text-accent tracking-tighter bg-accent/5 px-2 py-1 rounded">Match {payer.matchScore}%</div>
        </div>
      </div>
      
      <div className="space-y-4">
        <p className="text-[14px] text-text-muted leading-relaxed">"{payer.reasoning}"</p>
        <div className="flex flex-wrap gap-2 pt-2">
          {payer.strengths.slice(0, 3).map(s => (
            <span key={s} className="px-2 py-0.5 border border-soft-gray rounded text-[10px] font-bold text-text-muted uppercase tracking-widest">{s}</span>
          ))}
        </div>
      </div>
    </motion.div>
  );
}

function AdminPanel({ leads }: { leads: Lead[] }) {
  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-10"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between border-b border-soft-gray pb-8 gap-4">
        <div>
          <h2 className="text-3xl lg:text-4xl font-bold tracking-tight mb-2">Lead Pipeline</h2>
          <p className="text-text-muted">Tracking provider demand and report generation flow.</p>
        </div>
        <div className="inline-block px-5 py-2.5 bg-ink text-white rounded-lg text-sm font-bold tracking-tight w-fit">
          {leads.length} Total Submissions
        </div>
      </div>

      <div className="bg-white rounded-xl border border-soft-gray overflow-x-auto shadow-sm">
        <table className="w-full text-left min-w-[800px]">
          <thead className="bg-paper border-b border-soft-gray">
            <tr className="text-text-muted text-[11px] font-black uppercase tracking-widest">
              <th className="px-8 py-5">Provider Identity</th>
              <th className="px-8 py-5">Core Specialty</th>
              <th className="px-8 py-5">Practice Scope</th>
              <th className="px-8 py-5">Status</th>
              <th className="px-8 py-5">Created</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-soft-gray">
            {leads.map(lead => (
              <tr key={lead.id} className="hover:bg-paper transition-all">
                <td className="px-8 py-6">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-full bg-soft-gray flex items-center justify-center font-black text-ink text-xs">
                      {lead.fullName[0]}
                    </div>
                    <div>
                      <div className="font-bold text-ink">{lead.fullName}</div>
                      <div className="text-xs text-text-muted font-medium">{lead.email}</div>
                    </div>
                  </div>
                </td>
                <td className="px-8 py-6">
                  <div className="inline-block px-3 py-1 bg-soft-gray rounded font-bold text-[11px] uppercase tracking-wider text-ink">
                    {lead.specialty}
                  </div>
                </td>
                <td className="px-8 py-6 text-[13px] text-text-muted font-bold">
                  {lead.city}, {lead.state}
                </td>
                <td className="px-8 py-6">
                  {lead.reportSent ? (
                    <div className="flex items-center gap-2 text-[11px] font-black text-accent tracking-widest uppercase">
                       <CheckCircle2 size={12} /> Dispatched
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 text-[11px] font-black text-text-muted tracking-widest uppercase opacity-40">
                       <History size={12} /> Pending
                    </div>
                  )}
                </td>
                <td className="px-8 py-6 text-[12px] text-text-muted font-medium">
                  {new Date(lead.createdAt).toLocaleDateString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </motion.div>
  );
}

const Input = React.forwardRef<HTMLInputElement, any>(({ label, error, ...props }, ref) => (
  <div className="space-y-1 w-full">
    {label && <label className="label-artistic">{label}</label>}
    <input 
      ref={ref}
      className={cn("w-full input-artistic", error && "border-red-500")}
      {...props} 
    />
    {error && <p className="text-[11px] text-red-500 font-bold uppercase tracking-widest mt-2">{error}</p>}
  </div>
));

const Select = React.forwardRef<HTMLSelectElement, any>(({ label, error, children, ...props }, ref) => (
  <div className="space-y-1 w-full">
    {label && <label className="label-artistic">{label}</label>}
    <div className="relative">
      <select 
        ref={ref}
        className={cn("w-full input-artistic appearance-none", error && "border-red-500")}
        {...props} 
      >
        {children}
      </select>
      <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-text-muted">
        <ChevronRight className="rotate-90" size={16} />
      </div>
    </div>
    {error && <p className="text-[11px] text-red-500 font-bold uppercase tracking-widest mt-2">{error}</p>}
  </div>
));

