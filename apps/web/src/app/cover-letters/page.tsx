"use client"

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { orpc, client } from "@/utils/orpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { FileText, Plus, Edit, Trash2, Copy, Brain } from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";

export default function CoverLettersPage() {
  const queryClient = useQueryClient();
  
  // Queries
  const coverLetters = useQuery(orpc.coverLetter.list.queryOptions({ input: {} }));
  const coverLetterStats = useQuery(orpc.coverLetter.stats.queryOptions());

  // Mutations
  const deleteCoverLetter = useMutation({
    mutationFn: (id: string) => client.coverLetter.delete({ id }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['coverLetter', 'list'] });
      toast.success("Cover letter deleted successfully");
    },
    onError: () => {
      toast.error("Failed to delete cover letter");
    },
  });

  const duplicateCoverLetter = useMutation({
    mutationFn: (id: string) => client.coverLetter.duplicate({ id }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['coverLetter', 'list'] });
      toast.success("Cover letter duplicated successfully");
    },
    onError: () => {
      toast.error("Failed to duplicate cover letter");
    },
  });

  if (coverLetters.isLoading) {
    return (
      <div className="container mx-auto py-8">
        <div className="grid gap-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-32 bg-muted animate-pulse rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold">Cover Letters</h1>
          <p className="text-muted-foreground mt-2">
            Create personalized cover letters that get you noticed
          </p>
        </div>
        <Link href="/cover-letters/new">
          <Button size="lg">
            <Plus className="mr-2 h-4 w-4" />
            Create Cover Letter
          </Button>
        </Link>
      </div>

      {/* Stats Cards */}
      {coverLetterStats.data && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total</CardTitle>
              <FileText className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{coverLetterStats.data.totalCoverLetters}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Drafts</CardTitle>
              <Edit className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{coverLetterStats.data.draftCoverLetters}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Completed</CardTitle>
              <Badge variant="secondary" className="h-4 w-4" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{coverLetterStats.data.completedCoverLetters}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">AI Generated</CardTitle>
              <Brain className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{coverLetterStats.data.aiGeneratedCoverLetters}</div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Cover Letters Grid */}
      {coverLetters.data?.coverLetters?.length === 0 ? (
        <Card className="text-center py-16">
          <CardContent>
            <FileText className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No cover letters yet</h3>
            <p className="text-muted-foreground mb-6">
              Create your first cover letter to get started. Use AI to generate personalized content for each job application.
            </p>
            <Link href="/cover-letters/new">
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Create Your First Cover Letter
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {coverLetters.data?.coverLetters?.map((coverLetter) => (
            <Card key={coverLetter.id} className="hover:shadow-md transition-shadow">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <h3 className="font-semibold text-lg">{coverLetter.title}</h3>
                      <Badge 
                        variant={coverLetter.status === 'completed' ? 'default' : 
                                coverLetter.status === 'draft' ? 'secondary' : 'outline'}
                      >
                        {coverLetter.status}
                      </Badge>
                      {coverLetter.aiGenerated && (
                        <Badge variant="outline">
                          <Brain className="mr-1 h-3 w-3" />
                          AI Generated
                        </Badge>
                      )}
                    </div>
                    <div className="text-sm text-muted-foreground space-y-1">
                      <div><strong>Company:</strong> {coverLetter.company}</div>
                      <div><strong>Position:</strong> {coverLetter.position}</div>
                      <div><strong>Created:</strong> {new Date(coverLetter.createdAt).toLocaleDateString()}</div>
                      {coverLetter.downloadCount > 0 && (
                        <div><strong>Downloads:</strong> {coverLetter.downloadCount}</div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Link href={`/cover-letters/${coverLetter.id}/edit`}>
                      <Button variant="outline" size="sm">
                        <Edit className="h-4 w-4" />
                      </Button>
                    </Link>
                    
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => duplicateCoverLetter.mutate(coverLetter.id)}
                      disabled={duplicateCoverLetter.isPending}
                    >
                      <Copy className="h-4 w-4" />
                    </Button>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => deleteCoverLetter.mutate(coverLetter.id)}
                      disabled={deleteCoverLetter.isPending}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
