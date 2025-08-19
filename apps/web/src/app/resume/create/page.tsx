"use client"
import { authClient } from "@/lib/auth-client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { client } from "@/utils/orpc";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Plus } from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";

export default function CreateResumePage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: session, isPending } = authClient.useSession();

  // Local state for form data
  const [formData, setFormData] = useState({
    title: "",
    targetJobTitle: "",
    personalInfo: {
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      address: "",
      website: "",
      linkedin: "",
    }
  });

  // Create mutation
  const createResume = useMutation({
    mutationFn: (data: any) => client.resume.create(data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['resume', 'list'] });
      queryClient.invalidateQueries({ queryKey: ['user', 'stats'] });
      toast.success("Resume created successfully");
      router.push(`/resume/${data.id}/edit`);
    },
    onError: (error) => {
      toast.error("Failed to create resume");
    },
  });

  useEffect(() => {
    if (!session && !isPending) {
      router.push("/login");
    }
  }, [session, isPending, router]);

  // Pre-fill email from session
  useEffect(() => {
    if (session?.user?.email) {
      setFormData(prev => ({
        ...prev,
        personalInfo: {
          ...prev.personalInfo,
          email: session.user.email
        }
      }));
    }
  }, [session]);

  const handleCreate = () => {
    if (!formData.title.trim()) {
      toast.error("Please enter a resume title");
      return;
    }

    createResume.mutate({
      title: formData.title,
      targetJobTitle: formData.targetJobTitle,
      personalInfo: formData.personalInfo,
    });
  };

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
        <div className="flex-1">
          <h1 className="text-3xl font-bold">Create New Resume</h1>
          <p className="text-muted-foreground">
            Start building your professional resume
          </p>
        </div>
        <Button onClick={handleCreate} disabled={createResume.isPending}>
          <Plus className="h-4 w-4 mr-2" />
          {createResume.isPending ? "Creating..." : "Create Resume"}
        </Button>
      </div>

      <div className="max-w-2xl mx-auto space-y-6">
        {/* Basic Information */}
        <Card>
          <CardHeader>
            <CardTitle>Basic Information</CardTitle>
            <CardDescription>
              Let's start with some basic details about your resume
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="title">Resume Title *</Label>
              <Input
                id="title"
                value={formData.title}
                onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                placeholder="e.g. Software Engineer Resume, Marketing Manager CV"
                required
              />
              <p className="text-sm text-muted-foreground">
                Give your resume a descriptive title to help you organize multiple versions
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="targetJob">Target Job Title</Label>
              <Input
                id="targetJob"
                value={formData.targetJobTitle}
                onChange={(e) => setFormData(prev => ({ ...prev, targetJobTitle: e.target.value }))}
                placeholder="e.g. Senior Software Engineer, Marketing Manager"
              />
              <p className="text-sm text-muted-foreground">
                What position are you applying for? This will be displayed on your resume
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Personal Information */}
        <Card>
          <CardHeader>
            <CardTitle>Personal Information</CardTitle>
            <CardDescription>
              Add your contact details (you can skip this and add them later)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="firstName">First Name</Label>
                <Input
                  id="firstName"
                  value={formData.personalInfo.firstName}
                  onChange={(e) => setFormData(prev => ({
                    ...prev,
                    personalInfo: { ...prev.personalInfo, firstName: e.target.value }
                  }))}
                  placeholder="John"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lastName">Last Name</Label>
                <Input
                  id="lastName"
                  value={formData.personalInfo.lastName}
                  onChange={(e) => setFormData(prev => ({
                    ...prev,
                    personalInfo: { ...prev.personalInfo, lastName: e.target.value }
                  }))}
                  placeholder="Doe"
                />
              </div>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={formData.personalInfo.email}
                onChange={(e) => setFormData(prev => ({
                  ...prev,
                  personalInfo: { ...prev.personalInfo, email: e.target.value }
                }))}
                placeholder="john.doe@example.com"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="phone">Phone</Label>
              <Input
                id="phone"
                value={formData.personalInfo.phone}
                onChange={(e) => setFormData(prev => ({
                  ...prev,
                  personalInfo: { ...prev.personalInfo, phone: e.target.value }
                }))}
                placeholder="+1 (555) 123-4567"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="address">Address</Label>
              <Input
                id="address"
                value={formData.personalInfo.address}
                onChange={(e) => setFormData(prev => ({
                  ...prev,
                  personalInfo: { ...prev.personalInfo, address: e.target.value }
                }))}
                placeholder="123 Main St, City, State 12345"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="website">Website</Label>
              <Input
                id="website"
                value={formData.personalInfo.website}
                onChange={(e) => setFormData(prev => ({
                  ...prev,
                  personalInfo: { ...prev.personalInfo, website: e.target.value }
                }))}
                placeholder="https://johndoe.com"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="linkedin">LinkedIn</Label>
              <Input
                id="linkedin"
                value={formData.personalInfo.linkedin}
                onChange={(e) => setFormData(prev => ({
                  ...prev,
                  personalInfo: { ...prev.personalInfo, linkedin: e.target.value }
                }))}
                placeholder="https://linkedin.com/in/johndoe"
              />
            </div>
          </CardContent>
        </Card>

        {/* Next Steps */}
        <Card>
          <CardHeader>
            <CardTitle>What's Next?</CardTitle>
            <CardDescription>
              After creating your resume, you'll be able to:
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>• Add work experience and job history</li>
              <li>• Include your education and certifications</li>
              <li>• List your skills and competencies</li>
              <li>• Add projects and accomplishments</li>
              <li>• Customize the design and layout</li>
              <li>• Download as PDF when ready</li>
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
