"use client"
import { useQuery } from "@tanstack/react-query";
import { orpc } from "@/utils/orpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { authClient } from "@/lib/auth-client";
import Link from "next/link";
import { Crown, FileText } from "lucide-react";

export default function TemplatesPage() {
  const { data: session } = authClient.useSession();
  const resumeTemplates = useQuery(orpc.template.list.queryOptions({ input: { type: "resume" } }));
  const portfolioTemplates = useQuery(orpc.template.list.queryOptions({ input: { type: "portfolio" } }));

  const TemplateCard = ({ template }: { template: any }) => (
    <Card className="hover:shadow-lg transition-shadow">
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
          
          {session ? (
            <Button asChild className="w-full">
              <Link href={`/resume/new?template=${template.id}`}>
                Use This Template
              </Link>
            </Button>
          ) : (
            <Button asChild className="w-full">
              <Link href="/login">Sign In to Use</Link>
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );

  return (
    <div className="container mx-auto px-4 py-8 space-y-8">
      {/* Header */}
      <div className="text-center space-y-4">
        <h1 className="text-4xl font-bold">Professional Templates</h1>
        <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
          Choose from our collection of professionally designed resume and portfolio templates.
          All templates are ATS-friendly and designed to help you stand out.
        </p>
      </div>

      {/* Resume Templates */}
      <section className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-3xl font-bold">Resume Templates</h2>
          <Badge variant="outline">{resumeTemplates.data?.length || 0} templates</Badge>
        </div>

        {resumeTemplates.isLoading ? (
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
        ) : resumeTemplates.data?.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <FileText className="h-16 w-16 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No templates available</h3>
              <p className="text-muted-foreground text-center">
                Resume templates are being prepared. Please check back soon!
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {resumeTemplates.data?.map((template) => (
              <TemplateCard key={template.id} template={template} />
            ))}
          </div>
        )}
      </section>

      {/* Portfolio Templates */}
      <section className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-3xl font-bold">Portfolio Templates</h2>
          <Badge variant="outline">{portfolioTemplates.data?.length || 0} templates</Badge>
        </div>

        {portfolioTemplates.isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2].map((i) => (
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
        ) : portfolioTemplates.data?.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <FileText className="h-16 w-16 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">Portfolio templates coming soon</h3>
              <p className="text-muted-foreground text-center">
                We're working on beautiful portfolio templates. Stay tuned!
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {portfolioTemplates.data?.map((template) => (
              <TemplateCard key={template.id} template={template} />
            ))}
          </div>
        )}
      </section>

      {/* Call to Action */}
      <section className="text-center py-12 bg-muted rounded-lg">
        <h3 className="text-2xl font-bold mb-4">Can't find what you're looking for?</h3>
        <p className="text-muted-foreground mb-6">
          All templates are customizable. Start with any template and make it your own.
        </p>
        <div className="flex gap-4 justify-center">
          {session ? (
            <Button asChild size="lg">
              <Link href="/dashboard">Go to Dashboard</Link>
            </Button>
          ) : (
            <Button asChild size="lg">
              <Link href="/login">Get Started Free</Link>
            </Button>
          )}
          <Button asChild size="lg" variant="outline">
            <Link href="/">Learn More</Link>
          </Button>
        </div>
      </section>
    </div>
  );
}
