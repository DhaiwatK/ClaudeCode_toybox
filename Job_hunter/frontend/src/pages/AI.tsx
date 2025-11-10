import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { MessageSquare, FileText, Sparkles, GraduationCap, Send, Upload } from "lucide-react";
import { useState } from "react";

export default function AI() {
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<Array<{ role: string; content: string }>>([
    {
      role: "assistant",
      content: "Hi! I'm your AI Job Copilot. Tell me what kind of role you're looking for, and I'll help you find the perfect match. You can be as specific as you'd like - location preferences, salary range, company type, etc.",
    },
  ]);

  const handleSend = () => {
    if (!message.trim()) return;
    
    setMessages([...messages, { role: "user", content: message }]);
    setMessage("");
    
    // Simulate AI response
    setTimeout(() => {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "I found 12 roles that match your criteria. Here are the top 3 matches based on your profile...",
        },
      ]);
    }, 1000);
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <div className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground mb-2">AI Career Copilot</h1>
          <p className="text-muted-foreground">
            Leverage AI to find jobs, optimize your applications, and prepare for interviews
          </p>
        </div>

        <Tabs defaultValue="chat" className="w-full">
          <TabsList className="grid w-full grid-cols-4 lg:w-auto lg:inline-grid">
            <TabsTrigger value="chat" className="gap-2">
              <MessageSquare className="h-4 w-4" />
              <span className="hidden sm:inline">Job Chat</span>
            </TabsTrigger>
            <TabsTrigger value="resume" className="gap-2">
              <FileText className="h-4 w-4" />
              <span className="hidden sm:inline">Resume</span>
            </TabsTrigger>
            <TabsTrigger value="cover-letter" className="gap-2">
              <Sparkles className="h-4 w-4" />
              <span className="hidden sm:inline">Cover Letter</span>
            </TabsTrigger>
            <TabsTrigger value="interview" className="gap-2">
              <GraduationCap className="h-4 w-4" />
              <span className="hidden sm:inline">Interview Prep</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="chat" className="mt-6">
            <div className="grid lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2">
                <Card className="flex flex-col h-[600px]">
                  <div className="flex-1 p-6 overflow-y-auto space-y-4">
                    {messages.map((msg, idx) => (
                      <div
                        key={idx}
                        className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                      >
                        <div
                          className={`max-w-[80%] rounded-2xl px-4 py-3 ${
                            msg.role === "user"
                              ? "bg-primary text-primary-foreground"
                              : "bg-muted text-foreground"
                          }`}
                        >
                          <p className="text-sm">{msg.content}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="p-4 border-t border-border">
                    <div className="flex gap-2">
                      <Textarea
                        placeholder="Describe your ideal role..."
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !e.shiftKey) {
                            e.preventDefault();
                            handleSend();
                          }
                        }}
                        className="min-h-[60px] resize-none"
                      />
                      <Button onClick={handleSend} size="icon" className="h-[60px] w-[60px]">
                        <Send className="h-5 w-5" />
                      </Button>
                    </div>
                  </div>
                </Card>
              </div>

              <div className="space-y-4">
                <Card className="p-6">
                  <h3 className="font-semibold text-foreground mb-3">Example Queries</h3>
                  <div className="space-y-2">
                    {[
                      "Remote senior engineer roles at startups",
                      "Product manager jobs with $150k+ salary",
                      "H1B friendly positions in California",
                    ].map((query) => (
                      <Button
                        key={query}
                        variant="outline"
                        size="sm"
                        className="w-full justify-start text-left h-auto py-2"
                        onClick={() => setMessage(query)}
                      >
                        {query}
                      </Button>
                    ))}
                  </div>
                </Card>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="resume" className="mt-6">
            <div className="max-w-3xl mx-auto">
              <Card className="p-8">
                <h2 className="text-2xl font-semibold text-foreground mb-4">Resume Review & ATS Optimization</h2>
                <p className="text-muted-foreground mb-6">
                  Upload your resume and optionally select a job to get tailored feedback on ATS compatibility, keyword matching, and improvement suggestions.
                </p>

                <div className="space-y-6">
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-2">
                      Upload Resume (PDF or DOCX)
                    </label>
                    <div className="border-2 border-dashed border-border rounded-xl p-8 text-center hover:border-primary transition-colors cursor-pointer">
                      <Upload className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
                      <p className="text-sm text-muted-foreground">
                        Click to upload or drag and drop
                      </p>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-foreground mb-2">
                      Target Job (Optional)
                    </label>
                    <Input placeholder="Paste job URL or job ID" />
                  </div>

                  <Button className="w-full" size="lg">
                    Analyze Resume
                  </Button>
                </div>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="cover-letter" className="mt-6">
            <div className="max-w-3xl mx-auto">
              <Card className="p-8">
                <h2 className="text-2xl font-semibold text-foreground mb-4">Cover Letter Generator</h2>
                <p className="text-muted-foreground mb-6">
                  Generate a tailored cover letter based on the job description and your profile.
                </p>

                <div className="space-y-6">
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-2">
                      Job Details
                    </label>
                    <Input placeholder="Job title or URL" className="mb-3" />
                    <Textarea
                      placeholder="Paste the job description here (optional)"
                      className="min-h-[150px]"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-foreground mb-2">
                      Tone Preference
                    </label>
                    <select className="w-full px-4 py-2 rounded-lg border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary">
                      <option>Professional</option>
                      <option>Concise</option>
                      <option>Narrative</option>
                      <option>Bold</option>
                    </select>
                  </div>

                  <Button className="w-full" size="lg">
                    Generate Cover Letter
                  </Button>
                </div>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="interview" className="mt-6">
            <div className="max-w-3xl mx-auto">
              <Card className="p-8">
                <h2 className="text-2xl font-semibold text-foreground mb-4">Interview Prep Coach</h2>
                <p className="text-muted-foreground mb-6">
                  Practice with role-specific questions and get AI-powered feedback on your answers.
                </p>

                <div className="space-y-6">
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-2">
                      Select Role Type
                    </label>
                    <select className="w-full px-4 py-2 rounded-lg border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary">
                      <option>Software Engineer</option>
                      <option>Product Manager</option>
                      <option>Data Scientist</option>
                      <option>Designer</option>
                      <option>Other</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-foreground mb-2">
                      Specific Job (Optional)
                    </label>
                    <Input placeholder="Job URL or company name" />
                  </div>

                  <Button className="w-full" size="lg">
                    Start Mock Interview
                  </Button>
                </div>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
