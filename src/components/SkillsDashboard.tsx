import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  BarChart3
} from "lucide-react";

interface SkillsDashboardProps {
  onBack: () => void;
}

export const SkillsDashboard = ({ onBack }: SkillsDashboardProps) => {
  const [selectedCategory, setSelectedCategory] = useState("all");

  // Mock data for demonstration
  const analysisResults = {
    criticalSkills: [
      {
        name: "Machine Learning",
        priority: "High",
        marketDemand: 92,
        currentLevel: 45,
        gap: 47,
        trend: "up",
        timeToImprove: "3-6 months",
        resources: 12
      },
      {
        name: "Cloud Architecture",
        priority: "High", 
        marketDemand: 89,
        currentLevel: 60,
        gap: 29,
        trend: "up",
        timeToImprove: "2-4 months",
        resources: 8
      },
      {
        name: "Data Visualization",
        priority: "Medium",
        marketDemand: 78,
        currentLevel: 70,
        gap: 8,
        trend: "stable",
        timeToImprove: "1-2 months",
        resources: 15
      }
    ],
    strengths: [
      { name: "JavaScript", level: 85, marketPosition: "Top 15%" },
      { name: "React", level: 80, marketPosition: "Top 20%" },
      { name: "Problem Solving", level: 90, marketPosition: "Top 10%" }
    ],
    marketInsights: {
      industryGrowth: "+23%",
      avgSalaryIncrease: "+15%",
      jobOpenings: "2,847",
      competitionLevel: "Medium"
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority.toLowerCase()) {
      case "high": return "destructive";
      case "medium": return "warning";
      case "low": return "success";
      default: return "secondary";
    }
  };

  const getTrendIcon = (trend: string) => {
    switch (trend) {
      case "up": return <TrendingUp className="h-4 w-4 text-success" />;
      case "down": return <TrendingDown className="h-4 w-4 text-destructive" />;
      default: return <BarChart3 className="h-4 w-4 text-warning" />;
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8">
        <Button variant="ghost" onClick={onBack} className="mb-8">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Home
        </Button>

        <div className="space-y-8">
          {/* Header */}
          <div className="text-center space-y-4">
            <h1 className="text-3xl md:text-4xl font-bold">
              Your <span className="gradient-text">Skill Analysis</span>
            </h1>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Based on your profile and current market trends, here's what we recommend for your career growth
            </p>
          </div>

          {/* Market Overview Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card className="bg-gradient-success/10 border-success/20">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Industry Growth</p>
                    <p className="text-2xl font-bold text-success">{analysisResults.marketInsights.industryGrowth}</p>
                  </div>
                  <TrendingUp className="h-8 w-8 text-success" />
                </div>
              </CardContent>
            </Card>

            <Card className="bg-gradient-primary/10 border-primary/20">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Avg. Salary Increase</p>
                    <p className="text-2xl font-bold text-primary">{analysisResults.marketInsights.avgSalaryIncrease}</p>
                  </div>
                  <Target className="h-8 w-8 text-primary" />
                </div>
              </CardContent>
            </Card>

            <Card className="bg-gradient-secondary/10 border-accent/20">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Job Openings</p>
                    <p className="text-2xl font-bold text-accent">{analysisResults.marketInsights.jobOpenings}</p>
                  </div>
                  <Users className="h-8 w-8 text-accent" />
                </div>
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-r from-info/10 to-warning/10 border-info/20">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Competition</p>
                    <p className="text-2xl font-bold text-info">{analysisResults.marketInsights.competitionLevel}</p>
                  </div>
                  <BarChart3 className="h-8 w-8 text-info" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Main Analysis */}
          <Tabs defaultValue="skills" className="w-full">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="skills">Skill Gaps</TabsTrigger>
              <TabsTrigger value="strengths">Your Strengths</TabsTrigger>
              <TabsTrigger value="recommendations">Recommendations</TabsTrigger>
            </TabsList>

            <TabsContent value="skills" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <AlertCircle className="h-5 w-5 text-destructive" />
                    Critical Skill Gaps
                  </CardTitle>
                  <CardDescription>
                    These skills have high market demand but gaps in your current expertise
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-6">
                    {analysisResults.criticalSkills.map((skill, index) => (
                      <div key={index} className="border rounded-lg p-6 space-y-4">
                        <div className="flex items-start justify-between">
                          <div className="space-y-2">
                            <div className="flex items-center gap-2">
                              <h3 className="text-lg font-semibold">{skill.name}</h3>
                              <Badge variant={getPriorityColor(skill.priority) as any}>
                                {skill.priority} Priority
                              </Badge>
                              {getTrendIcon(skill.trend)}
                            </div>
                            <p className="text-sm text-muted-foreground">
                              Market Demand: {skill.marketDemand}% | Your Level: {skill.currentLevel}%
                            </p>
                          </div>
                          <div className="text-right space-y-1">
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                              <Clock className="h-4 w-4" />
                              {skill.timeToImprove}
                            </div>
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                              <BookOpen className="h-4 w-4" />
                              {skill.resources} resources
                            </div>
                          </div>
                        </div>
                        
                        <div className="space-y-2">
                          <div className="flex justify-between text-sm">
                            <span>Skill Gap: {skill.gap}%</span>
                            <span>Target: {skill.marketDemand}%</span>
                          </div>
                          <Progress value={skill.currentLevel} className="h-2" />
                        </div>
                        
                        <Button size="sm" className="btn-gradient">
                          Start Learning Path
                        </Button>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="strengths" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <CheckCircle className="h-5 w-5 text-success" />
                    Your Strengths
                  </CardTitle>
                  <CardDescription>
                    Skills where you excel compared to market standards
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid gap-4">
                    {analysisResults.strengths.map((strength, index) => (
                      <div key={index} className="flex items-center justify-between p-4 border rounded-lg bg-success/5">
                        <div className="space-y-1">
                          <h3 className="font-semibold">{strength.name}</h3>
                          <p className="text-sm text-muted-foreground">
                            You're in the {strength.marketPosition} of professionals
                          </p>
                        </div>
                        <div className="text-right space-y-1">
                          <div className="flex items-center gap-2">
                            <Star className="h-4 w-4 text-warning fill-warning" />
                            <span className="font-bold text-success">{strength.level}%</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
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
                    Personalized learning paths based on your profile and market analysis
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="p-4 border rounded-lg bg-primary/5 border-primary/20">
                      <h4 className="font-semibold text-primary mb-2">Immediate Actions (Next 30 days)</h4>
                      <ul className="space-y-2 text-sm">
                        <li className="flex items-center gap-2">
                          <div className="w-2 h-2 bg-primary rounded-full"></div>
                          Complete a Machine Learning fundamentals course
                        </li>
                        <li className="flex items-center gap-2">
                          <div className="w-2 h-2 bg-primary rounded-full"></div>
                          Set up a cloud development environment
                        </li>
                        <li className="flex items-center gap-2">
                          <div className="w-2 h-2 bg-primary rounded-full"></div>
                          Join 2-3 industry communities and forums
                        </li>
                      </ul>
                    </div>

                    <div className="p-4 border rounded-lg bg-accent/5 border-accent/20">
                      <h4 className="font-semibold text-accent mb-2">Short Term Goals (3-6 months)</h4>
                      <ul className="space-y-2 text-sm">
                        <li className="flex items-center gap-2">
                          <div className="w-2 h-2 bg-accent rounded-full"></div>
                          Build 2-3 ML projects for your portfolio
                        </li>
                        <li className="flex items-center gap-2">
                          <div className="w-2 h-2 bg-accent rounded-full"></div>
                          Obtain cloud architecture certification
                        </li>
                        <li className="flex items-center gap-2">
                          <div className="w-2 h-2 bg-accent rounded-full"></div>
                          Contribute to open-source ML projects
                        </li>
                      </ul>
                    </div>

                    <div className="p-4 border rounded-lg bg-success/5 border-success/20">
                      <h4 className="font-semibold text-success mb-2">Long Term Vision (6-12 months)</h4>
                      <ul className="space-y-2 text-sm">
                        <li className="flex items-center gap-2">
                          <div className="w-2 h-2 bg-success rounded-full"></div>
                          Lead ML initiatives in your current role
                        </li>
                        <li className="flex items-center gap-2">
                          <div className="w-2 h-2 bg-success rounded-full"></div>
                          Speak at industry conferences
                        </li>
                        <li className="flex items-center gap-2">
                          <div className="w-2 h-2 bg-success rounded-full"></div>
                          Consider senior ML engineer positions
                        </li>
                      </ul>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
};