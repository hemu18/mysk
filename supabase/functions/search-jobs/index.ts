import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    console.log('Search-jobs function called');
    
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

    const { targetCompanies, targetRoles, userSkills, experienceLevel, currentLocation, preferredLocations } = await req.json();

    console.log('Job search request:', { targetCompanies, targetRoles, experienceLevel, currentLocation });

    // Determine locations to search (prefer preferredLocations, then currentLocation)
    const normalizedPreferred = Array.isArray(preferredLocations)
      ? preferredLocations.filter((s: string) => typeof s === 'string' && s.trim().length > 0)
      : [];
    const searchLocations: string[] = normalizedPreferred.length
      ? normalizedPreferred.slice(0, 3)
      : (currentLocation ? [currentLocation] : []);
    console.log('Using search locations:', searchLocations);
    // Check if JSearch/RapidAPI is configured
    const rapidApiKey = Deno.env.get('RAPIDAPI_KEY');
    
    if (!rapidApiKey) {
      console.log('RapidAPI key not configured, returning empty results');
      return new Response(JSON.stringify({
        success: true,
        results: []
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const results = [];
    
    // Search each target company
    for (const company of targetCompanies) {
      console.log(`Searching jobs for ${company} using JSearch...`);
      
      const matchingJobs = [];
      
      try {
        // Search for each target role
        for (const role of targetRoles.slice(0, 2)) { // Limit to 2 roles per company
          const query = `${role.replace('-', ' ')} ${company}`.trim();
          let foundForRole = false;

          // Search across preferred locations (or currentLocation). If none, do a generic search (by country if derivable)
          const locs = searchLocations.length ? searchLocations.slice(0, 3) : [undefined as unknown as string];
          for (const loc of locs) {
            const jsearchUrl = 'https://jsearch.p.rapidapi.com/search';
            const params = new URLSearchParams({
              query: query,
              page: '1',
              num_pages: '1',
              employment_types: 'FULLTIME,PARTTIME,CONTRACTOR',
            });

            const countryParam = getCountryParamFromLocation(loc || currentLocation);
            if (countryParam) params.set('country', countryParam);
            if (loc) params.set('location', loc);

            console.log(`Searching JSearch for: ${query} ${loc ? `in ${loc}` : countryParam ? `(country=${countryParam})` : ''}`);

            const response = await fetch(`${jsearchUrl}?${params}`, {
              method: 'GET',
              headers: {
                'X-RapidAPI-Key': rapidApiKey,
                'X-RapidAPI-Host': 'jsearch.p.rapidapi.com',
              },
            });
            
            if (!response.ok) {
              console.error(`JSearch API error: ${response.status} ${response.statusText}`);
              continue;
            }

            const data = await response.json();
            console.log(`JSearch response for ${query} ${loc ? `(${loc})` : ''}: ${data.data?.length || 0} jobs found`);

            if (data.status === 'OK' && data.data && data.data.length > 0) {
              // Filter by company first
              const byCompany = data.data.filter((job: any) => {
                const jobCompany = (job.employer_name || '').toLowerCase();
                return jobCompany.includes(company.toLowerCase()) || company.toLowerCase().includes(jobCompany);
              });

              // Strictly filter by location when user specified preferred/current locations; allow remote anywhere
              const filteredByLocation = (searchLocations.length > 0)
                ? byCompany.filter((job: any) => {
                    const jobLoc = `${job.job_city || ''}, ${job.job_state || ''}, ${job.job_country || ''}`.toLowerCase();
                    const isRemote = job.job_is_remote === true || /remote/.test(`${job.job_title || ''} ${job.job_description || ''}`.toLowerCase());
                    if (isRemote) return true;
                    return searchLocations.some((pl: string) => {
                      const plLower = pl.toLowerCase();
                      return jobLoc.includes(plLower) ||
                             (plLower.includes('india') && (job.job_country || '').toLowerCase().includes('india'));
                    });
                  })
                : byCompany;

              const mappedJobs = filteredByLocation
                .slice(0, 5)
                .map((job: any) => {
                  const applyUrl = job.job_apply_link || job.job_google_link || '#';
                  let sourceHost = 'jsearch';
                  try {
                    const u = new URL(applyUrl);
                    sourceHost = u.hostname.replace(/^www\./, '') || sourceHost;
                  } catch {}
                  const locText = job.job_city && job.job_state
                    ? `${job.job_city}, ${job.job_state}`
                    : (job.job_country || currentLocation || 'Remote');
                  const mapped: any = {
                    id: `jsearch-${company}-${job.job_id || Math.random()}`,
                    title: job.job_title || role,
                    company: job.employer_name || company,
                    location: locText,
                    type: (job.job_employment_type || '').toString().toLowerCase() || 'full-time',
                    experience_level: experienceLevel,
                    salary_range: job.job_min_salary && job.job_max_salary 
                      ? `$${Math.round(job.job_min_salary/1000)}K - $${Math.round(job.job_max_salary/1000)}K`
                      : 'Competitive salary',
                    required_skills: extractSkillsFromText(job.job_description || '').slice(0, 5),
                    preferred_skills: extractSkillsFromText((job.job_highlights?.Responsibilities || []).join(' ') || '').slice(0, 5),
                    description: job.job_description || `${job.job_title} at ${job.employer_name}`,
                    posted_date: job.job_posted_at_datetime_utc
                      ? new Date(job.job_posted_at_datetime_utc).toISOString().split('T')[0]
                      : new Date().toISOString().split('T')[0],
                    match_score: 0,
                    source: sourceHost,
                    apply_url: applyUrl
                  };
                  mapped.match_score = calculateMatchScore(mapped, userSkills, targetRoles, currentLocation, preferredLocations);
                  return mapped;
                });

              if (mappedJobs.length > 0) {
                matchingJobs.push(...mappedJobs);
                foundForRole = true;
              }
            }
          }
          // Fallback if nothing found for this role in specified locations
          if (!foundForRole) {
            try {
              const jsearchUrl = 'https://jsearch.p.rapidapi.com/search';
              const params = new URLSearchParams({
                query: `${role.replace('-', ' ')} ${company}`.trim(),
                page: '1',
                num_pages: '1',
                employment_types: 'FULLTIME,PARTTIME,CONTRACTOR',
              });
              const countryParam = getCountryParamFromLocation((searchLocations[0] || currentLocation));
              if (countryParam) params.set('country', countryParam);
              const resp = await fetch(`${jsearchUrl}?${params}`, {
                method: 'GET',
                headers: { 'X-RapidAPI-Key': rapidApiKey, 'X-RapidAPI-Host': 'jsearch.p.rapidapi.com' },
              });
              if (resp.ok) {
                const data2 = await resp.json();
                const byCompany2 = (data2.data || []).filter((job: any) => {
                  const jobCompany = (job.employer_name || '').toLowerCase();
                  return jobCompany.includes(company.toLowerCase()) || company.toLowerCase().includes(jobCompany);
                });
                const inCountry = byCompany2.filter((job: any) => {
                  const isRemote = job.job_is_remote === true || /remote/.test(`${job.job_title || ''} ${job.job_description || ''}`.toLowerCase());
                  if (isRemote) return true;
                  const country = (job.job_country || '').toLowerCase();
                  const cpl = (countryParam || '').toLowerCase();
                  return cpl ? country.includes(cpl) : true;
                });
                const mappedFallback = inCountry.slice(0, 5).map((job: any) => {
                  const applyUrl = job.job_apply_link || job.job_google_link || '#';
                  let sourceHost = 'jsearch';
                  try { const u = new URL(applyUrl); sourceHost = u.hostname.replace(/^www\./, '') || sourceHost; } catch {}
                  const locText = job.job_city && job.job_state ? `${job.job_city}, ${job.job_state}` : (job.job_country || currentLocation || 'Remote');
                  const mapped: any = {
                    id: `jsearch-${company}-${job.job_id || Math.random()}`,
                    title: job.job_title || role,
                    company: job.employer_name || company,
                    location: locText,
                    type: (job.job_employment_type || '').toString().toLowerCase() || 'full-time',
                    experience_level: experienceLevel,
                    salary_range: job.job_min_salary && job.job_max_salary ? `$${Math.round(job.job_min_salary/1000)}K - $${Math.round(job.job_max_salary/1000)}K` : 'Competitive salary',
                    required_skills: extractSkillsFromText(job.job_description || '').slice(0, 5),
                    preferred_skills: extractSkillsFromText((job.job_highlights?.Responsibilities || []).join(' ') || '').slice(0, 5),
                    description: job.job_description || `${job.job_title} at ${job.employer_name}`,
                    posted_date: job.job_posted_at_datetime_utc ? new Date(job.job_posted_at_datetime_utc).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
                    match_score: 0,
                    source: sourceHost,
                    apply_url: applyUrl
                  };
                  mapped.match_score = calculateMatchScore(mapped, userSkills, targetRoles, currentLocation, preferredLocations);
                  return mapped;
                });
                if (mappedFallback.length > 0) {
                  matchingJobs.push(...mappedFallback);
                  foundForRole = true;
                }
              }
            } catch (e) {
              console.error('Fallback search error:', e);
            }
          }
        }
        
      } catch (error) {
        console.error(`Error searching for ${company}:`, error);
      }

      // Calculate skills gap
      const allRequiredSkills = [...new Set(matchingJobs.flatMap(job => job.required_skills))];
      const allPreferredSkills = [...new Set(matchingJobs.flatMap(job => job.preferred_skills))];
      
      const userSkillsLower = userSkills.map((s: string) => s.toLowerCase());
      const missingSkills = allRequiredSkills.filter(skill => 
        !userSkillsLower.includes(skill.toLowerCase())
      );
      const skillsToImprove = allPreferredSkills.filter(skill => 
        !userSkillsLower.includes(skill.toLowerCase())
      );

      results.push({
        company,
        total_openings: matchingJobs.length,
        matching_roles: matchingJobs.sort((a, b) => b.match_score - a.match_score),
        skills_gap: {
          missing_skills: missingSkills.slice(0, 5),
          skills_to_improve: skillsToImprove.slice(0, 5)
        }
      });
    }

    console.log(`Final results: ${results.reduce((sum, r) => sum + r.matching_roles.length, 0)} jobs across ${results.length} companies`);

    return new Response(JSON.stringify({ success: true, results }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('Search error:', error);
    return new Response(JSON.stringify({ 
      success: false, 
      error: error.message 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

// Helper function to extract skills from text
function extractSkillsFromText(text: string): string[] {
  const commonSkills = [
    'Product Management', 'Leadership', 'Strategy', 'Analytics', 'Agile', 'Scrum',
    'JavaScript', 'Python', 'SQL', 'AWS', 'React', 'Node.js', 'Docker', 'Kubernetes',
    'Machine Learning', 'Data Science', 'UI/UX', 'Project Management', 'Communication',
    'Stakeholder Management', 'Go-to-Market', 'Customer Research', 'A/B Testing'
  ];
  
  const lowerText = text.toLowerCase();
  return commonSkills.filter(skill => 
    lowerText.includes(skill.toLowerCase())
  );
}

// Helper: derive country name parameter from a location string (as expected by JSearch)
function getCountryParamFromLocation(location?: string): string | undefined {
  if (!location) return undefined;
  const l = location.toLowerCase();
  if (l.includes('india') || /\bin\b/.test(l)) return 'India';
  if (l.includes('united states') || l.includes('usa') || /\bus\b/.test(l)) return 'United States';
  if (l.includes('united kingdom') || l.includes('uk') || l.includes('england')) return 'United Kingdom';
  if (l.includes('canada')) return 'Canada';
  if (l.includes('australia')) return 'Australia';
  return undefined;
}

// Removed duplicate calculateMatchScore (consolidated below)

// Mock LinkedIn job search
async function searchLinkedInJobs(company: string, targetRoles: string[]): Promise<JobOpening[]> {
  await new Promise(resolve => setTimeout(resolve, 200));
  return generateMockLinkedInJobs(company, targetRoles);
}

// Mock Indeed job search
async function searchIndeedJobs(company: string, targetRoles: string[]): Promise<JobOpening[]> {
  await new Promise(resolve => setTimeout(resolve, 300));
  return generateMockIndeedJobs(company, targetRoles);
}

// Mock Glassdoor job search
async function searchGlassdoorJobs(company: string, targetRoles: string[]): Promise<JobOpening[]> {
  await new Promise(resolve => setTimeout(resolve, 250));
  return generateMockGlassdoorJobs(company, targetRoles);
}

function generateMockLinkedInJobs(company: string, targetRoles: string[]): JobOpening[] {
  const jobs: JobOpening[] = [];
  const jobCount = Math.floor(Math.random() * 5) + 3; // 3-7 jobs
  
  for (let i = 0; i < jobCount; i++) {
    const role = targetRoles[Math.floor(Math.random() * targetRoles.length)];
    jobs.push({
      id: `linkedin-${company}-${i}`,
      title: generateJobTitle(role),
      company: company,
      location: getCompanyLocation(company),
      type: "full-time",
      experience_level: "senior",
      salary_range: getSalaryRange(company, role),
      required_skills: getRequiredSkills(role),
      preferred_skills: getPreferredSkills(role),
      description: `${generateJobTitle(role)} position at ${company}. Join our team and make an impact with cutting-edge technology.`,
      posted_date: formatDate(new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000)),
      match_score: 0, // Will be calculated later
      source: "LinkedIn",
      apply_url: `https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(generateJobTitle(role) + ' ' + company)}`
    });
  }
  
  return jobs;
}

function generateMockIndeedJobs(company: string, targetRoles: string[]): JobOpening[] {
  const jobs: JobOpening[] = [];
  const jobCount = Math.floor(Math.random() * 4) + 3; // 3-6 jobs
  
  for (let i = 0; i < jobCount; i++) {
    const role = targetRoles[Math.floor(Math.random() * targetRoles.length)];
    jobs.push({
      id: `indeed-${company}-${i}`,
      title: generateJobTitle(role),
      company: company,
      location: getCompanyLocation(company),
      type: Math.random() > 0.7 ? "contract" : "full-time",
      experience_level: "mid",
      salary_range: getSalaryRange(company, role),
      required_skills: getRequiredSkills(role),
      preferred_skills: getPreferredSkills(role),
      description: `Exciting ${generateJobTitle(role)} opportunity at ${company}. We're looking for talented individuals to drive innovation.`,
      posted_date: formatDate(new Date(Date.now() - Math.random() * 14 * 24 * 60 * 60 * 1000)),
      match_score: 0,
      source: "Indeed",
      apply_url: `https://www.indeed.com/jobs?q=${encodeURIComponent(generateJobTitle(role) + ' ' + company)}`
    });
  }
  
  return jobs;
}

function generateMockGlassdoorJobs(company: string, targetRoles: string[]): JobOpening[] {
  const jobs: JobOpening[] = [];
  const jobCount = Math.floor(Math.random() * 3) + 2; // 2-4 jobs
  
  for (let i = 0; i < jobCount; i++) {
    const role = targetRoles[Math.floor(Math.random() * targetRoles.length)];
    jobs.push({
      id: `glassdoor-${company}-${i}`,
      title: generateJobTitle(role),
      company: company,
      location: getCompanyLocation(company),
      type: "full-time",
      experience_level: "senior",
      salary_range: getSalaryRange(company, role),
      required_skills: getRequiredSkills(role),
      preferred_skills: getPreferredSkills(role),
      description: `Join ${company} as a ${generateJobTitle(role)}. Great benefits, competitive salary, and growth opportunities.`,
      posted_date: formatDate(new Date(Date.now() - Math.random() * 10 * 24 * 60 * 60 * 1000)),
      match_score: 0,
      source: "Glassdoor",
      apply_url: `https://www.glassdoor.com/Job/jobs.htm?sc.keyword=${encodeURIComponent(generateJobTitle(role) + ' ' + company)}`
    });
  }
  
  return jobs;
}

function generateJobTitle(role: string): string {
  const roleMap: Record<string, string[]> = {
    // Engineering
    "senior-software-engineer": ["Senior Software Engineer", "Senior Software Developer", "Staff Software Engineer"],
    "product-manager": ["Product Manager", "Senior Product Manager", "Principal Product Manager"],
    "data-scientist": ["Data Scientist", "Senior Data Scientist", "Lead Data Scientist"],
    "frontend-developer": ["Frontend Developer", "Senior Frontend Engineer", "UI Engineer"],
    "backend-developer": ["Backend Developer", "Backend Engineer", "API Developer"],
    "fullstack-developer": ["Full Stack Developer", "Full Stack Engineer", "Software Engineer"],
    // Product leadership roles
    "vp-product": ["VP of Product", "Vice President of Product", "VP Product Management"],
    "head-of-product": ["Head of Product", "Head of Product Management", "Product Lead"],
    "director-product": ["Director of Product", "Director of Product Management", "Product Director"],
    "senior-director-product": ["Senior Director of Product", "Sr. Director Product Management", "Senior Director, Product"],
    "chief-product-officer": ["Chief Product Officer", "CPO"]
  };
  
  const titles = roleMap[role] || ["Product Manager", "Product Management Lead", "Product Leader"];
  return titles[Math.floor(Math.random() * titles.length)];
}

function getCompanyLocation(company: string): string {
  const locations: Record<string, string[]> = {
    "google": ["Mountain View, CA", "New York, NY", "Bangalore, India", "Hyderabad, India", "Gurugram, India", "Remote"],
    "microsoft": ["Redmond, WA", "Seattle, WA", "Bangalore, India", "Hyderabad, India", "Noida, India", "Remote"],
    "apple": ["Cupertino, CA", "Bangalore, India", "Hyderabad, India", "Remote"],
    "amazon": ["Seattle, WA", "Bangalore, India", "Hyderabad, India", "Chennai, India", "Pune, India", "Remote"],
    "meta": ["Menlo Park, CA", "Bangalore, India", "Hyderabad, India", "Remote"],
    "netflix": ["Los Gatos, CA", "Mumbai, India", "Remote"],
    "salesforce": ["San Francisco, CA", "Hyderabad, India", "Bangalore, India", "Remote"],
    "uber": ["San Francisco, CA", "Bangalore, India", "Hyderabad, India", "Remote"],
    "airbnb": ["San Francisco, CA", "Gurugram, India", "Remote"],
    "spotify": ["New York, NY", "Mumbai, India", "Remote"],
    "dropbox": ["San Francisco, CA", "Bangalore, India", "Remote"],
    "slack": ["San Francisco, CA", "Pune, India", "Remote"],
    "zoom": ["San Jose, CA", "Chennai, India", "Remote"],
    "surveymonkey": ["San Mateo, CA", "Bangalore, India", "Remote"],
    "optum": ["Minneapolis, MN", "Hyderabad, India", "Gurugram, India", "Remote"]
  };
  
  const companyLocations = locations[company.toLowerCase()] || [
    "Bangalore, India",
    "Hyderabad, India",
    "Gurugram, India",
    "Noida, India",
    "Pune, India",
    "Mumbai, India",
    "Chennai, India",
    "New Delhi, India",
    "Remote"
  ];
  return companyLocations[Math.floor(Math.random() * companyLocations.length)];
}

function getSalaryRange(company: string, role: string): string {
  const baseSalaries: Record<string, [number, number]> = {
    "google": [180000, 350000],
    "microsoft": [160000, 320000],
    "apple": [170000, 340000],
    "amazon": [150000, 300000],
    "meta": [190000, 380000],
    "netflix": [200000, 400000]
  };
  
  const [min, max] = baseSalaries[company.toLowerCase()] || [120000, 250000];
  return `$${min.toLocaleString()} - $${max.toLocaleString()}`;
}

function getRequiredSkills(role: string): string[] {
  const skillMap: Record<string, string[]> = {
    "senior-software-engineer": ["JavaScript", "Python", "System Design", "APIs", "Database Design"],
    "product-manager": ["Product Strategy", "Analytics", "User Research", "Roadmapping", "Stakeholder Management"],
    "data-scientist": ["Python", "SQL", "Machine Learning", "Statistics", "Data Visualization"],
    "frontend-developer": ["React", "JavaScript", "CSS", "HTML", "UI/UX Design"],
    "backend-developer": ["Python", "Java", "APIs", "Database Design", "System Architecture"],
    "fullstack-developer": ["JavaScript", "React", "Node.js", "Database Design", "APIs"]
  };
  
  return skillMap[role] || ["JavaScript", "Python", "Problem Solving", "Teamwork"];
}

function getPreferredSkills(role: string): string[] {
  const skillMap: Record<string, string[]> = {
    "senior-software-engineer": ["AWS", "Docker", "Kubernetes", "GraphQL", "TypeScript"],
    "product-manager": ["SQL", "A/B Testing", "Figma", "Jira", "Customer Success"],
    "data-scientist": ["AWS", "TensorFlow", "PyTorch", "Spark", "Tableau"],
    "frontend-developer": ["TypeScript", "Next.js", "GraphQL", "Testing", "Performance Optimization"],
    "backend-developer": ["AWS", "Docker", "Redis", "Microservices", "GraphQL"],
    "fullstack-developer": ["TypeScript", "AWS", "Docker", "Testing", "DevOps"]
  };
  
  return skillMap[role] || ["Git", "Agile", "Communication", "Leadership"];
}

function getLocationMatchScore(jobLocation: string, currentLocation?: string, preferredLocations?: string[]): number {
  if (!currentLocation && !preferredLocations) return 0;
  
  const jl = jobLocation.toLowerCase();
  const curr = currentLocation?.toLowerCase();
  // Perfect match with current city or country
  if (curr && (jl.includes(curr) || (curr.includes('india') && jl.includes('india')))) {
    return 100;
  }
  
  // Match with preferred locations (city or country)
  if (preferredLocations && preferredLocations.length) {
    for (const preferred of preferredLocations) {
      const pl = preferred.toLowerCase();
      if (jl.includes(pl) || (pl.includes('india') && jl.includes('india'))) {
        return 80;
      }
    }
  }
  
  // Remote jobs get moderate score
  if (jl.includes('remote')) {
    return 60;
  }
  
  // Same state/region gets lower score
  if (currentLocation) {
    const currentParts = currentLocation.split(',').map(s => s.trim().toLowerCase());
    const jobParts = jobLocation.split(',').map(s => s.trim().toLowerCase());
    if (currentParts[1] && jobParts[1] && currentParts[1] === jobParts[1]) {
      return 40;
    }
  }
  
  return 0;
}

function calculateMatchScore(
  job: any, 
  userSkills: string[], 
  targetRoles: string[], 
  currentLocation?: string, 
  preferredLocations?: string[]
): number {
  let score = 0;
  
  // Role match (40% weight)
  const jobTitleLower = job.title.toLowerCase();
  const roleMatch = targetRoles.some(role => {
    const roleKeywords = role.toLowerCase().split('-');
    return roleKeywords.some(keyword => jobTitleLower.includes(keyword));
  });
  
  if (roleMatch) {
    score += 40;
  }
  
  // Skills match (40% weight)
  const allJobSkills = [...job.required_skills, ...job.preferred_skills];
  const userSkillsLower = userSkills.map(s => s.toLowerCase());
  const matchingSkills = allJobSkills.filter(skill => 
    userSkillsLower.includes(skill.toLowerCase())
  );
  
  const skillMatchPercentage = allJobSkills.length > 0 
    ? (matchingSkills.length / allJobSkills.length) * 40
    : 0;
  
  score += skillMatchPercentage;
  
  // Location match (20% weight)
  const locationScore = getLocationMatchScore(job.location, currentLocation, preferredLocations);
  score += (locationScore / 100) * 20;
  
  return Math.round(score);
}

function formatDate(date: Date): string {
  return date.toISOString().split('T')[0];
}