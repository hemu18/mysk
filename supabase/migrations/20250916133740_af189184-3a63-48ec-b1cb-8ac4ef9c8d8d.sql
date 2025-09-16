-- Add location fields to profiles table
ALTER TABLE public.profiles 
ADD COLUMN current_location TEXT,
ADD COLUMN preferred_locations TEXT[];

-- Create index for location-based queries
CREATE INDEX idx_profiles_current_location ON public.profiles(current_location);
CREATE INDEX idx_profiles_preferred_locations ON public.profiles USING GIN(preferred_locations);