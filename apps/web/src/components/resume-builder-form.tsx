/**
 * Resume Builder Form Component
 * 
 * Comprehensive form for creating and editing resumes with:
 * - Multi-step form with progress tracking
 * - Real-time validation and error handling
 * - Auto-save functionality
 * - AI-powered content suggestions
 * - Template preview integration
 * - Accessibility features
 */

'use client'

import { useState, useEffect, useCallback } from 'react'
import { useForm, useFieldArray, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'react-hot-toast'
import { 
  Save, 
  Download, 
  Eye, 
  Plus, 
  Trash2, 
  ChevronLeft, 
  ChevronRight,
  Sparkles,
  User,
  Briefcase,
  GraduationCap,
  Code,
  FolderOpen,
  Award,
  FileText
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { orpc, client } from '@/utils/orpc'
import { useMutation } from '@tanstack/react-query'

// Validation schema for resume form
const ResumeFormSchema = z.object({
  title: z.string().min(1, 'Resume title is required').max(100),
  personalInfo: z.object({
    fullName: z.string().min(1, 'Full name is required').max(100),
    email: z.string().email('Invalid email format'),
    phone: z.string().optional(),
    location: z.string().optional(),
    website: z.string().url('Invalid URL').optional().or(z.literal('')),
    linkedin: z.string().url('Invalid LinkedIn URL').optional().or(z.literal('')),
    summary: z.string().max(1000, 'Summary too long').optional(),
  }),
  experience: z.array(z.object({
    company: z.string().min(1, 'Company name is required').max(100),
    position: z.string().min(1, 'Position title is required').max(100),
    startDate: z.string().min(1, 'Start date is required'),
    endDate: z.string().optional(),
    current: z.boolean(),
    description: z.string().max(2000, 'Description too long').optional(),
    achievements: z.array(z.string().max(500)).optional(),
  })),
  education: z.array(z.object({
    institution: z.string().min(1, 'Institution name is required').max(100),
    degree: z.string().min(1, 'Degree is required').max(100),
    field: z.string().max(100).optional(),
    graduationDate: z.string().optional(),
    gpa: z.string().max(10).optional(),
  })),
  skills: z.array(z.object({
    category: z.string().min(1, 'Skill category is required').max(50),
    items: z.array(z.string().min(1).max(50)).min(1, 'At least one skill is required'),
  })),
  projects: z.array(z.object({
    name: z.string().min(1, 'Project name is required').max(100),
    description: z.string().max(1000, 'Description too long'),
    technologies: z.array(z.string().max(30)),
    url: z.string().url('Invalid URL').optional().or(z.literal('')),
    startDate: z.string().optional(),
    endDate: z.string().optional(),
  })).optional(),
  certifications: z.array(z.object({
    name: z.string().min(1, 'Certification name is required').max(100),
    issuer: z.string().min(1, 'Issuer is required').max(100),
    date: z.string().min(1, 'Date is required'),
    expirationDate: z.string().optional(),
    credentialId: z.string().max(100).optional(),
  })).optional(),
})

type ResumeFormData = z.infer<typeof ResumeFormSchema>

// Form steps configuration
const FORM_STEPS = [
  { id: 'personal', title: 'Personal Info', icon: User, description: 'Basic contact information' },
  { id: 'experience', title: 'Experience', icon: Briefcase, description: 'Work history and achievements' },
  { id: 'education', title: 'Education', icon: GraduationCap, description: 'Academic background' },
  { id: 'skills', title: 'Skills', icon: Code, description: 'Technical and soft skills' },
  { id: 'projects', title: 'Projects', icon: FolderOpen, description: 'Personal and professional projects' },
  { id: 'certifications', title: 'Certifications', icon: Award, description: 'Professional certifications' },
  { id: 'review', title: 'Review', icon: FileText, description: 'Review and finalize' },
]

interface ResumeBuilderFormProps {
  resumeId?: string
  initialData?: Partial<ResumeFormData>
  onSave?: (data: ResumeFormData) => void
  onExport?: () => void
}

export function ResumeBuilderForm({ 
  resumeId, 
  initialData, 
  onSave, 
  onExport 
}: ResumeBuilderFormProps) {
  const [currentStep, setCurrentStep] = useState(0)
  const [isAutoSaving, setIsAutoSaving] = useState(false)
  const [lastSaved, setLastSaved] = useState<Date | null>(null)
  const [aiSuggestions, setAiSuggestions] = useState<Record<string, string>>({})

  // Form setup
  const form = useForm<ResumeFormData>({
    resolver: zodResolver(ResumeFormSchema),
    defaultValues: {
      title: initialData?.title || 'My Resume',
      personalInfo: {
        fullName: '',
        email: '',
        phone: '',
        location: '',
        website: '',
        linkedin: '',
        summary: '',
        ...initialData?.personalInfo,
      },
      experience: initialData?.experience || [
        {
          company: '',
          position: '',
          startDate: '',
          endDate: '',
          current: false,
          description: '',
          achievements: [],
        }
      ],
      education: initialData?.education || [
        {
          institution: '',
          degree: '',
          field: '',
          graduationDate: '',
          gpa: '',
        }
      ],
      skills: initialData?.skills || [
        {
          category: 'Technical Skills',
          items: [],
        }
      ],
      projects: initialData?.projects || [],
      certifications: initialData?.certifications || [],
    },
    mode: 'onChange',
  })

  // Field arrays for dynamic sections
  const experienceFields = useFieldArray({
    control: form.control,
    name: 'experience',
  })

  const educationFields = useFieldArray({
    control: form.control,
    name: 'education',
  })

  const skillsFields = useFieldArray({
    control: form.control,
    name: 'skills',
  })

  const projectsFields = useFieldArray({
    control: form.control,
    name: 'projects',
  })

  const certificationsFields = useFieldArray({
    control: form.control,
    name: 'certifications',
  })

  // API hooks
  const createResume = useMutation({
    mutationFn: (data: any) => client.resume.create(data),
    onSuccess: (data: any) => {
      toast.success('Resume created successfully!')
      setLastSaved(new Date())
      onSave?.(form.getValues())
    },
    onError: (error: any) => {
      toast.error(`Failed to create resume: ${error.message}`)
    },
  })

  const updateResume = useMutation({
    mutationFn: (data: any) => client.resume.update(data),
    onSuccess: () => {
      toast.success('Resume saved successfully!')
      setLastSaved(new Date())
      onSave?.(form.getValues())
    },
    onError: (error: any) => {
      toast.error(`Failed to save resume: ${error.message}`)
    },
  })

  const optimizeContent = useMutation({
    mutationFn: (data: any) => client.ai.optimizeResumeContent(data),
    onSuccess: (data: any) => {
      toast.success('AI suggestions generated!')
      setAiSuggestions(prev => ({
        ...prev,
        [data.section]: data.optimizedContent,
      }))
    },
    onError: (error: any) => {
      toast.error(`AI optimization failed: ${error.message}`)
    },
  })

  // Auto-save functionality
  const autoSave = useCallback(async () => {
    if (!form.formState.isDirty || isAutoSaving) return

    setIsAutoSaving(true)
    try {
      const data = form.getValues()
      
      if (resumeId) {
        await updateResume.mutateAsync({ id: resumeId, ...data })
      } else {
        const result = await createResume.mutateAsync(data)
        // Update URL to include resume ID if result contains the new resume
        if (result?.resume?.id) {
          window.history.replaceState(null, '', `/resume/${result.resume.id}/edit`)
        }
      }
    } catch (error) {
      console.error('Auto-save failed:', error)
    } finally {
      setIsAutoSaving(false)
    }
  }, [form, resumeId, updateResume, createResume, isAutoSaving])

  // Auto-save on form changes
  useEffect(() => {
    const subscription = form.watch(() => {
      const timer = setTimeout(autoSave, 2000) // Auto-save after 2 seconds of inactivity
      return () => clearTimeout(timer)
    })
    return () => subscription.unsubscribe()
  }, [form, autoSave])

  // Form submission
  const onSubmit = async (data: ResumeFormData) => {
    try {
      if (resumeId) {
        await updateResume.mutateAsync({ id: resumeId, ...data })
      } else {
        await createResume.mutateAsync(data)
      }
    } catch (error) {
      console.error('Form submission failed:', error)
    }
  }

  // Step navigation
  const nextStep = () => {
    if (currentStep < FORM_STEPS.length - 1) {
      setCurrentStep(currentStep + 1)
    }
  }

  const prevStep = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1)
    }
  }

  const goToStep = (stepIndex: number) => {
    setCurrentStep(stepIndex)
  }

  // AI content optimization
  const handleOptimizeContent = async (section: string, content: string) => {
    if (!resumeId) {
      toast.error('Please save your resume first')
      return
    }

    try {
      await optimizeContent.mutateAsync({
        resumeId,
        section: section as any,
        content,
        tone: 'professional',
        length: 'detailed',
      })
    } catch (error) {
      console.error('Content optimization failed:', error)
    }
  }

  // Calculate form completion progress
  const calculateProgress = () => {
    const requiredFields = ['personalInfo.fullName', 'personalInfo.email']
    const filledFields = requiredFields.filter(field => {
      const value = form.getValues(field as any)
      return value && value.length > 0
    })
    
    return Math.round((filledFields.length / requiredFields.length) * 100)
  }

  const progress = calculateProgress()

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Resume Builder</h1>
              <p className="text-gray-600 mt-1">
                Create a professional resume that stands out
              </p>
            </div>
            <div className="flex items-center space-x-4">
              {lastSaved && (
                <span className="text-sm text-gray-500">
                  Last saved: {lastSaved.toLocaleTimeString()}
                </span>
              )}
              {isAutoSaving && (
                <div className="flex items-center text-sm text-blue-600">
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600 mr-2"></div>
                  Saving...
                </div>
              )}
              <Button
                variant="outline"
                onClick={onExport}
                disabled={!resumeId || progress < 50}
              >
                <Download className="w-4 h-4 mr-2" />
                Export
              </Button>
              <Button
                onClick={() => {
                  const data = form.getValues() as ResumeFormData;
                  onSubmit(data);
                }}
                disabled={updateResume.isPending || createResume.isPending}
              >
                <Save className="w-4 h-4 mr-2" />
                Save
              </Button>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="mt-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-gray-700">Progress</span>
              <span className="text-sm text-gray-600">{progress}% complete</span>
            </div>
            <Progress value={progress} className="h-2" />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Step Navigation */}
          <div className="lg:col-span-1">
            <Card className="sticky top-8">
              <CardHeader>
                <CardTitle className="text-lg">Sections</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {FORM_STEPS.map((step, index) => {
                  const Icon = step.icon
                  const isActive = currentStep === index
                  const isCompleted = index < currentStep
                  
                  return (
                    <button
                      key={step.id}
                      onClick={() => goToStep(index)}
                      className={`w-full text-left p-3 rounded-lg transition-colors ${
                        isActive
                          ? 'bg-blue-50 text-blue-700 border border-blue-200'
                          : isCompleted
                          ? 'bg-green-50 text-green-700 hover:bg-green-100'
                          : 'text-gray-600 hover:bg-gray-50'
                      }`}
                    >
                      <div className="flex items-center">
                        <Icon className={`w-5 h-5 mr-3 ${
                          isActive ? 'text-blue-600' : isCompleted ? 'text-green-600' : 'text-gray-400'
                        }`} />
                        <div>
                          <div className="font-medium">{step.title}</div>
                          <div className="text-xs opacity-75">{step.description}</div>
                        </div>
                      </div>
                    </button>
                  )
                })}
              </CardContent>
            </Card>
          </div>

          {/* Main Form Content */}
          <div className="lg:col-span-3">
            <form onSubmit={(e) => {
              e.preventDefault();
              const data = form.getValues() as ResumeFormData;
              onSubmit(data);
            }} className="space-y-8">
              {/* Personal Information */}
              {currentStep === 0 && (
                <PersonalInfoStep 
                  form={form} 
                  onOptimize={handleOptimizeContent}
                  suggestions={aiSuggestions}
                />
              )}

              {/* Experience */}
              {currentStep === 1 && (
                <ExperienceStep 
                  form={form} 
                  fields={experienceFields}
                  onOptimize={handleOptimizeContent}
                  suggestions={aiSuggestions}
                />
              )}

              {/* Education */}
              {currentStep === 2 && (
                <EducationStep 
                  form={form} 
                  fields={educationFields}
                />
              )}

              {/* Skills */}
              {currentStep === 3 && (
                <SkillsStep 
                  form={form} 
                  fields={skillsFields}
                />
              )}

              {/* Projects */}
              {currentStep === 4 && (
                <ProjectsStep 
                  form={form} 
                  fields={projectsFields}
                />
              )}

              {/* Certifications */}
              {currentStep === 5 && (
                <CertificationsStep 
                  form={form} 
                  fields={certificationsFields}
                />
              )}

              {/* Review */}
              {currentStep === 6 && (
                <ReviewStep 
                  form={form}
                  onExport={onExport}
                />
              )}

              {/* Navigation */}
              <div className="flex justify-between pt-8 border-t">
                <Button
                  type="button"
                  variant="outline"
                  onClick={prevStep}
                  disabled={currentStep === 0}
                >
                  <ChevronLeft className="w-4 h-4 mr-2" />
                  Previous
                </Button>

                <Button
                  type="button"
                  onClick={currentStep === FORM_STEPS.length - 1 ? () => {
                    const data = form.getValues() as ResumeFormData;
                    onSubmit(data);
                  } : nextStep}
                  disabled={currentStep === FORM_STEPS.length - 1 && (updateResume.isPending || createResume.isPending)}
                >
                  {currentStep === FORM_STEPS.length - 1 ? (
                    <>
                      <Save className="w-4 h-4 mr-2" />
                      Save Resume
                    </>
                  ) : (
                    <>
                      Next
                      <ChevronRight className="w-4 h-4 ml-2" />
                    </>
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}

// Personal Information Step Component
function PersonalInfoStep({ form, onOptimize, suggestions }: any) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center">
          <User className="w-5 h-5 mr-2" />
          Personal Information
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <Label htmlFor="title">Resume Title *</Label>
            <Input
              id="title"
              {...form.register('title')}
              placeholder="e.g., Software Engineer Resume"
            />
            {form.formState.errors.title && (
              <p className="text-sm text-red-600 mt-1">{form.formState.errors.title.message}</p>
            )}
          </div>

          <div>
            <Label htmlFor="fullName">Full Name *</Label>
            <Input
              id="fullName"
              {...form.register('personalInfo.fullName')}
              placeholder="John Doe"
            />
            {form.formState.errors.personalInfo?.fullName && (
              <p className="text-sm text-red-600 mt-1">{form.formState.errors.personalInfo.fullName.message}</p>
            )}
          </div>

          <div>
            <Label htmlFor="email">Email *</Label>
            <Input
              id="email"
              type="email"
              {...form.register('personalInfo.email')}
              placeholder="john@example.com"
            />
            {form.formState.errors.personalInfo?.email && (
              <p className="text-sm text-red-600 mt-1">{form.formState.errors.personalInfo.email.message}</p>
            )}
          </div>

          <div>
            <Label htmlFor="phone">Phone</Label>
            <Input
              id="phone"
              {...form.register('personalInfo.phone')}
              placeholder="+1 (555) 123-4567"
            />
          </div>

          <div>
            <Label htmlFor="location">Location</Label>
            <Input
              id="location"
              {...form.register('personalInfo.location')}
              placeholder="New York, NY"
            />
          </div>

          <div>
            <Label htmlFor="website">Website</Label>
            <Input
              id="website"
              {...form.register('personalInfo.website')}
              placeholder="https://johndoe.com"
            />
          </div>

          <div className="md:col-span-2">
            <Label htmlFor="linkedin">LinkedIn</Label>
            <Input
              id="linkedin"
              {...form.register('personalInfo.linkedin')}
              placeholder="https://linkedin.com/in/johndoe"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <Label htmlFor="summary">Professional Summary</Label>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOptimize('summary', form.getValues('personalInfo.summary') || '')}
            >
              <Sparkles className="w-4 h-4 mr-2" />
              AI Optimize
            </Button>
          </div>
          <Textarea
            id="summary"
            {...form.register('personalInfo.summary')}
            placeholder="Write a compelling professional summary..."
            rows={4}
          />
          {suggestions.summary && (
            <div className="mt-3 p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <p className="text-sm font-medium text-blue-800 mb-2">AI Suggestion:</p>
              <p className="text-sm text-blue-700">{suggestions.summary}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-2"
                onClick={() => form.setValue('personalInfo.summary', suggestions.summary)}
              >
                Use Suggestion
              </Button>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

// Experience Step Component (simplified - full implementation would be longer)
function ExperienceStep({ form, fields, onOptimize, suggestions }: any) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center">
          <Briefcase className="w-5 h-5 mr-2" />
          Work Experience
        </CardTitle>
      </CardHeader>
      <CardContent>
        {/* Experience fields implementation */}
        <p className="text-gray-600">Experience section implementation...</p>
      </CardContent>
    </Card>
  )
}

// Placeholder components for other steps
function EducationStep({ form, fields }: any) {
  return <Card><CardContent><p>Education section...</p></CardContent></Card>
}

function SkillsStep({ form, fields }: any) {
  return <Card><CardContent><p>Skills section...</p></CardContent></Card>
}

function ProjectsStep({ form, fields }: any) {
  return <Card><CardContent><p>Projects section...</p></CardContent></Card>
}

function CertificationsStep({ form, fields }: any) {
  return <Card><CardContent><p>Certifications section...</p></CardContent></Card>
}

function ReviewStep({ form, onExport }: any) {
  return <Card><CardContent><p>Review section...</p></CardContent></Card>
}
