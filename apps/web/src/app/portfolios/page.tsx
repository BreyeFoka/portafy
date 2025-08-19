"use client"

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { orpc, client } from "@/utils/orpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Globe, Plus, Edit, Trash2, Copy, Eye, EyeOff, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";

export default function PortfoliosPage() {
  const queryClient = useQueryClient();
  
  // Queries
  const portfolios = useQuery(orpc.portfolio.list.queryOptions({ input: {} }));
  const portfolioStats = useQuery(orpc.portfolio.stats.queryOptions());

  // Mutations
  const deletePortfolio = useMutation({
    mutationFn: (id: string) => client.portfolio.delete({ id }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['portfolio', 'list'] });
      toast.success("Portfolio deleted successfully");
    },
    onError: () => {
      toast.error("Failed to delete portfolio");
    },
  });

  const duplicatePortfolio = useMutation({
    mutationFn: (id: string) => client.portfolio.duplicate({ id, newSlug: `portfolio-copy-${Date.now()}` }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['portfolio', 'list'] });
      toast.success("Portfolio duplicated successfully");
    },
    onError: () => {
      toast.error("Failed to duplicate portfolio");
    },
  });

  const togglePublish = useMutation({
    mutationFn: (data: { id: string; isPublic: boolean }) => 
      client.portfolio.togglePublish(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['portfolio', 'list'] });
      toast.success("Portfolio visibility updated");
    },
    onError: () => {
      toast.error("Failed to update portfolio visibility");
    },
  });

  if (portfolios.isLoading) {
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
          <h1 className="text-3xl font-bold">Portfolios</h1>
          <p className="text-muted-foreground mt-2">
            Create beautiful online portfolios to showcase your work
          </p>
        </div>
        <Link href="/portfolios/new">
          <Button size="lg">
            <Plus className="mr-2 h-4 w-4" />
            Create Portfolio
          </Button>
        </Link>
      </div>

      {/* Stats Cards */}
      {portfolioStats.data && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total</CardTitle>
              <Globe className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{portfolioStats.data.totalPortfolios}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Published</CardTitle>
              <Eye className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{portfolioStats.data.publishedPortfolios}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Draft</CardTitle>
              <EyeOff className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{portfolioStats.data.draftPortfolios}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Views</CardTitle>
              <ExternalLink className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{portfolioStats.data.totalViews}</div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Portfolios Grid */}
      {portfolios.data?.portfolios?.length === 0 ? (
        <Card className="text-center py-16">
          <CardContent>
            <Globe className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No portfolios yet</h3>
            <p className="text-muted-foreground mb-6">
              Transform your resume into a beautiful online portfolio. Perfect for showcasing your work to potential employers.
            </p>
            <Link href="/portfolios/new">
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Create Your First Portfolio
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {portfolios.data?.portfolios?.map((portfolio) => (
            <Card key={portfolio.id} className="hover:shadow-md transition-shadow">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <h3 className="font-semibold text-lg">{portfolio.title}</h3>
                      <Badge 
                        variant={portfolio.isPublic ? 'default' : 'secondary'}
                      >
                        {portfolio.isPublic ? 'Published' : 'Draft'}
                      </Badge>
                      {portfolio.customDomain && (
                        <Badge variant="outline">Custom Domain</Badge>
                      )}
                    </div>
                    <div className="text-sm text-muted-foreground space-y-1">
                      <div><strong>URL:</strong> /{portfolio.slug}</div>
                      <div><strong>Template:</strong> {portfolio.templateId}</div>
                      <div><strong>Created:</strong> {new Date(portfolio.createdAt).toLocaleDateString()}</div>
                      {portfolio.viewCount > 0 && (
                        <div><strong>Views:</strong> {portfolio.viewCount}</div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {portfolio.isPublic && (
                      <Button variant="outline" size="sm" asChild>
                        <Link href={`/p/${portfolio.slug}`} target="_blank">
                          <ExternalLink className="h-4 w-4" />
                        </Link>
                      </Button>
                    )}

                    <Link href={`/portfolios/${portfolio.id}/edit`}>
                      <Button variant="outline" size="sm">
                        <Edit className="h-4 w-4" />
                      </Button>
                    </Link>
                    
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => togglePublish.mutate({
                        id: portfolio.id,
                        isPublic: !portfolio.isPublic
                      })}
                      disabled={togglePublish.isPending}
                    >
                      {portfolio.isPublic ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </Button>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => duplicatePortfolio.mutate(portfolio.id)}
                      disabled={duplicatePortfolio.isPending}
                    >
                      <Copy className="h-4 w-4" />
                    </Button>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => deletePortfolio.mutate(portfolio.id)}
                      disabled={deletePortfolio.isPending}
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
