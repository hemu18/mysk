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

    // Generate real-time market analysis
    const analysisPrompt = `As a career market analyst, provide a comprehensive skill analysis based on the following profile:

    Profile:
    - Current Role: ${profileData.currentRole || 'Not specified'}
    - Target Role: ${profileData.targetRole || 'Not specified'}
    - Industry: ${profileData.industry || 'Not specified'}
    - Experience Level: ${profileData.experienceLevel || 'Not specified'}
    
    Skills: ${skills.map((s: any) => `${s.skill_name} (Level: ${s.skill_level}/10)`).join(', ')}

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

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${openAIApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          { 
            role: 'system', 
            content: 'You are an expert career market analyst with access to current job market data. Provide realistic, data-driven insights. Always return valid JSON format.' 
          },
          { role: 'user', content: analysisPrompt }
        ],
        max_tokens: 2000,
        temperature: 0.3,
      }),
    });

    const data = await response.json();
    
    if (!response.ok) {
      console.error('OpenAI API error:', data);
      throw new Error(data.error?.message || 'Failed to analyze skills');
    }

    let analysisResult;
    try {
      const raw = data?.choices?.[0]?.message?.content || '';
      // Strip code fences if present and extract JSON object safely
      const cleaned = raw.replace(/```json|```/g, '').trim();
      const start = cleaned.indexOf('{');
      const end = cleaned.lastIndexOf('}');
      const jsonText = start >= 0 && end > start ? cleaned.substring(start, end + 1) : cleaned;
      analysisResult = JSON.parse(jsonText);
    } catch (parseError) {
      console.error('Failed to parse JSON response:', data?.choices?.[0]?.message?.content);
      throw new Error('Invalid analysis format received');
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