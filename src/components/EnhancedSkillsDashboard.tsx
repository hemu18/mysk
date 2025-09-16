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
  MapPin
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
        .eq('id', editingSkill.id);

      if (error) throw error;

      setSkills(skills.map(s => s.id === editingSkill.id ? {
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
      case "medium": return "warning";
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
          <Button variant="ghost" onClick={onBack} className="mb-8">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Home
          </Button>
          <div className="text-center">
            <h2 className="text-2xl font-bold mb-4">No Profile Found</h2>
            <p className="text-muted-foreground mb-4">Please create a profile first to see your skill analysis.</p>
            <Button onClick={onBack}>Create Profile</Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-8">
          <Button variant="ghost" onClick={onBack}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Home
          </Button>
          <Button 
            onClick={runSkillAnalysis} 
            disabled={isAnalyzing}
            className="flex items-center gap-2"
          >
            {isAnalyzing ? (
              <><RefreshCw className="h-4 w-4 animate-spin" /> Analyzing...</>
            ) : (
              <><Sparkles className="h-4 w-4" /> Analyze Skills</>
            )}
          </Button>
        </div>

        <div className="space-y-8">
          {/* Header */}
          <div className="text-center space-y-4">
            <h1 className="text-3xl md:text-4xl font-bold">
              Welcome back, <span className="gradient-text">{profile.name}</span>
            </h1>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Real-time analysis for {profile.current_role} → {profile.target_roles?.join(', ') || 'Multiple Roles'} in {profile.industry}
              {profile.target_companies && profile.target_companies.length > 0 && (
                <span className="block text-sm mt-1">
                  Target companies: {profile.target_companies.join(', ')}
                </span>
              )}
            </p>
          </div>

          {/* Market Overview Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card className="bg-gradient-to-br from-green-50 to-green-100 border-green-200 dark:from-green-950 dark:to-green-900 dark:border-green-800">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Current Role</p>
                    <p className="text-lg font-bold text-green-700 dark:text-green-300">
                      {profile.current_role || 'Not Set'}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {skills.length} skills tracked
                    </p>
                  </div>
                  <Briefcase className="h-8 w-8 text-green-600" />
                </div>
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-br from-blue-50 to-blue-100 border-blue-200 dark:from-blue-950 dark:to-blue-900 dark:border-blue-800">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Target Role</p>
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <p className="text-sm font-bold text-blue-700 dark:text-blue-300 truncate max-w-[120px] cursor-help">
                            {profile.target_roles?.length ? profile.target_roles.join(', ') : 'Not Set'}
                          </p>
                        </TooltipTrigger>
                        <TooltipContent className="max-w-xs">
                          <div className="space-y-1">
                            <p className="font-medium">Target Roles:</p>
                            {profile.target_roles?.length ? (
                              <ul className="text-sm space-y-1">
                                {profile.target_roles.map((role, index) => (
                                  <li key={index} className="flex items-center gap-2">
                                    <div className="w-1.5 h-1.5 bg-blue-400 rounded-full"></div>
                                    {role.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <p className="text-sm text-muted-foreground">No target roles set</p>
                            )}
                          </div>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                    <p className="text-xs text-muted-foreground mt-1">
                      {profile.target_roles?.length || 0} targets
                    </p>
                  </div>
                  <Target className="h-8 w-8 text-blue-600" />
                </div>
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-br from-purple-50 to-purple-100 border-purple-200 dark:from-purple-950 dark:to-purple-900 dark:border-purple-800">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Market Score</p>
                    <p className="text-lg font-bold text-purple-700 dark:text-purple-300">
                      {analysisData?.skillAnalysis ? 
                        `${Math.round(analysisData.skillAnalysis.reduce((acc, skill) => acc + skill.marketDemandScore, 0) / analysisData.skillAnalysis.length)}/100` 
                        : 'Run Analysis'
                      }
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {analysisData ? `Avg across ${analysisData.skillAnalysis?.length || 0} skills` : 'No data yet'}
                    </p>
                  </div>
                  <Brain className="h-8 w-8 text-purple-600" />
                </div>
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-br from-orange-50 to-orange-100 border-orange-200 dark:from-orange-950 dark:to-orange-900 dark:border-orange-800">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Growth Skills</p>
                    <div className="text-lg font-bold text-orange-700 dark:text-orange-300">
                      {analysisData?.marketInsights?.growthSkills ? 
                        analysisData.marketInsights.growthSkills.length
                        : 'Analyze Skills'
                      }
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      {analysisData?.marketInsights?.growthSkills ? 
                        `${analysisData.marketInsights.growthSkills.length} skills to develop for target roles` 
                        : 'Get role-specific insights'
                      }
                    </p>
                  </div>
                  <TrendingUp className="h-8 w-8 text-orange-600" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Source Links */}
          {analysisData?.sourceLinks && analysisData.sourceLinks.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ExternalLink className="h-5 w-5" />
                  Live Data Sources
                </CardTitle>
                <CardDescription>
                  Analysis based on real-time market data from these sources
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {analysisData.sourceLinks.map((source, index) => (
                    <div key={index} className="p-3 border rounded-lg hover:bg-muted/50 transition-colors">
                      <div className="flex items-start justify-between">
                        <div className="space-y-1">
                          <h4 className="font-medium text-sm">{source.title}</h4>
                          <p className="text-xs text-muted-foreground">{source.description}</p>
                        </div>
                        <Button variant="ghost" size="sm" asChild>
                          <a href={source.url} target="_blank" rel="noopener noreferrer">
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Main Analysis */}
          <Tabs defaultValue="skills" className="w-full">
            <TabsList className="grid w-full grid-cols-5">
              <TabsTrigger value="skills">Real-Time Analysis</TabsTrigger>
              <TabsTrigger value="strengths">Your Skills</TabsTrigger>
              <TabsTrigger 
                value="growth" 
                className="relative overflow-hidden bg-gradient-to-r from-amber-50 to-orange-50 hover:from-amber-100 hover:to-orange-100 border border-amber-200 data-[state=active]:bg-gradient-to-r data-[state=active]:from-amber-100 data-[state=active]:to-orange-100 data-[state=active]:text-amber-900 data-[state=active]:border-amber-300 dark:from-amber-950 dark:to-orange-950 dark:border-amber-800 dark:data-[state=active]:from-amber-900 dark:data-[state=active]:to-orange-900"
              >
                <span className="relative z-10">Growth Skills</span>
                <div className="absolute top-1 right-1 w-2 h-2 bg-gradient-to-r from-amber-400 to-orange-400 rounded-full animate-pulse"></div>
              </TabsTrigger>
              {profile?.target_companies && profile.target_companies.length > 0 && (
                <TabsTrigger 
                  value="opportunities"
                  className="relative overflow-hidden bg-gradient-to-r from-emerald-50 to-teal-50 hover:from-emerald-100 hover:to-teal-100 border border-emerald-200 data-[state=active]:bg-gradient-to-r data-[state=active]:from-emerald-100 data-[state=active]:to-teal-100 data-[state=active]:text-emerald-900 data-[state=active]:border-emerald-300 dark:from-emerald-950 dark:to-teal-950 dark:border-emerald-800 dark:data-[state=active]:from-emerald-900 dark:data-[state=active]:to-teal-900"
                >
                  <span className="relative z-10 flex items-center gap-1">
                    <Building2 className="h-4 w-4" />
                    Company Opportunities
                  </span>
                  <div className="absolute top-1 right-1 w-2 h-2 bg-gradient-to-r from-emerald-400 to-teal-400 rounded-full animate-pulse"></div>
                </TabsTrigger>
              )}
              <TabsTrigger 
                value="recommendations"
                className="relative overflow-hidden bg-gradient-to-r from-purple-50 to-pink-50 hover:from-purple-100 hover:to-pink-100 border border-purple-200 data-[state=active]:bg-gradient-to-r data-[state=active]:from-purple-100 data-[state=active]:to-pink-100 data-[state=active]:text-purple-900 data-[state=active]:border-purple-300 dark:from-purple-950 dark:to-pink-950 dark:border-purple-800 dark:data-[state=active]:from-purple-900 dark:data-[state=active]:to-pink-900"
              >
                <span className="relative z-10">AI Recommendations</span>
                <div className="absolute top-1 right-1 w-2 h-2 bg-gradient-to-r from-purple-400 to-pink-400 rounded-full animate-pulse"></div>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="skills" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <BarChart3 className="h-5 w-5 text-primary" />
                    Market-Based Skill Analysis
                  </CardTitle>
                  <CardDescription>
                    Real-time analysis of your skills against current market demands
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {analysisData?.skillAnalysis && analysisData.skillAnalysis.length > 0 ? (
                    <div className="space-y-6">
                      {analysisData.skillAnalysis.map((skill, index) => (
                        <div key={index} className="border rounded-lg p-6 space-y-4">
                          <div className="flex items-start justify-between">
                            <div className="space-y-2">
                              <div className="flex items-center gap-2">
                                <h3 className="text-lg font-semibold">{skill.skillName}</h3>
                                <Badge variant="outline">
                                  Market Score: {skill.marketDemandScore}/100
                                </Badge>
                                {getTrendIcon(skill.growthTrend)}
                              </div>
                              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                                <span className={`font-medium ${getSalaryImpactColor(skill.salaryImpact)}`}>
                                  Salary Impact: {skill.salaryImpact}
                                </span>
                                <span>Growth: {skill.growthTrend}</span>
                              </div>
                            </div>
                          </div>
                          
                          <div className="space-y-2">
                            <p className="text-sm font-medium">Market Demand vs Your Level</p>
                            <Progress value={skill.marketDemandScore} className="h-3" />
                          </div>
                          
                          {skill.recommendation && (
                            <div className="bg-muted/50 p-3 rounded-lg">
                              <p className="text-sm">{skill.recommendation}</p>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-8">
                      <Brain className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                      <p className="text-muted-foreground mb-4">
                        No analysis data available. Click "Analyze Skills" to get real-time market insights.
                      </p>
                      <Button onClick={runSkillAnalysis} disabled={isAnalyzing}>
                        {isAnalyzing ? 'Analyzing...' : 'Analyze My Skills'}
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="strengths" className="space-y-6">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Star className="h-5 w-5 text-primary" />
                      Your Skills Portfolio
                    </CardTitle>
                    <CardDescription>
                      {skills.length} skills tracked • Core skills highlighted
                    </CardDescription>
                  </div>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={() => setIsEditingProfile(true)}
                    className="flex items-center gap-2"
                  >
                    <Settings className="h-4 w-4" />
                    Edit Profile
                  </Button>
                </CardHeader>
                <CardContent>
                  {skills.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {skills.map((skill, index) => (
                        <div key={index} className="border rounded-lg p-4 space-y-3 group">
                          <div className="flex items-center justify-between">
                            <h3 className="font-medium">{skill.skill_name}</h3>
                            <div className="flex items-center gap-2">
                              {skill.is_core_skill && (
                                <Badge variant="default" className="text-xs">
                                  Core
                                </Badge>
                              )}
                              <div className="opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
                                <Button 
                                  variant="ghost" 
                                  size="sm" 
                                  onClick={() => editSkill(skill)}
                                  className="h-6 w-6 p-0"
                                >
                                  <Edit3 className="h-3 w-3" />
                                </Button>
                                <Button 
                                  variant="ghost" 
                                  size="sm" 
                                  onClick={() => deleteSkill(skill.id)}
                                  className="h-6 w-6 p-0 text-destructive hover:text-destructive"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </Button>
                              </div>
                            </div>
                          </div>
                          
                          <div className="space-y-2">
                            <div className="flex items-center justify-between text-sm">
                              <span className="text-muted-foreground">Your Level</span>
                              <span className="font-medium">{skill.skill_level}/10</span>
                            </div>
                            <Progress value={skill.skill_level * 10} className="h-2" />
                          </div>
                          
                          {skill.market_demand_score && (
                            <div className="space-y-2">
                              <div className="flex items-center justify-between text-sm">
                                <span className="text-muted-foreground">Market Demand</span>
                                <span className="font-medium">{skill.market_demand_score}/100</span>
                              </div>
                              <Progress value={skill.market_demand_score} className="h-2" />
                            </div>
                          )}
                          
                          <div className="flex items-center justify-between text-xs">
                            {skill.growth_trend && (
                              <div className="flex items-center gap-1">
                                {getTrendIcon(skill.growth_trend)}
                                <span className="text-muted-foreground">{skill.growth_trend}</span>
                              </div>
                            )}
                            {skill.salary_impact && (
                              <span className={`font-medium ${getSalaryImpactColor(String(skill.salary_impact))}`}>
                                {skill.salary_impact} Impact
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-8">
                      <BookOpen className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                      <h3 className="text-lg font-medium mb-2">No Skills Added Yet</h3>
                      <p className="text-muted-foreground mb-4">
                        Add skills to see detailed analysis and recommendations
                      </p>
                      <Button onClick={onBack}>Add Skills</Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="growth" className="space-y-6">
              <div className="bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950 dark:to-orange-950 border border-amber-200 dark:border-amber-800 rounded-lg p-4 mb-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-gradient-to-r from-amber-400 to-orange-400 rounded-lg">
                    <Target className="h-5 w-5 text-white" />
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
            </TabsContent>

            <TabsContent value="opportunities" className="space-y-6">
              <div className="bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950 dark:to-teal-950 border border-emerald-200 dark:border-emerald-800 rounded-lg p-4 mb-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-gradient-to-r from-emerald-400 to-teal-400 rounded-lg">
                    <Building2 className="h-5 w-5 text-white" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-emerald-900 dark:text-emerald-100">Premium Job Matching</h3>
                    <p className="text-sm text-emerald-700 dark:text-emerald-300">Real-time opportunities at your target companies with skills analysis</p>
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
                                    {/* Apply button moved here */}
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
                          </div>
                        )}

                        {/* Skills Gap Analysis */}
                        {(companyResult.skills_gap.missing_skills.length > 0 || companyResult.skills_gap.skills_to_improve.length > 0) && (
                          <div className="mt-6 pt-4 border-t">
                            <h4 className="font-semibold mb-3">Skills Development for {companyResult.company}</h4>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              {companyResult.skills_gap.missing_skills.length > 0 && (
                                <div>
                                  <h5 className="text-sm font-medium text-red-600 mb-2">Critical Skills to Learn:</h5>
                                  <div className="flex flex-wrap gap-1">
                                    {companyResult.skills_gap.missing_skills.map((skill, skillIndex) => (
                                      <Badge key={skillIndex} variant="destructive" className="text-xs">
                                        {skill}
                                      </Badge>
                                    ))}
                                  </div>
                                </div>
                              )}
                              {companyResult.skills_gap.skills_to_improve.length > 0 && (
                                <div>
                                  <h5 className="text-sm font-medium text-yellow-600 mb-2">Nice to Have Skills:</h5>
                                  <div className="flex flex-wrap gap-1">
                                    {companyResult.skills_gap.skills_to_improve.map((skill, skillIndex) => (
                                      <Badge key={skillIndex} variant="outline" className="text-xs">
                                        {skill}
                                      </Badge>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </>
              )}
            </TabsContent>

            <TabsContent value="recommendations" className="space-y-6">
              <div className="bg-gradient-to-r from-purple-50 to-pink-50 dark:from-purple-950 dark:to-pink-950 border border-purple-200 dark:border-purple-800 rounded-lg p-4 mb-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-gradient-to-r from-purple-400 to-pink-400 rounded-lg">
                    <Sparkles className="h-5 w-5 text-white" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-purple-900 dark:text-purple-100">Premium AI Feature</h3>
                    <p className="text-sm text-purple-700 dark:text-purple-300">Personalized career recommendations with actionable insights</p>
                  </div>
                </div>
              </div>
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Brain className="h-5 w-5 text-primary" />
                    AI-Powered Recommendations
                  </CardTitle>
                  <CardDescription>
                    {profile.target_roles?.length 
                      ? `Role transition recommendations: ${profile.current_role} → ${profile.target_roles.join(', ')}`
                      : `Skill development recommendations for your current role: ${profile.current_role}`
                    }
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

                      {/* Recommendations */}
                      <div className="space-y-6">
                        {analysisData.recommendations.map((rec, index) => (
                          <div key={index} className="border rounded-lg p-6">
                            <div className="flex items-start justify-between mb-4">
                              <div className="space-y-2">
                                <h3 className="text-lg font-semibold">{rec.title}</h3>
                                <p className="text-muted-foreground">{rec.description}</p>
                              </div>
                              <Badge variant="outline">
                                Priority {rec.priority || "Medium"}
                              </Badge>
                            </div>
                            
                            {rec.actionSteps && rec.actionSteps.length > 0 && (
                              <div className="space-y-2">
                                <h4 className="font-medium">Action Steps:</h4>
                                <ul className="list-disc list-inside space-y-1">
                                  {rec.actionSteps.map((step, stepIndex) => (
                                    <li key={stepIndex} className="text-sm text-muted-foreground">
                                      {step}
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-8">
                      <Sparkles className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                      <h3 className="text-lg font-medium mb-2">No Recommendations Yet</h3>
                      <p className="text-muted-foreground mb-4">
                        {profile.target_roles?.length 
                          ? `Get personalized recommendations for transitioning from ${profile.current_role} to ${profile.target_roles.join(', ')}`
                          : `Get recommendations to advance in your current role: ${profile.current_role}`
                        }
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
    </div>
  );
};