import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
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
  Sparkles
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

export const EnhancedSkillsDashboard = ({ onBack }: EnhancedSkillsDashboardProps) => {
  const { toast } = useToast();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [analysisData, setAnalysisData] = useState<SkillAnalysisData | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadProfileData();
  }, []);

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
        setAnalysisData({
          skillAnalysis: Array.isArray(analysisResult.analysis_data) ? analysisResult.analysis_data : [],
          skillGaps: [],
          recommendations: [],
          marketInsights: analysisResult.market_insights || {},
          sourceLinks: Array.isArray(analysisResult.source_links) ? analysisResult.source_links : []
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
          {analysisData?.marketInsights && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <Card className="bg-gradient-to-br from-green-50 to-green-100 border-green-200 dark:from-green-950 dark:to-green-900 dark:border-green-800">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-muted-foreground">Avg Salary</p>
                      <p className="text-2xl font-bold text-green-700 dark:text-green-300">
                        {analysisData.marketInsights.averageSalary || 'N/A'}
                      </p>
                    </div>
                    <Target className="h-8 w-8 text-green-600" />
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-gradient-to-br from-blue-50 to-blue-100 border-blue-200 dark:from-blue-950 dark:to-blue-900 dark:border-blue-800">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-muted-foreground">Job Growth</p>
                      <p className="text-2xl font-bold text-blue-700 dark:text-blue-300">
                        {analysisData.marketInsights.jobGrowthRate || 'N/A'}
                      </p>
                    </div>
                    <TrendingUp className="h-8 w-8 text-blue-600" />
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-gradient-to-br from-purple-50 to-purple-100 border-purple-200 dark:from-purple-950 dark:to-purple-900 dark:border-purple-800">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-muted-foreground">Top Skills</p>
                      <p className="text-lg font-bold text-purple-700 dark:text-purple-300">
                        {analysisData.marketInsights.emergingSkills?.slice(0, 2).join(', ') || 'N/A'}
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
                      <p className="text-sm text-muted-foreground">Top Employers</p>
                      <div className="text-sm font-bold text-orange-700 dark:text-orange-300">
                        {analysisData.marketInsights.topEmployers?.slice(0, 2).join(', ') || 'N/A'}
                      </div>
                    </div>
                    <Users className="h-8 w-8 text-orange-600" />
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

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
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="skills">Real-Time Analysis</TabsTrigger>
              <TabsTrigger value="strengths">Your Skills</TabsTrigger>
              <TabsTrigger value="recommendations">AI Recommendations</TabsTrigger>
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
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <CheckCircle className="h-5 w-5 text-green-500" />
                    Your Current Skills
                  </CardTitle>
                  <CardDescription>
                    Skills in your profile with market data
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {skills.length > 0 ? (
                    <div className="grid gap-4">
                      {skills.map((skill) => (
                        <div key={skill.id} className="flex items-center justify-between p-4 border rounded-lg bg-muted/20">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <h3 className="font-semibold">{skill.skill_name}</h3>
                              {skill.is_core_skill && (
                                <Badge variant="secondary">
                                  <Star className="h-3 w-3 mr-1" />
                                  Core Skill
                                </Badge>
                              )}
                            </div>
                            <div className="flex items-center gap-4 text-sm text-muted-foreground">
                              <span>Your Level: {skill.skill_level}/10</span>
                              {skill.market_demand_score && (
                                <span>Market Demand: {skill.market_demand_score}/100</span>
                              )}
                              {skill.salary_impact && (
                                <span className={getSalaryImpactColor(String(skill.salary_impact))}>
                                  Salary Impact: {skill.salary_impact}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="text-right space-y-1">
                            <div className="flex items-center gap-2">
                              {getTrendIcon(skill.growth_trend)}
                              <span className="font-bold text-lg">{skill.skill_level}/10</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-8">
                      <Target className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                      <p className="text-muted-foreground">No skills found. Add skills to your profile first.</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="recommendations" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Brain className="h-5 w-5 text-primary" />
                    AI-Powered Recommendations
                  </CardTitle>
                  <CardDescription>
                    Personalized learning paths based on real-time market analysis
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {analysisData?.recommendations && analysisData.recommendations.length > 0 ? (
                    <div className="space-y-4">
                      {analysisData.recommendations.map((rec, index) => (
                        <div key={index} className="p-4 border rounded-lg bg-primary/5 border-primary/20">
                          <h4 className="font-semibold text-primary mb-2">{rec.title}</h4>
                          <p className="text-sm text-muted-foreground mb-3">{rec.description}</p>
                          {rec.actionSteps && (
                            <ul className="space-y-2 text-sm">
                              {rec.actionSteps.map((step: string, stepIndex: number) => (
                                <li key={stepIndex} className="flex items-center gap-2">
                                  <div className="w-2 h-2 bg-primary rounded-full"></div>
                                  {step}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-8">
                      <Brain className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                      <p className="text-muted-foreground mb-4">
                        No recommendations available. Run skill analysis to get AI-powered recommendations.
                      </p>
                      <Button onClick={runSkillAnalysis} disabled={isAnalyzing}>
                        {isAnalyzing ? 'Analyzing...' : 'Get Recommendations'}
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
};