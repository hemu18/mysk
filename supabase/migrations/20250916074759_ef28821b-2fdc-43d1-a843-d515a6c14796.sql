-- Add multi-select support on profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS target_roles text[];

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS target_companies text[];
