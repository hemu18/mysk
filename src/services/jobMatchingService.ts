// Mock job matching service for demo purposes
// In a real application, this would integrate with job search APIs like LinkedIn, Indeed, etc.

export interface JobOpening {
  id: string;
  title: string;
  company: string;
  location: string;
  type: string; // "full-time", "part-time", "contract"
  experience_level: string;
  salary_range?: string;
  required_skills: string[];
  preferred_skills: string[];
  description: string;
  posted_date: string;
  match_score: number; // 0-100
  source?: string; // "LinkedIn", "Indeed", "Glassdoor"
  apply_url?: string; // Direct link to apply
}

export interface CompanyJobsResult {
  company: string;
  total_openings: number;
  matching_roles: JobOpening[];
  skills_gap: {
    missing_skills: string[];
    skills_to_improve: string[];
  };
}

// Mock job data for demonstration
const MOCK_JOB_DATA: JobOpening[] = [
  {
    id: "1",
    title: "Senior Director of Product",
    company: "Microsoft",
    location: "Seattle, WA",
    type: "full-time",
    experience_level: "executive",
    salary_range: "$250K - $350K",
    required_skills: ["Product Strategy", "Team Leadership", "Stakeholder Management", "Data-Driven Decision Making"],
    preferred_skills: ["AI/ML Product Development", "Enterprise SaaS", "Platform Strategy"],
    description: "Lead product strategy and execution for Microsoft's enterprise platform...",
    posted_date: "2025-01-14",
    match_score: 92,
    source: "LinkedIn",
    apply_url: "https://www.linkedin.com/jobs/search/?keywords=Senior%20Director%20Product%20Microsoft"
  },
  {
    id: "2",
    title: "Director of Product Management",
    company: "Google",
    location: "Mountain View, CA",
    type: "full-time",
    experience_level: "executive",
    salary_range: "$220K - $320K",
    required_skills: ["Product Management", "Strategic Product Vision", "Cross-Functional Leadership", "Analytics & KPI Tracking"],
    preferred_skills: ["Go-to-Market Strategy", "Customer-Centric Innovation", "Platform Strategy & Scaling"],
    description: "Drive product innovation and strategy for Google Cloud products...",
    posted_date: "2025-01-13",
    match_score: 89,
    source: "Indeed",
    apply_url: "https://www.indeed.com/jobs?q=Director%20Product%20Management%20Google"
  },
  {
    id: "3",
    title: "VP of Product",
    company: "Salesforce",
    location: "San Francisco, CA",
    type: "full-time",
    experience_level: "executive",
    salary_range: "$280K - $400K",
    required_skills: ["Product Strategy", "Team Leadership & Mentoring", "Enterprise SaaS", "Market Research"],
    preferred_skills: ["AI & Data-Driven Innovation", "Customer Experience (CX) Engagement & Storytelling", "Competitive Analysis"],
    description: "Lead product vision and strategy for Salesforce's core platform...",
    posted_date: "2025-01-12",
    match_score: 94,
    source: "Glassdoor",
    apply_url: "https://www.glassdoor.com/Job/jobs.htm?sc.keyword=VP%20Product%20Salesforce"
  },
  {
    id: "4",
    title: "Head of Product",
    company: "Databricks",
    location: "San Francisco, CA",
    type: "full-time",
    experience_level: "executive",
    salary_range: "$260K - $380K",
    required_skills: ["Platform Strategy & Scaling", "AI & Data-Driven Innovation", "Product Management", "Analytics Integration"],
    preferred_skills: ["Data-Driven Decision Making", "Strategic Product Vision", "Go-to-Market Strategy"],
    description: "Shape the future of data and AI products at Databricks...",
    posted_date: "2025-01-11",
    match_score: 91
  },
  {
    id: "5",
    title: "Senior Director, Product Strategy",
    company: "Microsoft",
    location: "Redmond, WA",
    type: "full-time",
    experience_level: "executive",
    salary_range: "$240K - $340K",
    required_skills: ["Strategic Product Vision", "Product Pricing & Positioning", "Stakeholder Management", "Competitive Analysis"],
    preferred_skills: ["Customer-Centric Innovation", "Analytics & KPI Tracking", "Team Leadership & Mentoring"],
    description: "Define and execute product strategy for Microsoft's business applications...",
    posted_date: "2025-01-10",
    match_score: 88
  },
  {
    id: "6",
    title: "Director of Product, AI/ML",
    company: "Google",
    location: "Austin, TX",
    type: "full-time",
    experience_level: "executive",
    salary_range: "$210K - $310K",
    required_skills: ["AI & Data-Driven Innovation", "Product Management", "Machine Learning", "Data Science"],
    preferred_skills: ["Platform Strategy & Scaling", "Cross-Functional Leadership", "Analytics Integration"],
    description: "Lead AI/ML product initiatives across Google's ecosystem...",
    posted_date: "2025-01-09",
    match_score: 85
  },
  {
    id: "7",
    title: "VP Product Management",
    company: "Early Stage Startup",
    location: "San Francisco, CA",
    type: "full-time",
    experience_level: "executive",
    salary_range: "$180K - $280K + Equity",
    required_skills: ["Product Management", "Strategic Product Vision", "Go-to-Market Strategy", "Team Leadership & Mentoring"],
    preferred_skills: ["Enterprise SaaS", "Customer-Centric Innovation", "Agile & Scrum"],
    description: "Build and scale product organization from ground up at fast-growing startup...",
    posted_date: "2025-01-08",
    match_score: 82
  },
  {
    id: "8",
    title: "Principal Product Manager",
    company: "Consulting Firm",
    location: "Boston, MA",
    type: "full-time",
    experience_level: "executive",
    salary_range: "$200K - $300K",
    required_skills: ["Product Strategy", "Stakeholder Management", "Market Research", "Customer Engagement"],
    preferred_skills: ["Product Pricing & Positioning", "Competitive Analysis", "Analytics & KPI Tracking"],
    description: "Lead product consulting engagements for Fortune 500 clients...",
    posted_date: "2025-01-07",
    match_score: 78
  },
  {
    id: "9",
    title: "Senior Director of Platform",
    company: "Salesforce",
    location: "New York, NY",
    type: "full-time",
    experience_level: "executive",
    salary_range: "$250K - $350K",
    required_skills: ["Platform Strategy & Scaling", "Enterprise SaaS", "Product Road mapping & Prioritization", "Cross-Functional Leadership"],
    preferred_skills: ["AI & Data-Driven Innovation", "Customer Experience (CX) Engagement & Storytelling", "Analytics Integration"],
    description: "Drive platform evolution and scalability initiatives...",
    posted_date: "2025-01-06",
    match_score: 90
  },
  {
    id: "10",
    title: "Head of Product Innovation",
    company: "Databricks",
    location: "Seattle, WA",
    type: "full-time",
    experience_level: "executive",
    salary_range: "$270K - $390K",
    required_skills: ["Customer-Centric Innovation", "AI & Data-Driven Innovation", "Product Management", "Strategic Product Vision"],
    preferred_skills: ["Market Research", "Go-to-Market Strategy", "Platform Strategy & Scaling"],
    description: "Lead breakthrough product innovations in data and AI space...",
    posted_date: "2025-01-05",
    match_score: 93
  }
];

export class JobMatchingService {
  static async findMatchingJobs(
    targetCompanies: string[],
    targetRoles: string[],
    userSkills: string[],
    experienceLevel: string,
    currentLocation?: string,
    preferredLocations?: string[]
  ): Promise<CompanyJobsResult[]> {
    try {
      // Import Supabase client
      const { supabase } = await import("@/integrations/supabase/client");
      
      console.log('Calling real-time job search for:', { targetCompanies, targetRoles, userSkills, experienceLevel, currentLocation, preferredLocations });
      
      // Call the edge function for real-time job search
      const { data, error } = await supabase.functions.invoke('search-jobs', {
        body: {
          targetCompanies,
          targetRoles,
          userSkills,
          experienceLevel,
          currentLocation,
          preferredLocations
        }
      });

      if (error) {
        console.error('Edge function error:', error);
        throw error;
      }

      if (data?.success && data?.results) {
        const totalFound = (data.results as any[]).reduce((sum, c: any) => sum + (c.total_openings || 0) + ((c.matching_roles?.length) || 0), 0);
        console.log('Real-time job search results:', data.results, 'totalFound:', totalFound);
        if (totalFound > 0) {
          return data.results;
        } else {
          console.warn('Real-time search returned no openings. Falling back to mock data.');
          return await JobMatchingService.getMockResults(targetCompanies, targetRoles, userSkills, experienceLevel, currentLocation, preferredLocations);
        }
      } else {
        console.warn('No results from real-time search, falling back to mock data');
        return await JobMatchingService.getMockResults(targetCompanies, targetRoles, userSkills, experienceLevel, currentLocation, preferredLocations);
      }
    } catch (error) {
      console.error('Real-time job search failed, using mock data:', error);
      return await JobMatchingService.getMockResults(targetCompanies, targetRoles, userSkills, experienceLevel, currentLocation, preferredLocations);
    }
  }

  // Fallback to mock data if real-time search fails
  static async getMockResults(
    targetCompanies: string[],
    targetRoles: string[],
    userSkills: string[],
    experienceLevel: string,
    currentLocation?: string,
    preferredLocations?: string[]
  ): Promise<CompanyJobsResult[]> {
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 1000));

    const results: CompanyJobsResult[] = [];

    for (const company of targetCompanies) {
      const companyJobs = MOCK_JOB_DATA.filter(job => 
        job.company.toLowerCase().includes(company.toLowerCase())
      );

      if (companyJobs.length === 0) {
        results.push({
          company,
          total_openings: 0,
          matching_roles: [],
          skills_gap: {
            missing_skills: [],
            skills_to_improve: []
          }
        });
        continue;
      }

      // Filter jobs that match target roles
      const matchingJobs = companyJobs.filter(job => {
        // More flexible role matching - check if any target role keywords appear in job title
        const jobTitleLower = job.title.toLowerCase();
        const hasRoleMatch = targetRoles.some(role => {
          const roleKeywords = role.toLowerCase().split('-');
          // Check if job title contains the key role terms
          return roleKeywords.some(keyword => {
            if (keyword === 'senior' || keyword === 'director' || keyword === 'vp' || keyword === 'head') {
              return jobTitleLower.includes(keyword);
            }
            if (keyword === 'product') {
              return jobTitleLower.includes('product');
            }
            // Handle other specific role matching
            return jobTitleLower.includes(keyword);
          });
        });
        
        // Also check if experience level matches
        const experienceMatch = job.experience_level === experienceLevel || 
                              (experienceLevel === 'executive' && job.experience_level === 'senior');
        
        return hasRoleMatch && experienceMatch;
      });

      // If user specified preferred/current locations, filter out jobs that don't match those locations (allow remote)
      const shouldFilterByLocation = Boolean(currentLocation) || (preferredLocations && preferredLocations.length > 0);
      const locationFilteredJobs = shouldFilterByLocation
        ? matchingJobs.filter(job => {
            const jl = job.location.toLowerCase();
            const curr = currentLocation?.toLowerCase();
            if (jl.includes('remote')) return true;
            if (curr && (jl.includes(curr) || (curr.includes('india') && jl.includes('india')))) return true;
            if (preferredLocations && preferredLocations.length) {
              for (const pl of preferredLocations) {
                const pll = pl.toLowerCase();
                if (jl.includes(pll) || (pll.includes('india') && jl.includes('india'))) return true;
              }
            }
            return false;
          })
        : matchingJobs;

      // Calculate skills gap
      const allRequiredSkills = [...new Set(locationFilteredJobs.flatMap(job => job.required_skills))];
      const allPreferredSkills = [...new Set(locationFilteredJobs.flatMap(job => job.preferred_skills))];
      
      const userSkillsLower = userSkills.map(s => s.toLowerCase());
      const missingSkills = allRequiredSkills.filter(skill => 
        !userSkillsLower.includes(skill.toLowerCase())
      );
      const skillsToImprove = allPreferredSkills.filter(skill => 
        !userSkillsLower.includes(skill.toLowerCase())
      );

      // Sort jobs by location relevance then match score
      const getLocScore = (job: JobOpening) => {
        if (!currentLocation && !preferredLocations) return 0;
        const jl = job.location.toLowerCase();
        const curr = currentLocation?.toLowerCase();
        if (curr && (jl.includes(curr) || (curr.includes('india') && jl.includes('india')))) return 100;
        if (preferredLocations && preferredLocations.length) {
          for (const pl of preferredLocations) {
            const pll = pl.toLowerCase();
            if (jl.includes(pll) || (pll.includes('india') && jl.includes('india'))) return 80;
          }
        }
        if (jl.includes('remote')) return 60;
        return 0;
      };
      const sortedJobs = locationFilteredJobs
        .slice()
        .sort((a, b) => {
          const la = getLocScore(a);
          const lb = getLocScore(b);
          if (la !== lb) return lb - la;
          return b.match_score - a.match_score;
        });

      results.push({
        company,
        total_openings: locationFilteredJobs.length,
        matching_roles: sortedJobs,
        skills_gap: {
          missing_skills: missingSkills,
          skills_to_improve: skillsToImprove
        }
      });
    }

    return results.sort((a, b) => b.matching_roles.length - a.matching_roles.length);
  }

  static async getJobInsights(
    companyJobsResults: CompanyJobsResult[]
  ): Promise<{
    totalOpportunities: number;
    topSkillsInDemand: string[];
    averageMatchScore: number;
    recommendedActions: string[];
  }> {
    const totalOpportunities = companyJobsResults.reduce((sum, result) => 
      sum + result.matching_roles.length, 0
    );

    const allJobs = companyJobsResults.flatMap(result => result.matching_roles);
    const skillFrequency: Record<string, number> = {};
    
    allJobs.forEach(job => {
      [...job.required_skills, ...job.preferred_skills].forEach(skill => {
        skillFrequency[skill] = (skillFrequency[skill] || 0) + 1;
      });
    });

    const topSkillsInDemand = Object.entries(skillFrequency)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 10)
      .map(([skill]) => skill);

    const averageMatchScore = allJobs.length > 0 
      ? allJobs.reduce((sum, job) => sum + job.match_score, 0) / allJobs.length
      : 0;

    const allMissingSkills = [...new Set(companyJobsResults.flatMap(result => 
      result.skills_gap.missing_skills
    ))];

    const recommendedActions = [
      totalOpportunities > 0 
        ? `Found ${totalOpportunities} matching opportunities at your target companies`
        : "Consider expanding your target company list or roles",
      allMissingSkills.length > 0 
        ? `Focus on developing: ${allMissingSkills.slice(0, 3).join(", ")}`
        : "Your skills align well with available positions",
      averageMatchScore < 70 
        ? "Consider improving your core skills to increase match scores"
        : "Your profile shows strong alignment with market demands"
    ];

    return {
      totalOpportunities,
      topSkillsInDemand,
      averageMatchScore,
      recommendedActions
    };
  }
}
