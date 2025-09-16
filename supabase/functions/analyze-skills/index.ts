import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.57.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const openAIApiKey = Deno.env.get('OPENAI_API_KEY');
    if (!openAIApiKey) {
      throw new Error('OPENAI_API_KEY is not set');
    }

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    );

    const authHeader = req.headers.get('Authorization')!;
    const token = authHeader.replace('Bearer ', '');
    const { data: { user } } = await supabaseClient.auth.getUser(token);

    if (!user) {
      throw new Error('Unauthorized');
    }

    const { profileData, skills } = await req.json();

    // Normalize and sanitize skills (handle legacy pipe/comma strings, trim, dedupe)
    const normalizeSkills = (items: any[]): { skill_name: string; skill_level: number }[] => {
      const out: { skill_name: string; skill_level: number }[] = [];
      const seen = new Set<string>();
      for (const s of items || []) {
        const rawName = String(s?.skill_name ?? '').trim();
        const level = Number(s?.skill_level ?? 5) || 5;
        const parts = rawName.split(/[|,]/).map((p) => p.trim()).filter(Boolean);
        for (const p of parts) {
          const key = p.toLowerCase();
          if (!seen.has(key)) {
            seen.add(key);
            out.push({ skill_name: p.slice(0, 100), skill_level: Math.max(1, Math.min(10, level)) });
          }
        }
      }
      return out.slice(0, 50); // Safety limit
    };

    const normalizedSkills = normalizeSkills(skills);
    // Build prompt using normalized skills and optional multi-target profile data
    const targetRolesText = Array.isArray(profileData?.targetRoles) && profileData.targetRoles.length
      ? profileData.targetRoles.join(', ')
      : (profileData?.targetRole || 'Not specified');
    const targetCompaniesText = Array.isArray(profileData?.targetCompanies) && profileData.targetCompanies.length
      ? profileData.targetCompanies.join(', ')
      : 'Not specified';

    const analysisPrompt = `As a career market analyst, provide a comprehensive skill analysis based on the following profile:

    Profile:
    - Current Role: ${profileData.currentRole || 'Not specified'}
    - Target Roles: ${targetRolesText}
    - Target Companies: ${targetCompaniesText}
    - Industry: ${profileData.industry || 'Not specified'}
    - Experience Level: ${profileData.experienceLevel || 'Not specified'}
    
    Skills: ${normalizedSkills.map((s: any) => `${s.skill_name} (Level: ${s.skill_level}/10)`).join(', ')}

    Please provide:
    1. Market demand score (1-100) for each skill
    2. Salary impact assessment for each skill 
    3. Growth trend (Growing/Stable/Declining) for each skill
    4. Top 3 skill gaps for the target role
    5. 3 specific recommendations with actionable steps
    6. Current market insights for this role/industry

    Format the response as JSON with this structure:
    {
      "skillAnalysis": [
        {
          "skillName": "string",
          "marketDemandScore": number,
          "salaryImpact": "High/Medium/Low",
          "growthTrend": "Growing/Stable/Declining",
          "recommendation": "string"
        }
      ],
      "skillGaps": ["string", "string", "string"],
      "recommendations": [
        {
          "title": "string",
          "description": "string", 
          "actionSteps": ["string", "string"]
        }
      ],
      "marketInsights": {
        "averageSalary": "string",
        "jobGrowthRate": "string",
        "topEmployers": ["string", "string", "string"],
        "emergingSkills": ["string", "string", "string"]
      },
      "sourceLinks": [
        {
          "title": "string",
          "url": "https://example.com",
          "description": "string"
        }
      ]
    }`;

    // Helper to produce a resilient fallback when AI is unavailable (e.g., quota)
    const buildFallback = () => {
      const salaryImpactFor = (name: string) => {
        const n = name.toLowerCase();
        if (/manager|lead|architect|ml|ai|cloud|aws|gcp|azure|security/.test(n)) return 'High';
        if (/react|node|python|data|product|analytics|devops|scrum|agile/.test(n)) return 'Medium';
        return 'Low';
      };
      const growthFor = (name: string) => (/ai|ml|cloud|data|security|platform|analytics/.test(name.toLowerCase()) ? 'Growing' : 'Stable');
      const skillAnalysis = normalizedSkills.map((s) => ({
        skillName: s.skill_name,
        marketDemandScore: 60 + Math.floor(Math.random() * 25),
        salaryImpact: salaryImpactFor(s.skill_name),
        growthTrend: growthFor(s.skill_name),
        recommendation: `Increase depth in ${s.skill_name} with a focused project and certification in the next 30 days.`,
      }));
      const marketInsights = {
        averageSalary: 'N/A (offline mode)',
        jobGrowthRate: 'N/A (offline mode)',
        topEmployers: ['LinkedIn Jobs', 'Indeed', 'Glassdoor'],
        emergingSkills: skillAnalysis
          .filter((x) => x.growthTrend === 'Growing')
          .slice(0, 3)
          .map((x) => x.skillName),
      };
      const recommendations = [
        {
          title: 'Close Core Gaps Fast',
          description: 'Pick one core role-defining skill and ship a portfolio artifact in 2 weeks.',
          actionSteps: ['Define scope and success criteria', 'Publish artifact and gather feedback'],
        },
        {
          title: 'Signal to Target Companies',
          description: 'Align your portfolio to target companies and tailor your resume to their language.',
          actionSteps: ['Rewrite resume bullets per company', 'Apply to 3 roles with referrals'],
        },
        {
          title: 'Quantify Outcomes',
          description: 'Translate skills into measurable business outcomes and include metrics.',
          actionSteps: ['Add 2-3 quantified metrics per project', 'Track improvements weekly'],
        },
      ];
      const skillGaps = skillAnalysis
        .sort((a, b) => a.marketDemandScore - b.marketDemandScore)
        .slice(0, 3)
        .map((x) => x.skillName);
      const sourceLinks = [
        { title: 'LinkedIn Jobs', url: 'https://www.linkedin.com/jobs/', description: 'Live job postings' },
        { title: 'Indeed', url: 'https://www.indeed.com/', description: 'Market demand signals' },
        { title: 'Glassdoor', url: 'https://www.glassdoor.com/Job/index.htm', description: 'Salary benchmarks' },
      ];
      return { skillAnalysis, skillGaps, recommendations, marketInsights, sourceLinks, fallback: true };
    };

    let analysisResult: any = null;

    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${openAIApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [
            { role: 'system', content: 'You are an expert career market analyst with access to current job market data. Provide realistic, data-driven insights. Always return valid JSON format.' },
            { role: 'user', content: analysisPrompt }
          ],
          max_tokens: 2000,
          temperature: 0.3,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error?.message || 'OpenAI request failed');
      }

      const raw = data?.choices?.[0]?.message?.content || '';
      const cleaned = raw.replace(/```json|```/g, '').trim();
      const start = cleaned.indexOf('{');
      const end = cleaned.lastIndexOf('}');
      const jsonText = start >= 0 && end > start ? cleaned.substring(start, end + 1) : cleaned;
      analysisResult = JSON.parse(jsonText);
    } catch (aiError) {
      console.error('AI call failed, switching to fallback:', aiError);
      analysisResult = buildFallback();
    }

    // Get profile to update analysis
    const { data: profile } = await supabaseClient
      .from('profiles')
      .select('id')
      .eq('user_id', user.id)
      .single();

    if (profile) {
      // Store analysis in database
      await supabaseClient
        .from('skill_analysis')
        .upsert({
          profile_id: profile.id,
          analysis_data: analysisResult.skillAnalysis,
          market_insights: analysisResult.marketInsights,
          source_links: analysisResult.sourceLinks,
          last_updated: new Date().toISOString()
        });

      // Update skills with market data
      for (const skillAnalysis of analysisResult.skillAnalysis) {
        await supabaseClient
          .from('skills')
          .update({
            market_demand_score: skillAnalysis.marketDemandScore,
            salary_impact: skillAnalysis.salaryImpact,
            growth_trend: skillAnalysis.growthTrend
          })
          .eq('profile_id', profile.id)
          .eq('skill_name', skillAnalysis.skillName);
      }
    }

    return new Response(JSON.stringify({ 
      success: true, 
      analysis: analysisResult
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Error in analyze-skills function:', error);
    return new Response(JSON.stringify({ 
      success: false, 
      error: error.message 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});