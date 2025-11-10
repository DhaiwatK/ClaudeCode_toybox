import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  Bookmark,
  MapPin,
  Building2,
  DollarSign,
  Clock,
  Users,
  Sparkles,
  ExternalLink,
  Share2,
} from "lucide-react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useState } from "react";

export default function JobDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isBookmarked, setIsBookmarked] = useState(false);

  const { data: job, isLoading, error } = useQuery({
    queryKey: ['job', id],
    queryFn: () => api.getJob(id!),
    enabled: !!id,
  });

  const bookmarkMutation = useMutation({
    mutationFn: async () => {
      if (isBookmarked) {
        await api.removeBookmark(id!);
      } else {
        await api.addBookmark(id!);
      }
    },
    onSuccess: () => {
      setIsBookmarked(!isBookmarked);
      queryClient.invalidateQueries({ queryKey: ['bookmarks'] });
    },
  });

  const handleBookmarkClick = () => {
    bookmarkMutation.mutate();
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="container mx-auto px-4 py-8">
          <div className="text-center">Loading...</div>
        </div>
      </div>
    );
  }

  if (error || !job) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="container mx-auto px-4 py-8">
          <div className="text-center text-red-500">Failed to load job</div>
        </div>
      </div>
    );
  }

  // Use the real job data from API
  const jobData = {
    ...job,
    // Provide defaults for fields that might not be in the API response
    responsibilities: job.responsibilities || [],
    requirements: job.requirements || [],
    benefits: job.benefits || [],
    companySize: job.companySize || "",
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <div className="container mx-auto px-4 py-8">
        <div className="grid lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-6">
            <div>
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h1 className="text-3xl font-bold text-foreground mb-2">{job.title}</h1>
                  <div className="flex flex-wrap items-center gap-4 text-muted-foreground">
                    <div className="flex items-center gap-1">
                      <Building2 className="h-4 w-4" />
                      <span>{job.company}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <MapPin className="h-4 w-4" />
                      <span>{job.location}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Clock className="h-4 w-4" />
                      <span>{job.posted}</span>
                    </div>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="icon">
                    <Share2 className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={handleBookmarkClick}
                    className={isBookmarked ? "bg-primary text-primary-foreground" : ""}
                  >
                    <Bookmark className={`h-4 w-4 ${isBookmarked ? "fill-current" : ""}`} />
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 mb-6">
                {job.remote && (
                  <Badge className="bg-primary/10 text-primary border-0">Remote</Badge>
                )}
                <Badge variant="outline">{job.type}</Badge>
                {job.tags.map((tag) => (
                  <Badge key={tag} variant="secondary">
                    {tag}
                  </Badge>
                ))}
              </div>
            </div>

            <Separator />

            <div>
              <h2 className="text-xl font-semibold text-foreground mb-4">About the Role</h2>
              <p className="text-muted-foreground whitespace-pre-wrap">{job.description}</p>
            </div>

            {jobData.responsibilities && jobData.responsibilities.length > 0 && (
              <div>
                <h2 className="text-xl font-semibold text-foreground mb-4">Responsibilities</h2>
                <ul className="space-y-2">
                  {jobData.responsibilities.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-muted-foreground">
                      <span className="text-primary mt-1">•</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {jobData.requirements && jobData.requirements.length > 0 && (
              <div>
                <h2 className="text-xl font-semibold text-foreground mb-4">Requirements</h2>
                <ul className="space-y-2">
                  {jobData.requirements.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-muted-foreground">
                      <span className="text-primary mt-1">•</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {jobData.benefits && jobData.benefits.length > 0 && (
              <div>
                <h2 className="text-xl font-semibold text-foreground mb-4">Benefits</h2>
                <ul className="space-y-2">
                  {jobData.benefits.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-muted-foreground">
                      <span className="text-primary mt-1">•</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div>
              <h2 className="text-xl font-semibold text-foreground mb-4">About {job.company}</h2>
              <p className="text-muted-foreground">
                TechCorp is a leading technology company building innovative solutions that empower businesses
                worldwide. We're a team of passionate engineers, designers, and product builders creating the
                future of work.
              </p>
            </div>
          </div>

          {/* Sidebar */}
          <div className="lg:col-span-1">
            <Card className="p-6 sticky top-24 space-y-6">
              <div className="space-y-4">
                <Button className="w-full gap-2" size="lg" asChild>
                  <a href={job.applyUrl} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-4 w-4" />
                    Apply Now
                  </a>
                </Button>
                <Button variant="outline" className="w-full gap-2" size="lg">
                  <Sparkles className="h-4 w-4" />
                  Ask AI About This Role
                </Button>
              </div>

              <Separator />

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Salary</span>
                  <div className="flex items-center gap-1 text-primary font-medium">
                    <DollarSign className="h-4 w-4" />
                    <span className="text-sm">{job.salary}</span>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Company Size</span>
                  <div className="flex items-center gap-1">
                    <Users className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm text-foreground">{job.companySize}</span>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Job Type</span>
                  <span className="text-sm text-foreground">{job.type}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Location</span>
                  <span className="text-sm text-foreground">{job.location}</span>
                </div>
              </div>

              <Separator />

              <div>
                <h3 className="font-semibold text-foreground mb-3">AI Tools</h3>
                <div className="space-y-2">
                  <Button variant="outline" className="w-full justify-start gap-2" size="sm">
                    <Sparkles className="h-4 w-4" />
                    Check Resume Fit
                  </Button>
                  <Button variant="outline" className="w-full justify-start gap-2" size="sm">
                    <Sparkles className="h-4 w-4" />
                    Generate Cover Letter
                  </Button>
                  <Button variant="outline" className="w-full justify-start gap-2" size="sm">
                    <Sparkles className="h-4 w-4" />
                    Find Similar Roles
                  </Button>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
