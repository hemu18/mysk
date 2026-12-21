# SkillForge Architecture Documentation

> **About this document:** written during the v1 Lovable build in September 2025, and describes v1 only. Some items describe plans or general platform features rather than what was built. For an accurate summary, see the [README](../README.md) and the [migration log](MIGRATION_LOG.md).

## Overview
SkillForge is a comprehensive career development platform that helps professionals analyze their skills, identify market gaps, and find relevant job opportunities through AI-powered insights.

## System Architecture

<lov-mermaid>
graph TB
    subgraph "Frontend Layer"
        UI[React + TypeScript UI]
        State[Zustand State Management]
        Router[React Router]
        Styles[Tailwind CSS + shadcn/ui]
    end
    
    subgraph "Authentication & Security"
        Auth[Supabase Auth]
        RLS[Row Level Security]
    end
    
    subgraph "Backend Services"
        API[Supabase Client API]
        EdgeFunctions[Supabase Edge Functions]
        DB[(PostgreSQL Database)]
        Storage[Supabase Storage]
    end
    
    subgraph "External APIs"
        OpenAI[OpenAI gpt-4o-mini]
        Jobs[JSearch API]
        RapidAPI[RapidAPI Services]
    end
    
    subgraph "AI Processing"
        SkillAnalysis[Skills Analysis Function]
        ProfileGen[Profile Generation Function]
        ATSAnalyzer[ATS Analysis Function]
        JobMatcher[Job Matching Function]
    end
    
    UI --> State
    UI --> Router
    UI --> API
    API --> Auth
    API --> DB
    API --> Storage
    Auth --> RLS
    RLS --> DB
    
    EdgeFunctions --> OpenAI
    EdgeFunctions --> Jobs
    EdgeFunctions --> RapidAPI
    EdgeFunctions --> DB
    
    SkillAnalysis --> EdgeFunctions
    ProfileGen --> EdgeFunctions
    ATSAnalyzer --> EdgeFunctions
    JobMatcher --> EdgeFunctions
</lov-mermaid>

## Data Flow Architecture

<lov-mermaid>
sequenceDiagram
    participant User
    participant Frontend
    participant SupabaseAuth
    participant Database
    participant EdgeFunction
    participant ExternalAPI
    
    User->>Frontend: Upload Resume/Profile
    Frontend->>SupabaseAuth: Authenticate User
    SupabaseAuth->>Database: Verify User Access
    Frontend->>Database: Store Profile Data
    Frontend->>EdgeFunction: Trigger Skills Analysis
    EdgeFunction->>ExternalAPI: Process with AI APIs
    ExternalAPI->>EdgeFunction: Return Analysis Results
    EdgeFunction->>Database: Store Analysis Results
    Database->>Frontend: Return Processed Data
    Frontend->>User: Display Skills Dashboard
</lov-mermaid>

## Component Architecture

<lov-mermaid>
graph TD
    App[App.tsx]
    App --> Router[React Router]
    App --> Auth[AuthWrapper]
    App --> Toast[Toast System]
    
    Router --> Index[Index Page]
    Index --> Nav[Navigation]
    Index --> Profile[ProfileCreation]
    Index --> Dashboard[SkillsDashboard]
    Index --> ATS[ATSAnalyzer]
    
    Profile --> Enhanced[EnhancedProfileCreation]
    Dashboard --> Enhanced2[EnhancedSkillsDashboard]
    
    Enhanced --> UI[shadcn/ui Components]
    Enhanced2 --> UI
    ATS --> UI
    
    UI --> Button[Button]
    UI --> Card[Card]
    UI --> Form[Form Components]
    UI --> Chart[Chart Components]
</lov-mermaid>

## Database Schema

<lov-mermaid>
erDiagram
    profiles {
        uuid id PK
        uuid user_id FK
        text name
        text email
        text bio
        text career_goals
        text experience_level
        text current_role
        text target_role
        text industry
        text current_location
        array preferred_locations
        array target_roles
        array target_companies
        text profile_document_url
        timestamp created_at
        timestamp updated_at
    }
    
    skills {
        uuid id PK
        uuid profile_id FK
        text skill_name
        integer skill_level
        boolean is_core_skill
        integer market_demand_score
        numeric salary_impact
        text growth_trend
        timestamp created_at
    }
    
    skill_analysis {
        uuid id PK
        uuid profile_id FK
        jsonb analysis_data
        jsonb market_insights
        jsonb source_links
        timestamp last_updated
    }
    
    profiles ||--o{ skills : has
    profiles ||--o{ skill_analysis : generates
</lov-mermaid>

## Security Architecture

### Row Level Security (RLS)
- **Profiles**: Users can only access their own profile data
- **Skills**: Users can only manage skills linked to their profiles
- **Skill Analysis**: Users can only view analysis for their own profiles

### Authentication Flow
1. User authentication via Supabase Auth
2. JWT token validation on each request
3. RLS policies enforce data isolation
4. Secure API key management via Supabase secrets

## Edge Functions Architecture

<lov-mermaid>
graph LR
    subgraph "Edge Functions"
        SA[analyze-skills]
        GPC[generate-profile-content]
        ATS[ats-analyzer]
        SJ[search-jobs]
    end
    
    subgraph "External Services"
        OpenAI[OpenAI API]
        JSearch[JSearch API]
        RapidAPI[RapidAPI]
    end
    
    SA --> OpenAI
    GPC --> OpenAI
    ATS --> OpenAI
    SJ --> JSearch
    SJ --> RapidAPI
</lov-mermaid>

## Performance Optimizations

### Frontend
- **Code Splitting**: Route-based code splitting with React Router
- **Lazy Loading**: Components loaded on demand
- **Caching**: React Query for API response caching
- **Optimistic Updates**: Immediate UI feedback

### Backend
- **Edge Functions**: Globally distributed for low latency
- **Database Indexing**: Optimized queries with proper indexes
- **Connection Pooling**: Efficient database connections
- **Caching Strategies**: Analysis results cached to reduce API calls

## Scalability Considerations

### Horizontal Scaling
- Stateless edge functions can scale automatically
- Database read replicas for improved performance
- CDN integration for static assets

### Vertical Scaling
- PostgreSQL can scale vertically with Supabase
- Edge function memory and timeout adjustments
- Storage scaling with Supabase buckets

## Deployment Architecture

<lov-mermaid>
graph TB
    subgraph "Development"
        Dev[Local Development]
        Git[Git Repository]
    end
    
    subgraph "Production"
        Lovable[Lovable Platform]
        Supabase[Supabase Cloud]
        CDN[Global CDN]
    end
    
    subgraph "Monitoring"
        Logs[Edge Function Logs]
        Analytics[Usage Analytics]
        Errors[Error Tracking]
    end
    
    Dev --> Git
    Git --> Lovable
    Lovable --> CDN
    Lovable --> Supabase
    
    Supabase --> Logs
    Lovable --> Analytics
    Supabase --> Errors
</lov-mermaid>

## Technology Integration Points

### AI/ML Integration
- **OpenAI gpt-4o-mini**: Skills analysis, profile generation, ATS optimization
- **Custom Prompts**: Tailored prompts for career-specific insights
- **Response Processing**: Structured data extraction from AI responses

### Job Market Integration
- **JSearch API**: Real-time job listings
- **Geographic Filtering**: Location-based job matching
- **Skills Matching**: Algorithm for job-skill compatibility

### File Processing
- **Resume Parsing**: Automated extraction of profile data
- **Document Analysis**: ATS compatibility scoring
- **Structured Output**: Consistent data format across analyses