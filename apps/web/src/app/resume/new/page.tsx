"use client"
import { useQuery } from "@tanstack/react-query";
import { orpc } from "@/utils/orpc";
import { authClient } from "@/lib/auth-client";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, Suspense } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { ArrowLeft, FileText, Crown } from "lucide-react";

function NewResumeContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const templateId = searchParams.get('template');
  
  const { data: session, isPending } = authClient.useSession();
  const templates = useQuery(orpc.template.list.queryOptions({ input: { type: "resume" } }));

  useEffect(() => {
    if (!session && !isPending) {
      router.push("/login");
    }
  }, [session, isPending, router]);

  if (isPending) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-muted rounded w-1/4"></div>
          <div className="h-32 bg-muted rounded"></div>
        </div>
      </div>
    );
  }

  if (!session) {
    return null;
  }

  // If template is selected, show resume builder
  if (templateId) {
    const selectedTemplate = templates.data?.find(t => t.id === templateId);
    
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="flex items-center gap-4 mb-6">
          <Button variant="outline" asChild>
            <Link href="/resume/new">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Choose Different Template
            </Link>
          </Button>
          {selectedTemplate && (
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">Using template:</span>
              <Badge variant={selectedTemplate.isPremium ? "default" : "secondary"}>
                {selectedTemplate.name}
              </Badge>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Resume Builder Form */}
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Resume Information</CardTitle>
                <CardDescription>
                  Fill in your details to create your professional resume
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-center py-12 text-muted-foreground">
                  <FileText className="h-16 w-16 mx-auto mb-4" />
                  <p>Resume builder form coming soon!</p>
                  <p className="text-sm">This will include:</p>
                  <ul className="text-sm mt-2 space-y-1">
                    <li>• Personal information</li>
                    <li>• Work experience</li>
                    <li>• Education</li>
                    <li>• Skills</li>
                    <li>• Projects</li>
                  </ul>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Resume Preview */}
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Preview</CardTitle>
                <CardDescription>
                  See how your resume looks in real-time
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="bg-white border rounded-lg p-8 min-h-[600px] shadow-sm">
                  <div className="text-center text-muted-foreground">
                    <FileText className="h-16 w-16 mx-auto mb-4" />
                    <p>Resume preview will appear here</p>
                    <p className="text-sm">Template: {selectedTemplate?.name || 'Default'}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <div className="flex gap-2">
              <Button className="flex-1" disabled>
                Save Draft
              </Button>
              <Button variant="outline" className="flex-1" disabled>
                Download PDF
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Template selection view
  return (
    <div className="container mx-auto px-4 py-8 space-y-8">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="outline" asChild>
          <Link href="/dashboard">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Dashboard
          </Link>
        </Button>
        <div>
          <h1 className="text-3xl font-bold">Create New Resume</h1>
          <p className="text-muted-foreground">
            Choose a template to get started with your professional resume
          </p>
        </div>
      </div>

      {/* Template Selection */}
      <div>
        <h2 className="text-2xl font-bold mb-6">Choose a Template</h2>
        
        {templates.isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="animate-pulse">
                <CardHeader>
                  <div className="h-4 bg-muted rounded w-3/4"></div>
                  <div className="h-3 bg-muted rounded w-1/2"></div>
                </CardHeader>
                <CardContent>
                  <div className="h-32 bg-muted rounded mb-4"></div>
                  <div className="h-8 bg-muted rounded"></div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : templates.data?.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <FileText className="h-16 w-16 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No templates available</h3>
              <p className="text-muted-foreground text-center mb-4">
                Resume templates are being prepared. Please check back soon!
              </p>
              <Button asChild>
                <Link href="/dashboard">Back to Dashboard</Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {templates.data?.map((template) => (
              <Card key={template.id} className="hover:shadow-lg transition-shadow cursor-pointer">
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <CardTitle className="flex items-center gap-2">
                        {template.name}
                        {template.isPremium && <Crown className="h-4 w-4 text-yellow-500" />}
                      </CardTitle>
                      <CardDescription>{template.description}</CardDescription>
                    </div>
                    <Badge variant={template.isPremium ? "default" : "secondary"}>
                      {template.isPremium ? "Premium" : "Free"}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  {/* Template Preview */}
                  <div className="bg-muted rounded-lg p-4 mb-4 h-32 flex items-center justify-center">
                    <FileText className="h-16 w-16 text-muted-foreground" />
                  </div>
                  
                  <div className="flex flex-col gap-2">
                    <div className="text-sm text-muted-foreground">
                      Category: {template.category}
                    </div>
                    
                    <Button asChild className="w-full">
                      <Link href={`/resume/new?template=${template.id}`}>
                        Use This Template
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Help Section */}
      <Card className="bg-muted">
        <CardContent className="pt-6">
          <div className="text-center">
            <h3 className="text-lg font-semibold mb-2">Need help choosing?</h3>
            <p className="text-muted-foreground mb-4">
              All templates are ATS-friendly and fully customizable. You can always change the template later.
            </p>
            <div className="flex gap-4 justify-center">
              <Button asChild variant="outline">
                <Link href="/templates">View All Templates</Link>
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function NewResumePage() {
  return (
    <Suspense fallback={
      <div className="container mx-auto px-4 py-8">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-muted rounded w-1/4"></div>
          <div className="h-32 bg-muted rounded"></div>
        </div>
      </div>
    }>
      <NewResumeContent />
    </Suspense>
  );
}
