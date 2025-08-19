"use client"
import { authClient } from "@/lib/auth-client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { orpc, client } from "@/utils/orpc";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { FileText, Plus, Edit, Trash2, Download, Copy } from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";

export default function Dashboard() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: session, isPending } = authClient.useSession();

  // API queries
  const userProfile = useQuery(orpc.user.profile.queryOptions());
  const userSubscription = useQuery(orpc.user.subscription.queryOptions());
  const userStats = useQuery(orpc.user.stats.queryOptions());
  const resumes = useQuery(orpc.resume.list.queryOptions());

  // Mutations
  const deleteResume = useMutation({
    mutationFn: (id: string) => client.resume.delete({ id }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['resume', 'list'] });
      toast.success("Resume deleted successfully");
    },
    onError: (error) => {
      toast.error("Failed to delete resume");
    },
  });

  const duplicateResume = useMutation({
    mutationFn: (id: string) => client.resume.duplicate({ id }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['resume', 'list'] });
      toast.success("Resume duplicated successfully");
    },
    onError: (error) => {
      toast.error("Failed to duplicate resume");
    },
  });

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
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-24 bg-muted rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!session) {
    return null;
  }

  const planColor = userSubscription.data?.plan === 'premium' ? 'bg-gradient-to-r from-purple-500 to-pink-500' :
                   userSubscription.data?.plan === 'pro' ? 'bg-gradient-to-r from-blue-500 to-cyan-500' :
                   'bg-gradient-to-r from-gray-500 to-gray-600';

  return (
    <div className="container mx-auto px-4 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Welcome back, {session.user.name}!</h1>
          <p className="text-muted-foreground">
            Manage your resumes, cover letters, and portfolios
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge className={`${planColor} text-white`}>
            {userSubscription.data?.plan?.toUpperCase() || 'FREE'} Plan
          </Badge>
          {userSubscription.data?.plan === 'free' && (
            <Button variant="outline" size="sm">
              Upgrade Plan
            </Button>
          )}
        </div>
      </div>

      {/* Stats Overview */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Resumes Created</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{userStats.data?.resumesCreated || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Cover Letters</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{userStats.data?.coverLettersGenerated || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Downloads</CardTitle>
            <Download className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{userStats.data?.totalDownloads || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">AI Credits</CardTitle>
            <Badge variant="secondary">{userStats.data?.aiCreditsRemaining || 0} left</Badge>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{userStats.data?.aiCreditsUsed || 0}</div>
            <p className="text-xs text-muted-foreground">credits used</p>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="cursor-pointer hover:shadow-lg transition-shadow">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Plus className="h-5 w-5" />
              Create New Resume
            </CardTitle>
            <CardDescription>
              Start building a professional resume from scratch
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild className="w-full">
              <Link href="/resume/new">Get Started</Link>
            </Button>
          </CardContent>
        </Card>

        <Card className="cursor-pointer hover:shadow-lg transition-shadow">
          <Link href="/cover-letters" className="block">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Generate Cover Letter
              </CardTitle>
              <CardDescription>
                AI-powered cover letter based on your resume
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="outline" className="w-full">
                View Cover Letters
              </Button>
            </CardContent>
          </Link>
        </Card>

        <Card className="cursor-pointer hover:shadow-lg transition-shadow">
          <Link href="/portfolios" className="block">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Create Portfolio
              </CardTitle>
              <CardDescription>
                Turn your resume into a beautiful online portfolio
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="outline" className="w-full">
                View Portfolios
              </Button>
            </CardContent>
          </Link>
        </Card>
      </div>

      {/* Resume List */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-2xl font-bold">My Resumes</h2>
          <Button asChild>
            <Link href="/resume/new">
              <Plus className="h-4 w-4 mr-2" />
              New Resume
            </Link>
          </Button>
        </div>

        {resumes.isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="animate-pulse">
                <CardHeader>
                  <div className="h-4 bg-muted rounded w-3/4"></div>
                  <div className="h-3 bg-muted rounded w-1/2"></div>
                </CardHeader>
                <CardContent>
                  <div className="h-20 bg-muted rounded mb-4"></div>
                  <div className="flex gap-2">
                    <div className="h-8 bg-muted rounded flex-1"></div>
                    <div className="h-8 bg-muted rounded w-8"></div>
                    <div className="h-8 bg-muted rounded w-8"></div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : resumes.data?.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <FileText className="h-16 w-16 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No resumes yet</h3>
              <p className="text-muted-foreground text-center mb-4">
                Create your first resume to get started on your job search journey.
              </p>
              <Button asChild>
                <Link href="/resume/new">Create First Resume</Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {resumes.data?.map((resume) => (
              <Card key={resume.id} className="hover:shadow-lg transition-shadow">
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <CardTitle className="text-lg">{resume.title}</CardTitle>
                      <CardDescription>
                        {resume.targetJobTitle || "No target position"}
                      </CardDescription>
                    </div>
                    <Badge variant={
                      resume.status === 'completed' ? 'default' :
                      resume.status === 'draft' ? 'secondary' : 'outline'
                    }>
                      {resume.status}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between text-sm text-muted-foreground mb-4">
                    <span>Template: {resume.templateId}</span>
                    <span>{resume.downloadCount} downloads</span>
                  </div>
                  <div className="flex gap-2">
                    <Button asChild size="sm" className="flex-1">
                      <Link href={`/resume/${resume.id}/edit`}>
                        <Edit className="h-4 w-4 mr-1" />
                        Edit
                      </Link>
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => duplicateResume.mutate(resume.id)}
                      disabled={duplicateResume.isPending}
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => deleteResume.mutate(resume.id)}
                      disabled={deleteResume.isPending}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
