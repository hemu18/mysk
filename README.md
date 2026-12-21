# SkillForge - AI-Powered Career Development Platform

SkillForge analyses your skills against target roles, estimates how well your resume matches a job description, and finds current openings. It's my first AI build, and now a migration case study.

**Two versions live in this repo:**

| | v1: Lovable build (Sep 2025) | v2: Claude-hosted rebuild (Dec 2026) |
| --- | --- | --- |
| Stack | React, Supabase, OpenAI gpt-4o-mini, JSearch API | One web page hosted by Claude; AI, data and sign-in from Claude |
| Running cost to me | About $0 on free tiers; AI and job search billed to my accounts as usage grows | $0: each user's AI calls run on their own Claude plan |
| Guardrails | Fallback answers when AI parsing failed | 19 written rules, 24 unit tests, a 12-case live eval set |
| Code | `src/`, `supabase/` | [`v2/`](v2/) |

- [Migration log](docs/MIGRATION_LOG.md): what moving to v2 saved, gained and gave up
- [Guardrails and evals](docs/GUARDRAILS.md): what the app does and must never do, and how each rule is checked
- [v2 design](docs/V2_DESIGN.md) and [cost analysis](docs/COST_ANALYSIS.md)

v2 runs only inside Claude, so its users need a Claude account. The rest of this README describes v1.

**v1 status:** working prototype, built in two days in September 2025 with Lovable. Live demo: https://mysk.lovable.app (to be retired once v2 has been tested).

**Cost:** a full user journey costs well under one US cent in AI fees. The job-search API, not the AI, is the real cost and quota driver. See the [Cost Analysis](docs/COST_ANALYSIS.md).

## 🚀 Key Features

- **AI-Powered Skills Analysis** - Comprehensive skill assessment with market demand scoring
- **Intelligent Job Matching** - Real-time job recommendations based on skills and preferences  
- **ATS Resume Optimizer** - AI-driven resume analysis and optimization for Applicant Tracking Systems
- **Interactive Skills Dashboard** - Visual analytics and career insights
- **Market Intelligence** - Industry trends and salary impact analysis
- **Profile Enhancement** - AI-generated professional content and recommendations

## 🏗️ Architecture Overview

<details>
<summary>System Architecture Diagram</summary>

```mermaid
graph TB
    subgraph "Frontend Layer"
        UI[React + TypeScript UI]
        State[React Query State]
        Router[React Router]
        Styles[Tailwind CSS + shadcn/ui]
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
    
    UI --> API
    API --> DB
    EdgeFunctions --> OpenAI
    EdgeFunctions --> Jobs
    EdgeFunctions --> RapidAPI
    EdgeFunctions --> DB
```
</details>

## 📋 Documentation

- **[Technology Stack](docs/TECH_STACK.md)** - Comprehensive overview of technologies used
- **[Architecture Guide](docs/ARCHITECTURE.md)** - System architecture and data flow diagrams  
- **[Features Documentation](docs/FEATURES.md)** - Detailed feature descriptions and capabilities
- **[Cost Analysis](docs/COST_ANALYSIS.md)** - Cost per AI call, the job-search cost driver, and planned optimizations

## 🛠️ Technology Stack

### Frontend
- **React 18.3.1** with TypeScript for type-safe development
- **Tailwind CSS + shadcn/ui** for modern, accessible components
- **React Query** for efficient server state management
- **React Hook Form + Zod** for robust form handling and validation
- **Recharts** for interactive data visualizations

### Backend & Database
- **Supabase PostgreSQL** for scalable data storage
- **Supabase Edge Functions** (Deno runtime) for serverless computing
- **Row Level Security (RLS)** for secure data access
- **Supabase Auth** for user authentication and management
- **Supabase Storage** for secure file handling

### AI & External Integrations
- **OpenAI gpt-4o-mini** for intelligent analysis and content generation
- **JSearch API** for real-time job market data
- **RapidAPI** for extended functionality and data sources

## 💡 What I Learned

- **A working build is not a working product.** Lovable produced the app in two days, but the first version needed rework: skill suggestions weren't accurate and resume matching wasn't reliable. Getting the AI's answers right took more effort than building the screens.
- **The AI was the cheap part.** Model calls cost a fraction of a cent; the job-search API, called many times per request, was the real cost and quota risk.
- **Plan for the AI failing.** The skills and ATS features fall back to a rule-based answer if the model errors or returns invalid JSON, so users still get a result. Profile content doesn't yet, and should.
- **Structured output needs strict settings.** Asking a model for JSON at a creative temperature leads to parse failures; JSON mode and a low temperature are the fix.

## 🚀 Getting Started

### Prerequisites
- Node.js 18+ and npm (recommended: [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating))
- Git for version control

### Local Development Setup

```bash
# 1. Clone the repository
git clone <YOUR_GIT_URL>
cd skillforge

# 2. Install dependencies
npm install

# 3. Start development server
npm run dev
```

### Environment Configuration
The application uses Supabase for backend services. All necessary environment variables are pre-configured for seamless development.

## 🌐 Deployment

### Lovable Platform (Recommended)
1. Visit your [Lovable Project](https://lovable.dev/projects/cc2e211b-7696-453a-a475-3b5471ef72e6)
2. Click **Share → Publish** for instant deployment
3. Connect custom domain via **Project → Settings → Domains**

### Alternative Deployment Options
- **Vercel**: Connect your GitHub repository for automatic deployments
- **Netlify**: Deploy directly from your Git repository
- **Custom Server**: Build with `npm run build` and serve the `dist` folder

## 🔧 Development Workflow

### Code Editing Options

**1. Lovable Platform (AI-Powered)**
- Visit the [Lovable Project](https://lovable.dev/projects/cc2e211b-7696-453a-a475-3b5471ef72e6)
- Use AI prompts for intelligent code generation and modifications
- Changes automatically sync to GitHub

**2. Local IDE Development**
- Clone repository and work with your preferred IDE
- Push changes to automatically sync with Lovable
- Full TypeScript and ESLint support

**3. GitHub Codespaces**
- Launch cloud development environment
- Full VS Code experience in the browser
- Integrated terminal and debugging tools

## 📊 Features Deep Dive

### Skills Analysis Engine
- **AI-Powered Extraction**: Automatically identifies skills from resumes and profiles
- **Market Scoring**: Real-time demand analysis (1-100 scale)
- **Growth Predictions**: Industry trend analysis and future skill demands
- **Gap Analysis**: Identifies missing skills for target roles

### Job Matching Algorithm
- **Skills Compatibility**: Matches user skills to job requirements
- **Location Intelligence**: Geographic and remote work preferences
- **Experience Filtering**: Seniority-appropriate recommendations
- **Company Targeting**: Aligns with preferred companies and cultures

### ATS Optimization
- **Compatibility Scoring**: Simulates ATS parsing and scoring
- **Keyword Analysis**: Industry-specific keyword optimization
- **Format Validation**: Ensures ATS-friendly document structure
- **Content Enhancement**: AI-powered improvement suggestions

## 🔒 Security & Privacy

- **Row Level Security**: Database-level access control
- **JWT Authentication**: Secure session management
- **API Key Protection**: Encrypted external service integration  
- **GDPR Compliance**: Privacy-focused data handling
- **HTTPS Only**: Secure data transmission

## 📈 Performance Features

- **Edge Computing**: Globally distributed functions for low latency
- **Code Splitting**: Optimized bundle loading
- **Lazy Loading**: On-demand component rendering
- **Intelligent Caching**: Reduced API calls and faster responses
- **Database Optimization**: Indexed queries and connection pooling

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🆘 Support

- **Documentation**: Check the [docs/](docs/) folder for detailed guides
- **Issues**: Report bugs via GitHub Issues
- **Lovable Support**: Use the in-platform help system for AI-related questions

---

**Built with ❤️ using Lovable, React, and AI**
