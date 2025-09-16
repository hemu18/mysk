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

    const analysisPrompt = `As a career market analyst, provide a comprehensive skill analysis for career transition based on the following profile:

    Profile:
    - Current Role: ${profileData.currentRole || 'Not specified'}
    - Target Roles: ${targetRolesText}
    - Target Companies: ${targetCompaniesText}
    - Industry: ${profileData.industry || 'Not specified'}
    - Experience Level: ${profileData.experienceLevel || 'Not specified'}
    
    Current Skills: ${normalizedSkills.map((s: any) => `${s.skill_name} (Level: ${s.skill_level}/10)`).join(', ')}

    **CRITICAL ANALYSIS REQUIREMENTS:**
    1. **Role-Specific Analysis**: Analyze what skills are typically required for the target roles listed above
    2. **Gap Analysis**: Compare current skills against target role requirements to identify specific gaps
    3. **Growth Priority**: Identify which missing/weak skills are most critical for role transition success
    4. **Market Intelligence**: Provide current demand trends for target roles in the specified industry

    Please provide:
    1. Market demand score (1-100) for each CURRENT skill based on target role relevance
    2. Salary impact assessment for each skill in context of target roles
    3. Growth trend (Growing/Stable/Declining) for each skill in the target role market
    4. **MOST IMPORTANT**: Identify 5-7 additional skills REQUIRED for target roles that are missing or weak
    5. Prioritize growth skills by impact on target role transition success
    6. 3 specific recommendations focused on role transition strategy

    Format the response as JSON with this structure:
    {
      "skillAnalysis": [
        {
          "skillName": "string",
          "marketDemandScore": number,
          "salaryImpact": "High/Medium/Low", 
          "growthTrend": "Growing/Stable/Declining",
          "recommendation": "string",
          "roleRelevance": "Critical/Important/Nice-to-have"
        }
      ],
      "growthSkills": [
        {
          "skillName": "string",
          "priority": "Critical/High/Medium",
          "rationale": "Why this skill is needed for target role",
          "timeToAcquire": "string",
          "learningPath": "string"
        }
      ],
      "skillGaps": ["string", "string", "string"],
      "recommendations": [
        {
          "title": "string",
          "description": "string", 
          "actionSteps": ["string", "string"],
          "timeframe": "string"
        }
      ],
      "marketInsights": {
        "averageSalary": "string",
        "jobGrowthRate": "string", 
        "topEmployers": ["string", "string", "string"],
        "emergingSkills": ["string", "string", "string"],
        "roleTransitionSuccess": "percentage or insight about success rate"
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
        roleRelevance: s.skill_level >= 7 ? 'Important' : 'Nice-to-have'
      }));

      // Generate role-specific growth skills based on target roles
      const generateGrowthSkills = () => {
        const targetRole = targetRolesText.toLowerCase();
        const growthSkills = [];
        
        if (targetRole.includes('senior') || targetRole.includes('lead') || targetRole.includes('manager')) {
          growthSkills.push(
            {
              skillName: 'Team Leadership',
              priority: 'Critical',
              rationale: 'Essential for senior/management roles to lead and mentor teams effectively',
              timeToAcquire: '3-6 months',
              learningPath: 'Leadership courses, mentoring junior developers, project management'
            },
            {
              skillName: 'Strategic Planning',
              priority: 'High', 
              rationale: 'Required to set technical direction and align with business goals',
              timeToAcquire: '2-4 months',
              learningPath: 'Business strategy courses, cross-functional collaboration'
            }
          );
        }
        
        if (targetRole.includes('product') || targetRole.includes('director') || targetRole.includes('vp')) {
          growthSkills.push(
            {
              skillName: 'Stakeholder Management',
              priority: 'Critical',
              rationale: 'Critical for product roles to manage expectations and drive alignment',
              timeToAcquire: '2-3 months', 
              learningPath: 'Communication workshops, executive presence training'
            },
            {
              skillName: 'Data-Driven Decision Making',
              priority: 'High',
              rationale: 'Essential for making informed product decisions and measuring success',
              timeToAcquire: '3-4 months',
              learningPath: 'Analytics courses, A/B testing, metrics frameworks'
            }
          );
        }

        if (targetRole.includes('ai') || targetRole.includes('ml') || targetRole.includes('data')) {
          growthSkills.push(
            {
              skillName: 'Machine Learning',
              priority: 'Critical',
              rationale: 'Core requirement for AI/ML roles to build and deploy models',
              timeToAcquire: '4-6 months',
              learningPath: 'ML courses, hands-on projects, model deployment experience'
            },
            {
              skillName: 'Python Programming',
              priority: 'High',
              rationale: 'Primary language for data science and ML engineering',
              timeToAcquire: '2-3 months',
              learningPath: 'Python fundamentals, data libraries (pandas, numpy, scikit-learn)'
            }
          );
        }

        return growthSkills.slice(0, 5); // Limit to top 5
      };

      const growthSkills = generateGrowthSkills();
      
      const marketInsights = {
        averageSalary: 'N/A (offline mode)',
        jobGrowthRate: 'N/A (offline mode)',
        topEmployers: ['LinkedIn Jobs', 'Indeed', 'Glassdoor'],
        emergingSkills: skillAnalysis
          .filter((x) => x.growthTrend === 'Growing')
          .slice(0, 3)
          .map((x) => x.skillName),
        roleTransitionSuccess: '75% with focused skill development'
      };
      
      const recommendations = [
        {
          title: 'Target Role-Critical Skills First',
          description: 'Focus on acquiring the most critical missing skills for your target role transition.',
          actionSteps: ['Identify top 2 critical skills from growth analysis', 'Create 90-day learning plan', 'Build portfolio projects demonstrating these skills'],
          timeframe: '90 days'
        },
        {
          title: 'Signal Role Readiness',
          description: 'Update your professional presence to reflect target role capabilities.',
          actionSteps: ['Rewrite LinkedIn summary for target role', 'Add skill keywords to resume', 'Share relevant content and insights'],
          timeframe: '30 days'
        },
        {
          title: 'Build Transition Portfolio',
          description: 'Create concrete evidence of your ability to perform in the target role.',
          actionSteps: ['Complete 2-3 projects showcasing target role skills', 'Document outcomes and impact', 'Get feedback from role incumbents'],
          timeframe: '120 days'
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
      
      return { skillAnalysis, growthSkills, skillGaps, recommendations, marketInsights, sourceLinks, fallback: true };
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
      // Store analysis in database with growth skills
      await supabaseClient
        .from('skill_analysis')
        .upsert({
          profile_id: profile.id,
          analysis_data: analysisResult.skillAnalysis,
          market_insights: {
            ...analysisResult.marketInsights,
            growthSkills: analysisResult.growthSkills || []
          },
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