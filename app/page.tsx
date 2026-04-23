"use client";

import React, { useState, useEffect, useRef, Suspense } from 'react';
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
import { db, auth } from '../lib/firebase';
import { 
  collection, 
  addDoc, 
  query, 
  orderBy, 
  onSnapshot 
} from 'firebase/firestore';
import { useSearchParams } from 'next/navigation';
import { 
  signInWithPopup, 
  GoogleAuthProvider, 
  onAuthStateChanged, 
  signOut,
  User 
} from 'firebase/auth';
import { Payer, Lead, LeadFormData } from '../lib/types';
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

export default function Home() {
  return (
    <Suspense fallback={<div className="h-screen w-full flex items-center justify-center bg-paper text-text-muted">Loading Match Engine...</div>}>
      <PayerMatchContent />
    </Suspense>
  );
}

function PayerMatchContent() {
  const searchParams = useSearchParams();
  const isEmbedded = searchParams.get('embedded') === 'true';
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [processingStep, setProcessingStep] = useState(0);
  const [matches, setMatches] = useState<Payer[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [accessDenied, setAccessDenied] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthLoading(false);
      if (!u) setAccessDenied(false);
    });
    return () => unsubscribe();
  }, []);

  const login = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error("Login failed:", error);
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
      setShowAdmin(false);
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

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
    setProcessingStep(0);
    
    // Artificial delay for "AI Processing" feel
    const processSteps = [
      "Analyzing 120+ insurance networks...",
      "Matching your clinical specialty...",
      "Calculating reimbursement potential...",
      "Optimizing your state-specific payer mix..."
    ];

    try {
      // Step through animations
      for (let i = 0; i < processSteps.length; i++) {
        setProcessingStep(i);
        await new Promise(r => setTimeout(r, 1200));
      }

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

  useEffect(() => {
    if (showAdmin && user) {
      setAccessDenied(false);
      const q = query(collection(db, 'leads'), orderBy('createdAt', 'desc'));
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const leadsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Lead));
        setLeads(leadsData);
      }, (error) => {
        console.error("Failed to fetch leads:", error);
        if (error.code === 'permission-denied') {
          setAccessDenied(true);
        }
      });
      return () => unsubscribe();
    }
  }, [showAdmin, user]);

  const formRef = useRef<HTMLDivElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  const scrollToForm = () => {
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (step === 0) setStep(1);
  };

  useEffect(() => {
    if (submitted && resultsRef.current) {
      resultsRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [submitted]);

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
    <div className="flex flex-col min-h-screen bg-paper selection:bg-accent/20">
      {/* Dynamic Navbar */}
      <nav className="flex items-center justify-between px-6 py-6 md:px-12 max-w-7xl mx-auto w-full">
        <div className="flex items-center cursor-pointer group select-none" onClick={() => { setStep(0); setShowAdmin(false); setSubmitted(false); }}>
          <div className="font-display font-extrabold text-3xl tracking-tight flex items-center">
            <span className="text-ink">Credi</span>
            <div className="bg-accent text-ink px-1.5 py-0.5 rounded-lg ml-1 flex items-center justify-center">
              <span className="text-ink font-bold">fide</span>
            </div>
            <span className="text-accent ml-0.5">.</span>
          </div>
        </div>
        
        <div className="hidden md:flex items-center gap-8">
          <button onClick={() => setShowAdmin(!showAdmin)} className="text-[13px] font-bold text-text-muted hover:text-ink transition-colors uppercase tracking-widest">
            {showAdmin ? "App View" : "Admin Panel"}
          </button>
          {!showAdmin && <button onClick={scrollToForm} className="btn-premium-secondary py-2 text-[13px]">Match Now</button>}
        </div>
      </nav>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 py-8 md:px-12 md:py-16 flex flex-col justify-center">
        {showAdmin ? (
          <div className="pt-4">
            {user ? (
              accessDenied ? (
                <div className="max-w-md mx-auto text-center space-y-8 py-20">
                  <div className="w-20 h-20 bg-red-50 rounded-full flex items-center justify-center mx-auto text-red-500">
                    <ShieldCheck size={40} />
                  </div>
                  <div className="space-y-4">
                    <h2 className="text-3xl font-display font-bold text-ink">Access Denied</h2>
                    <p className="text-text-muted">You are authenticated as <strong>{user.email}</strong>, but you do not have permission to view internal matches.</p>
                  </div>
                  <button 
                    onClick={logout}
                    className="inline-flex items-center gap-3 bg-red-500 text-white px-8 py-4 rounded-lg font-bold hover:bg-red-600 transition-all w-full justify-center"
                  >
                    Sign Out and Re-try
                  </button>
                </div>
              ) : (
                <AdminPanel leads={leads} />
              )
            ) : (
              <div className="max-w-md mx-auto text-center space-y-8 py-20">
                <div className="w-20 h-20 bg-soft-gray rounded-full flex items-center justify-center mx-auto text-accent">
                  <ShieldCheck size={40} />
                </div>
                <div className="space-y-4">
                  <h2 className="text-4xl font-display font-black tracking-tight">Admin Portal</h2>
                  <p className="text-text-muted font-medium leading-relaxed">Secure authentication required for provider management.</p>
                </div>
                <button 
                  onClick={login}
                  className="btn-premium-primary w-full text-[15px]"
                >
                  <Users size={18} /> Sign In with Google
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="relative group">
            {/* Background Glow */}
            <div className="absolute -inset-4 bg-accent/10 blur-[100px] opacity-40 rounded-[3rem] -z-10" />
            
            <div className="glass-card rounded-[3rem] overflow-hidden flex flex-col lg:flex-row premium-shadow border-white/40">
              {/* Left Column: Context & Trust (The "Why") */}
              <div className="lg:w-[38%] p-8 md:p-12 bg-accent/[0.03] border-b lg:border-b-0 lg:border-r border-soft-gray space-y-12 md:space-y-16">
                <div className="space-y-6">
                  <div className="inline-flex items-center gap-2 px-3 py-1 bg-accent/10 border border-accent/20 rounded-full">
                     <span className="relative flex h-2 w-2">
                       <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent opacity-75"></span>
                       <span className="relative inline-flex rounded-full h-2 w-2 bg-accent"></span>
                     </span>
                     <span className="text-[9px] font-black uppercase tracking-widest text-accent-dark">Payer Match Engine v4.1</span>
                  </div>
                  <h1 className="text-4xl md:text-5xl font-display font-black leading-[1.1] tracking-tighter text-ink">
                    Maximize Reimbursements with Data-Driven <span className="gradient-text">Matches</span>.
                  </h1>
                  <p className="text-base md:text-lg text-text-muted font-medium leading-relaxed max-w-sm">
                    Enter your practice details on the right to receive an AI-generated priority list of clinicalpayer contracts.
                  </p>
                </div>

                {/* Micro Value Props */}
                <div className="grid grid-cols-1 gap-6">
                   <div className="flex gap-4 items-start">
                      <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center text-accent ring-1 ring-soft-gray premium-shadow">
                        <TrendingUp size={20} />
                      </div>
                      <div className="space-y-1">
                        <p className="text-sm font-bold text-ink">Max Revenue</p>
                        <p className="text-xs text-text-muted leading-snug">Data-backed payer prioritization for clinics.</p>
                      </div>
                   </div>
                   <div className="flex gap-4 items-start">
                      <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center text-accent ring-1 ring-soft-gray premium-shadow">
                        <ShieldCheck size={20} />
                      </div>
                      <div className="space-y-1">
                        <p className="text-sm font-bold text-ink">99% Accuracy</p>
                        <p className="text-xs text-text-muted leading-snug">Updated clinical reimbursement maps across USA.</p>
                      </div>
                   </div>
                </div>

                <div className="pt-8 border-t border-soft-gray flex items-center gap-4">
                  <div className="flex -space-x-3">
                    {[1, 2, 3].map(i => (
                      <img 
                        key={i} 
                        src={`https://i.pravatar.cc/100?img=${i + 20}`} 
                        className="w-9 h-9 rounded-full border-2 border-white object-cover shadow-sm bg-paper" 
                        alt="avatar" 
                      />
                    ))}
                  </div>
                  <p className="text-[11px] font-black text-text-muted uppercase tracking-wider">
                    Trusted by <span className="text-ink">1.2k+</span> Providers
                  </p>
                </div>
              </div>

              {/* Right Column: The Engine (The "How") */}
              <div className="lg:w-[62%] p-8 md:p-16 bg-white/40 flex flex-col relative min-h-[600px]">
                <AnimatePresence mode="wait">
                  {submitted ? (
                    <motion.div 
                      key="results"
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="w-full"
                    >
                      <ResultView matches={matches} />
                    </motion.div>
                  ) : loading ? (
                    <LoadingScreen key="loading" activeStep={processingStep} />
                  ) : (
                    <motion.div
                      key="form-container"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.98 }}
                      className="w-full max-w-xl mx-auto"
                    >
                      {step === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center text-center space-y-12 py-16">
                           <div className="relative">
                             <div className="absolute -inset-16 bg-accent/10 blur-[80px] rounded-full animate-pulse opacity-30" />
                             <div className="w-32 h-32 bg-white rounded-[2.5rem] flex items-center justify-center text-accent premium-shadow ring-1 ring-soft-gray relative z-10 overflow-hidden">
                               {/* Smooth Core Pulse */}
                               <motion.div 
                                 animate={{ scale: [1, 1.4], opacity: [0.2, 0] }}
                                 transition={{ repeat: Infinity, duration: 2.5, ease: "easeOut" }}
                                 className="absolute w-20 h-20 bg-accent rounded-full -z-10"
                               />
                               
                               <div className="relative">
                                 <ShieldCheck size={52} className="text-accent drop-shadow-sm" />
                                 <div className="absolute -bottom-2 -right-2 w-8 h-8 bg-white rounded-xl flex items-center justify-center text-accent-dark premium-shadow ring-1 ring-soft-gray">
                                   <Activity size={18} />
                                 </div>
                               </div>
                             </div>
                           </div>
                           <div className="space-y-4">
                              <h3 className="text-4xl font-display font-black text-ink tracking-tight">Practice Analysis Engine</h3>
                              <p className="text-text-muted font-bold text-lg leading-relaxed max-w-sm mx-auto">
                                Run our clinical data engine to identify the most profitable contracts in your geography.
                              </p>
                           </div>
                           <div className="flex flex-col gap-6 items-center w-full max-w-xs">
                              <button 
                                onClick={() => setStep(1)}
                                className="btn-premium-primary w-full h-16 text-lg font-black"
                              >
                                Generate Priority List <ChevronRight size={24} />
                              </button>
                              <div className="flex items-center gap-6">
                                <div className="flex items-center gap-2 group cursor-help">
                                   <div className="w-2 h-2 rounded-full bg-accent animate-pulse" />
                                   <span className="text-[10px] font-black text-ink uppercase tracking-widest">v4.1 Secured</span>
                                </div>
                                <div className="h-4 w-px bg-soft-gray" />
                                <span className="text-[10px] font-black text-text-muted uppercase tracking-widest">HITECH Compliant</span>
                              </div>
                           </div>
                        </div>
                      ) : (
                        <div className="space-y-12">
                          {/* Step Progress Container */}
                          <div className="flex gap-2">
                            {[1, 2, 3, 4].map(s => (
                              <div key={s} className="flex-1 flex flex-col gap-2">
                                <div className={cn("h-1.5 rounded-full bg-soft-gray transition-all relative overflow-hidden", s <= step && "bg-accent/20")}>
                                  {s === step && <motion.div layoutId="progress-bar" className="absolute inset-0 bg-accent" />}
                                </div>
                                <span className={cn("text-[9px] font-black uppercase tracking-tighter transition-colors text-center", s === step ? "text-ink" : "text-text-muted/40")}>
                                    {["Identity", "Specialty", "Map", "Ops"][s-1]}
                                </span>
                              </div>
                            ))}
                          </div>

                          <div className="space-y-2">
                            <h2 className="text-3xl font-display font-black tracking-tight text-ink">{stepTitles[step]}</h2>
                            <p className="text-text-muted text-sm font-medium">{stepSubtitles[step]}</p>
                          </div>

                          <form onSubmit={handleSubmit(onSubmit)} className="space-y-10">
                            {step === 1 && (
                              <div className="grid grid-cols-1 gap-6 animate-in fade-in slide-in-from-bottom-2 duration-500">
                                <Input label="Professional Name" placeholder="Dr. Jane Smith" {...register("fullName")} error={errors.fullName?.message} />
                                <Input label="Practice Email" type="email" placeholder="jane@practice.com" {...register("email")} error={errors.email?.message} />
                                <Input label="Direct Line" placeholder="+1 (321) 524-0606" {...register("phone")} error={errors.phone?.message} />
                              </div>
                            )}

                            {step === 2 && (
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-in fade-in slide-in-from-bottom-2 duration-500">
                                <div className="md:col-span-2">
                                  <Input label="Practice Legal Name" placeholder="Horizon Health Cardiology" {...register("practiceName")} error={errors.practiceName?.message} />
                                </div>
                                <Select label="Main Specialty" {...register("specialty")} error={errors.specialty?.message}>
                                  <option value="">Select Specialty</option>
                                  <option value="cardiology">Cardiology</option>
                                  <option value="dermatology">Dermatology</option>
                                  <option value="pediatrics">Pediatrics</option>
                                  <option value="general_physician">Internal Medicine</option>
                                  <option value="orthopedics">Orthopedics</option>
                                  <option value="mental-health">Behavioral Health</option>
                                  <option value="telehealth">Viritual/Remote Care</option>
                                </Select>
                                <Input label="Sub-specialty" placeholder="Interventional" {...register("subSpecialty")} />
                                <Input label="Years Active" type="number" {...register("yearsExperience", { valueAsNumber: true })} />
                                <Input label="Provider Count" type="number" {...register("providerCount", { valueAsNumber: true })} />
                              </div>
                            )}

                            {step === 3 && (
                              <div className="grid grid-cols-1 md:grid-cols-6 gap-6 animate-in fade-in slide-in-from-bottom-2 duration-500">
                                <div className="md:col-span-3">
                                  <Input label="HQ City" {...register("city")} error={errors.city?.message} />
                                </div>
                                <div className="md:col-span-1">
                                  <Input label="State" {...register("state")} error={errors.state?.message} />
                                </div>
                                <div className="md:col-span-2">
                                  <Input label="ZIP" {...register("zip")} error={errors.zip?.message} />
                                </div>
                                <div className="md:col-span-6">
                                  <Input label="Expansion Pipeline (e.g., TX, NY)" placeholder="Target states..." {...register("statesOperate")} error={errors.statesOperate?.message} />
                                </div>
                                <div className="md:col-span-6">
                                  <Select label="Model" {...register("practiceType")}>
                                    <option value="solo">Solo-Practitioner</option>
                                    <option value="group">Private Group Practice</option>
                                    <option value="hospital-based">Large Health System</option>
                                    <option value="telehealth">Hybrid / Telehealth Only</option>
                                  </Select>
                                </div>
                              </div>
                            )}

                            {step === 4 && (
                              <div className="grid grid-cols-1 gap-6 animate-in fade-in slide-in-from-bottom-2 duration-500">
                                <Input label="Patient Volume / Month" type="number" {...register("monthlyPatientVolume", { valueAsNumber: true })} />
                                
                                <div className="flex items-center justify-between p-5 rounded-2xl bg-white border border-soft-gray premium-shadow">
                                  <div className="space-y-0.5">
                                    <p className="text-sm font-bold text-ink">Virtual Care Access</p>
                                    <p className="text-[10px] text-text-muted">Will you offer telehealth?</p>
                                  </div>
                                  <input type="checkbox" className="w-5 h-5 rounded-md accent-accent" {...register("telehealthServices")} />
                                </div>

                                <Select label="Payer Focus" {...register("medicareMedicaidPreference")}>
                                  <option value="none">Commercial Insurance</option>
                                  <option value="medicare">Medicare Advantage</option>
                                  <option value="medicaid">Medicaid Plans</option>
                                  <option value="both">All Payers</option>
                                </Select>

                                <div className="space-y-2">
                                   <label className="label-premium">Engine Constraints / Notes</label>
                                   <textarea 
                                     className="input-premium min-h-[100px] resize-none text-sm" 
                                     placeholder="Specific reimbursement goals..."
                                     {...register("specificPayerPreferences")}
                                   />
                                </div>
                              </div>
                            )}

                            <div className="pt-6 flex items-center justify-between">
                              <button type="button" onClick={prevStep} className={cn("text-xs font-bold text-text-muted hover:text-ink flex items-center gap-1 transition-colors", step === 1 && "invisible")}>
                                <ChevronLeft size={14} /> Back
                              </button>

                              {step < 4 ? (
                                <button type="button" onClick={nextStep} className="btn-premium-primary px-8">
                                  Next Step <ChevronRight size={18} />
                                </button>
                              ) : (
                                <button type="submit" disabled={loading} className="btn-premium-primary min-w-[200px]">
                                   Run AI Analysis <TrendingUp size={18} />
                                </button>
                              )}
                            </div>
                          </form>
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        )}
      </main>
      
      {/* Footer Branding */}
      {!isEmbedded && !showAdmin && (
        <footer className="px-6 py-8 md:px-12 bg-white/30 backdrop-blur-sm border-t border-soft-gray">
          <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-6">
            <div className="text-[10px] text-text-muted font-bold uppercase tracking-widest leading-none">© 2026 Credifide Health. Engine v4.1.20</div>
            <div className="flex gap-6">
               <a href="#" className="text-[10px] font-bold text-text-muted hover:text-ink transition-colors uppercase tracking-widest">Privacy</a>
               <a href="#" className="text-[10px] font-bold text-text-muted hover:text-ink transition-colors uppercase tracking-widest">Terms</a>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
}

const LoadingScreen = ({ activeStep }: { activeStep: number }) => {
  const steps = [
    "Analyzing 120+ insurance networks...",
    "Matching your clinical specialty...",
    "Calculating reimbursement potential...",
    "Optimizing your state-specific payer mix..."
  ];

  return (
    <div className="py-20 flex flex-col items-center justify-center space-y-12 text-center">
      <div className="relative">
        <div className="w-24 h-24 rounded-full border-4 border-soft-gray border-t-accent animate-spin" />
        <div className="absolute inset-0 flex items-center justify-center text-accent">
           <motion.div
             animate={{ opacity: [0.6, 1, 0.6], scale: [1, 1.1, 1] }}
             transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}
           >
             <Activity size={32} />
           </motion.div>
        </div>
      </div>
      
      <div className="space-y-6 max-w-sm">
        <div className="space-y-2">
           <h3 className="text-2xl font-display font-black tracking-tighter text-ink">AI Strategy Genesis</h3>
           <p className="text-text-muted font-medium">Please wait while our engine optimizes your network path.</p>
        </div>
        
        <div className="space-y-3">
          {steps.map((text, i) => (
            <motion.div 
              key={text}
              initial={{ opacity: 0.3, scale: 0.95 }}
              animate={{ 
                opacity: i === activeStep ? 1 : i < activeStep ? 0.6 : 0.3,
                scale: i === activeStep ? 1 : 0.95
              }}
              className="flex items-center gap-3 text-sm font-bold justify-center"
            >
              {i < activeStep ? <CheckCircle2 size={16} className="text-accent" /> : <div className="w-4 h-4 rounded-full border-2 border-soft-gray" />}
              <span className={cn(i === activeStep ? "text-ink" : "text-text-muted")}>{text}</span>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}

const ResultView = ({ matches }: { matches: Payer[] }) => {
  return (
    <div className="max-w-4xl mx-auto space-y-16 animate-in fade-in duration-700">
      <div className="text-center space-y-4">
        <div className="inline-flex items-center gap-2 px-3 py-1 bg-accent/10 border border-accent/20 rounded-full text-accent-dark font-black text-[10px] uppercase tracking-widest mb-2">
           Analysis Complete
        </div>
        <h2 className="text-5xl font-display font-black tracking-tighter text-ink">Your Strategic Payer Matches</h2>
        <p className="text-lg text-text-muted font-medium max-w-2xl mx-auto">
          We've identified the top 3 networks where your practice has the highest leverage and reimbursement potential.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8">
        {matches.slice(0, 3).map((payer, idx) => (
          <PayerCard key={payer.id} payer={payer} rank={idx + 1} />
        ))}
      </div>

      <div className="glass-card rounded-[2.5rem] p-10 md:p-16 relative overflow-hidden premium-shadow">
        <div className="absolute top-0 right-0 w-64 h-64 bg-accent/10 rounded-full blur-3xl -mr-32 -mt-32" />
        <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
          <div className="space-y-8">
            <div className="space-y-4">
              <h3 className="text-4xl font-display font-black tracking-tight leading-[1.1] text-ink">
                Want us to handle your <br />
                <span className="text-accent-dark">credentialing?</span>
              </h3>
              <p className="text-text-muted font-medium leading-relaxed">
                Skip the 6-month wait. Our managed enrollment service gets you in-network with these payers 40% faster.
              </p>
            </div>
            
            <ul className="space-y-4">
               {[
                 "Automated CAQH Management",
                 "Full Hospital Privileging Support",
                 "Dedicated Enrollment Specialist",
                 "Real-time Tracking Dashboard"
               ].map(item => (
                 <li key={item} className="flex items-center gap-3 text-sm font-bold text-ink">
                   <div className="w-5 h-5 rounded-full bg-accent text-ink flex items-center justify-center">
                     <CheckCircle2 size={12} />
                   </div>
                   {item}
                 </li>
               ))}
            </ul>
          </div>
          
          <div className="flex flex-col gap-4">
             <div className="p-8 bg-paper rounded-3xl border border-soft-gray space-y-6">
                <div className="space-y-1">
                  <p className="text-3xl font-display font-black text-ink">Free Strategy Call</p>
                  <p className="text-xs text-text-muted font-bold uppercase tracking-widest">30-Minute Consultation</p>
                </div>
                <div className="space-y-4">
                  <div className="flex items-center gap-4 p-4 border border-soft-gray rounded-xl bg-white">
                    <Phone className="text-accent" size={20} />
                    <div>
                      <p className="text-[10px] uppercase font-black text-text-muted tracking-widest">Direct Line</p>
                      <p className="text-sm font-black">+1 (321) 524-0606</p>
                    </div>
                  </div>
                  <button className="btn-premium-primary w-full shadow-lg shadow-accent/20">
                    Book Onboarding Strategy
                  </button>
                </div>
             </div>
             <p className="text-center text-[10px] text-text-muted font-bold uppercase tracking-widest">
               Availability is limited based on provider volume
             </p>
          </div>
        </div>
      </div>
    </div>
  );
}

const FeatureItem = ({ icon, label }: { icon: React.ReactNode, label: string }) => {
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
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        "bg-white p-8 md:p-12 rounded-[2rem] border border-soft-gray premium-shadow transition-all relative overflow-hidden group",
        rank === 1 && "ring-2 ring-accent"
      )}
    >
      {rank === 1 && (
        <div className="absolute top-0 right-0 px-6 py-2 bg-accent text-ink font-black text-[10px] uppercase tracking-[0.2em] rounded-bl-2xl">
          Top Recommendation
        </div>
      )}

      <div className="flex flex-col md:flex-row items-start justify-between gap-8 mb-10">
        <div className="flex items-center gap-6">
          <div className="w-16 h-16 bg-paper rounded-2xl flex items-center justify-center text-accent font-black text-2xl border border-soft-gray group-hover:border-accent group-hover:scale-105 transition-all duration-300">
            {payer.name[0]}
          </div>
          <div>
            <h4 className="font-display font-black text-2xl text-ink leading-tight">{payer.name}</h4>
            <div className="flex items-center gap-2 text-[12px] text-text-muted uppercase tracking-widest font-black mt-1">
              <MapPin size={14} className="text-accent" /> {payer.geo}
            </div>
          </div>
        </div>
        
        <div className="flex flex-col items-end">
          <div className="text-[12px] uppercase font-black text-accent-dark tracking-[0.2em] mb-1">Strat-Ref Fit</div>
          <div className="text-4xl font-display font-black text-ink">{payer.matchScore}%</div>
        </div>
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
        <div className="space-y-6">
          <div className="space-y-3">
             <p className="text-[11px] uppercase font-black text-ink tracking-widest">Core Strategic Alignment</p>
             <p className="text-[16px] text-text-muted leading-relaxed font-bold">"{payer.reasoning}"</p>
          </div>
          
          <div className="flex flex-wrap gap-2">
            {payer.strengths.slice(0, 3).map(s => (
              <span key={s} className="px-3 py-1.5 bg-paper border border-soft-gray rounded-lg text-[10px] font-black text-text-muted uppercase tracking-[0.1em] group-hover:border-accent/40 transition-colors">{s}</span>
            ))}
          </div>
        </div>

        <div className="space-y-6">
          <div className="p-6 bg-paper rounded-2xl border border-soft-gray space-y-4">
            <p className="text-[11px] uppercase font-black text-ink tracking-widest border-b border-soft-gray pb-2">Contract Performance</p>
            <ul className="space-y-3">
              {payer.benefits?.slice(0, 3).map((benefit, i) => (
                <li key={i} className="flex items-center gap-3 text-[13px] text-ink font-bold">
                  <div className="w-4 h-4 bg-accent/20 rounded-full flex items-center justify-center shrink-0">
                    <CheckCircle2 size={10} className="text-accent" />
                  </div>
                  <span>{benefit}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function AdminPanel({ leads }: { leads: Lead[] }) {
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);

  const stats = [
    { label: "Total Leads", value: leads.length, icon: <Users size={16} /> },
    { label: "Dispatched", value: leads.filter(l => l.reportSent).length, icon: <CheckCircle2 size={16} /> },
    { label: "High Volume", value: leads.filter(l => l.monthlyPatientVolume > 500).length, icon: <TrendingUp size={16} /> },
    { label: "Active States", value: new Set(leads.map(l => l.state)).size, icon: <MapPin size={16} /> },
  ];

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
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map(s => (
          <div key={s.label} className="bg-white p-6 rounded-xl border border-soft-gray shadow-sm">
            <div className="flex items-center gap-3 text-text-muted mb-2">
              <span className="text-accent">{s.icon}</span>
              <span className="text-[10px] uppercase font-black tracking-widest">{s.label}</span>
            </div>
            <div className="text-2xl font-display font-bold">{s.value}</div>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-soft-gray overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left min-w-[800px]">
            <thead className="bg-paper border-b border-soft-gray">
              <tr className="text-text-muted text-[11px] font-black uppercase tracking-widest">
                <th className="px-8 py-5">Provider Identity</th>
                <th className="px-8 py-5">Core Specialty</th>
                <th className="px-8 py-5">Practice Scope</th>
                <th className="px-8 py-5">Status</th>
                <th className="px-8 py-5">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-soft-gray">
              {leads.map(lead => (
                <tr key={lead.id} className="hover:bg-paper transition-all group">
                  <td className="px-8 py-6">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-full bg-soft-gray flex items-center justify-center font-black text-ink text-xs transition-colors group-hover:bg-accent group-hover:text-white">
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
                  <td className="px-8 py-6">
                    <button 
                      onClick={() => setSelectedLead(lead)}
                      className="text-[11px] font-black uppercase tracking-widest text-ink hover:text-accent flex items-center gap-2"
                    >
                      <FileText size={12} /> View Details
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <AnimatePresence>
        {selectedLead && (
          <div className="fixed inset-0 bg-ink/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto shadow-2xl relative"
            >
              <button 
                onClick={() => setSelectedLead(null)}
                className="absolute right-6 top-6 text-text-muted hover:text-ink transition-colors p-2 bg-soft-gray rounded-full"
              >
                <ChevronLeft className="rotate-180" size={20} />
              </button>
              
              <div className="p-8 lg:p-12 space-y-10">
                <div className="flex flex-col md:flex-row gap-8 items-start">
                  <div className="w-20 h-20 rounded-2xl bg-accent text-white flex items-center justify-center text-3xl font-black">
                    {selectedLead.fullName[0]}
                  </div>
                  <div>
                    <h3 className="text-3xl font-display font-bold mb-1">{selectedLead.fullName}</h3>
                    <p className="text-text-muted font-medium mb-4">{selectedLead.email} • {selectedLead.phone}</p>
                    <div className="flex flex-wrap gap-2">
                       <span className="badge">Specialty: {selectedLead.specialty}</span>
                       <span className="badge">Type: {selectedLead.practiceType}</span>
                       <span className="badge">Exp: {selectedLead.yearsExperience}y</span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-12 border-t border-soft-gray pt-10">
                  <div className="space-y-6">
                    <h4 className="text-[12px] uppercase font-black tracking-widest text-ink">Matches Generated</h4>
                    <div className="space-y-4">
                      {selectedLead.matches?.map((m, i) => (
                        <div key={i} className="flex items-center justify-between p-4 bg-paper rounded-xl border border-soft-gray">
                          <div>
                            <div className="font-bold text-sm">{m.name}</div>
                            <div className="text-[10px] text-accent uppercase font-black tracking-tighter">{m.matchScore}% Strategy Fit</div>
                          </div>
                          <div className="text-xs font-bold text-text-muted">Rank #{i+1}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-6">
                    <h4 className="text-[12px] uppercase font-black tracking-widest text-ink">Clinical Profile</h4>
                    <div className="grid grid-cols-2 gap-y-4 text-[13px]">
                      <div>
                        <div className="text-[10px] text-text-muted uppercase font-bold mb-1">Practice</div>
                        <div className="font-bold">{selectedLead.practiceName}</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-text-muted uppercase font-bold mb-1">Volume</div>
                        <div className="font-bold">{selectedLead.monthlyPatientVolume} pts/mo</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-text-muted uppercase font-bold mb-1">Location</div>
                        <div className="font-bold">{selectedLead.city}, {selectedLead.state}</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-text-muted uppercase font-bold mb-1">Telehealth</div>
                        <div className="font-bold">{selectedLead.telehealthServices ? "Enabled" : "Disabled"}</div>
                      </div>
                    </div>
                    {selectedLead.specificPayerPreferences && (
                      <div className="p-4 bg-soft-gray/50 rounded-xl">
                        <div className="text-[10px] text-text-muted uppercase font-bold mb-2">Internal Note / Payer Prefs</div>
                        <p className="text-[13px] leading-relaxed font-bold">"{selectedLead.specificPayerPreferences}"</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <style jsx>{`
        .badge {
          @apply px-3 py-1 bg-soft-gray rounded-full text-[10px] font-black uppercase tracking-widest text-text-muted;
        }
      `}</style>
    </motion.div>
  );
}

const Input = React.forwardRef<HTMLInputElement, any>(({ label, error, ...props }, ref) => (
  <div className="space-y-1 w-full group">
    {label && <label className="label-premium group-focus-within:text-ink transition-colors">{label}</label>}
    <input 
      ref={ref}
      className={cn("input-premium", error && "border-red-500")}
      {...props} 
    />
    {error && <p className="text-[11px] text-red-500 font-bold uppercase tracking-widest mt-2 px-1">{error}</p>}
  </div>
));
Input.displayName = 'Input';

const Select = React.forwardRef<HTMLSelectElement, any>(({ label, error, children, ...props }, ref) => (
  <div className="space-y-1 w-full group">
    {label && <label className="label-premium group-focus-within:text-ink transition-colors">{label}</label>}
    <div className="relative">
      <select 
        ref={ref}
        className={cn("input-premium appearance-none", error && "border-red-500")}
        {...props} 
      >
        {children}
      </select>
      <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-text-muted">
        <ChevronRight className="rotate-90" size={16} />
      </div>
    </div>
    {error && <p className="text-[11px] text-red-500 font-bold uppercase tracking-widest mt-2 px-1">{error}</p>}
  </div>
));
Select.displayName = 'Select';
