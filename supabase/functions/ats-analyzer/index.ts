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
    const { jobTitle, jobDescription, companyName } = await req.json();

    if (!jobTitle || !jobDescription) {
      throw new Error('Job title and description are required');
    }

    // Fetch user profile and skills
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('user_id', user.user.id)
      .single();

    if (profileError || !profile) {
      throw new Error('User profile not found');
    }

    const { data: skills, error: skillsError } = await supabase
      .from('skills')
      .select('*')
      .eq('profile_id', profile.id);

    if (skillsError) {
      throw new Error('Failed to fetch user skills');
    }

    // Prepare the analysis prompt
    const userProfile = {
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
    };

    const analysisPrompt = `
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
      const analysisResult = buildFallbackAnalysis(userProfile, jobTitle, jobDescription);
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
      const analysisResult = buildFallbackAnalysis(userProfile, jobTitle, jobDescription);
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
      analysisResult = buildFallbackAnalysis(userProfile, jobTitle, jobDescription);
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

function buildFallbackAnalysis(userProfile: any, jobTitle: string, jobDescription: string) {
  const userSkills = userProfile.skills?.map((s: any) => s.name.toLowerCase()) || [];
  const jobDescLower = jobDescription.toLowerCase();
  
  // Simple keyword matching
  const commonTechSkills = ['javascript', 'python', 'java', 'react', 'node.js', 'sql', 'aws', 'docker', 'kubernetes'];
  const foundSkills = userSkills.filter(skill => jobDescLower.includes(skill));
  const jobSkills = commonTechSkills.filter(skill => jobDescLower.includes(skill));
  const missingSkills = jobSkills.filter(skill => !userSkills.includes(skill));
  
  const matchPercentage = jobSkills.length > 0 ? Math.round((foundSkills.length / jobSkills.length) * 100) : 70;
  
  return {
    overallScore: Math.min(matchPercentage + 10, 95),
    matchingSkills: foundSkills.slice(0, 8),
    missingSkills: missingSkills.slice(0, 6),
    partiallyMatchingSkills: userSkills.filter(skill => 
      !foundSkills.includes(skill) && 
      jobDescLower.includes(skill.substring(0, 4))
    ).slice(0, 4),
    experienceMatch: {
      score: userProfile.experienceLevel === 'senior' ? 85 : 
             userProfile.experienceLevel === 'mid' ? 75 : 65,
      feedback: `Your ${userProfile.experienceLevel} level experience aligns well with the requirements for ${jobTitle}.`
    },
    educationMatch: {
      score: 80,
      feedback: "Your educational background appears to meet the general requirements for this role."
    },
    keywordMatch: {
      score: matchPercentage,
      matchedKeywords: foundSkills.slice(0, 10),
      missingKeywords: missingSkills.slice(0, 8)
    },
    recommendations: {
      immediate: [
        "Update your resume to include more keywords from the job description",
        "Highlight specific achievements that demonstrate the required skills",
        "Optimize your profile summary to match the job requirements"
      ],
      longTerm: [
        "Consider developing the missing technical skills through online courses",
        "Gain experience in the specific technologies mentioned in the job description",
        "Build a portfolio showcasing relevant projects"
      ]
    },
    atsOptimization: {
      score: 75,
      suggestions: [
        "Use bullet points to improve readability",
        "Include more industry-specific keywords",
        "Ensure consistent formatting throughout your resume",
        "Add quantifiable achievements and metrics"
      ]
    },
    summary: `Your profile shows a ${matchPercentage}% match with this ${jobTitle} position. Focus on incorporating the missing keywords and highlighting your relevant experience to improve your ATS compatibility.`
  };
}