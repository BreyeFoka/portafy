"use client"
import { useQuery } from "@tanstack/react-query";
import { orpc } from "@/utils/orpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { authClient } from "@/lib/auth-client";
import Link from "next/link";
import { FileText, Sparkles, Globe, Download } from "lucide-react";

export default function Home() {
  const healthCheck = useQuery(orpc.healthCheck.queryOptions());
  const { data: session } = authClient.useSession();

  const features = [
    {
      icon: FileText,
      title: "Professional Resume Builder",
      description: "Create stunning resumes with our easy-to-use builder and professional templates."
    },
    {
      icon: Sparkles,
      title: "AI-Powered Optimization",
      description: "Get AI suggestions for keywords, phrasing, and content to pass ATS systems."
    },
    {
      icon: Globe,
      title: "Portfolio Generator",
      description: "Turn your resume into a beautiful online portfolio with custom domains."
    },
    {
      icon: Download,
      title: "Multiple Export Options",
      description: "Download as PDF, DOCX, or share online. Free and premium templates available."
    }
  ];

  return (
    <div className="min-h-screen">
      {/* Hero Section */}
      <section className="container mx-auto px-4 py-16 text-center">
        <h1 className="text-4xl md:text-6xl font-bold mb-6 bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
          Build Job-Winning Resumes
        </h1>
        <p className="text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
          Create professional resumes, cover letters, and portfolios with AI-powered suggestions. 
          Pass ATS systems and impress recruiters.
        </p>
        
        <div className="flex gap-4 justify-center flex-wrap">
          {session ? (
            <Button size="lg" asChild>
              <Link href="/dashboard">Go to Dashboard</Link>
            </Button>
          ) : (
            <>
              <Button size="lg" asChild>
                <Link href="/login">Get Started Free</Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link href="/templates">View Templates</Link>
              </Button>
            </>
          )}
        </div>

        {/* API Status */}
        <div className="mt-8 flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <div
            className={`h-2 w-2 rounded-full ${healthCheck.data ? "bg-green-500" : "bg-red-500"}`}
          />
          <span>
            {healthCheck.isLoading
              ? "Checking system status..."
              : healthCheck.data
                ? "All systems operational"
                : "Service temporarily unavailable"}
          </span>
        </div>
      </section>

      {/* Features Section */}
      <section className="container mx-auto px-4 py-16">
        <h2 className="text-3xl font-bold text-center mb-12">Everything You Need to Land Your Dream Job</h2>
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          {features.map((feature, index) => (
            <Card key={index} className="text-center">
              <CardHeader>
                <feature.icon className="h-12 w-12 mx-auto text-blue-600 mb-4" />
                <CardTitle className="text-lg">{feature.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription>{feature.description}</CardDescription>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Pricing Preview */}
      <section className="container mx-auto px-4 py-16">
        <h2 className="text-3xl font-bold text-center mb-12">Choose Your Plan</h2>
        <div className="grid md:grid-cols-3 gap-6 max-w-4xl mx-auto">
          {/* Free Plan */}
          <Card className="relative">
            <CardHeader>
              <CardTitle>Free</CardTitle>
              <CardDescription>Perfect for getting started</CardDescription>
              <div className="text-3xl font-bold">$0<span className="text-base font-normal">/month</span></div>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-sm">
                <li>• 1 resume template</li>
                <li>• Basic resume builder</li>
                <li>• PDF export with watermark</li>
                <li>• Email support</li>
              </ul>
              <Button className="w-full mt-6" variant="outline" asChild>
                <Link href={session ? "/dashboard" : "/login"}>Get Started</Link>
              </Button>
            </CardContent>
          </Card>

          {/* Pro Plan */}
          <Card className="relative border-blue-500 shadow-lg">
            <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
              <span className="bg-blue-500 text-white px-4 py-1 rounded-full text-sm">Popular</span>
            </div>
            <CardHeader>
              <CardTitle>Pro</CardTitle>
              <CardDescription>For serious job seekers</CardDescription>
              <div className="text-3xl font-bold">$9<span className="text-base font-normal">/month</span></div>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-sm">
                <li>• Unlimited resumes</li>
                <li>• All premium templates</li>
                <li>• AI cover letter generation</li>
                <li>• Clean PDF exports</li>
                <li>• Priority support</li>
              </ul>
              <Button className="w-full mt-6" asChild>
                <Link href={session ? "/dashboard" : "/login"}>Start Pro</Link>
              </Button>
            </CardContent>
          </Card>

          {/* Premium Plan */}
          <Card>
            <CardHeader>
              <CardTitle>Premium</CardTitle>
              <CardDescription>Everything + portfolios</CardDescription>
              <div className="text-3xl font-bold">$19<span className="text-base font-normal">/month</span></div>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-sm">
                <li>• Everything in Pro</li>
                <li>• Portfolio generator</li>
                <li>• Custom domain support</li>
                <li>• Advanced AI features</li>
                <li>• Priority support</li>
              </ul>
              <Button className="w-full mt-6" variant="outline" asChild>
                <Link href={session ? "/dashboard" : "/login"}>Go Premium</Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* CTA Section */}
      <section className="bg-muted py-16">
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-3xl font-bold mb-4">Ready to Build Your Future?</h2>
          <p className="text-xl text-muted-foreground mb-8">
            Join thousands of job seekers who've landed their dream jobs with Portafy.
          </p>
          <Button size="lg" asChild>
            <Link href={session ? "/dashboard" : "/login"}>
              {session ? "Continue Building" : "Start Building Now"}
            </Link>
          </Button>
        </div>
      </section>
    </div>
  );
}
