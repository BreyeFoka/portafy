"use client"
import { authClient } from "@/lib/auth-client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { orpc, client } from "@/utils/orpc";
import { useRouter, useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Save, Download } from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";
import { ExportComponent } from "@/components/export-component";

export default function EditResumePage() {
  const router = useRouter();
  const params = useParams();
  const queryClient = useQueryClient();
  const { data: session, isPending } = authClient.useSession();
  const resumeId = params.id as string;

  // Load resume data
  const resume = useQuery(orpc.resume.get.queryOptions({ input: { id: resumeId } }));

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

  // Update mutation
  const updateResume = useMutation({
    mutationFn: (data: any) => client.resume.update(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['resume', 'get'] });
      queryClient.invalidateQueries({ queryKey: ['resume', 'list'] });
      toast.success("Resume updated successfully");
    },
    onError: (error) => {
      toast.error("Failed to update resume");
    },
  });

  // Sync form data with loaded resume
  useEffect(() => {
    if (resume.data) {
      const personalInfo = resume.data.personalInfo as any;
      setFormData({
        title: resume.data.title || "",
        targetJobTitle: resume.data.targetJobTitle || "",
        personalInfo: {
          firstName: personalInfo?.firstName || "",
          lastName: personalInfo?.lastName || "",
          email: personalInfo?.email || "",
          phone: personalInfo?.phone || "",
          address: personalInfo?.address || "",
          website: personalInfo?.website || "",
          linkedin: personalInfo?.linkedin || "",
        }
      });
    }
  }, [resume.data]);

  useEffect(() => {
    if (!session && !isPending) {
      router.push("/login");
    }
  }, [session, isPending, router]);

  const handleSave = () => {
    updateResume.mutate({
      id: resumeId,
      title: formData.title,
      targetJobTitle: formData.targetJobTitle,
      personalInfo: formData.personalInfo,
    });
  };

  if (isPending || resume.isLoading) {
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

  if (resume.error) {
    return (
      <div className="container mx-auto px-4 py-8">
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <h3 className="text-lg font-semibold mb-2">Resume not found</h3>
            <p className="text-muted-foreground text-center mb-4">
              The resume you're looking for doesn't exist or you don't have permission to edit it.
            </p>
            <Button asChild>
              <Link href="/dashboard">Back to Dashboard</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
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
          <h1 className="text-3xl font-bold">Edit Resume</h1>
          <p className="text-muted-foreground">
            Make changes to your resume and save when ready
          </p>
        </div>
        <div className="flex gap-2">
          <Button onClick={handleSave} disabled={updateResume.isPending}>
            <Save className="h-4 w-4 mr-2" />
            {updateResume.isPending ? "Saving..." : "Save Changes"}
          </Button>
          <Button variant="outline" disabled>
            <Download className="h-4 w-4 mr-2" />
            Download PDF
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Resume Editor */}
        <div className="space-y-6">
          {/* Basic Information */}
          <Card>
            <CardHeader>
              <CardTitle>Basic Information</CardTitle>
              <CardDescription>
                Update your resume title and target position
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="title">Resume Title</Label>
                <Input
                  id="title"
                  value={formData.title}
                  onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                  placeholder="My Resume"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="targetJob">Target Job Title</Label>
                <Input
                  id="targetJob"
                  value={formData.targetJobTitle}
                  onChange={(e) => setFormData(prev => ({ ...prev, targetJobTitle: e.target.value }))}
                  placeholder="Software Engineer"
                />
              </div>
            </CardContent>
          </Card>

          {/* Personal Information */}
          <Card>
            <CardHeader>
              <CardTitle>Personal Information</CardTitle>
              <CardDescription>
                Your contact details and personal information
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

          {/* Placeholder for additional sections */}
          <Card className="opacity-75">
            <CardHeader>
              <CardTitle>Experience, Education & Skills</CardTitle>
              <CardDescription>
                Advanced resume sections coming soon
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground text-center py-8">
                Work experience, education, skills, and projects sections will be available soon.
              </p>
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
                <div className="space-y-4">
                  <div className="text-center border-b pb-4">
                    <h2 className="text-2xl font-bold text-gray-900">
                      {formData.personalInfo.firstName} {formData.personalInfo.lastName}
                    </h2>
                    {formData.targetJobTitle && (
                      <p className="text-lg text-gray-600 mt-1">{formData.targetJobTitle}</p>
                    )}
                    <div className="flex flex-wrap justify-center gap-4 mt-2 text-sm text-gray-600">
                      {formData.personalInfo.email && <span>{formData.personalInfo.email}</span>}
                      {formData.personalInfo.phone && <span>{formData.personalInfo.phone}</span>}
                      {formData.personalInfo.address && <span>{formData.personalInfo.address}</span>}
                    </div>
                    <div className="flex flex-wrap justify-center gap-4 mt-2 text-sm text-gray-600">
                      {formData.personalInfo.website && (
                        <a href={formData.personalInfo.website} className="text-blue-600 hover:underline">
                          Website
                        </a>
                      )}
                      {formData.personalInfo.linkedin && (
                        <a href={formData.personalInfo.linkedin} className="text-blue-600 hover:underline">
                          LinkedIn
                        </a>
                      )}
                    </div>
                  </div>
                  
                  <div className="text-center text-gray-500 py-8">
                    <p>Additional sections (Experience, Education, Skills) will appear here as you add them.</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Export Section */}
        <div className="space-y-6">
          <ExportComponent 
            resumeId={resumeId} 
            resumeTitle={formData.title || resume.data?.title}
          />
        </div>
      </div>
    </div>
  );
}
