import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Loader2 } from "lucide-react";

interface DemoLoginButtonProps {
  onSuccess: () => void;
}

export const DemoLoginButton = ({ onSuccess }: DemoLoginButtonProps) => {
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);

  const handleDemoAccess = async () => {
    setIsLoading(true);
    
    // Show immediate feedback
    toast({
      title: "Starting Demo...",
      description: "Setting up your demo account",
    });
    
    try {
      // Create a unique demo email to avoid conflicts
      const timestamp = Date.now();
      const demoEmail = `demo${timestamp}@skillforge.demo`;
      const demoPassword = "DemoPass123!";

      console.log("Creating demo account with:", demoEmail);

      const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
        email: demoEmail,
        password: demoPassword,
        options: {
          emailRedirectTo: `${window.location.origin}/`,
          data: {
            demo_user: true,
            skip_confirmation: true
          }
        }
      });

      if (signUpError) {
        console.error("Demo signup error:", signUpError);
        throw signUpError;
      }

      console.log("Demo signup successful:", signUpData);

      // Check if we have a session immediately (auto-confirmed)
      if (signUpData.session) {
        toast({
          title: "Demo Ready!",
          description: "Welcome to SkillForge Demo",
        });
        onSuccess();
      } else {
        // If no immediate session, this means email confirmation is required
        toast({
          title: "Demo Account Created",
          description: "Please disable email confirmation in Supabase settings for instant demo access.",
          variant: "destructive",
        });
      }

    } catch (error: any) {
      console.error("Demo access error:", error);
      
      let errorMessage = "Demo temporarily unavailable";
      if (error.message?.includes("email_address_invalid")) {
        errorMessage = "Demo service unavailable. Please create a regular account.";
      } else if (error.message?.includes("rate_limit")) {
        errorMessage = "Too many attempts. Please wait and try again.";
      }
      
      toast({
        title: "Demo Access Failed",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Button 
      onClick={handleDemoAccess} 
      disabled={isLoading}
      className="w-full btn-gradient"
      size="lg"
    >
      {isLoading ? (
        <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Setting up demo...</>
      ) : (
        "🚀 Quick Demo Access"
      )}
    </Button>
  );
};