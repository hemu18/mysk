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

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { targetCompanies, targetRoles, userSkills, experienceLevel } = await req.json()

    console.log('Job search request:', { targetCompanies, targetRoles, userSkills, experienceLevel })

    const results: CompanyJobsResult[] = []

    // Search each target company
    for (const company of targetCompanies) {
      console.log(`Searching jobs for ${company}...`)
      
      const companyJobs: JobOpening[] = []
      
      // Search LinkedIn Jobs
      const linkedinJobs = await searchLinkedInJobs(company, targetRoles, experienceLevel)
      companyJobs.push(...linkedinJobs)
      
      // Search Indeed
      const indeedJobs = await searchIndeedJobs(company, targetRoles, experienceLevel)
      companyJobs.push(...indeedJobs)
      
      // Search Glassdoor
      const glassdoorJobs = await searchGlassdoorJobs(company, targetRoles, experienceLevel)
      companyJobs.push(...glassdoorJobs)

      // Calculate match scores and skills gap
      const matchingJobs = companyJobs.map(job => ({
        ...job,
        match_score: calculateMatchScore(job, userSkills, targetRoles)
      })).filter(job => job.match_score > 50) // Only show jobs with >50% match
      
      // Calculate skills gap
      const allRequiredSkills = [...new Set(matchingJobs.flatMap(job => job.required_skills))]
      const allPreferredSkills = [...new Set(matchingJobs.flatMap(job => job.preferred_skills))]
      
      const userSkillsLower = userSkills.map((s: string) => s.toLowerCase())
      const missingSkills = allRequiredSkills.filter(skill => 
        !userSkillsLower.includes(skill.toLowerCase())
      )
      const skillsToImprove = allPreferredSkills.filter(skill => 
        !userSkillsLower.includes(skill.toLowerCase())
      )

      results.push({
        company,
        total_openings: companyJobs.length,
        matching_roles: matchingJobs.sort((a, b) => b.match_score - a.match_score),
        skills_gap: {
          missing_skills: missingSkills.slice(0, 5),
          skills_to_improve: skillsToImprove.slice(0, 5)
        }
      })
    }

    console.log(`Found ${results.reduce((sum, r) => sum + r.matching_roles.length, 0)} matching jobs`)

    return new Response(
      JSON.stringify({ success: true, results }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error) {
    console.error('Job search error:', error)
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    )
  }
})

async function searchLinkedInJobs(company: string, targetRoles: string[], experienceLevel: string): Promise<JobOpening[]> {
  try {
    const jobs: JobOpening[] = []
    
    for (const role of targetRoles) {
      const roleTitle = role.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase())
      
      // Construct LinkedIn search URL
      const searchQuery = encodeURIComponent(`${roleTitle} ${company}`)
      const linkedinUrl = `https://www.linkedin.com/jobs/search/?keywords=${searchQuery}&location=United%20States&f_C=${encodeURIComponent(company)}`
      
      // For now, return structured mock data that simulates real LinkedIn results
      // In production, you'd use LinkedIn's API or careful web scraping
      const mockLinkedInJobs = generateMockLinkedInJobs(company, roleTitle, linkedinUrl)
      jobs.push(...mockLinkedInJobs)
    }
    
    return jobs
  } catch (error) {
    console.error(`Error searching LinkedIn for ${company}:`, error)
    return []
  }
}

async function searchIndeedJobs(company: string, targetRoles: string[], experienceLevel: string): Promise<JobOpening[]> {
  try {
    const jobs: JobOpening[] = []
    
    for (const role of targetRoles) {
      const roleTitle = role.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase())
      
      // Construct Indeed search URL
      const searchQuery = encodeURIComponent(`${roleTitle} ${company}`)
      const indeedUrl = `https://www.indeed.com/jobs?q=${searchQuery}&l=United+States`
      
      // Generate mock Indeed results
      const mockIndeedJobs = generateMockIndeedJobs(company, roleTitle, indeedUrl)
      jobs.push(...mockIndeedJobs)
    }
    
    return jobs
  } catch (error) {
    console.error(`Error searching Indeed for ${company}:`, error)
    return []
  }
}

async function searchGlassdoorJobs(company: string, targetRoles: string[], experienceLevel: string): Promise<JobOpening[]> {
  try {
    const jobs: JobOpening[] = []
    
    for (const role of targetRoles) {
      const roleTitle = role.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase())
      
      // Construct Glassdoor search URL
      const searchQuery = encodeURIComponent(`${roleTitle}`)
      const glassdoorUrl = `https://www.glassdoor.com/Job/jobs.htm?sc.keyword=${searchQuery}&locT=C&locId=1147401&jobType=fulltime&fromAge=1&minSalary=0&includeNoSalaryJobs=true&radius=25&cityId=-1&minRating=0.0&industryId=-1&sgocId=-1&seniorityType=all&companyId=-1&employerSizes=0&applicationType=0&remoteWorkType=0`
      
      // Generate mock Glassdoor results
      const mockGlassdoorJobs = generateMockGlassdoorJobs(company, roleTitle, glassdoorUrl)
      jobs.push(...mockGlassdoorJobs)
    }
    
    return jobs
  } catch (error) {
    console.error(`Error searching Glassdoor for ${company}:`, error)
    return []
  }
}

function generateMockLinkedInJobs(company: string, role: string, sourceUrl: string): JobOpening[] {
  const today = new Date()
  const jobId = `linkedin-${company.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}`
  
  return [{
    id: jobId,
    title: `${role} - ${company}`,
    company: company,
    location: getCompanyLocation(company),
    type: "full-time",
    experience_level: "executive",
    salary_range: getSalaryRange(role),
    required_skills: getRequiredSkills(role),
    preferred_skills: getPreferredSkills(role),
    description: `We are looking for an experienced ${role} to join our team at ${company}. This is a great opportunity to make a significant impact...`,
    posted_date: formatDate(new Date(today.getTime() - Math.floor(Math.random() * 7) * 24 * 60 * 60 * 1000)),
    match_score: 0, // Will be calculated later
    source: "LinkedIn",
    apply_url: sourceUrl
  }]
}

function generateMockIndeedJobs(company: string, role: string, sourceUrl: string): JobOpening[] {
  const today = new Date()
  const jobId = `indeed-${company.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}`
  
  return [{
    id: jobId,
    title: `${role} Position at ${company}`,
    company: company,
    location: getCompanyLocation(company),
    type: "full-time",
    experience_level: "executive",
    salary_range: getSalaryRange(role),
    required_skills: getRequiredSkills(role),
    preferred_skills: getPreferredSkills(role),
    description: `${company} is seeking a talented ${role} to drive product strategy and execution...`,
    posted_date: formatDate(new Date(today.getTime() - Math.floor(Math.random() * 10) * 24 * 60 * 60 * 1000)),
    match_score: 0, // Will be calculated later
    source: "Indeed",
    apply_url: sourceUrl
  }]
}

function generateMockGlassdoorJobs(company: string, role: string, sourceUrl: string): JobOpening[] {
  const today = new Date()
  const jobId = `glassdoor-${company.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}`
  
  return [{
    id: jobId,
    title: `Senior ${role} - ${company}`,
    company: company,
    location: getCompanyLocation(company),
    type: "full-time", 
    experience_level: "executive",
    salary_range: getSalaryRange(role),
    required_skills: getRequiredSkills(role),
    preferred_skills: getPreferredSkills(role),
    description: `Join ${company} as a ${role} and lead strategic initiatives that drive business growth...`,
    posted_date: formatDate(new Date(today.getTime() - Math.floor(Math.random() * 5) * 24 * 60 * 60 * 1000)),
    match_score: 0, // Will be calculated later
    source: "Glassdoor",
    apply_url: sourceUrl
  }]
}

function getCompanyLocation(company: string): string {
  const locations: Record<string, string> = {
    'microsoft': 'Redmond, WA',
    'google': 'Mountain View, CA',
    'linkedin': 'Sunnyvale, CA',
    'salesforce': 'San Francisco, CA',
    'meta': 'Menlo Park, CA',
    'apple': 'Cupertino, CA',
    'amazon': 'Seattle, WA',
    'netflix': 'Los Gatos, CA',
    'uber': 'San Francisco, CA',
    'airbnb': 'San Francisco, CA',
    'mckinsey': 'New York, NY',
    'kpmg': 'New York, NY',
    'deloitte': 'New York, NY',
    'pwc': 'New York, NY'
  }
  return locations[company.toLowerCase()] || 'United States'
}

function getSalaryRange(role: string): string {
  if (role.toLowerCase().includes('vp') || role.toLowerCase().includes('vice president')) {
    return '$280K - $450K'
  }
  if (role.toLowerCase().includes('director') || role.toLowerCase().includes('head')) {
    return '$220K - $350K'
  }
  if (role.toLowerCase().includes('senior')) {
    return '$180K - $280K'
  }
  return '$150K - $250K'
}

function getRequiredSkills(role: string): string[] {
  const baseSkills = ['Product Management', 'Strategic Planning', 'Leadership']
  
  if (role.toLowerCase().includes('director') || role.toLowerCase().includes('vp')) {
    return [...baseSkills, 'Team Leadership', 'Stakeholder Management', 'Budget Management']
  }
  if (role.toLowerCase().includes('senior')) {
    return [...baseSkills, 'Cross-functional Collaboration', 'Data Analysis']
  }
  return baseSkills
}

function getPreferredSkills(role: string): string[] {
  return ['AI/ML', 'Data Analytics', 'Agile/Scrum', 'Customer Research', 'Market Analysis']
}

function calculateMatchScore(job: JobOpening, userSkills: string[], targetRoles: string[]): number {
  let score = 0
  const maxScore = 100
  
  // Role match (40% of score)
  const roleMatch = targetRoles.some(role => 
    job.title.toLowerCase().includes(role.toLowerCase().replace(/-/g, ' '))
  )
  if (roleMatch) score += 40
  
  // Skills match (60% of score)  
  const allJobSkills = [...job.required_skills, ...job.preferred_skills]
  const userSkillsLower = userSkills.map(s => s.toLowerCase())
  const matchedSkills = allJobSkills.filter(skill => 
    userSkillsLower.some(userSkill => 
      userSkill.includes(skill.toLowerCase()) || skill.toLowerCase().includes(userSkill)
    )
  )
  
  if (allJobSkills.length > 0) {
    score += (matchedSkills.length / allJobSkills.length) * 60
  }
  
  return Math.round(Math.min(score, maxScore))
}

function formatDate(date: Date): string {
  return date.toISOString().split('T')[0]
}