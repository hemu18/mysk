import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { JobMatchingService, type CompanyJobsResult, type JobOpening } from "@/services/jobMatchingService";
import { 
  ArrowLeft, 
  TrendingUp, 
  TrendingDown, 
  AlertCircle, 
  CheckCircle, 
  Brain, 
  Target, 
  BookOpen,
  Star,
  Clock,
  Users,
  BarChart3,
  ExternalLink,
  RefreshCw,
  Sparkles,
  Briefcase,
  Edit3,
  Trash2,
  Settings,
  Building2,
  MapPin,
  FileText,
  Zap,
  AlertTriangle
} from "lucide-react";

interface EnhancedSkillsDashboardProps {
  onBack: () => void;
}

interface Skill {
  id: string;
  skill_name: string;
  skill_level: number;
  market_demand_score: number;
  salary_impact: string | number;
  growth_trend: string;
  is_core_skill: boolean;
}

interface Profile {
  id: string;
  name: string;
  current_role: string;
  target_roles: string[] | null;
  target_companies: string[] | null;
  industry: string;
  experience_level: string;
}

interface SkillAnalysisData {
  skillAnalysis: any[];
  skillGaps: string[];
  recommendations: any[];
  marketInsights: any;
  sourceLinks: any[];
}

interface JobInsights {
  totalOpportunities: number;
  topSkillsInDemand: string[];
  averageMatchScore: number;
  recommendedActions: string[];
}

export const EnhancedSkillsDashboard = ({ onBack }: EnhancedSkillsDashboardProps) => {
  const { toast } = useToast();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [analysisData, setAnalysisData] = useState<SkillAnalysisData | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editingSkill, setEditingSkill] = useState<Skill | null>(null);
  const [editSkillName, setEditSkillName] = useState("");
  const [editSkillLevel, setEditSkillLevel] = useState(5);
  
  // Job matching state
  const [companyJobsResults, setCompanyJobsResults] = useState<CompanyJobsResult[]>([]);
  const [jobInsights, setJobInsights] = useState<JobInsights | null>(null);
  const [isLoadingJobs, setIsLoadingJobs] = useState(false);
  const [expandedCompanies, setExpandedCompanies] = useState<Set<string>>(new Set());
  
  // ATS Analyzer state
  const [selectedJob, setSelectedJob] = useState<JobOpening | null>(null);
  const [atsAnalysisResult, setAtsAnalysisResult] = useState<any>(null);
  const [isATSAnalyzing, setIsATSAnalyzing] = useState(false);
  const [showATSDialog, setShowATSDialog] = useState(false);

  useEffect(() => {
    loadProfileData();
  }, []);

  // Effect to load job matches when profile and skills are available
  useEffect(() => {
    if (profile?.target_companies && profile.target_companies.length > 0 && skills.length > 0) {
      loadJobMatches();
    }
  }, [profile?.target_companies, skills.length]);

  const loadProfileData = async () => {
    try {
      setIsLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('No user found');

      // Load profile
      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', user.id)
        .single();

      if (profileError) throw profileError;
      setProfile(profileData);

      // Load skills
      const { data: skillsData, error: skillsError } = await supabase
        .from('skills')
        .select('*')
        .eq('profile_id', profileData.id);

      if (skillsError) throw skillsError;
      setSkills(skillsData || []);

      // Load existing analysis
      const { data: analysisResult, error: analysisError } = await supabase
        .from('skill_analysis')
        .select('*')
        .eq('profile_id', profileData.id)
        .order('last_updated', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!analysisError && analysisResult) {
        // Extract skill gaps (skills with lower market demand scores)
        let skillGaps: string[] = [];
        if (Array.isArray(analysisResult.analysis_data)) {
          skillGaps = (analysisResult.analysis_data as any[])
            .filter((skill: any) => skill.marketDemandScore && skill.marketDemandScore < 65)
            .map((skill: any) => skill.skillName)
            .slice(0, 5); // Top 5 gaps
        }

        // Generate targeted source links based on user's role and target roles
        const generateTargetedLinks = () => {
          const currentRole = encodeURIComponent(profile?.current_role || 'Product Manager');
          const targetRole = profile?.target_roles?.[0] ? encodeURIComponent(
            profile.target_roles[0].replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase())
          ) : encodeURIComponent('Senior Product Manager'); 
          
          return [
            {
              url: `https://www.glassdoor.com/Salaries/${targetRole.toLowerCase().replace(/ /g, '-')}-salary-SRCH_KO0,${targetRole.length}.htm`,
              title: "Glassdoor",
              description: `Salary benchmarks for ${targetRole}`
            },
            {
              url: `https://www.linkedin.com/jobs/search/?keywords=${targetRole}&location=United%20States`,
              title: "LinkedIn Jobs", 
              description: `${targetRole} job opportunities`
            },
            {
              url: `https://www.indeed.com/jobs?q=${targetRole}&l=United+States`,
              title: "Indeed",
              description: `Current ${targetRole} market demand`
            }
          ];
        };

        setAnalysisData({
          skillAnalysis: Array.isArray(analysisResult.analysis_data) ? analysisResult.analysis_data : [],
          skillGaps: skillGaps,
          recommendations: [
            {
              title: "Close Core Gaps Fast",
              description: "Pick one core role-defining skill and ship a portfolio artifact in 2 weeks.",
              actionSteps: [
                "Define scope and success criteria for your lowest-scoring skills",
                "Publish artifact and gather feedback",
                "Focus on skills below 65 market demand score"
              ],
              priority: "High"
            },
            {
              title: "Signal to Target Companies", 
              description: "Align your portfolio to target companies and tailor your resume to their language.",
              actionSteps: [
                "Rewrite resume bullets per target company",
                "Apply to 3 roles with referrals",
                "Research company-specific requirements"
              ],
              priority: "Medium"
            },
            {
              title: "Leverage Growing Skills",
              description: "Focus development efforts on skills with 'Growing' market trends for maximum impact.",
              actionSteps: [
                "Prioritize AI & Data-driven skills",
                "Add platform strategy certifications", 
                "Track market demand changes monthly"
              ],
              priority: "Medium"
            }
          ],
          marketInsights: {
            ...(analysisResult.market_insights as any || {}),
            growthSkills: (analysisResult.market_insights as any)?.growthSkills || []
          },
          sourceLinks: generateTargetedLinks()
        });
      }

    } catch (error) {
      console.error('Error loading profile data:', error);
      toast({
        title: "Error loading data",
        description: "Failed to load your profile data",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const runSkillAnalysis = async () => {
    if (!profile || skills.length === 0) {
      toast({
        title: "No data available",
        description: "Please create a profile and add skills first",
        variant: "destructive",
      });
      return;
    }

    setIsAnalyzing(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('No session found');

      // Normalize skills: split comma/pipe, trim, dedupe, clamp levels
      const normalizedSkills = (() => {
        const seen = new Set<string>();
        const out: { skill_name: string; skill_level: number }[] = [];
        for (const s of skills) {
          const parts = String(s.skill_name || '')
            .split(/[|,]/)
            .map((p) => p.trim())
            .filter(Boolean);
          for (const p of parts) {
            const key = p.toLowerCase();
            if (!seen.has(key)) {
              seen.add(key);
              const lvl = Number(s.skill_level) || 5;
              out.push({ skill_name: p.slice(0, 100), skill_level: Math.max(1, Math.min(10, lvl)) });
            }
          }
        }
        return out.slice(0, 50);
      })();

      const { data, error } = await supabase.functions.invoke('analyze-skills', {
        body: { 
          profileData: {
            currentRole: profile.current_role,
            targetRoles: profile.target_roles || [],
            targetCompanies: profile.target_companies || [],
            industry: profile.industry,
            experienceLevel: profile.experience_level
          },
          skills: normalizedSkills
        },
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      if (error) throw error;

      if (data.success) {
        setAnalysisData(data.analysis);
        // Reload skills to get updated market data
        await loadProfileData();
        
        toast({
          title: "Analysis complete!",
          description: "Your skills have been analyzed with current market data",
        });
      } else {
        throw new Error(data.error);
      }
    } catch (error) {
      console.error('Analysis error:', error);
      const message =
        typeof (error as any)?.message === 'string' && (error as any).message.toLowerCase().includes('quota')
          ? 'AI quota exceeded. Please try again later or continue without AI.'
          : 'Failed to analyze skills. Please try again.';
      toast({
        title: "Analysis failed",
        description: message,
        variant: "destructive",
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const runATSAnalysis = async (job: JobOpening) => {
    setIsATSAnalyzing(true);
    setSelectedJob(job);
    
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('No session found');

      const { data, error } = await supabase.functions.invoke('ats-analyzer', {
        body: {
          jobTitle: job.title,
          jobDescription: job.description,
          companyName: job.company
        },
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      if (error) throw error;

      if (data.success) {
        setAtsAnalysisResult(data.analysis);
        setShowATSDialog(true);
        
        toast({
          title: "ATS Analysis Complete!",
          description: "Your profile has been analyzed against this job posting",
        });
      } else {
        throw new Error(data.error);
      }
    } catch (error) {
      console.error('ATS Analysis error:', error);
      toast({
        title: "Analysis failed",
        description: "Failed to analyze your profile. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsATSAnalyzing(false);
    }
  };

  const closeATSDialog = () => {
    setShowATSDialog(false);
    setSelectedJob(null);
    setAtsAnalysisResult(null);
  };

  const editSkill = (skill: Skill) => {
    setEditingSkill(skill);
    setEditSkillName(skill.skill_name);
    setEditSkillLevel(skill.skill_level);
  };

  const deleteSkill = async (skillId: string) => {
    try {
      const { error } = await supabase
        .from('skills')
        .delete()
        .eq('id', skillId);

      if (error) throw error;

      setSkills(skills.filter(s => s.id !== skillId));
      toast({
        title: "Skill deleted",
        description: "The skill has been removed from your profile",
      });
    } catch (error) {
      console.error('Error deleting skill:', error);
      toast({
        title: "Delete failed",
        description: "Failed to delete skill",
        variant: "destructive",
      });
    }
  };

  // Helper function to toggle expanded companies
  const toggleCompanyExpansion = (companyName: string) => {
    setExpandedCompanies(prev => {
      const newSet = new Set(prev);
      if (newSet.has(companyName)) {
        newSet.delete(companyName);
      } else {
        newSet.add(companyName);
      }
      return newSet;
    });
  };

  // Helper function to check if user has a skill
  const userHasSkill = (skillName: string) => {
    return skills.some(skill => 
      skill.skill_name.toLowerCase() === skillName.toLowerCase()
    );
  };

  // Helper function to get skill badge variant based on user skills
  const getSkillBadgeVariant = (skillName: string, isRequired: boolean = false) => {
    const hasSkill = userHasSkill(skillName);
    
    if (hasSkill && isRequired) {
      return "default"; // Blue for required skills user has
    } else if (hasSkill && !isRequired) {
      return "secondary"; // Gray for preferred skills user has  
    } else if (!hasSkill && isRequired) {
      return "destructive"; // Red for required skills user doesn't have
    } else {
      return "outline"; // Outline for preferred skills user doesn't have
    }
  };

  const saveSkillEdit = async () => {
    try {
      const { error } = await supabase
        .from('skills')
        .update({
          skill_name: editSkillName,
          skill_level: editSkillLevel,
          is_core_skill: editSkillLevel >= 7
        })
        .eq('id', editingSkill!.id);

      if (error) throw error;

      setSkills(skills.map(s => s.id === editingSkill!.id ? {
        ...s,
        skill_name: editSkillName,
        skill_level: editSkillLevel,
        is_core_skill: editSkillLevel >= 7
      } : s));
      
      setEditingSkill(null);
      setEditSkillName("");
      setEditSkillLevel(5);
      
      toast({
        title: "Skill updated",
        description: "Your skill has been updated successfully",
      });
    } catch (error) {
      console.error('Error updating skill:', error);
      toast({
        title: "Update failed",
        description: "Failed to update skill",
        variant: "destructive",
      });
    }
  };

  const loadJobMatches = async () => {
    if (!profile?.target_companies || profile.target_companies.length === 0) {
      console.log('No target companies found:', profile?.target_companies);
      setCompanyJobsResults([]);
      setJobInsights(null);
      return;
    }

    try {
      setIsLoadingJobs(true);
      console.log('Loading job matches for companies:', profile.target_companies);
      console.log('User skills:', skills.map(skill => skill.skill_name));
      console.log('Target roles:', profile.target_roles);
      
      const userSkills = skills.map(skill => skill.skill_name);
      const targetRoles = profile.target_roles || [];
      
      const jobResults = await JobMatchingService.findMatchingJobs(
        profile.target_companies,
        targetRoles,
        userSkills,
        profile.experience_level,
        (profile as any)?.current_location,
        (profile as any)?.preferred_locations || undefined
      );
      
      console.log('Job results:', jobResults);
      setCompanyJobsResults(jobResults);
      
      const insights = await JobMatchingService.getJobInsights(jobResults);
      console.log('Job insights:', insights);
      setJobInsights(insights);
      
    } catch (error) {
      console.error('Error loading job matches:', error);
      toast({
        title: "Job matching failed",
        description: "Failed to load job opportunities",
        variant: "destructive",
      });
    } finally {
      setIsLoadingJobs(false);
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority?.toLowerCase()) {
      case "high": return "destructive";
      case "medium": return "outline";
      case "low": return "default";
      default: return "secondary";
    }
  };

  const getTrendIcon = (trend: string) => {
    switch (trend?.toLowerCase()) {
      case "growing": return <TrendingUp className="h-4 w-4 text-green-500" />;
      case "declining": return <TrendingDown className="h-4 w-4 text-red-500" />;
      default: return <BarChart3 className="h-4 w-4 text-yellow-500" />;
    }
  };

  const getSalaryImpactColor = (impact: string) => {
    switch (impact?.toLowerCase()) {
      case "high": return "text-green-600";
      case "medium": return "text-yellow-600";
      case "low": return "text-gray-600";
      default: return "text-gray-600";
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <div className="container mx-auto px-4 py-8">
          <div className="flex items-center justify-center min-h-[400px]">
            <div className="text-center">
              <RefreshCw className="h-8 w-8 animate-spin mx-auto mb-4" />
              <p className="text-muted-foreground">Loading your profile data...</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-background">
        <div className="container mx-auto px-4 py-8">
          <div className="flex items-center justify-center min-h-[400px]">
            <div className="text-center">
              <AlertCircle className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <h3 className="text-lg font-medium mb-2">No Profile Found</h3>
              <p className="text-muted-foreground mb-4">Please create a profile first to access the skills dashboard</p>
              <Button onClick={onBack}>
                <ArrowLeft className="h-4 w-4 mr-2" />
                Go Back
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <TooltipProvider>
      <div className="min-h-screen bg-background">
        <div className="container mx-auto px-4 py-8">
          {/* Header */}
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-4">
              <Button variant="outline" onClick={onBack}>
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back
              </Button>
              <div>
                <h1 className="text-3xl font-bold">Skills Dashboard</h1>
                <p className="text-muted-foreground">
                  Welcome back, {profile.name} • {profile.current_role}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                onClick={runSkillAnalysis}
                disabled={isAnalyzing || skills.length === 0}
                className="bg-gradient-primary"
              >
                {isAnalyzing ? (
                  <><RefreshCw className="h-4 w-4 mr-2 animate-spin" /> Analyzing...</>
                ) : (
                  <><Brain className="h-4 w-4 mr-2" /> Analyze Skills</>
                )}
              </Button>
            </div>
          </div>

          <Tabs defaultValue="overview" className="w-full">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="skills">Skills Analysis</TabsTrigger>
              <TabsTrigger value="opportunities">Company Opportunities</TabsTrigger>
              <TabsTrigger value="recommendations">Growth Plan</TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="space-y-6">
              {/* Profile Summary Card */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Users className="h-5 w-5" />
                    Profile Summary
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="space-y-2">
                      <h3 className="font-semibold">Current Position</h3>
                      <p className="text-muted-foreground">{profile.current_role}</p>
                      <Badge variant="outline">{profile.experience_level}</Badge>
                    </div>
                    <div className="space-y-2">
                      <h3 className="font-semibold">Target Roles</h3>
                      <div className="flex flex-wrap gap-2">
                        {profile.target_roles?.map((role, index) => (
                          <Badge key={index} variant="secondary">{role}</Badge>
                        )) || <p className="text-muted-foreground">No target roles set</p>}
                      </div>
                    </div>
                    <div className="space-y-2">
                      <h3 className="font-semibold">Industry</h3>
                      <p className="text-muted-foreground">{profile.industry}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Skills Overview */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Star className="h-5 w-5" />
                    Your Skills ({skills.length})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {skills.length === 0 ? (
                    <div className="text-center py-8">
                      <BookOpen className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                      <h3 className="text-lg font-medium mb-2">No Skills Added Yet</h3>
                      <p className="text-muted-foreground">Add your skills to get personalized analysis and recommendations</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {skills.map((skill) => (
                        <div key={skill.id} className="border rounded-lg p-4 space-y-2">
                          <div className="flex items-center justify-between">
                            <h4 className="font-medium">{skill.skill_name}</h4>
                            <div className="flex gap-1">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => editSkill(skill)}
                              >
                                <Edit3 className="h-3 w-3" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => deleteSkill(skill.id)}
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </div>
                          </div>
                          <div className="space-y-1">
                            <div className="flex justify-between text-sm">
                              <span>Level</span>
                              <span>{skill.skill_level}/10</span>
                            </div>
                            <Progress value={skill.skill_level * 10} className="h-2" />
                          </div>
                          {skill.market_demand_score > 0 && (
                            <div className="flex items-center gap-2 text-sm">
                              <span>Market Demand:</span>
                              <Badge variant={skill.market_demand_score >= 70 ? "default" : skill.market_demand_score >= 50 ? "secondary" : "outline"}>
                                {skill.market_demand_score}%
                              </Badge>
                            </div>
                          )}
                          {skill.growth_trend && (
                            <div className="flex items-center gap-2 text-sm">
                              {getTrendIcon(skill.growth_trend)}
                              <span className="capitalize">{skill.growth_trend}</span>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="skills" className="space-y-6">
              {analysisData?.skillAnalysis && analysisData.skillAnalysis.length > 0 ? (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <BarChart3 className="h-5 w-5" />
                      Skills Market Analysis
                    </CardTitle>
                    <CardDescription>
                      Detailed analysis of your skills based on current market data
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {analysisData.skillAnalysis.map((skill: any, index: number) => (
                        <div key={index} className="border rounded-lg p-4 space-y-3">
                          <div className="flex items-center justify-between">
                            <h4 className="font-semibold">{skill.skillName}</h4>
                            <Badge variant={skill.isCore ? "default" : "secondary"}>
                              {skill.isCore ? "Core" : "Support"}
                            </Badge>
                          </div>
                          
                          <div className="space-y-2">
                            <div className="flex justify-between text-sm">
                              <span>Market Demand</span>
                              <span className="font-medium">{skill.marketDemandScore}%</span>
                            </div>
                            <Progress value={skill.marketDemandScore} className="h-2" />
                            
                            <div className="flex items-center justify-between text-sm">
                              <span>Growth Trend</span>
                              <div className="flex items-center gap-1">
                                {getTrendIcon(skill.growthTrend)}
                                <span className="capitalize">{skill.growthTrend}</span>
                              </div>
                            </div>
                            
                            <div className="flex items-center justify-between text-sm">
                              <span>Salary Impact</span>
                              <span className={`font-medium ${getSalaryImpactColor(skill.salaryImpact)}`}>
                                {skill.salaryImpact}
                              </span>
                            </div>
                          </div>
                          
                          {skill.recommendations && skill.recommendations.length > 0 && (
                            <div className="pt-2 border-t">
                              <h5 className="text-xs font-medium text-muted-foreground mb-2">RECOMMENDATIONS</h5>
                              <ul className="text-xs space-y-1">
                                {skill.recommendations.slice(0, 2).map((rec: string, idx: number) => (
                                  <li key={idx} className="flex items-start gap-1">
                                    <span className="w-1 h-1 bg-primary rounded-full mt-1.5 flex-shrink-0" />
                                    <span>{rec}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <Card>
                  <CardContent className="p-6">
                    <div className="text-center py-8">
                      <Brain className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                      <h3 className="text-lg font-medium mb-2">No Analysis Data Yet</h3>
                      <p className="text-muted-foreground mb-4">
                        Run an analysis to get detailed insights about your skills and market trends
                      </p>
                      <Button onClick={runSkillAnalysis} disabled={isAnalyzing || skills.length === 0}>
                        {isAnalyzing ? (
                          <><RefreshCw className="h-4 w-4 mr-2 animate-spin" /> Analyzing...</>
                        ) : (
                          <><Brain className="h-4 w-4 mr-2" /> Run Skills Analysis</>
                        )}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            <TabsContent value="opportunities" className="space-y-6">
              <div className="bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950 dark:to-teal-950 border border-emerald-200 dark:border-emerald-800 rounded-lg p-4 mb-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-gradient-to-r from-emerald-400 to-teal-400 rounded-lg">
                    <Building2 className="h-5 w-5 text-white" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-emerald-900 dark:text-emerald-100">Premium Job Matching</h3>
                    <p className="text-sm text-emerald-700 dark:text-emerald-300">Real-time opportunities at your target companies with ATS analysis</p>
                  </div>
                  <Button
                    onClick={loadJobMatches}
                    disabled={isLoadingJobs}
                    className="ml-auto bg-emerald-600 hover:bg-emerald-700"
                    size="sm"
                  >
                    {isLoadingJobs ? (
                      <RefreshCw className="h-4 w-4 animate-spin" />
                    ) : (
                      <>
                        <RefreshCw className="h-4 w-4 mr-1" />
                        Find Jobs
                      </>
                    )}
                  </Button>
                </div>
              </div>
              
              {isLoadingJobs ? (
                <Card>
                  <CardContent className="p-6">
                    <div className="flex items-center justify-center py-8">
                      <RefreshCw className="h-6 w-6 animate-spin text-primary mr-2" />
                      <span>Loading job opportunities...</span>
                    </div>
                  </CardContent>
                </Card>
              ) : companyJobsResults.length === 0 && !isLoadingJobs ? (
                <Card>
                  <CardContent className="p-6">
                    <div className="text-center py-8">
                      <Building2 className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                      <h3 className="text-lg font-semibold mb-2">Loading Job Opportunities</h3>
                      <p className="text-muted-foreground mb-4">
                        Click "Find Jobs" to search for opportunities at your target companies: {profile?.target_companies?.join(", ")}.
                      </p>
                      <Button
                        onClick={loadJobMatches}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white"
                      >
                        <Building2 className="h-4 w-4 mr-2" />
                        Find Job Opportunities
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <>
                  {/* Job Insights Summary */}
                  {jobInsights && (
                    <Card>
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          <BarChart3 className="h-5 w-5 text-primary" />
                          Opportunity Overview
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                          <div className="text-center p-4 bg-muted rounded-lg">
                            <div className="text-2xl font-bold text-primary">
                              {jobInsights.totalOpportunities}
                            </div>
                            <div className="text-sm text-muted-foreground">Open Positions</div>
                          </div>
                          <div className="text-center p-4 bg-muted rounded-lg">
                            <div className="text-2xl font-bold text-primary">
                              {Math.round(jobInsights.averageMatchScore)}%
                            </div>
                            <div className="text-sm text-muted-foreground">Avg Match Score</div>
                          </div>
                          <div className="text-center p-4 bg-muted rounded-lg">
                            <div className="text-2xl font-bold text-primary">
                              {jobInsights.topSkillsInDemand.length}
                            </div>
                            <div className="text-sm text-muted-foreground">Skills in Demand</div>
                          </div>
                        </div>
                        
                        {jobInsights.topSkillsInDemand.length > 0 && (
                          <div className="mb-4">
                            <h4 className="font-semibold mb-2">Top Skills in Demand:</h4>
                            <div className="flex flex-wrap gap-2">
                              {jobInsights.topSkillsInDemand.slice(0, 8).map((skill, index) => (
                                <Badge key={index} variant="secondary">
                                  {skill}
                                </Badge>
                              ))}
                            </div>
                          </div>
                        )}

                        <div>
                          <h4 className="font-semibold mb-2">Key Insights:</h4>
                          <ul className="space-y-1">
                            {jobInsights.recommendedActions.map((action, index) => (
                              <li key={index} className="flex items-start gap-2">
                                <CheckCircle className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
                                <span className="text-sm">{action}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* Company Job Results */}
                  {companyJobsResults.map((companyResult, index) => (
                    <Card key={index}>
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          <Building2 className="h-5 w-5 text-primary" />
                          {companyResult.company}
                        </CardTitle>
                        <CardDescription>
                          {companyResult.total_openings} total openings • {companyResult.matching_roles.length} matching your target roles
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        {companyResult.matching_roles.length === 0 ? (
                          <div className="text-center py-6">
                            <AlertCircle className="h-8 w-8 text-yellow-500 mx-auto mb-2" />
                            <p className="text-muted-foreground">
                              No current openings match your target roles at {companyResult.company}.
                            </p>
                            <p className="text-sm text-muted-foreground mt-1">
                              Consider broadening your target roles or check back later.
                            </p>
                          </div>
                        ) : (
                          <div className="space-y-4">
                            {companyResult.matching_roles.slice(0, 3).map((job, jobIndex) => (
                              <div key={jobIndex} className="border rounded-lg p-4">
                                <div className="flex items-start justify-between mb-2">
                                  <div>
                                    <h4 className="font-semibold">{job.title}</h4>
                                    <div className="flex items-center gap-4 text-sm text-muted-foreground mt-1">
                                      <span className="flex items-center gap-1">
                                        <MapPin className="h-3 w-3" />
                                        {job.location}
                                      </span>
                                      <span className="flex items-center gap-1">
                                        <Clock className="h-3 w-3" />
                                        {new Date(job.posted_date).toLocaleDateString()}
                                      </span>
                                      {job.salary_range && (
                                        <span className="text-green-600 font-medium">
                                          {job.salary_range}
                                        </span>
                                      )}
                                      {job.source && (
                                        <Badge variant="outline" className="text-xs">
                                          {job.source}
                                        </Badge>
                                      )}
                                    </div>
                                  </div>
                                  <div className="flex flex-col items-end gap-2">
                                    <Badge variant={job.match_score >= 80 ? "default" : job.match_score >= 60 ? "secondary" : "outline"}>
                                      {job.match_score}% match
                                    </Badge>
                                    <div className="flex gap-2">
                                      {/* ATS Analyzer Button */}
                                      <Button
                                        onClick={() => runATSAnalysis(job)}
                                        disabled={isATSAnalyzing}
                                        size="sm"
                                        variant="outline"
                                        className="h-8 px-3 text-xs bg-gradient-to-r from-purple-50 to-blue-50 border-purple-200 hover:from-purple-100 hover:to-blue-100"
                                      >
                                        {isATSAnalyzing && selectedJob?.id === job.id ? (
                                          <RefreshCw className="h-3 w-3 animate-spin" />
                                        ) : (
                                          <>
                                            <Zap className="h-3 w-3 mr-1" />
                                            ATS Check
                                          </>
                                        )}
                                      </Button>
                                      {/* Apply button */}
                                      {job.apply_url && (
                                        <Button
                                          asChild
                                          size="sm"
                                          className="h-8 px-3 text-xs"
                                        >
                                          <a 
                                            href={job.apply_url} 
                                            target="_blank" 
                                            rel="noopener noreferrer"
                                            className="flex items-center gap-1"
                                          >
                                            <ExternalLink className="h-3 w-3" />
                                            Apply
                                          </a>
                                        </Button>
                                      )}
                                    </div>
                                  </div>
                                </div>
                                
                                <p className="text-sm text-muted-foreground mb-3 line-clamp-2">
                                  {job.description}
                                </p>
                                
                                <div className="space-y-2">
                                  <div>
                                    <span className="text-sm font-medium">Required Skills: </span>
                                    <div className="flex flex-wrap gap-1 mt-1">
                                      {job.required_skills.map((skill, skillIndex) => (
                                        <Badge 
                                          key={skillIndex} 
                                          variant={getSkillBadgeVariant(skill, true)} 
                                          className="text-xs"
                                        >
                                          {skill}
                                        </Badge>
                                      ))}
                                    </div>
                                  </div>
                                  {job.preferred_skills.length > 0 && (
                                    <div>
                                      <span className="text-sm font-medium">Preferred Skills: </span>
                                      <div className="flex flex-wrap gap-1 mt-1">
                                        {job.preferred_skills.map((skill, skillIndex) => (
                                          <Badge 
                                            key={skillIndex} 
                                            variant={getSkillBadgeVariant(skill, false)} 
                                            className="text-xs"
                                          >
                                            {skill}
                                          </Badge>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </div>
                            ))}
                            
                            {companyResult.matching_roles.length > 3 && (
                              <button
                                onClick={() => toggleCompanyExpansion(companyResult.company)}
                                className="text-sm text-primary hover:text-primary/80 transition-colors cursor-pointer w-full text-center py-2"
                              >
                                {expandedCompanies.has(companyResult.company) 
                                  ? `Show less` 
                                  : `+${companyResult.matching_roles.length - 3} more opportunities`
                                }
                              </button>
                            )}

                            {/* Show remaining opportunities when expanded */}
                            {expandedCompanies.has(companyResult.company) && companyResult.matching_roles.length > 3 && (
                              <div className="space-y-4 mt-4">
                                {companyResult.matching_roles.slice(3).map((job, jobIndex) => (
                                  <div key={`expanded-${jobIndex}`} className="border rounded-lg p-4">
                                    <div className="flex items-start justify-between mb-2">
                                      <div>
                                        <h4 className="font-semibold">{job.title}</h4>
                                        <div className="flex items-center gap-4 text-sm text-muted-foreground mt-1">
                                          <span className="flex items-center gap-1">
                                            <MapPin className="h-3 w-3" />
                                            {job.location}
                                          </span>
                                          <span className="flex items-center gap-1">
                                            <Clock className="h-3 w-3" />
                                            {new Date(job.posted_date).toLocaleDateString()}
                                          </span>
                                          {job.salary_range && (
                                            <span className="text-green-600 font-medium">
                                              {job.salary_range}
                                            </span>
                                          )}
                                          {job.source && (
                                            <Badge variant="outline" className="text-xs">
                                              {job.source}
                                            </Badge>
                                          )}
                                        </div>
                                      </div>
                                      <div className="flex flex-col items-end gap-2">
                                        <Badge variant={job.match_score >= 80 ? "default" : job.match_score >= 60 ? "secondary" : "outline"}>
                                          {job.match_score}% match
                                        </Badge>
                                        <div className="flex gap-2">
                                          {/* ATS Analyzer Button */}
                                          <Button
                                            onClick={() => runATSAnalysis(job)}
                                            disabled={isATSAnalyzing}
                                            size="sm"
                                            variant="outline"
                                            className="h-8 px-3 text-xs bg-gradient-to-r from-purple-50 to-blue-50 border-purple-200 hover:from-purple-100 hover:to-blue-100"
                                          >
                                            {isATSAnalyzing && selectedJob?.id === job.id ? (
                                              <RefreshCw className="h-3 w-3 animate-spin" />
                                            ) : (
                                              <>
                                                <Zap className="h-3 w-3 mr-1" />
                                                ATS Check
                                              </>
                                            )}
                                          </Button>
                                          {/* Apply button */}
                                          {job.apply_url && (
                                            <Button
                                              asChild
                                              size="sm"
                                              className="h-8 px-3 text-xs"
                                            >
                                              <a 
                                                href={job.apply_url} 
                                                target="_blank" 
                                                rel="noopener noreferrer"
                                                className="flex items-center gap-1"
                                              >
                                                <ExternalLink className="h-3 w-3" />
                                                Apply
                                              </a>
                                            </Button>
                                          )}
                                        </div>
                                      </div>
                                    </div>
                                    
                                    <p className="text-sm text-muted-foreground mb-3 line-clamp-2">
                                      {job.description}
                                    </p>
                                    
                                    <div className="space-y-2">
                                      <div>
                                        <span className="text-sm font-medium">Required Skills: </span>
                                        <div className="flex flex-wrap gap-1 mt-1">
                                          {job.required_skills.map((skill, skillIndex) => (
                                            <Badge 
                                              key={skillIndex} 
                                              variant={getSkillBadgeVariant(skill, true)} 
                                              className="text-xs"
                                            >
                                              {skill}
                                            </Badge>
                                          ))}
                                        </div>
                                      </div>
                                      {job.preferred_skills.length > 0 && (
                                        <div>
                                          <span className="text-sm font-medium">Preferred Skills: </span>
                                          <div className="flex flex-wrap gap-1 mt-1">
                                            {job.preferred_skills.map((skill, skillIndex) => (
                                              <Badge 
                                                key={skillIndex} 
                                                variant={getSkillBadgeVariant(skill, false)} 
                                                className="text-xs"
                                              >
                                                {skill}
                                              </Badge>
                                            ))}
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}

                            {/* Skills Gap Analysis */}
                            {companyResult.skills_gap && (companyResult.skills_gap.missing_skills?.length > 0 || companyResult.skills_gap.skills_to_improve?.length > 0) && (
                              <div className="mt-4 p-4 bg-yellow-50 dark:bg-yellow-950 rounded-lg border border-yellow-200 dark:border-yellow-800">
                                <h4 className="font-medium text-yellow-800 dark:text-yellow-200 mb-2">
                                  Skills Gap Analysis for {companyResult.company}
                                </h4>
                                <p className="text-sm text-yellow-700 dark:text-yellow-300 mb-3">
                                  Consider developing these skills to improve your match rate:
                                </p>
                                <div className="space-y-3">
                                  {companyResult.skills_gap.missing_skills && companyResult.skills_gap.missing_skills.length > 0 && (
                                    <div>
                                      <p className="text-xs font-medium text-yellow-800 dark:text-yellow-200 mb-2">Missing Skills:</p>
                                      <div className="flex flex-wrap gap-2">
                                        {companyResult.skills_gap.missing_skills.map((skill, index) => (
                                          <Badge key={index} variant="outline" className="border-red-400 text-red-700 dark:text-red-300">
                                            {skill}
                                          </Badge>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                  {companyResult.skills_gap.skills_to_improve && companyResult.skills_gap.skills_to_improve.length > 0 && (
                                    <div>
                                      <p className="text-xs font-medium text-yellow-800 dark:text-yellow-200 mb-2">Skills to Improve:</p>
                                      <div className="flex flex-wrap gap-2">
                                        {companyResult.skills_gap.skills_to_improve.map((skill, index) => (
                                          <Badge key={index} variant="outline" className="border-yellow-400 text-yellow-700 dark:text-yellow-300">
                                            {skill}
                                          </Badge>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </>
              )}
            </TabsContent>

            <TabsContent value="recommendations" className="space-y-6">
              <div className="bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950 dark:to-orange-950 border border-amber-200 dark:border-amber-800 rounded-lg p-4 mb-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-gradient-to-r from-amber-400 to-orange-400 rounded-lg">
                    <Sparkles className="h-5 w-5 text-white" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-amber-900 dark:text-amber-100">Premium Feature</h3>
                    <p className="text-sm text-amber-700 dark:text-amber-300">Advanced role-specific growth analysis powered by AI market intelligence</p>
                  </div>
                </div>
              </div>
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Target className="h-5 w-5 text-orange-600" />
                    Role-Specific Growth Skills
                  </CardTitle>
                  <CardDescription>
                    Skills you need to develop for your target roles based on market analysis
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {analysisData?.marketInsights?.growthSkills && analysisData.marketInsights.growthSkills.length > 0 ? (
                    <div className="space-y-6">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {analysisData.marketInsights.growthSkills.map((growthSkill: any, index: number) => (
                          <div key={index} className="border rounded-lg p-6 space-y-4">
                            <div className="flex items-start justify-between">
                              <div className="space-y-2">
                                <h3 className="text-lg font-semibold text-primary">{growthSkill.skillName}</h3>
                                <Badge variant={growthSkill.priority === 'Critical' ? 'destructive' : growthSkill.priority === 'High' ? 'default' : 'secondary'}>
                                  {growthSkill.priority} Priority
                                </Badge>
                              </div>
                              <TrendingUp className="h-6 w-6 text-orange-600" />
                            </div>
                            
                            <div className="space-y-3">
                              <div>
                                <h4 className="font-medium text-sm mb-1">Why You Need This</h4>
                                <p className="text-sm text-muted-foreground">{growthSkill.rationale}</p>
                              </div>
                              
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                                <div>
                                  <span className="font-medium">Time to Acquire:</span>
                                  <p className="text-muted-foreground">{growthSkill.timeToAcquire}</p>
                                </div>
                                <div>
                                  <span className="font-medium">Learning Path:</span>
                                  <p className="text-muted-foreground">{growthSkill.learningPath}</p>
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                      
                      <div className="bg-gradient-to-r from-orange-50 to-yellow-50 dark:from-orange-950 dark:to-yellow-950 border border-orange-200 dark:border-orange-800 rounded-lg p-6">
                        <div className="flex items-start gap-4">
                          <div className="p-2 bg-orange-100 dark:bg-orange-900 rounded-lg">
                            <Target className="h-5 w-5 text-orange-600" />
                          </div>
                          <div className="space-y-2">
                            <h3 className="font-semibold text-orange-900 dark:text-orange-100">
                              Focus on Critical Skills First
                            </h3>
                            <p className="text-sm text-orange-700 dark:text-orange-300">
                              Prioritize skills marked as "Critical" - these are essential for successful role transitions. 
                              Start with one skill at a time and build concrete evidence through projects or certifications.
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-8">
                      <Target className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                      <h3 className="text-lg font-medium mb-2">No Growth Skills Analysis Yet</h3>
                      <p className="text-muted-foreground mb-4">
                        {profile.target_roles?.length 
                          ? `Get targeted skill recommendations for transitioning to ${profile.target_roles.join(', ')}`
                          : "Set your target roles in your profile to get personalized growth recommendations"
                        }
                      </p>
                      <Button onClick={runSkillAnalysis} disabled={isAnalyzing}>
                        {isAnalyzing ? (
                          <><RefreshCw className="h-4 w-4 mr-2 animate-spin" /> Analyzing...</>
                        ) : (
                          <><Target className="h-4 w-4 mr-2" /> Analyze Growth Skills</>
                        )}
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Action Plan */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Briefcase className="h-5 w-5" />
                    Action Plan
                  </CardTitle>
                  <CardDescription>
                    Prioritized recommendations based on your career goals
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {analysisData?.recommendations && analysisData.recommendations.length > 0 ? (
                    <div className="space-y-6">
                      {/* Role comparison matrix if target roles exist */}
                      {profile.target_roles?.length > 0 && (
                        <div className="mb-8">
                          <h3 className="text-lg font-semibold mb-4">Role Transition Map</h3>
                          <div className="bg-muted/30 p-6 rounded-lg">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                              <div className="space-y-3">
                                <h4 className="font-medium text-green-700 dark:text-green-300">Current Role: {profile.current_role}</h4>
                                <div className="space-y-2">
                                  {skills.slice(0, 5).map((skill, idx) => (
                                    <div key={idx} className="flex items-center justify-between text-sm">
                                      <span>{skill.skill_name}</span>
                                      <Badge variant="outline" className="text-xs">Level {skill.skill_level}</Badge>
                                    </div>
                                  ))}
                                </div>
                              </div>
                              <div className="space-y-3">
                                <h4 className="font-medium text-blue-700 dark:text-blue-300">Target Role: {profile.target_roles[0]}</h4>
                                <div className="space-y-2">
                                  {analysisData.skillGaps?.slice(0, 5).map((gap, idx) => (
                                    <div key={idx} className="flex items-center justify-between text-sm">
                                      <span className="text-muted-foreground">{gap}</span>
                                      <Badge variant="destructive" className="text-xs">Gap</Badge>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}

                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {analysisData.recommendations.map((rec: any, index: number) => (
                          <div key={index} className="border rounded-lg p-6 space-y-4">
                            <div className="flex items-start justify-between">
                              <h3 className="font-semibold text-lg">{rec.title}</h3>
                              <Badge variant={getPriorityColor(rec.priority)}>
                                {rec.priority}
                              </Badge>
                            </div>
                            
                            <p className="text-muted-foreground text-sm">
                              {rec.description}
                            </p>
                            
                            <div className="space-y-2">
                              <h4 className="font-medium text-sm">Action Steps:</h4>
                              <ul className="space-y-1">
                                {rec.actionSteps?.map((step: string, stepIndex: number) => (
                                  <li key={stepIndex} className="flex items-start gap-2 text-sm">
                                    <div className="w-1 h-1 bg-primary rounded-full mt-2 flex-shrink-0" />
                                    <span>{step}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-8">
                      <Sparkles className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                      <h3 className="text-lg font-medium mb-2">No Recommendations Yet</h3>
                      <p className="text-muted-foreground mb-4">
                        Run an analysis to get personalized recommendations for your career growth
                      </p>
                      <Button onClick={runSkillAnalysis} disabled={isAnalyzing}>
                        {isAnalyzing ? (
                          <><RefreshCw className="h-4 w-4 mr-2 animate-spin" /> Analyzing...</>
                        ) : (
                          <><Sparkles className="h-4 w-4 mr-2" /> Get Recommendations</>
                        )}
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>

      {/* ATS Analysis Dialog */}
      {showATSDialog && selectedJob && atsAnalysisResult && (
        <Dialog open={showATSDialog} onOpenChange={closeATSDialog}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Zap className="h-5 w-5 text-purple-600" />
                ATS Analysis: {selectedJob.title} at {selectedJob.company}
              </DialogTitle>
              <DialogDescription>
                Detailed analysis of how your profile matches this job opportunity
              </DialogDescription>
            </DialogHeader>
            
            <div className="space-y-6 mt-4">
              {/* Overall Score */}
              <div className="bg-gradient-to-r from-purple-50 to-blue-50 rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-medium">Overall ATS Match Score</span>
                  <Badge variant={atsAnalysisResult.overallScore >= 80 ? "default" : atsAnalysisResult.overallScore >= 60 ? "secondary" : "destructive"}>
                    {atsAnalysisResult.overallScore}%
                  </Badge>
                </div>
                <Progress value={atsAnalysisResult.overallScore} className="h-3" />
                <p className="text-sm text-muted-foreground mt-2">{atsAnalysisResult.summary}</p>
              </div>

              {/* Skills Analysis */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-green-50 rounded-lg p-4">
                  <h4 className="font-medium text-green-800 mb-3 flex items-center gap-2">
                    <CheckCircle className="h-4 w-4" />
                    Matching Skills ({atsAnalysisResult.matchingSkills?.length || 0})
                  </h4>
                  <div className="space-y-1">
                    {atsAnalysisResult.matchingSkills?.slice(0, 6).map((skill: string, index: number) => (
                      <Badge key={index} variant="outline" className="text-xs bg-green-100 border-green-300">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div className="bg-yellow-50 rounded-lg p-4">
                  <h4 className="font-medium text-yellow-800 mb-3 flex items-center gap-2">
                    <AlertCircle className="h-4 w-4" />
                    Partial Matches ({atsAnalysisResult.partiallyMatchingSkills?.length || 0})
                  </h4>
                  <div className="space-y-1">
                    {atsAnalysisResult.partiallyMatchingSkills?.slice(0, 6).map((skill: string, index: number) => (
                      <Badge key={index} variant="outline" className="text-xs bg-yellow-100 border-yellow-300">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div className="bg-red-50 rounded-lg p-4">
                  <h4 className="font-medium text-red-800 mb-3 flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4" />
                    Missing Skills ({atsAnalysisResult.missingSkills?.length || 0})
                  </h4>
                  <div className="space-y-1">
                    {atsAnalysisResult.missingSkills?.slice(0, 6).map((skill: string, index: number) => (
                      <Badge key={index} variant="outline" className="text-xs bg-red-100 border-red-300">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>

              {/* Experience & Education */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="border rounded-lg p-4">
                  <h4 className="font-medium mb-2">Experience Match</h4>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm">Score</span>
                    <span className="font-medium">{atsAnalysisResult.experienceMatch?.score || 0}%</span>
                  </div>
                  <Progress value={atsAnalysisResult.experienceMatch?.score || 0} className="h-2 mb-2" />
                  <p className="text-xs text-muted-foreground">{atsAnalysisResult.experienceMatch?.feedback}</p>
                </div>

                <div className="border rounded-lg p-4">
                  <h4 className="font-medium mb-2">Education Match</h4>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm">Score</span>
                    <span className="font-medium">{atsAnalysisResult.educationMatch?.score || 0}%</span>
                  </div>
                  <Progress value={atsAnalysisResult.educationMatch?.score || 0} className="h-2 mb-2" />
                  <p className="text-xs text-muted-foreground">{atsAnalysisResult.educationMatch?.feedback}</p>
                </div>
              </div>

              {/* Recommendations */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="border rounded-lg p-4">
                  <h4 className="font-medium text-orange-600 mb-3">Immediate Actions</h4>
                  <ul className="space-y-2">
                    {atsAnalysisResult.recommendations?.immediate?.map((action: string, index: number) => (
                      <li key={index} className="flex items-start gap-2 text-sm">
                        <div className="w-1.5 h-1.5 rounded-full bg-orange-500 mt-1.5 flex-shrink-0" />
                        {action}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="border rounded-lg p-4">
                  <h4 className="font-medium text-blue-600 mb-3">Long-term Strategy</h4>
                  <ul className="space-y-2">
                    {atsAnalysisResult.recommendations?.longTerm?.map((action: string, index: number) => (
                      <li key={index} className="flex items-start gap-2 text-sm">
                        <div className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-1.5 flex-shrink-0" />
                        {action}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* ATS Optimization Tips */}
              <div className="bg-gradient-to-r from-blue-50 to-purple-50 rounded-lg p-4">
                <h4 className="font-medium mb-3 flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  ATS Optimization Score: {atsAnalysisResult.atsOptimization?.score || 0}%
                </h4>
                <ul className="space-y-2">
                  {atsAnalysisResult.atsOptimization?.suggestions?.map((suggestion: string, index: number) => (
                    <li key={index} className="flex items-start gap-2 text-sm">
                      <div className="w-1.5 h-1.5 rounded-full bg-purple-500 mt-1.5 flex-shrink-0" />
                      {suggestion}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={closeATSDialog}>
                Close Analysis
              </Button>
              {selectedJob.apply_url && (
                <Button asChild>
                  <a href={selectedJob.apply_url} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-4 w-4 mr-2" />
                    Apply Now
                  </a>
                </Button>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Edit Skill Dialog */}
      <Dialog open={!!editingSkill} onOpenChange={() => setEditingSkill(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Skill</DialogTitle>
            <DialogDescription>
              Update your skill details
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="skillName">Skill Name</Label>
              <Input
                id="skillName"
                value={editSkillName}
                onChange={(e) => setEditSkillName(e.target.value)}
                placeholder="Enter skill name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="skillLevel">Skill Level: {editSkillLevel}/10</Label>
              <input
                type="range"
                id="skillLevel"
                min="1"
                max="10"
                value={editSkillLevel}
                onChange={(e) => setEditSkillLevel(Number(e.target.value))}
                className="w-full"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingSkill(null)}>
              Cancel
            </Button>
            <Button onClick={saveSkillEdit}>
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </TooltipProvider>
  );
};