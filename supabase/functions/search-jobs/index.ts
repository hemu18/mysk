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

    const results: CompanyJobsResult[] = [];

    // Search each target company
    for (const company of targetCompanies) {
      console.log(`Searching jobs for ${company}...`);
      
      // Search across multiple platforms
      const [linkedinJobs, indeedJobs, glassdoorJobs] = await Promise.all([
        searchLinkedInJobs(company, targetRoles),
        searchIndeedJobs(company, targetRoles),
        searchGlassdoorJobs(company, targetRoles)
      ]);
      
      // Combine all jobs
      const allJobs = [...linkedinJobs, ...indeedJobs, ...glassdoorJobs];
      
      // Calculate match scores and filter
      const jobsWithScores = allJobs.map(job => ({
        ...job,
        match_score: calculateMatchScore(job, userSkills, targetRoles, currentLocation, preferredLocations)
      })).filter(job => job.match_score > 50);
      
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
  const jobCount = Math.floor(Math.random() * 4) + 2; // 2-5 jobs
  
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
  const jobCount = Math.floor(Math.random() * 3) + 1; // 1-3 jobs
  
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
    "google": ["Mountain View, CA", "New York, NY", "Austin, TX", "Seattle, WA"],
    "microsoft": ["Redmond, WA", "Seattle, WA", "San Francisco, CA", "Austin, TX"],
    "apple": ["Cupertino, CA", "Austin, TX", "Seattle, WA"],
    "amazon": ["Seattle, WA", "Austin, TX", "Boston, MA", "New York, NY"],
    "meta": ["Menlo Park, CA", "Seattle, WA", "Austin, TX", "New York, NY"],
    "netflix": ["Los Gatos, CA", "Los Angeles, CA", "New York, NY"],
    "salesforce": ["San Francisco, CA", "New York, NY", "Chicago, IL", "Atlanta, GA"],
    "uber": ["San Francisco, CA", "New York, NY", "Austin, TX"],
    "airbnb": ["San Francisco, CA", "New York, NY", "Portland, OR"],
    "spotify": ["New York, NY", "Boston, MA", "Los Angeles, CA"],
    "dropbox": ["San Francisco, CA", "Austin, TX", "Seattle, WA"],
    "slack": ["San Francisco, CA", "New York, NY", "Denver, CO"],
    "zoom": ["San Jose, CA", "Austin, TX", "Denver, CO"],
    "surveymonkey": ["San Mateo, CA", "Austin, TX", "Portland, OR"],
    "optum": ["Minneapolis, MN", "Boston, MA", "Austin, TX", "Remote"]
  };
  
  const companyLocations = locations[company.toLowerCase()] || ["San Francisco, CA", "New York, NY", "Austin, TX", "Remote"];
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
  
  // Perfect match with current location
  if (currentLocation && jobLocation.toLowerCase().includes(currentLocation.toLowerCase())) {
    return 100;
  }
  
  // Match with preferred locations
  if (preferredLocations) {
    for (const preferred of preferredLocations) {
      if (jobLocation.toLowerCase().includes(preferred.toLowerCase())) {
        return 80;
      }
    }
  }
  
  // Remote jobs get moderate score
  if (jobLocation.toLowerCase().includes('remote')) {
    return 60;
  }
  
  // Same state/region gets lower score
  if (currentLocation) {
    const currentState = currentLocation.split(',')[1]?.trim();
    const jobState = jobLocation.split(',')[1]?.trim();
    if (currentState && jobState && currentState.toLowerCase() === jobState.toLowerCase()) {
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