import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Textarea } from './ui/textarea';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Badge } from './ui/badge';
import { Progress } from './ui/progress';
import { Alert, AlertDescription } from './ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from './ui/use-toast';
import { Loader2, CheckCircle, XCircle, AlertTriangle, TrendingUp } from 'lucide-react';
import mammoth from 'mammoth/mammoth.browser';

interface ATSAnalysisResult {
  overallScore: number;
  matchingSkills: string[];
  missingSkills: string[];
  partiallyMatchingSkills: string[];
  experienceMatch: {
    score: number;
    feedback: string;
  };
  educationMatch: {
    score: number;
    feedback: string;
  };
  keywordMatch: {
    score: number;
    matchedKeywords: string[];
    missingKeywords: string[];
  };
  recommendations: {
    immediate: string[];
    longTerm: string[];
  };
  atsOptimization: {
    score: number;
    suggestions: string[];
  };
  summary: string;
}

export const ATSAnalyzer: React.FC = () => {
  const [jobTitle, setJobTitle] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [resumeText, setResumeText] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<ATSAnalysisResult | null>(null);
  const { toast } = useToast();

  const handleResumeFile = async (file: File) => {
    try {
      if (file.name.toLowerCase().endsWith('.docx')) {
        const arrayBuffer = await file.arrayBuffer();
        const { value } = await mammoth.extractRawText({ arrayBuffer });
        setResumeText(value || '');
        toast({ title: 'Resume imported', description: 'Extracted text from DOCX successfully.' });
        return;
      }

      if (file.name.toLowerCase().endsWith('.txt')) {
        const text = await file.text();
        setResumeText(text);
        toast({ title: 'Resume imported', description: 'Text file loaded successfully.' });
        return;
      }

      if (file.name.toLowerCase().endsWith('.pdf')) {
        toast({
          title: 'PDF not supported yet',
          description: 'Please paste your resume text below or upload a .docx/.txt file.',
          variant: 'destructive',
        });
        return;
      }

      toast({
        title: 'Unsupported file type',
        description: 'Please upload a .docx, .txt, or paste the resume text.',
        variant: 'destructive',
      });
    } catch (e) {
      console.error('Failed to read resume file', e);
      toast({ title: 'Import failed', description: 'Could not read resume file.', variant: 'destructive' });
    }
  };

  const handleAnalyze = async () => {
    if (!jobTitle.trim() || !jobDescription.trim() || !resumeText.trim()) {
      toast({
        title: 'Missing Information',
        description: 'Please provide job title, job description, and resume.',
        variant: 'destructive',
      });
      return;
    }

    setIsAnalyzing(true);
    try {
      const { data, error } = await supabase.functions.invoke('ats-analyzer', {
        body: {
          jobTitle,
          jobDescription,
          companyName: companyName || 'Company',
          resumeText: resumeText,
        },
      });

      if (error) throw error;

      setAnalysisResult(data.analysis);
      toast({
        title: 'Analysis Complete',
        description: 'Your ATS analysis has been generated successfully.',
      });
    } catch (error) {
      console.error('Error analyzing profile:', error);
      toast({
        title: 'Analysis Failed',
        description: 'Failed to analyze your profile. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-green-600';
    if (score >= 60) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getScoreBgColor = (score: number) => {
    if (score >= 80) return 'bg-green-500';
    if (score >= 60) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold">ATS Profile Analyzer</h1>
        <p className="text-muted-foreground">
          Compare your profile against job requirements and get detailed insights
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Job Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="jobTitle">Job Title *</Label>
              <Input
                id="jobTitle"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="e.g., Senior Software Engineer"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="companyName">Company Name (Optional)</Label>
              <Input
                id="companyName"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="e.g., Google"
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="jobDescription">Job Description *</Label>
            <Textarea
              id="jobDescription"
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste the complete job description here..."
              className="min-h-[200px]"
            />
          </div>
          <Button 
            onClick={handleAnalyze} 
            disabled={isAnalyzing || !jobTitle.trim() || !jobDescription.trim()}
            className="w-full"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Analyzing Profile...
              </>
            ) : (
              <>
                <TrendingUp className="mr-2 h-4 w-4" />
                Analyze My Profile
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {analysisResult && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                Analysis Results
                <Badge variant="outline" className={getScoreColor(analysisResult.overallScore)}>
                  {analysisResult.overallScore}% Match
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-sm font-medium">Overall ATS Score</span>
                    <span className={`text-sm font-bold ${getScoreColor(analysisResult.overallScore)}`}>
                      {analysisResult.overallScore}%
                    </span>
                  </div>
                  <Progress 
                    value={analysisResult.overallScore} 
                    className="h-3"
                  />
                </div>
                <Alert>
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>
                    {analysisResult.summary}
                  </AlertDescription>
                </Alert>
              </div>
            </CardContent>
          </Card>

          <Tabs defaultValue="skills" className="w-full">
            <TabsList className="grid w-full grid-cols-5">
              <TabsTrigger value="skills">Skills</TabsTrigger>
              <TabsTrigger value="experience">Experience</TabsTrigger>
              <TabsTrigger value="keywords">Keywords</TabsTrigger>
              <TabsTrigger value="optimization">ATS Tips</TabsTrigger>
              <TabsTrigger value="recommendations">Action Plan</TabsTrigger>
            </TabsList>

            <TabsContent value="skills" className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg flex items-center gap-2">
                      <CheckCircle className="h-5 w-5 text-green-600" />
                      Matching Skills
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex flex-wrap gap-2">
                      {analysisResult.matchingSkills.map((skill, index) => (
                        <Badge key={index} variant="default" className="bg-green-100 text-green-800">
                          {skill}
                        </Badge>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg flex items-center gap-2">
                      <AlertTriangle className="h-5 w-5 text-yellow-600" />
                      Partial Matches
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex flex-wrap gap-2">
                      {analysisResult.partiallyMatchingSkills.map((skill, index) => (
                        <Badge key={index} variant="outline" className="border-yellow-500 text-yellow-700">
                          {skill}
                        </Badge>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg flex items-center gap-2">
                      <XCircle className="h-5 w-5 text-red-600" />
                      Missing Skills
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex flex-wrap gap-2">
                      {analysisResult.missingSkills.map((skill, index) => (
                        <Badge key={index} variant="destructive" className="bg-red-100 text-red-800">
                          {skill}
                        </Badge>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="experience" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Experience Match Analysis</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-sm font-medium">Experience Score</span>
                      <span className={`text-sm font-bold ${getScoreColor(analysisResult.experienceMatch.score)}`}>
                        {analysisResult.experienceMatch.score}%
                      </span>
                    </div>
                    <Progress value={analysisResult.experienceMatch.score} className="h-2" />
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {analysisResult.experienceMatch.feedback}
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Education Match Analysis</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-sm font-medium">Education Score</span>
                      <span className={`text-sm font-bold ${getScoreColor(analysisResult.educationMatch.score)}`}>
                        {analysisResult.educationMatch.score}%
                      </span>
                    </div>
                    <Progress value={analysisResult.educationMatch.score} className="h-2" />
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {analysisResult.educationMatch.feedback}
                  </p>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="keywords" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Keyword Analysis</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-sm font-medium">Keyword Match Score</span>
                      <span className={`text-sm font-bold ${getScoreColor(analysisResult.keywordMatch.score)}`}>
                        {analysisResult.keywordMatch.score}%
                      </span>
                    </div>
                    <Progress value={analysisResult.keywordMatch.score} className="h-2" />
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <h4 className="font-medium text-green-600 mb-2">Found Keywords</h4>
                      <div className="flex flex-wrap gap-2">
                        {analysisResult.keywordMatch.matchedKeywords.map((keyword, index) => (
                          <Badge key={index} variant="outline" className="border-green-500 text-green-700">
                            {keyword}
                          </Badge>
                        ))}
                      </div>
                    </div>
                    <div>
                      <h4 className="font-medium text-red-600 mb-2">Missing Keywords</h4>
                      <div className="flex flex-wrap gap-2">
                        {analysisResult.keywordMatch.missingKeywords.map((keyword, index) => (
                          <Badge key={index} variant="outline" className="border-red-500 text-red-700">
                            {keyword}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="optimization" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>ATS Optimization Score</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-sm font-medium">ATS Compatibility</span>
                      <span className={`text-sm font-bold ${getScoreColor(analysisResult.atsOptimization.score)}`}>
                        {analysisResult.atsOptimization.score}%
                      </span>
                    </div>
                    <Progress value={analysisResult.atsOptimization.score} className="h-2" />
                  </div>
                  
                  <div>
                    <h4 className="font-medium mb-3">Optimization Suggestions</h4>
                    <ul className="space-y-2">
                      {analysisResult.atsOptimization.suggestions.map((suggestion, index) => (
                        <li key={index} className="flex items-start gap-2">
                          <div className="w-1.5 h-1.5 rounded-full bg-primary mt-2 flex-shrink-0" />
                          <span className="text-sm">{suggestion}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="recommendations" className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-orange-600">Immediate Actions</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-3">
                      {analysisResult.recommendations.immediate.map((action, index) => (
                        <li key={index} className="flex items-start gap-2">
                          <div className="w-1.5 h-1.5 rounded-full bg-orange-500 mt-2 flex-shrink-0" />
                          <span className="text-sm">{action}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-blue-600">Long-term Strategy</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-3">
                      {analysisResult.recommendations.longTerm.map((action, index) => (
                        <li key={index} className="flex items-start gap-2">
                          <div className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-2 flex-shrink-0" />
                          <span className="text-sm">{action}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      )}
    </div>
  );
};