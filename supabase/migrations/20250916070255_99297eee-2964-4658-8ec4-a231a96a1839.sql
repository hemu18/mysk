-- Create profiles table for user data
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT,
  bio TEXT,
  career_goals TEXT,
  experience_level TEXT CHECK (experience_level IN ('entry', 'mid', 'senior', 'executive')),
  "current_role" TEXT,
  target_role TEXT,
  industry TEXT,
  profile_document_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(user_id)
);

-- Create skills table
CREATE TABLE public.skills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  skill_name TEXT NOT NULL,
  skill_level INTEGER CHECK (skill_level >= 1 AND skill_level <= 10),
  is_core_skill BOOLEAN DEFAULT false,
  market_demand_score INTEGER,
  salary_impact NUMERIC,
  growth_trend TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create skill analysis table for real-time market data
CREATE TABLE public.skill_analysis (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  analysis_data JSONB,
  market_insights JSONB,
  source_links JSONB,
  last_updated TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create storage bucket for profile documents
INSERT INTO storage.buckets (id, name, public) VALUES ('profiles', 'profiles', false);

-- Enable RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skill_analysis ENABLE ROW LEVEL SECURITY;

-- RLS Policies for profiles
CREATE POLICY "Users can view their own profile" ON public.profiles
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own profile" ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own profile" ON public.profiles
  FOR UPDATE USING (auth.uid() = user_id);

-- RLS Policies for skills
CREATE POLICY "Users can view their own skills" ON public.skills
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE profiles.id = skills.profile_id 
      AND profiles.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can manage their own skills" ON public.skills
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE profiles.id = skills.profile_id 
      AND profiles.user_id = auth.uid()
    )
  );

-- RLS Policies for skill analysis
CREATE POLICY "Users can view their own analysis" ON public.skill_analysis
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE profiles.id = skill_analysis.profile_id 
      AND profiles.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can manage their own analysis" ON public.skill_analysis
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE profiles.id = skill_analysis.profile_id 
      AND profiles.user_id = auth.uid()
    )
  );

-- Storage policies for profile documents
CREATE POLICY "Users can upload their own profile documents" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'profiles' AND 
    auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Users can view their own profile documents" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'profiles' AND 
    auth.uid()::text = (storage.foldername(name))[1]
  );

-- Update trigger for profiles
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();