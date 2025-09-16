import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { User, Brain, Menu } from "lucide-react";

interface NavigationProps {
  onNavigate: (view: 'home' | 'profile' | 'dashboard' | 'ats') => void;
}

export const Navigation = ({ onNavigate }: NavigationProps) => {
  return (
    <nav className="border-b border-border/50 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-50">
      <div className="container mx-auto px-4 h-16 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-gradient-primary rounded-lg flex items-center justify-center">
            <Brain className="h-5 w-5 text-white" />
          </div>
          <span className="text-xl font-bold gradient-text">SkillForge</span>
          <Badge variant="secondary" className="ml-2 text-xs">Beta</Badge>
        </div>
        
        <div className="hidden md:flex items-center gap-6">
          <Button variant="ghost" onClick={() => onNavigate('home')}>
            Home
          </Button>
          <Button variant="ghost" onClick={() => onNavigate('profile')}>
            <User className="h-4 w-4 mr-2" />
            Profile
          </Button>
          <Button variant="ghost" onClick={() => onNavigate('dashboard')}>
            Dashboard
          </Button>
          <Button variant="ghost" onClick={() => onNavigate('ats')}>
            ATS Analyzer
          </Button>
        </div>
        
        <div className="flex items-center gap-4">
          <Button size="sm" className="btn-gradient hidden sm:inline-flex">
            Get Started
          </Button>
          <Button variant="ghost" size="sm" className="md:hidden">
            <Menu className="h-5 w-5" />
          </Button>
        </div>
      </div>
    </nav>
  );
};