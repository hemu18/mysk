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

    const { profileData, contentType } = await req.json();

    let prompt = '';
    if (contentType === 'bio') {
      prompt = `Based on the following professional profile information, write a compelling and professional bio (100-150 words):
      
      Name: ${profileData.name}
      Current Role: ${profileData.currentRole || 'Not specified'}
      Target Role: ${profileData.targetRole || 'Not specified'}
      Industry: ${profileData.industry || 'Not specified'}
      Experience Level: ${profileData.experienceLevel || 'Not specified'}
      Skills: ${profileData.skills?.join(', ') || 'Not specified'}
      
      The bio should be engaging, highlight key strengths, and be suitable for LinkedIn or professional websites.`;
    } else if (contentType === 'career_goals') {
      prompt = `Based on the following professional profile information, create specific and actionable career goals (3-5 goals):
      
      Name: ${profileData.name}
      Current Role: ${profileData.currentRole || 'Not specified'}
      Target Role: ${profileData.targetRole || 'Not specified'}
      Industry: ${profileData.industry || 'Not specified'}
      Experience Level: ${profileData.experienceLevel || 'Not specified'}
      Skills: ${profileData.skills?.join(', ') || 'Not specified'}
      
      Provide clear, measurable career goals that align with their target role and industry. Format as a bulleted list.`;
    }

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
            content: 'You are a professional career coach and content writer. Provide high-quality, personalized content based on the user\'s profile information.' 
          },
          { role: 'user', content: prompt }
        ],
        max_tokens: 500,
        temperature: 0.7,
      }),
    });

    const data = await response.json();
    
    if (!response.ok) {
      console.error('OpenAI API error:', data);
      throw new Error(data.error?.message || 'Failed to generate content');
    }

    const generatedContent = data.choices[0].message.content;

    return new Response(JSON.stringify({ 
      success: true, 
      content: generatedContent,
      contentType 
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Error in generate-profile-content function:', error);
    return new Response(JSON.stringify({ 
      success: false, 
      error: error.message 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});