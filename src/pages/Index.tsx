import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Navigation } from "@/components/Navigation";
import { EnhancedProfileCreation } from "@/components/EnhancedProfileCreation";
import { EnhancedSkillsDashboard } from "@/components/EnhancedSkillsDashboard";
import { ATSAnalyzer } from "@/components/ATSAnalyzer";
import { AuthWrapper } from "@/components/AuthWrapper";
import { ArrowRight, Brain, Target, TrendingUp, Users, BookOpen, Award, LogOut } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import heroImage from "@/assets/hero-learning.jpg";

const Index = () => {
  const { toast } = useToast();
  const [currentView, setCurrentView] = useState<'home' | 'profile' | 'dashboard' | 'ats'>('home');

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setCurrentView('home');
    toast({
      title: "Signed out",
      description: "Come back anytime to continue your skill journey!",
    });
  };

  return (
    <AuthWrapper>
      {(user) => {
        if (currentView === 'profile') {
          return <EnhancedProfileCreation onBack={() => setCurrentView('home')} onComplete={() => setCurrentView('dashboard')} />;
        }

        if (currentView === 'dashboard') {
          return <EnhancedSkillsDashboard onBack={() => setCurrentView('home')} />;
        }

        if (currentView === 'ats') {
          return <ATSAnalyzer />;
        }

        return (
          <div className="min-h-screen bg-background">
            <div className="flex justify-between items-center p-4">
              <Navigation onNavigate={setCurrentView} />
              <div className="flex items-center gap-4">
                <span className="text-sm text-muted-foreground">Welcome, {user.email}</span>
                <Button variant="outline" size="sm" onClick={handleSignOut}>
                  <LogOut className="h-4 w-4 mr-2" />
                  Sign Out
                </Button>
              </div>
            </div>
      
            {/* Hero Section */}
            <section className="relative overflow-hidden">
              <div className="absolute inset-0 bg-gradient-hero opacity-90"></div>
              <div className="relative container mx-auto px-4 py-20 md:py-32">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
                  <div className="space-y-8 animate-fade-in">
                    <div className="space-y-4">
                      <Badge className="badge-enhanced animate-pulse">
                        🚀 AI-Powered Skill Enhancement
                      </Badge>
                      <h1 className="text-4xl md:text-6xl font-bold leading-tight">
                        <span className="gradient-gold">Elevate</span> Your
                        <br />
                        Career Skills
                      </h1>
                      <p className="text-xl text-muted-foreground max-w-lg">
                        Get personalized insights, market analysis, and targeted recommendations 
                        to advance your career faster than ever before.
                      </p>
                    </div>
                    
                    <div className="flex flex-col sm:flex-row gap-4">
                      <Button 
                        size="lg" 
                        className="btn-gradient shadow-glow"
                        onClick={() => setCurrentView('profile')}
                      >
                        Start Your Journey <ArrowRight className="ml-2 h-5 w-5" />
                      </Button>
                      <Button size="lg" variant="outline" className="border-primary/30 hover:bg-primary/10">
                        Watch Demo
                      </Button>
                    </div>
                  </div>
                  
                  <div className="relative animate-slide-in-right">
                    <img 
                      src={heroImage} 
                      alt="Learning and skill development" 
                      className="rounded-2xl shadow-2xl"
                    />
                    <div className="absolute -bottom-4 -right-4 bg-gradient-success rounded-xl p-4 shadow-glow animate-pulse-glow">
                      <div className="flex items-center gap-2 text-success-foreground">
                        <TrendingUp className="h-5 w-5" />
                        <span className="font-semibold">+47% Skill Growth</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Features Section */}
            <section className="py-20 bg-gradient-to-b from-background to-muted/20">
              <div className="container mx-auto px-4">
                <div className="text-center space-y-4 mb-16">
                  <h2 className="text-3xl md:text-4xl font-bold">
                    Why Choose <span className="gradient-text">SkillForge</span>?
                  </h2>
                  <p className="text-muted-foreground max-w-2xl mx-auto">
                    Our AI-powered platform combines market intelligence with personalized learning 
                    to create the perfect growth path for your career.
                  </p>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                  {[
                    {
                      icon: Brain,
                      title: "AI-Powered Analysis",
                      description: "Advanced algorithms analyze your profile and market trends to identify key skill gaps.",
                      color: "primary"
                    },
                    {
                      icon: Target,
                      title: "Targeted Recommendations",
                      description: "Get specific, actionable insights on what skills to develop for maximum career impact.",
                      color: "accent"
                    },
                    {
                      icon: TrendingUp,
                      title: "Market Intelligence",
                      description: "Real-time analysis of industry demands and emerging skill requirements.",
                      color: "success"
                    },
                    {
                      icon: Users,
                      title: "Peer Benchmarking",
                      description: "Compare your skills with industry professionals and top performers.",
                      color: "info"
                    },
                    {
                      icon: BookOpen,
                      title: "Learning Resources",
                      description: "Curated learning paths and resources tailored to your specific needs.",
                      color: "warning"
                    },
                    {
                      icon: Award,
                      title: "Progress Tracking",
                      description: "Monitor your skill development journey with detailed analytics and milestones.",
                      color: "primary"
                    }
                  ].map((feature, index) => (
                    <Card key={index} className="p-6 card-hover bg-card/50 backdrop-blur-sm border-border/50">
                      <div className="space-y-4">
                        <div className={`w-12 h-12 rounded-xl bg-${feature.color}/20 flex items-center justify-center`}>
                          <feature.icon className={`h-6 w-6 text-${feature.color}`} />
                        </div>
                        <h3 className="text-xl font-semibold">{feature.title}</h3>
                        <p className="text-muted-foreground">{feature.description}</p>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            </section>

            {/* CTA Section */}
            <section className="py-20 bg-gradient-primary relative overflow-hidden">
              <div className="absolute inset-0 bg-gradient-radial from-white/10 to-transparent"></div>
              <div className="relative container mx-auto px-4 text-center">
                <div className="max-w-3xl mx-auto space-y-8">
                  <h2 className="text-3xl md:text-4xl font-bold text-primary-foreground">
                    Ready to Transform Your Career?
                  </h2>
                  <p className="text-xl text-primary-foreground/80">
                    Join thousands of professionals who have accelerated their growth with SkillForge
                  </p>
                  <Button 
                    size="lg" 
                    variant="secondary" 
                    className="bg-white text-primary hover:bg-white/90 shadow-xl"
                    onClick={() => setCurrentView('profile')}
                  >
                    Get Started Now <ArrowRight className="ml-2 h-5 w-5" />
                  </Button>
                </div>
              </div>
            </section>
          </div>
        );
      }}
    </AuthWrapper>
  );
};

export default Index;