import { useState, useRef, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { MultiSelect } from "@/components/ui/multi-select";
import { Plus, X, Upload, Sparkles, FileText, ArrowLeft, User, Briefcase, Target } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { LOCATIONS } from "@/data/locations";

interface Skill {
  name: string;
  level: number;
}

interface EnhancedProfileCreationProps {
  onBack: () => void;
  onComplete: () => void;
}

export const EnhancedProfileCreation = ({ onBack, onComplete }: EnhancedProfileCreationProps) => {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [currentStep, setCurrentStep] = useState(1);
  const [isGeneratingBio, setIsGeneratingBio] = useState(false);
  const [isGeneratingGoals, setIsGeneratingGoals] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [currentRole, setCurrentRole] = useState("");
  const [targetRoles, setTargetRoles] = useState<string[]>([]);
  const [targetCompanies, setTargetCompanies] = useState<string[]>([]);
  const [industry, setIndustry] = useState("");
  const [experienceLevel, setExperienceLevel] = useState("");
  const [bio, setBio] = useState("");
  const [careerGoals, setCareerGoals] = useState("");
  const [skills, setSkills] = useState<Skill[]>([]);
  const [newSkill, setNewSkill] = useState("");
  const [skillLevel, setSkillLevel] = useState(5);
  const [bulkSkillsInput, setBulkSkillsInput] = useState("");
  const [bulkLevel, setBulkLevel] = useState(5);
  const [hasExistingProfile, setHasExistingProfile] = useState(false);
  const [currentLocation, setCurrentLocation] = useState("");
  const [preferredLocations, setPreferredLocations] = useState<string[]>([]);
  const [profileDocumentUrl, setProfileDocumentUrl] = useState<string | null>(null);
  const [profileDocumentSignedUrl, setProfileDocumentSignedUrl] = useState<string | null>(null);
  // Load existing profile data
  const loadExistingProfile = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Load profile data
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle();

      if (profileError) throw profileError;

      if (profile) {
        setHasExistingProfile(true);
        setName(profile.name || "");
        setEmail(profile.email || user.email || "");
        setCurrentRole(profile.current_role || "");
        setTargetRoles(profile.target_roles || []);
        setTargetCompanies(profile.target_companies || []);
        setIndustry(profile.industry || "");
        setExperienceLevel(profile.experience_level || "");
        setBio(profile.bio || "");
        setCareerGoals(profile.career_goals || "");
        setCurrentLocation(profile.current_location || "");
        setPreferredLocations(profile.preferred_locations || []);
        setProfileDocumentUrl(profile.profile_document_url || null);

        // Load skills
        const { data: skillsData, error: skillsError } = await supabase
          .from('skills')
          .select('skill_name, skill_level')
          .eq('profile_id', profile.id);

        if (skillsError) throw skillsError;

        if (skillsData) {
          setSkills(skillsData.map(skill => ({
            name: skill.skill_name,
            level: skill.skill_level
          })));
        }
      } else {
        setHasExistingProfile(false);
        // Set default email from auth user
        setEmail(user.email || "");
      }
    } catch (error) {
      console.error('Error loading profile:', error);
      toast({
        title: "Notice",
        description: "Starting with a fresh profile. Any existing data will be loaded if available.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Load profile on component mount
  useEffect(() => {
    loadExistingProfile();
  }, []);

  // Generate a signed URL for existing resume so it can be viewed/downloaded
  useEffect(() => {
    (async () => {
      try {
        if (!profileDocumentUrl) {
          setProfileDocumentSignedUrl(null);
          return;
        }
        const { data, error } = await supabase.storage
          .from('profiles')
          .createSignedUrl(profileDocumentUrl, 60 * 60); // 1 hour
        if (!error) {
          setProfileDocumentSignedUrl(data.signedUrl);
        }
      } catch (e) {
        console.error('Signed URL error:', e);
        setProfileDocumentSignedUrl(null);
      }
    })();
  }, [profileDocumentUrl]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="text-muted-foreground">Loading your profile...</p>
        </div>
      </div>
    );
  }

  const handleSkillAdd = () => {
    const name = newSkill.trim();
    if (!name) return;
    setSkills((prev) => {
      const idx = prev.findIndex((s) => s.name.toLowerCase() === name.toLowerCase());
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = { ...updated[idx], level: skillLevel };
        return updated;
      }
      return [...prev, { name, level: skillLevel }];
    });
    setNewSkill("");
    setSkillLevel(5);
  };

  const handleBulkSkillsAdd = () => {
    if (bulkSkillsInput.trim()) {
      const seen = new Set<string>(skills.map((s) => s.name.toLowerCase()));
      const toAdd: Skill[] = [];
      bulkSkillsInput
        .split(/[,|]/)
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((raw) => {
          const key = raw.toLowerCase();
          if (!seen.has(key)) {
            seen.add(key);
            toAdd.push({ name: raw, level: bulkLevel });
          }
        });
      if (toAdd.length > 0) {
        setSkills((prev) => [...prev, ...toAdd]);
      }
      setBulkSkillsInput("");
      setBulkLevel(5);
    }
  };

  const applyLevelToAll = () => {
    setSkills(skills.map(skill => ({ ...skill, level: bulkLevel })));
  };

  const handleSkillRemove = (index: number) => {
    setSkills(skills.filter((_, i) => i !== index));
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) { // 10MB limit
      toast({
        title: "File too large",
        description: "Please select a file smaller than 10MB",
        variant: "destructive",
      });
      return;
    }

    // Check if file type is supported
    const allowedTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain'];
    if (!allowedTypes.includes(file.type)) {
      toast({
        title: "Unsupported file type",
        description: "Please upload a PDF, DOC, DOCX, or TXT file",
        variant: "destructive",
      });
      return;
    }

    setUploadedFile(file);
    setIsUploading(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('No user found');

      const fileExt = file.name.split('.').pop();
      const fileName = `${user.id}/profile-${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('profiles')
        .upload(fileName, file);

      if (uploadError) throw uploadError;

      // Update profile with document URL  
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ profile_document_url: fileName })
        .eq('user_id', user.id);

      if (updateError) throw updateError;

      setProfileDocumentUrl(fileName);

      toast({
        title: "File uploaded successfully",
        description: "Your profile document has been uploaded",
      });

    } catch (error) {
      console.error('Upload error:', error);
      let errorMessage = "Failed to upload profile document";
      
      if (error instanceof Error) {
        if (error.message.includes('storage')) {
          errorMessage = "Storage error - please try again";
        } else if (error.message.includes('network')) {
          errorMessage = "Network error - check your connection and try again";
        }
      }
      
      toast({
        title: "Upload failed",
        description: errorMessage,
        variant: "destructive",
      });
      setUploadedFile(null);
    } finally {
      setIsUploading(false);
    }
  };

  const generateContent = async (contentType: 'bio' | 'career_goals') => {
    const isGenerating = contentType === 'bio' ? setIsGeneratingBio : setIsGeneratingGoals;
    isGenerating(true);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('No session found');

      const profileData = {
        name,
        currentRole,
        targetRoles,
        targetCompanies,
        industry,
        experienceLevel,
        skills: skills.map(s => s.name)
      };

      const { data, error } = await supabase.functions.invoke('generate-profile-content', {
        body: { profileData, contentType },
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      if (error) throw error;

      if (data.success) {
        if (contentType === 'bio') {
          setBio(data.content);
        } else {
          setCareerGoals(data.content);
        }
        
        toast({
          title: "Content generated!",
          description: `AI-generated ${contentType === 'bio' ? 'bio' : 'career goals'} has been added`,
        });
      } else {
        throw new Error(data.error);
      }
    } catch (error) {
      console.error('Generation error:', error);
      const message =
        typeof (error as any)?.message === 'string' && (error as any).message.toLowerCase().includes('quota')
          ? 'AI quota exceeded. Please try again later or continue without AI.'
          : `Failed to generate ${contentType === 'bio' ? 'bio' : 'career goals'}.`;
      toast({
        title: "Generation failed",
        description: message,
        variant: "destructive",
      });
    } finally {
      isGenerating(false);
    }
  };

  const handleNext = () => {
    if (currentStep < 3) {
      setCurrentStep(currentStep + 1);
    } else {
      handleSubmit();
    }
  };

  const handleSubmit = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('No user found');

      // Create or update profile (upsert on user_id)
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .upsert(
          {
            user_id: user.id,
            name,
            email,
            bio,
            career_goals: careerGoals,
            experience_level: experienceLevel,
            current_role: currentRole,
            target_roles: targetRoles,
            target_companies: targetCompanies,
            industry,
            current_location: currentLocation,
            preferred_locations: preferredLocations,
            profile_document_url: profileDocumentUrl
          },
          { onConflict: 'user_id' }
        )
        .select('id')
        .single();

      if (profileError) throw profileError;

      // Add skills (deduped) - reset existing to avoid duplicates
      const dedupedSkillsMap = new Map<string, Skill>();
      skills.forEach((s) => {
        const key = s.name.toLowerCase();
        if (!dedupedSkillsMap.has(key)) {
          dedupedSkillsMap.set(key, s);
        }
      });
      const skillsData = Array.from(dedupedSkillsMap.values()).map((skill) => ({
        profile_id: profile.id,
        skill_name: skill.name,
        skill_level: skill.level,
        is_core_skill: skill.level >= 7,
      }));

      // Clear existing skills for this profile to avoid duplicates across saves
      await supabase.from('skills').delete().eq('profile_id', profile.id);

      if (skillsData.length > 0) {
        const { error: skillsError } = await supabase
          .from('skills')
          .insert(skillsData);

        if (skillsError) throw skillsError;
      }

      toast({
        title: hasExistingProfile ? "Profile Updated!" : "Profile Created!",
        description: hasExistingProfile 
          ? "Your profile has been updated successfully. Running fresh analysis..." 
          : "Your profile has been created successfully. Analyzing your skills...",
      });

      setTimeout(() => onComplete(), 2000);
    } catch (error) {
      console.error('Submit error:', error);
      toast({
        title: "Creation failed",
        description: "Failed to create profile. Please try again.",
        variant: "destructive",
      });
    }
  };

  const isStepValid = () => {
    switch (currentStep) {
      case 1:
        return name && email && currentRole && currentLocation;
      case 2:
        return experienceLevel && industry && bio;
      case 3:
        return skills.length > 0 && careerGoals;
      default:
        return false;
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8">
        <Button variant="ghost" onClick={onBack} className="mb-8">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Home
        </Button>

        <div className="max-w-2xl mx-auto">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold mb-4">
              {hasExistingProfile ? (
                <>Update Your <span className="gradient-text">AI-Enhanced Profile</span></>
              ) : (
                <>Create Your <span className="gradient-text">AI-Enhanced Profile</span></>
              )}
            </h1>
            <p className="text-muted-foreground">
              {hasExistingProfile 
                ? "Update your information to get fresh personalized skill recommendations and AI-powered insights"
                : "Tell us about yourself to get personalized skill recommendations and AI-powered insights"
              }
            </p>
            <div className="flex justify-center mt-6">
              <div className="flex items-center gap-2">
                {[1, 2, 3].map((step) => (
                  <div key={step} className="flex items-center">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                      currentStep >= step 
                        ? "bg-primary text-primary-foreground" 
                        : "bg-muted text-muted-foreground"
                    }`}>
                      {step}
                    </div>
                    {step < 3 && (
                      <div className={`w-8 h-0.5 ${
                        currentStep > step ? "bg-primary" : "bg-muted"
                      }`} />
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <Card className="shadow-glow">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                {currentStep === 1 && <><User className="h-5 w-5" /> Personal Information</>}
                {currentStep === 2 && <><Briefcase className="h-5 w-5" /> Professional Background</>}
                {currentStep === 3 && <><Target className="h-5 w-5" /> Skills & Goals</>}
              </CardTitle>
              <CardDescription>
                {currentStep === 1 && "Let's start with your basic information"}
                {currentStep === 2 && "Tell us about your professional experience and upload your profile"}
                {currentStep === 3 && "Add your skills and let AI help generate your career goals"}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {currentStep === 1 && (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="name">Full Name</Label>
                      <Input
                        id="name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="John Doe"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="email">Email</Label>
                      <Input
                        id="email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="john@example.com"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="currentRole">Current Job Title</Label>
                    <Input
                      id="currentRole"
                      value={currentRole}
                      onChange={(e) => setCurrentRole(e.target.value)}
                      placeholder="Software Engineer"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Target Roles</Label>
                    <MultiSelect
                      options={[
                        // Individual Contributor Levels
                        { value: "software-engineer", label: "Software Engineer" },
                        { value: "senior-software-engineer", label: "Senior Software Engineer" },
                        { value: "staff-software-engineer", label: "Staff Software Engineer" },
                        { value: "principal-software-engineer", label: "Principal Software Engineer" },
                        { value: "distinguished-engineer", label: "Distinguished Engineer" },
                        { value: "frontend-developer", label: "Frontend Developer" },
                        { value: "backend-developer", label: "Backend Developer" },
                        { value: "fullstack-developer", label: "Full Stack Developer" },
                        { value: "mobile-developer", label: "Mobile Developer" },
                        { value: "data-scientist", label: "Data Scientist" },
                        { value: "senior-data-scientist", label: "Senior Data Scientist" },
                        { value: "staff-data-scientist", label: "Staff Data Scientist" },
                        { value: "data-engineer", label: "Data Engineer" },
                        { value: "senior-data-engineer", label: "Senior Data Engineer" },
                        { value: "machine-learning-engineer", label: "ML Engineer" },
                        { value: "senior-ml-engineer", label: "Senior ML Engineer" },
                        { value: "devops-engineer", label: "DevOps Engineer" },
                        { value: "senior-devops-engineer", label: "Senior DevOps Engineer" },
                        { value: "platform-engineer", label: "Platform Engineer" },
                        { value: "security-engineer", label: "Security Engineer" },
                        { value: "senior-security-engineer", label: "Senior Security Engineer" },
                        { value: "qa-engineer", label: "QA Engineer" },
                        { value: "senior-qa-engineer", label: "Senior QA Engineer" },
                        { value: "ui-ux-designer", label: "UI/UX Designer" },
                        { value: "senior-designer", label: "Senior Designer" },
                        { value: "architect", label: "Software Architect" },
                        { value: "solutions-architect", label: "Solutions Architect" },
                        { value: "enterprise-architect", label: "Enterprise Architect" },
                        
                        // Management & Leadership
                        { value: "tech-lead", label: "Tech Lead" },
                        { value: "team-lead", label: "Team Lead" },
                        { value: "engineering-manager", label: "Engineering Manager" },
                        { value: "senior-engineering-manager", label: "Senior Engineering Manager" },
                        { value: "director-engineering", label: "Director of Engineering" },
                        { value: "senior-director-engineering", label: "Senior Director of Engineering" },
                        { value: "vp-engineering", label: "VP of Engineering" },
                        { value: "head-of-engineering", label: "Head of Engineering" },
                        { value: "cto", label: "Chief Technology Officer" },
                        { value: "chief-architect", label: "Chief Architect" },
                        
                        // Product Management
                        { value: "product-manager", label: "Product Manager" },
                        { value: "senior-product-manager", label: "Senior Product Manager" },
                        { value: "principal-product-manager", label: "Principal Product Manager" },
                        { value: "group-product-manager", label: "Group Product Manager" },
                        { value: "director-product", label: "Director of Product" },
                        { value: "senior-director-product", label: "Senior Director of Product" },
                        { value: "vp-product", label: "VP of Product" },
                        { value: "head-of-product", label: "Head of Product" },
                        { value: "cpo", label: "Chief Product Officer" },
                        
                        // Data & Analytics Leadership
                        { value: "data-team-lead", label: "Data Team Lead" },
                        { value: "analytics-manager", label: "Analytics Manager" },
                        { value: "data-science-manager", label: "Data Science Manager" },
                        { value: "director-data", label: "Director of Data" },
                        { value: "vp-data", label: "VP of Data" },
                        { value: "head-of-data", label: "Head of Data" },
                        { value: "chief-data-officer", label: "Chief Data Officer" },
                        
                        // Specialized Roles
                        { value: "consultant", label: "Technology Consultant" },
                        { value: "senior-consultant", label: "Senior Technology Consultant" },
                        { value: "principal-consultant", label: "Principal Consultant" },
                        { value: "technical-program-manager", label: "Technical Program Manager" },
                        { value: "senior-tpm", label: "Senior Technical Program Manager" },
                        { value: "research-scientist", label: "Research Scientist" },
                        { value: "applied-scientist", label: "Applied Scientist" },
                        { value: "startup-founder", label: "Startup Founder" },
                        { value: "technical-co-founder", label: "Technical Co-Founder" }
                      ]}
                      selected={targetRoles}
                      onChange={(values) => {
                        // Always allow unselection (when reducing count)
                        if (values.length <= targetRoles.length) {
                          setTargetRoles(values);
                        } else if (values.length <= 5) {
                          // Allow selection up to 5
                          setTargetRoles(values);
                        } else {
                          // Block selection beyond 5
                          toast({
                            title: "Selection Limit",
                            description: "You can select maximum 5 target roles",
                            variant: "destructive",
                          });
                        }
                      }}
                      placeholder="Select up to 5 target roles..."
                    />
                    {targetRoles.length > 0 && (
                      <p className="text-xs text-muted-foreground">
                        {targetRoles.length}/5 roles selected
                      </p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label>Target Companies (Optional)</Label>
                    <MultiSelect
                      options={[
                        // Tech Giants
                        { value: "accenture", label: "Accenture" },
                        { value: "adobe", label: "Adobe" },
                        { value: "airbnb", label: "Airbnb" },
                        { value: "akamai", label: "Akamai" },
                        { value: "amazon", label: "Amazon" },
                        { value: "amd", label: "AMD" },
                        { value: "apple", label: "Apple" },
                        { value: "atlassian", label: "Atlassian" },
                        { value: "autodesk", label: "Autodesk" },
                        { value: "booking", label: "Booking.com" },
                        { value: "box", label: "Box" },
                        { value: "canva", label: "Canva" },
                        { value: "cisco", label: "Cisco" },
                        { value: "cloudflare", label: "Cloudflare" },
                        { value: "coinbase", label: "Coinbase" },
                        { value: "crowdstrike", label: "CrowdStrike" },
                        { value: "databricks", label: "Databricks" },
                        { value: "datadog", label: "Datadog" },
                        { value: "dell", label: "Dell Technologies" },
                        { value: "discord", label: "Discord" },
                        { value: "docker", label: "Docker" },
                        { value: "doordash", label: "DoorDash" },
                        { value: "dropbox", label: "Dropbox" },
                        { value: "elastic", label: "Elastic" },
                        { value: "facebook", label: "Meta (Facebook)" },
                        { value: "figma", label: "Figma" },
                        { value: "github", label: "GitHub" },
                        { value: "gitlab", label: "GitLab" },
                        { value: "google", label: "Google" },
                        { value: "hashicorp", label: "HashiCorp" },
                        { value: "hpe", label: "HPE" },
                        { value: "hubspot", label: "HubSpot" },
                        { value: "ibm", label: "IBM" },
                        { value: "instacart", label: "Instacart" },
                        { value: "intel", label: "Intel" },
                        { value: "linkedin", label: "LinkedIn" },
                        { value: "lyft", label: "Lyft" },
                        { value: "meta", label: "Meta" },
                        { value: "microsoft", label: "Microsoft" },
                        { value: "mongodb", label: "MongoDB" },
                        { value: "netflix", label: "Netflix" },
                        { value: "nvidia", label: "NVIDIA" },
                        { value: "okta", label: "Okta" },
                        { value: "oracle", label: "Oracle" },
                        { value: "palantir", label: "Palantir" },
                        { value: "paypal", label: "PayPal" },
                        { value: "pinterest", label: "Pinterest" },
                        { value: "qualcomm", label: "Qualcomm" },
                        { value: "reddit", label: "Reddit" },
                        { value: "roblox", label: "Roblox" },
                        { value: "salesforce", label: "Salesforce" },
                        { value: "sap", label: "SAP" },
                        { value: "servicenow", label: "ServiceNow" },
                        { value: "shopify", label: "Shopify" },
                        { value: "slack", label: "Slack" },
                        { value: "snapchat", label: "Snap Inc" },
                        { value: "snowflake", label: "Snowflake" },
                        { value: "spotify", label: "Spotify" },
                        { value: "square", label: "Block (Square)" },
                        { value: "stripe", label: "Stripe" },
                        { value: "surveymonkey", label: "SurveyMonkey" },
                        { value: "tesla", label: "Tesla" },
                        { value: "tiktok", label: "TikTok" },
                        { value: "twilio", label: "Twilio" },
                        { value: "twitter", label: "X (Twitter)" },
                        { value: "uber", label: "Uber" },
                        { value: "unity", label: "Unity" },
                        { value: "vmware", label: "VMware" },
                        { value: "workday", label: "Workday" },
                        { value: "zoom", label: "Zoom" },
                        
                        // Financial Services
                        { value: "jpmorgan", label: "JPMorgan Chase" },
                        { value: "goldman-sachs", label: "Goldman Sachs" },
                        { value: "morgan-stanley", label: "Morgan Stanley" },
                        { value: "bank-of-america", label: "Bank of America" },
                        { value: "wells-fargo", label: "Wells Fargo" },
                        { value: "citigroup", label: "Citigroup" },
                        { value: "american-express", label: "American Express" },
                        { value: "visa", label: "Visa" },
                        { value: "mastercard", label: "Mastercard" },
                        { value: "fidelity", label: "Fidelity Investments" },
                        { value: "blackrock", label: "BlackRock" },
                        { value: "capital-one", label: "Capital One" },
                        { value: "robinhood", label: "Robinhood" },
                        { value: "plaid", label: "Plaid" },
                        
                        // Consulting & Professional Services
                        { value: "mckinsey", label: "McKinsey & Company" },
                        { value: "bain", label: "Bain & Company" },
                        { value: "bcg", label: "Boston Consulting Group" },
                        { value: "deloitte", label: "Deloitte" },
                        { value: "pwc", label: "PwC" },
                        { value: "ey", label: "EY" },
                        { value: "kpmg", label: "KPMG" },
                        { value: "consulting", label: "Consulting Firms" },
                        
                        // E-commerce & Retail
                        { value: "walmart", label: "Walmart" },
                        { value: "target", label: "Target" },
                        { value: "costco", label: "Costco" },
                        { value: "homedepot", label: "Home Depot" },
                        { value: "wayfair", label: "Wayfair" },
                        { value: "etsy", label: "Etsy" },
                        { value: "ebay", label: "eBay" },
                        
                        // Healthcare & Biotech
                        { value: "johnson-johnson", label: "Johnson & Johnson" },
                        { value: "pfizer", label: "Pfizer" },
                        { value: "moderna", label: "Moderna" },
                        { value: "novartis", label: "Novartis" },
                        { value: "roche", label: "Roche" },
                        { value: "abbvie", label: "AbbVie" },
                        { value: "unitedhealth", label: "UnitedHealth Group" },
                        { value: "anthem", label: "Anthem" },
                        { value: "teladoc", label: "Teladoc" },
                        { value: "optum", label: "Optum" },
                        { value: "humana", label: "Humana" },
                        { value: "cigna", label: "Cigna" },
                        { value: "aetna", label: "Aetna" },
                        { value: "kaiser", label: "Kaiser Permanente" },
                        { value: "cleveland-clinic", label: "Cleveland Clinic" },
                        { value: "mayo-clinic", label: "Mayo Clinic" },
                        
                        // Media & Entertainment
                        { value: "disney", label: "Disney" },
                        { value: "comcast", label: "Comcast" },
                        { value: "warner-bros", label: "Warner Bros Discovery" },
                        { value: "paramount", label: "Paramount" },
                        { value: "sony", label: "Sony" },
                        
                        // Energy & Automotive
                        { value: "exxon", label: "ExxonMobil" },
                        { value: "chevron", label: "Chevron" },
                        { value: "ford", label: "Ford" },
                        { value: "gm", label: "General Motors" },
                        { value: "toyota", label: "Toyota" },
                        { value: "volkswagen", label: "Volkswagen" },
                        { value: "bmw", label: "BMW" },
                        { value: "mercedes", label: "Mercedes-Benz" },
                        { value: "rivian", label: "Rivian" },
                        { value: "lucid", label: "Lucid Motors" },
                        
                        // Aerospace & Defense
                        { value: "boeing", label: "Boeing" },
                        { value: "lockheed-martin", label: "Lockheed Martin" },
                        { value: "raytheon", label: "Raytheon" },
                        { value: "spacex", label: "SpaceX" },
                        { value: "blue-origin", label: "Blue Origin" },
                        
                        // Startups & Categories
                        { value: "startups", label: "Early Stage Startups" },
                        { value: "scale-ups", label: "Scale-ups (Series B+)" },
                        { value: "unicorns", label: "Unicorn Startups" },
                        { value: "yc-companies", label: "Y Combinator Companies" },
                        { value: "remote-first", label: "Remote-First Companies" }
                      ].sort((a, b) => a.label.localeCompare(b.label))}
                      selected={targetCompanies}
                      onChange={(values) => {
                        // Always allow unselection (when reducing count)
                        if (values.length <= targetCompanies.length) {
                          setTargetCompanies(values);
                        } else if (values.length <= 5) {
                          // Allow selection up to 5
                          setTargetCompanies(values);
                        } else {
                          // Block selection beyond 5
                          toast({
                            title: "Selection Limit",
                            description: "You can select maximum 5 target companies",
                            variant: "destructive",
                          });
                        }
                      }}
                      placeholder="Select up to 5 target companies..."
                    />
                    {targetCompanies.length > 0 && (
                      <p className="text-xs text-muted-foreground">
                        {targetCompanies.length}/5 companies selected
                      </p>
                    )}
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="currentLocation">Current Location</Label>
                    <Select onValueChange={setCurrentLocation}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select your current location" />
                      </SelectTrigger>
                      <SelectContent className="bg-popover border shadow-md z-50">
                        {LOCATIONS.map((location) => (
                          <SelectItem key={location} value={location}>
                            {location}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>Preferred Work Locations</Label>
                    <MultiSelect
                      options={LOCATIONS.map(location => ({ value: location, label: location }))}
                      selected={preferredLocations}
                      onChange={(values) => {
                        if (values.length <= 3) {
                          setPreferredLocations(values);
                        } else {
                          toast({
                            title: "Selection Limit",
                            description: "You can select maximum 3 preferred locations",
                            variant: "destructive",
                          });
                        }
                      }}
                      placeholder="Select up to 3 preferred locations..."
                    />
                    {preferredLocations.length > 0 && (
                      <p className="text-xs text-muted-foreground">
                        {preferredLocations.length}/3 locations selected
                      </p>
                    )}
                  </div>
                </>
              )}

              {currentStep === 2 && (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="experienceLevel">Experience Level</Label>
                      <Select value={experienceLevel} onValueChange={setExperienceLevel}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select experience level" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="entry">Entry Level (0-2 years)</SelectItem>
                          <SelectItem value="mid">Mid Level (3-5 years)</SelectItem>
                          <SelectItem value="senior">Senior Level (6-10 years)</SelectItem>
                          <SelectItem value="executive">Executive (10+ years)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="industry">Industry</Label>
                      <Select value={industry} onValueChange={setIndustry}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select your industry" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="technology">Technology</SelectItem>
                          <SelectItem value="healthcare">Healthcare</SelectItem>
                          <SelectItem value="finance">Finance</SelectItem>
                          <SelectItem value="education">Education</SelectItem>
                          <SelectItem value="marketing">Marketing</SelectItem>
                          <SelectItem value="consulting">Consulting</SelectItem>
                          <SelectItem value="other">Other</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="bio">Professional Bio</Label>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => generateContent('bio')}
                        disabled={isGeneratingBio}
                        className="flex items-center gap-2"
                      >
                        <Sparkles className="h-4 w-4" />
                        {isGeneratingBio ? 'Generating...' : 'AI Generate'}
                      </Button>
                    </div>
                    <Textarea
                      id="bio"
                      placeholder="Write a brief professional bio or use AI to generate one..."
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      className="min-h-[100px]"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Upload Profile Document (Optional)</Label>
                    <div className="border-2 border-dashed border-muted-foreground/25 rounded-lg p-6 text-center">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".pdf,.doc,.docx,.txt"
                        onChange={handleFileUpload}
                        disabled={isUploading}
                        className="hidden"
                        capture="environment"
                      />
                      {uploadedFile ? (
                        <div className="flex items-center justify-center gap-2">
                          <FileText className="h-5 w-5 text-primary" />
                          <span className="text-sm">{uploadedFile.name}</span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setUploadedFile(null)}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      ) : profileDocumentUrl ? (
                        <div className="flex flex-col items-center gap-2">
                          <div className="flex items-center gap-2">
                            <FileText className="h-5 w-5 text-primary" />
                            <a
                              href={profileDocumentSignedUrl ?? undefined}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sm underline"
                            >
                              View saved resume
                            </a>
                          </div>
                          <div className="flex gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              onClick={() => fileInputRef.current?.click()}
                              disabled={isUploading}
                            >
                              {isUploading ? 'Uploading...' : 'Replace Resume/CV'}
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <Upload className="h-8 w-8 mx-auto text-muted-foreground" />
                          <div>
                            <Button
                              type="button"
                              variant="outline"
                              onClick={() => fileInputRef.current?.click()}
                              disabled={isUploading}
                              className="w-full sm:w-auto touch-manipulation"
                            >
                              {isUploading ? 'Uploading...' : 'Upload Resume/CV'}
                            </Button>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            PDF, DOC, DOCX, or TXT (Max 10MB)
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}

              {currentStep === 3 && (
                <>
                  <div className="space-y-4">
                    <Label>Add Skills</Label>
                    
                    {/* Single Skill Add */}
                    <div className="space-y-2">
                      <Label className="text-sm">Add One Skill</Label>
                      <div className="flex gap-2">
                        <Input
                          value={newSkill}
                          onChange={(e) => setNewSkill(e.target.value)}
                          placeholder="Add a skill..."
                          onKeyPress={(e) => e.key === 'Enter' && handleSkillAdd()}
                        />
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-muted-foreground">Level:</span>
                          <div className="w-20">
                            <Slider
                              value={[skillLevel]}
                              onValueChange={(value) => setSkillLevel(value[0])}
                              max={10}
                              min={1}
                              step={1}
                              className="w-full"
                            />
                          </div>
                          <span className="text-sm font-medium w-6">{skillLevel}</span>
                        </div>
                        <Button type="button" size="sm" onClick={handleSkillAdd}>
                          <Plus className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>

                    {/* Bulk Skills Add */}
                    <div className="space-y-2">
                      <Label className="text-sm">Bulk Add Skills (comma or pipe separated)</Label>
                      <div className="space-y-2">
                        <Textarea
                          value={bulkSkillsInput}
                          onChange={(e) => setBulkSkillsInput(e.target.value)}
                          placeholder="React, Node.js, Python | TypeScript, AWS, Docker"
                          className="min-h-[80px]"
                        />
                        <div className="flex items-center gap-4">
                          <div className="flex items-center gap-2">
                            <span className="text-sm text-muted-foreground">Default Level:</span>
                            <div className="w-20">
                              <Slider
                                value={[bulkLevel]}
                                onValueChange={(value) => setBulkLevel(value[0])}
                                max={10}
                                min={1}
                                step={1}
                                className="w-full"
                              />
                            </div>
                            <span className="text-sm font-medium w-6">{bulkLevel}</span>
                          </div>
                          <Button type="button" size="sm" onClick={handleBulkSkillsAdd}>
                            Add All Skills
                          </Button>
                          {skills.length > 0 && (
                            <Button type="button" variant="outline" size="sm" onClick={applyLevelToAll}>
                              Apply Level to All
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Skills Display */}
                    <div className="space-y-2">
                      <Label className="text-sm">Your Skills</Label>
                      <Textarea
                        value={
                          Array.from(new Map(skills.map((s) => [s.name.toLowerCase(), s])).values())
                            .map((s) => `${s.name} (${s.level}/10)`) 
                            .join('\n')
                        }
                        readOnly
                        rows={5}
                        className="resize-none overflow-y-auto"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="careerGoals">Career Goals</Label>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => generateContent('career_goals')}
                        disabled={isGeneratingGoals}
                        className="flex items-center gap-2"
                      >
                        <Sparkles className="h-4 w-4" />
                        {isGeneratingGoals ? 'Generating...' : 'AI Generate'}
                      </Button>
                    </div>
                    <Textarea
                      id="careerGoals"
                      placeholder="What are your career aspirations or use AI to generate goals..."
                      value={careerGoals}
                      onChange={(e) => setCareerGoals(e.target.value)}
                      className="min-h-[100px]"
                    />
                  </div>
                </>
              )}

              <div className="flex justify-between pt-6">
                <Button
                  variant="outline"
                  onClick={() => setCurrentStep(Math.max(1, currentStep - 1))}
                  disabled={currentStep === 1}
                >
                  Previous
                </Button>
                <Button
                  className="btn-gradient"
                  onClick={handleNext}
                  disabled={!isStepValid()}
                >
                  {currentStep === 3 ? (hasExistingProfile ? "Start Analysis" : "Create Profile") : "Next"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};