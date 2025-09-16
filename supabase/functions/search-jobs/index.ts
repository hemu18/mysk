import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface JobOpening {
  id: string;
  title: string;
  company: string;
  location: string;
  type: string;
  experience_level: string;
  salary_range?: string;
  required_skills: string[];
  preferred_skills: string[];
  description: string;
  posted_date: string;
  match_score: number;
  source: string;
  apply_url: string;
}

interface CompanyJobsResult {
  company: string;
  total_openings: number;
  matching_roles: JobOpening[];
  skills_gap: {
    missing_skills: string[];
    skills_to_improve: string[];
  };
}

interface SearchJobsRequest {
  targetCompanies: string[];
  targetRoles: string[];
  userSkills: string[];
  experienceLevel: string;
  currentLocation?: string;
  preferredLocations?: string[];
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { targetCompanies, targetRoles, userSkills, experienceLevel, currentLocation, preferredLocations } = await req.json() as SearchJobsRequest;

    console.log('Job search request:', { targetCompanies, targetRoles, userSkills, experienceLevel, currentLocation, preferredLocations });

    // Read JSearch/RapidAPI credentials (for real listings)
    const RAPIDAPI_KEY = Deno.env.get('RAPIDAPI_KEY');
    
    if (!RAPIDAPI_KEY) {
      console.log('RapidAPI key not configured, returning empty results');
      return new Response(JSON.stringify({
        success: true,
        results: []
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const country = getCountryForJSearch(currentLocation, preferredLocations);
    const results: CompanyJobsResult[] = [];

    // Search each target company
    for (const company of targetCompanies) {
      console.log(`Searching jobs for ${company} using JSearch...`);

      let allJobs: JobOpening[] = [];
      try {
        allJobs = await fetchJSearchJobs({
          company,
          targetRoles,
          country,
          currentLocation,
          preferredLocations,
          rapidApiKey: RAPIDAPI_KEY,
        });
      } catch (e) {
        console.error('JSearch fetch failed for', company, e);
        allJobs = [];
      }
      
      // Calculate match scores and filter
      const jobsWithScores = allJobs.map(job => ({
        ...job,
        match_score: calculateMatchScore(job, userSkills, targetRoles, currentLocation, preferredLocations)
      })).filter(job => job.match_score >= 30);
      
      // Sort by location preference first, then match score
      jobsWithScores.sort((a, b) => {
        const aLocationMatch = getLocationMatchScore(a.location, currentLocation, preferredLocations);
        const bLocationMatch = getLocationMatchScore(b.location, currentLocation, preferredLocations);
        
        if (aLocationMatch !== bLocationMatch) {
          return bLocationMatch - aLocationMatch; // Higher location match first
        }
        
        return b.match_score - a.match_score; // Then by match score
      });
      
      // Calculate skills gap
      const requiredSkills = [...new Set(jobsWithScores.flatMap(job => job.required_skills))];
      const preferredSkills = [...new Set(jobsWithScores.flatMap(job => job.preferred_skills))];
      
      const userSkillsLower = userSkills.map(s => s.toLowerCase());
      const missingSkills = requiredSkills.filter(skill => 
        !userSkillsLower.includes(skill.toLowerCase())
      );
      const skillsToImprove = preferredSkills.filter(skill => 
        !userSkillsLower.includes(skill.toLowerCase())
      );
      
      results.push({
        company,
        total_openings: allJobs.length,
        matching_roles: jobsWithScores,
        skills_gap: {
          missing_skills: missingSkills.slice(0, 5),
          skills_to_improve: skillsToImprove.slice(0, 5)
        }
      });
    }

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

// Real jobs via JSearch API (accurate listings with exact source URLs)
function getCountryForJSearch(currentLocation?: string, preferredLocations?: string[]): string {
  const text = `${currentLocation || ''} ${(preferredLocations || []).join(' ')}`.toLowerCase();
  if (/(india|bangalore|bengaluru|chennai|hyderabad|mumbai|pune|gurugram|delhi|noida)/.test(text)) return 'India';
  if (/(united kingdom|london|uk|england|scotland|wales|northern ireland)/.test(text)) return 'United Kingdom';
  if (/(australia|sydney|melbourne|au)/.test(text)) return 'Australia';
  if (/(canada|toronto|vancouver|ca)/.test(text)) return 'Canada';
  if (/(netherlands|amsterdam|nl)/.test(text)) return 'Netherlands';
  if (/(france|paris|fr)/.test(text)) return 'France';
  if (/(germany|berlin|de)/.test(text)) return 'Germany';
  return 'United States';
}

interface FetchJSearchParams {
  company: string;
  targetRoles: string[];
  country: string;
  currentLocation?: string;
  preferredLocations?: string[];
  rapidApiKey: string;
}

async function fetchJSearchJobs({ company, targetRoles, country, currentLocation, preferredLocations, rapidApiKey }: FetchJSearchParams): Promise<JobOpening[]> {
  const allJobs: JobOpening[] = [];
  
  // Search for each target role
  for (const role of targetRoles.slice(0, 3)) { // Limit to 3 roles to avoid API limits
    try {
      // Build search query
      let query = `${role} ${company}`.trim();
      
      // JSearch API endpoint
      const jsearchUrl = 'https://jsearch.p.rapidapi.com/search';
      const params = new URLSearchParams({
        query: query,
        page: '1',
        num_pages: '1',
        country: country,
        employment_types: 'FULLTIME,PARTTIME,CONTRACTOR',
      });

      console.log(`Searching JSearch for: ${query} in ${country}`);
      
      const response = await fetch(`${jsearchUrl}?${params}`, {
        method: 'GET',
        headers: {
          'X-RapidAPI-Key': rapidApiKey,
          'X-RapidAPI-Host': 'jsearch.p.rapidapi.com',
        },
      });
      
      if (!response.ok) {
        console.error(`JSearch API error: ${response.status} ${response.statusText}`);
        const errorText = await response.text();
        console.error('Error response:', errorText);
        continue;
      }

      const data = await response.json();
      console.log(`JSearch response for ${query}:`, {
        status: data.status,
        resultsCount: data.data?.length || 0
      });

      if (data.status === 'OK' && data.data && data.data.length > 0) {
        const mappedJobs = data.data
          // Filter to match the company (case-insensitive)
          .filter((job: any) => {
            const jobCompany = (job.employer_name || '').toLowerCase();
            return jobCompany.includes(company.toLowerCase()) || company.toLowerCase().includes(jobCompany);
          })
          .map((job: any, idx: number): JobOpening => {
            const applyUrl: string = job.job_apply_link || job.job_google_link || '';
            const hostname = (() => {
              try { return new URL(applyUrl).hostname.replace(/^www\./, ''); } catch { return 'jsearch'; }
            })();
            
            const title: string = job.job_title || role;
            const comp: string = job.employer_name || company;
            const loc: string = job.job_city && job.job_state 
              ? `${job.job_city}, ${job.job_state}` 
              : job.job_country || currentLocation || 'Remote';
            const created: string = job.job_posted_at_datetime_utc 
              ? new Date(job.job_posted_at_datetime_utc).toISOString().slice(0, 10)
              : new Date().toISOString().slice(0, 10);
            
            const salaryRange = (job.job_min_salary && job.job_max_salary)
              ? `$${Math.round(job.job_min_salary/1000)}K - $${Math.round(job.job_max_salary/1000)}K`
              : job.job_salary_currency && job.job_salary_period 
                ? `Competitive ${job.job_salary_period} salary`
                : 'Competitive salary';
                
            const expLevel = /vp|vice president|head|director|sr\.?\s*director|senior director/i.test(title)
              ? 'executive'
              : /senior|lead|principal/i.test(title)
                ? 'senior'
                : 'mid';
                
            const jobType = job.job_employment_type?.toLowerCase() || 'full-time';

            // Extract skills from job description and highlights
            const description = job.job_description || '';
            const qualifications = job.job_highlights?.Qualifications || [];
            const responsibilities = job.job_highlights?.Responsibilities || [];
            
            const requiredSkills = extractSkillsFromText([description, ...qualifications].join(' '));
            const preferredSkills = extractSkillsFromText([...responsibilities].join(' '));

            return {
              id: `jsearch-${company}-${idx}-${job.job_id || ''}`,
              title,
              company: comp,
              location: loc,
              type: jobType,
              experience_level: expLevel,
              salary_range: salaryRange,
              required_skills: requiredSkills.slice(0, 5),
              preferred_skills: preferredSkills.slice(0, 5),
              description: description || `${title} at ${comp}`,
              posted_date: created,
              match_score: 0, // calculated later
              source: hostname,
              apply_url: applyUrl,
            };
          });

        allJobs.push(...mappedJobs);
      }
    } catch (error) {
      console.error(`Error searching for ${role} at ${company}:`, error);
      continue;
    }
  }

  return allJobs;
}

// Helper function to extract skills from text
function extractSkillsFromText(text: string): string[] {
  const commonSkills = [
    'JavaScript', 'TypeScript', 'Python', 'Java', 'React', 'Node.js', 'SQL', 'AWS', 'Docker', 'Kubernetes',
    'GraphQL', 'REST API', 'MongoDB', 'PostgreSQL', 'Redis', 'Git', 'Jenkins', 'CI/CD', 'Agile', 'Scrum',
    'Machine Learning', 'Data Science', 'Analytics', 'Product Management', 'User Research', 'A/B Testing',
    'Figma', 'Sketch', 'UI/UX', 'CSS', 'HTML', 'Vue.js', 'Angular', 'Express.js', 'Spring Boot',
    'TensorFlow', 'PyTorch', 'Pandas', 'NumPy', 'Tableau', 'Power BI', 'Spark', 'Hadoop', 'Kafka',
    'Leadership', 'Communication', 'Project Management', 'Problem Solving', 'Teamwork', 'Strategic Planning'
  ];
  
  const lowerText = text.toLowerCase();
  return commonSkills.filter(skill => 
    lowerText.includes(skill.toLowerCase())
  );
}

// Calculate match score based on various factors
function calculateMatchScore(
  job: JobOpening, 
  userSkills: string[], 
  targetRoles: string[], 
  currentLocation?: string, 
  preferredLocations?: string[]
): number {
  let score = 50; // Base score
  
  // Role match (30 points max)
  const jobTitle = job.title.toLowerCase();
  const roleMatch = targetRoles.some(role => 
    jobTitle.includes(role.toLowerCase()) || role.toLowerCase().includes(jobTitle.split(' ')[0])
  );
  if (roleMatch) score += 30;
  
  // Skills match (20 points max)
  const userSkillsLower = userSkills.map(s => s.toLowerCase());
  const jobSkills = [...job.required_skills, ...job.preferred_skills].map(s => s.toLowerCase());
  const matchingSkills = jobSkills.filter(skill => 
    userSkillsLower.some(userSkill => userSkill.includes(skill) || skill.includes(userSkill))
  );
  const skillsMatchPercentage = jobSkills.length > 0 ? matchingSkills.length / jobSkills.length : 0;
  score += Math.floor(skillsMatchPercentage * 20);
  
  // Location match (10 points max)
  const locationScore = getLocationMatchScore(job.location, currentLocation, preferredLocations);
  score += Math.floor(locationScore * 10);
  
  // Experience level match (10 points max)
  // This is a simplified check - you might want to make this more sophisticated
  score += 10;
  
  return Math.min(score, 100);
}

// Calculate location match score (0-1)
function getLocationMatchScore(jobLocation: string, currentLocation?: string, preferredLocations?: string[]): number {
  if (!jobLocation) return 0.5;
  
  const jobLoc = jobLocation.toLowerCase();
  
  // Check if it's remote
  if (jobLoc.includes('remote')) return 1;
  
  // Check current location match
  if (currentLocation && jobLoc.includes(currentLocation.toLowerCase())) return 1;
  
  // Check preferred locations match
  if (preferredLocations) {
    for (const prefLoc of preferredLocations) {
      if (jobLoc.includes(prefLoc.toLowerCase())) return 0.9;
    }
  }
  
  // Same country/region gets partial score
  if (currentLocation) {
    const currentLoc = currentLocation.toLowerCase();
    if ((jobLoc.includes('india') && currentLoc.includes('india')) ||
        (jobLoc.includes('usa') && currentLoc.includes('usa')) ||
        (jobLoc.includes('united states') && currentLoc.includes('united states'))) {
      return 0.7;
    }
  }
  
  return 0.3; // Different location
}

function formatDate(date: Date): string {
  return date.toISOString().split('T')[0];
}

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
  job: JobOpening, 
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