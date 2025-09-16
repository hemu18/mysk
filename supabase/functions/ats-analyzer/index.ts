import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.7.1';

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
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!openAIApiKey) {
      throw new Error('OpenAI API key not configured');
    }

    if (!supabaseUrl || !supabaseServiceKey) {
      throw new Error('Supabase configuration missing');
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get user from request
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      throw new Error('No authorization header');
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: user, error: userError } = await supabase.auth.getUser(token);
    
    if (userError || !user.user) {
      throw new Error('Invalid user token');
    }

    // Get request body
    const { jobTitle, jobDescription, companyName, resumeText } = await req.json();

    if (!jobTitle || !jobDescription) {
      throw new Error('Job title and description are required');
    }

    // If resumeText not provided, fetch user profile and skills
    let userProfile: any = null;

    if (!resumeText) {
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', user.user.id)
        .maybeSingle();

      if (profileError) {
        throw new Error('Failed to fetch user profile');
      }

      const { data: skills, error: skillsError } = await supabase
        .from('skills')
        .select('*')
        .eq('profile_id', profile?.id);

      if (skillsError) {
        throw new Error('Failed to fetch user skills');
      }

      userProfile = profile ? {
        name: profile.name,
        currentRole: profile.current_role,
        targetRole: profile.target_role,
        experienceLevel: profile.experience_level,
        industry: profile.industry,
        bio: profile.bio,
        careerGoals: profile.career_goals,
        skills: skills?.map(s => ({ name: s.skill_name, level: s.skill_level })) || [],
        currentLocation: profile.current_location,
        preferredLocations: profile.preferred_locations
      } : null;
    }

    const analysisPrompt = resumeText && resumeText.trim().length > 0 ? `
As an expert ATS (Applicant Tracking System) analyzer and career consultant, perform a comprehensive analysis comparing this RESUME TEXT against the provided job description.

RESUME TEXT:
${resumeText}

JOB DETAILS:
Company: ${companyName || 'Company'}
Job Title: ${jobTitle}
Job Description: ${jobDescription}

Please provide a detailed ATS analysis in the following JSON format:

{
  "overallScore": number (0-100),
  "matchingSkills": ["skill1", "skill2"],
  "missingSkills": ["skill1", "skill2"],
  "partiallyMatchingSkills": ["skill1", "skill2"],
  "experienceMatch": {
    "score": number (0-100),
    "feedback": "detailed feedback about experience alignment"
  },
  "educationMatch": {
    "score": number (0-100),
    "feedback": "detailed feedback about education alignment"
  },
  "keywordMatch": {
    "score": number (0-100),
    "matchedKeywords": ["keyword1", "keyword2"],
    "missingKeywords": ["keyword1", "keyword2"]
  },
  "recommendations": {
    "immediate": ["actionable recommendation 1", "actionable recommendation 2"],
    "longTerm": ["long-term strategy 1", "long-term strategy 2"]
  },
  "atsOptimization": {
    "score": number (0-100),
    "suggestions": ["ATS optimization tip 1", "ATS optimization tip 2"]
  },
  "summary": "A comprehensive 2-3 sentence summary of the analysis"
}

Focus on:
1. Technical skills alignment with job requirements
2. Experience level and years of experience match
3. Industry relevance and domain expertise
4. Keyword density and ATS compatibility
5. Geographic location considerations
6. Specific actionable recommendations for improvement
7. ATS-friendly formatting and keyword optimization tips

Be honest in your assessment but constructive in your recommendations.
` : `
As an expert ATS (Applicant Tracking System) analyzer and career consultant, perform a comprehensive analysis comparing this user's profile against the provided job description.

USER PROFILE:
${JSON.stringify(userProfile, null, 2)}

JOB DETAILS:
Company: ${companyName || 'Company'}
Job Title: ${jobTitle}
Job Description: ${jobDescription}

Please provide a detailed ATS analysis in the following JSON format:

{
  "overallScore": number (0-100),
  "matchingSkills": ["skill1", "skill2"],
  "missingSkills": ["skill1", "skill2"],
  "partiallyMatchingSkills": ["skill1", "skill2"],
  "experienceMatch": {
    "score": number (0-100),
    "feedback": "detailed feedback about experience alignment"
  },
  "educationMatch": {
    "score": number (0-100),
    "feedback": "detailed feedback about education alignment"
  },
  "keywordMatch": {
    "score": number (0-100),
    "matchedKeywords": ["keyword1", "keyword2"],
    "missingKeywords": ["keyword1", "keyword2"]
  },
  "recommendations": {
    "immediate": ["actionable recommendation 1", "actionable recommendation 2"],
    "longTerm": ["long-term strategy 1", "long-term strategy 2"]
  },
  "atsOptimization": {
    "score": number (0-100),
    "suggestions": ["ATS optimization tip 1", "ATS optimization tip 2"]
  },
  "summary": "A comprehensive 2-3 sentence summary of the analysis"
}

Focus on:
1. Technical skills alignment with job requirements
2. Experience level and years of experience match
3. Industry relevance and domain expertise
4. Keyword density and ATS compatibility
5. Geographic location considerations
6. Specific actionable recommendations for improvement
7. ATS-friendly formatting and keyword optimization tips

Be honest in your assessment but constructive in your recommendations.
`;

    console.log('Making OpenAI API request for ATS analysis');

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
            content: 'You are an expert ATS analyzer and career consultant. Always respond with valid JSON that matches the requested format exactly.'
          },
          {
            role: 'user',
            content: analysisPrompt
          }
        ],
        temperature: 0.7,
        max_tokens: 2000,
      }),
    });

    const openAIData = await response.json();
    console.log('OpenAI response received:', JSON.stringify(openAIData, null, 2));

    if (!response.ok) {
      console.error('OpenAI API error:', openAIData);
      const analysisResult = buildFallbackAnalysis(userProfile, jobTitle, jobDescription, resumeText);
      console.log('Returning fallback analysis due to OpenAI error');
      return new Response(JSON.stringify({
        success: true,
        analysis: analysisResult,
        fallback: true,
        reason: openAIData.error?.message || 'OpenAI request failed'
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (!openAIData.choices || !openAIData.choices[0] || !openAIData.choices[0].message) {
      console.error('Invalid OpenAI response structure:', openAIData);
      const analysisResult = buildFallbackAnalysis(userProfile, jobTitle, jobDescription, resumeText);
      return new Response(JSON.stringify({ success: true, analysis: analysisResult, fallback: true, reason: 'Invalid OpenAI response structure' }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    let analysisResult;
    try {
      const content = openAIData.choices[0].message.content;
      console.log('OpenAI content to parse:', content);
      
      // Clean the content in case there are markdown code blocks
      const cleanContent = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      analysisResult = JSON.parse(cleanContent);
      
      console.log('Successfully parsed analysis result');
    } catch (parseError) {
      console.error('Failed to parse OpenAI response:', parseError);
      console.error('Raw content:', openAIData.choices[0].message.content);
      
      // Fallback analysis
      console.log('Using fallback analysis');
      analysisResult = buildFallbackAnalysis(userProfile, jobTitle, jobDescription, resumeText);
    }

    console.log('Analysis completed successfully');

    return new Response(JSON.stringify({ 
      success: true, 
      analysis: analysisResult 
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('Error in ATS analyzer:', error);
    console.error('Error stack:', error.stack);
    
    return new Response(JSON.stringify({ 
      error: error.message,
      success: false,
      debug: {
        timestamp: new Date().toISOString(),
        errorType: error.constructor.name
      }
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

function buildFallbackAnalysis(userProfile: any | null, jobTitle: string, jobDescription: string, resumeText?: string) {
  const jobDescLower = jobDescription.toLowerCase();
  const commonTechSkills = [
    'javascript','python','java','react','node','sql','aws','docker','kubernetes','typescript','graphql','go','ruby','c#','azure','gcp','redis','postgres','mongodb','nlp','ml','ai','html','css','tailwind','next.js','react native'
  ];
  const softSkills = ['communication','leadership','teamwork','problem solving','agile','scrum','stakeholder','mentoring','presentation'];

  const extractSkillsFromText = (text: string) => {
    const lower = text.toLowerCase();
    const hits = new Set<string>();
    [...commonTechSkills, ...softSkills].forEach((s) => {
      if (lower.includes(s)) hits.add(s);
    });
    return Array.from(hits);
  };

  const candidateSkills = resumeText && resumeText.trim().length > 0
    ? extractSkillsFromText(resumeText)
    : (userProfile?.skills?.map((s: any) => String(s.name).toLowerCase()) || []);

  const jobSkills = [...new Set([...commonTechSkills, ...softSkills].filter((s) => jobDescLower.includes(s)))];
  const foundSkills = jobSkills.filter((s) => candidateSkills.includes(s));
  const missingSkills = jobSkills.filter((s) => !candidateSkills.includes(s));

  const matchPercentage = jobSkills.length > 0 ? Math.round((foundSkills.length / jobSkills.length) * 100) : 70;

  const experienceLevel = userProfile?.experienceLevel || 'mid';

  return {
    overallScore: Math.min(matchPercentage + 10, 95),
    matchingSkills: foundSkills.slice(0, 12),
    missingSkills: missingSkills.slice(0, 10),
    partiallyMatchingSkills: candidateSkills.filter(skill =>
      !foundSkills.includes(skill) && jobDescLower.includes(skill.substring(0, Math.min(4, skill.length)))
    ).slice(0, 6),
    experienceMatch: {
      score: experienceLevel === 'senior' ? 85 : experienceLevel === 'mid' ? 75 : experienceLevel === 'executive' ? 90 : 65,
      feedback: `Based on available information${resumeText ? ' in your resume' : ''}, your experience appears ${matchPercentage >= 70 ? 'well' : 'partially'} aligned with ${jobTitle}.`
    },
    educationMatch: {
      score: 80,
      feedback: 'Your educational background appears to meet the general requirements for this role.'
    },
    keywordMatch: {
      score: matchPercentage,
      matchedKeywords: foundSkills.slice(0, 10),
      missingKeywords: missingSkills.slice(0, 10)
    },
    recommendations: {
      immediate: [
        'Tailor the resume headline to mirror the job title and top keywords',
        'Add quantified achievements highlighting required skills',
        'Mirror wording for 4-6 critical keywords from the JD in your resume summary and experience bullets'
      ],
      longTerm: [
        'Develop missing technical skills through focused projects/courses',
        'Build portfolio examples demonstrating the required technologies',
        'Collect metrics and impact statements for recent roles'
      ]
    },
    atsOptimization: {
      score: Math.min(75, Math.max(55, matchPercentage)),
      suggestions: [
        'Use simple section headings (Experience, Education, Skills)',
        'Avoid tables, text boxes, and images; use plain text',
        'Include acronyms and full forms (e.g., AWS – Amazon Web Services)'
      ]
    },
    summary: `Estimated ${matchPercentage}% match for the ${jobTitle} role. Focus on incorporating missing keywords and aligning your bullets to JD requirements to improve ATS compatibility.`
  };
}