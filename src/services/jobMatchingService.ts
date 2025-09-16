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
    title: "Senior Software Engineer",
    company: "Google",
    location: "Mountain View, CA",
    type: "full-time",
    experience_level: "senior",
    salary_range: "$180K - $280K",
    required_skills: ["JavaScript", "React", "Node.js", "TypeScript", "System Design"],
    preferred_skills: ["GraphQL", "Docker", "Kubernetes", "AWS"],
    description: "Build scalable web applications using modern technologies...",
    posted_date: "2025-01-10",
    match_score: 85
  },
  {
    id: "2",
    title: "Principal Software Engineer",
    company: "Google",
    location: "Austin, TX",
    type: "full-time",
    experience_level: "executive",
    salary_range: "$250K - $400K",
    required_skills: ["Python", "Machine Learning", "System Architecture", "Leadership"],
    preferred_skills: ["TensorFlow", "Kubernetes", "Go", "Cloud Architecture"],
    description: "Lead engineering teams and architect large-scale systems...",
    posted_date: "2025-01-08",
    match_score: 75
  },
  {
    id: "3",
    title: "Product Manager",
    company: "Microsoft",
    location: "Seattle, WA",
    type: "full-time",
    experience_level: "mid",
    salary_range: "$140K - $220K",
    required_skills: ["Product Strategy", "Data Analysis", "Project Management", "Communication"],
    preferred_skills: ["SQL", "Agile", "User Research", "A/B Testing"],
    description: "Drive product strategy and work with engineering teams...",
    posted_date: "2025-01-12",
    match_score: 70
  },
  {
    id: "4",
    title: "Data Scientist",
    company: "Apple",
    location: "Cupertino, CA",
    type: "full-time",
    experience_level: "mid",
    salary_range: "$160K - $240K",
    required_skills: ["Python", "Machine Learning", "Statistics", "SQL"],
    preferred_skills: ["Deep Learning", "PyTorch", "R", "Data Visualization"],
    description: "Analyze user data to drive product decisions...",
    posted_date: "2025-01-09",
    match_score: 80
  },
  {
    id: "5",
    title: "Frontend Developer",
    company: "Netflix",
    location: "Los Gatos, CA",
    type: "full-time",
    experience_level: "mid",
    salary_range: "$130K - $200K",
    required_skills: ["React", "JavaScript", "CSS", "HTML"],
    preferred_skills: ["TypeScript", "Testing", "Performance Optimization", "UI/UX"],
    description: "Build amazing user experiences for millions of users...",
    posted_date: "2025-01-11",
    match_score: 90
  },
  {
    id: "6",
    title: "DevOps Engineer",
    company: "Amazon",
    location: "Seattle, WA",
    type: "full-time",
    experience_level: "senior",
    salary_range: "$150K - $250K",
    required_skills: ["AWS", "Docker", "Kubernetes", "CI/CD"],
    preferred_skills: ["Terraform", "Python", "Monitoring", "Security"],
    description: "Manage cloud infrastructure and deployment pipelines...",
    posted_date: "2025-01-07",
    match_score: 65
  }
];

export class JobMatchingService {
  static async findMatchingJobs(
    targetCompanies: string[],
    targetRoles: string[],
    userSkills: string[],
    experienceLevel: string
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
        return targetRoles.some(role => 
          job.title.toLowerCase().includes(role.toLowerCase()) ||
          role.toLowerCase().includes(job.title.toLowerCase())
        );
      });

      // Calculate skills gap
      const allRequiredSkills = [...new Set(matchingJobs.flatMap(job => job.required_skills))];
      const allPreferredSkills = [...new Set(matchingJobs.flatMap(job => job.preferred_skills))];
      
      const userSkillsLower = userSkills.map(s => s.toLowerCase());
      const missingSkills = allRequiredSkills.filter(skill => 
        !userSkillsLower.includes(skill.toLowerCase())
      );
      const skillsToImprove = allPreferredSkills.filter(skill => 
        !userSkillsLower.includes(skill.toLowerCase())
      );

      results.push({
        company,
        total_openings: companyJobs.length,
        matching_roles: matchingJobs.sort((a, b) => b.match_score - a.match_score),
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