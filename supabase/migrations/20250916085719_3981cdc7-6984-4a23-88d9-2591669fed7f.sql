-- Fix security warning by setting proper search path for the function
DROP FUNCTION IF EXISTS generate_market_insights(jsonb, jsonb[]);

CREATE OR REPLACE FUNCTION generate_market_insights(
  profile_data jsonb,
  skills_data jsonb[]
) RETURNS jsonb AS $$
DECLARE
  avg_score numeric;
  growing_skills integer;
  high_impact_skills integer;
  result jsonb;
BEGIN
  -- Calculate average market score
  SELECT AVG((skill->>'marketDemandScore')::numeric)
  INTO avg_score
  FROM unnest(skills_data) AS skill;
  
  -- Count growing skills
  SELECT COUNT(*)
  INTO growing_skills
  FROM unnest(skills_data) AS skill
  WHERE skill->>'growthTrend' = 'Growing';
  
  -- Count high impact skills
  SELECT COUNT(*)
  INTO high_impact_skills
  FROM unnest(skills_data) AS skill
  WHERE skill->>'salaryImpact' = 'High';
  
  -- Build result
  result := jsonb_build_object(
    'averageMarketScore', COALESCE(avg_score, 0),
    'growingSkillsCount', growing_skills,
    'highImpactSkillsCount', high_impact_skills,
    'industryTrend', CASE 
      WHEN growing_skills > 3 THEN 'Strong Growth'
      WHEN growing_skills > 1 THEN 'Moderate Growth' 
      ELSE 'Stable'
    END,
    'recommendedSalaryRange', CASE
      WHEN profile_data->>'experienceLevel' = 'executive' THEN '$200K - $400K+'
      WHEN profile_data->>'experienceLevel' = 'senior' THEN '$150K - $300K'
      WHEN profile_data->>'experienceLevel' = 'mid' THEN '$100K - $200K'
      ELSE '$80K - $150K'
    END
  );
  
  RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;