# SkillForge Technology Stack

> **About this document:** written during the v1 Lovable build in September 2025, and describes v1 only. Some items describe plans or general platform features rather than what was built. For an accurate summary, see the [README](../README.md) and the [migration log](MIGRATION_LOG.md).

## Frontend Technologies

### Core Framework
- **React 18.3.1** - Modern React with hooks and concurrent features
- **TypeScript** - Type-safe JavaScript for better development experience
- **Vite** - Fast build tool and development server

### UI & Styling
- **Tailwind CSS** - Utility-first CSS framework
- **shadcn/ui** - High-quality, accessible React components
- **Lucide React** - Beautiful SVG icons
- **next-themes** - Theme switching (dark/light mode)

### State Management & Data Fetching
- **TanStack Query (React Query)** - Server state management and caching
- **React Hook Form** - Performant forms with easy validation
- **Zod** - TypeScript-first schema validation

### Routing & Navigation
- **React Router DOM 6.30.1** - Client-side routing
- **BrowserRouter** - HTML5 history API routing

### Charts & Visualizations
- **Recharts** - Composable charting library for React
- **Embla Carousel** - Smooth carousel/slider component

## Backend Technologies

### Database & Authentication
- **Supabase** - Open-source Firebase alternative
- **PostgreSQL** - Robust relational database
- **Row Level Security (RLS)** - Database-level authorization
- **Supabase Auth** - Built-in authentication system

### Serverless Functions
- **Supabase Edge Functions** - Deno-based serverless functions
- **TypeScript Runtime** - Type-safe serverless execution

### File Storage
- **Supabase Storage** - S3-compatible object storage
- **File Upload Handling** - Secure file management

## External API Integrations

### AI & Machine Learning
- **OpenAI gpt-4o-mini** - Advanced AI for skills analysis and content generation
- **Custom AI Prompts** - Tailored prompts for career insights

### Job Market Data
- **JSearch API (RapidAPI)** - Real-time job listings
- **Adzuna API** - Job market analytics and salary data

### Document Processing
- **Mammoth.js** - Word document processing
- **PDF Processing** - Resume and document analysis

## Development Tools

### Build & Development
- **Vite** - Lightning-fast build tool
- **ESLint** - Code linting and style enforcement
- **PostCSS** - CSS processing and optimization

### Package Management
- **npm/Bun** - Package management and dependency resolution
- **Lockfiles** - Consistent dependency versions

### Type Safety
- **TypeScript** - Static type checking
- **Zod** - Runtime type validation
- **React Hook Form Resolvers** - Form validation integration

## Component Libraries & UI

### Core UI Components
```typescript
// From shadcn/ui
- Accordion, Alert Dialog, Avatar
- Button, Card, Calendar, Carousel
- Chart, Checkbox, Dialog, Dropdown
- Form, Input, Label, Navigation Menu
- Popover, Progress, Select, Sheet
- Sidebar, Table, Tabs, Textarea
- Toast, Tooltip, and more...
```

### Custom Components
- **AuthWrapper** - Authentication state management
- **Navigation** - App navigation and user controls
- **ProfileCreation** - User profile setup wizard
- **SkillsDashboard** - Skills analysis and visualization
- **ATSAnalyzer** - Resume optimization tool
- **DemoLoginButton** - Demo authentication flow

## Architecture Patterns

### Frontend Patterns
- **Component Composition** - Reusable, composable components
- **Custom Hooks** - Shared logic extraction
- **Provider Pattern** - Context-based state sharing
- **Render Props** - Flexible component APIs

### Backend Patterns
- **Serverless Architecture** - Event-driven, scalable functions
- **Database-First** - Schema-driven development
- **API-First** - RESTful API design
- **Security by Default** - RLS and authentication-first approach

## Performance Features

### Frontend Optimization
- **Code Splitting** - Route-based bundle splitting
- **Lazy Loading** - On-demand component loading
- **Memoization** - React.memo and useMemo optimizations
- **Debounced Inputs** - Reduced API calls

### Backend Optimization
- **Edge Computing** - Globally distributed functions
- **Database Indexing** - Optimized query performance
- **Connection Pooling** - Efficient database connections
- **Caching** - Response caching and memoization

## Security Features

### Authentication & Authorization
- **JWT Tokens** - Secure authentication
- **Row Level Security** - Database-level access control
- **API Key Management** - Secure external API integration
- **CORS Configuration** - Cross-origin resource sharing

### Data Protection
- **Input Validation** - Zod schema validation
- **SQL Injection Prevention** - Parameterized queries
- **XSS Protection** - Content sanitization
- **HTTPS Only** - Secure data transmission

## Development Experience

### Type Safety
- **End-to-End Types** - Database to frontend type safety
- **API Response Types** - Generated from Supabase schema
- **Form Validation** - Type-safe form handling

### Developer Tools
- **Hot Module Replacement** - Fast development feedback
- **TypeScript IntelliSense** - Enhanced code completion
- **ESLint Integration** - Code quality enforcement
- **Supabase CLI** - Database migrations and management

## Deployment & Infrastructure

### Hosting
- **Lovable Platform** - Integrated development and deployment
- **Supabase Cloud** - Managed database and backend services
- **Global CDN** - Fast content delivery

### CI/CD
- **Git Integration** - Version control and collaboration
- **Automatic Deployments** - Push-to-deploy workflow
- **Environment Management** - Development and production environments

## Monitoring & Analytics

### Application Monitoring
- **Supabase Dashboard** - Real-time database metrics
- **Edge Function Logs** - Serverless function monitoring
- **Error Tracking** - Application error monitoring

### User Analytics
- **Usage Metrics** - User interaction tracking
- **Performance Metrics** - Application performance monitoring
- **Feature Analytics** - Feature usage and adoption