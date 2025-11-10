import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Download, ExternalLink } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Link } from "react-router-dom";

export default function Tracker() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['bookmarks'],
    queryFn: () => api.getBookmarks({ limit: 100 }),
  });

  const bookmarkedJobs = data?.jobs || [];

  const exportToCSV = () => {
    const headers = ["Job Title", "Company", "Location", "Type", "Salary", "Posted", "Apply URL"];
    const rows = bookmarkedJobs.map(job => [
      job.title,
      job.company,
      job.location,
      job.type,
      job.salary || "Not specified",
      job.posted,
      `http://localhost:5173/jobs/${job.id}`,
    ]);

    const csvContent = [
      headers.join(","),
      ...rows.map(row => row.map(cell => `"${cell}"`).join(","))
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bookmarked-jobs-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <div className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-foreground">Application Tracker</h1>
              <p className="text-muted-foreground mt-2">
                Track and manage all your bookmarked jobs
              </p>
            </div>
            <div className="flex gap-3">
              <Button onClick={exportToCSV} variant="outline" className="gap-2" disabled={bookmarkedJobs.length === 0}>
                <Download className="h-4 w-4" />
                Export CSV
              </Button>
            </div>
          </div>

          {/* Summary */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
            <Card className="p-4">
              <div className="text-2xl font-bold text-foreground">
                {bookmarkedJobs.length}
              </div>
              <div className="text-sm text-muted-foreground mt-1">
                Bookmarked Jobs
              </div>
            </Card>
            <Card className="p-4">
              <div className="text-2xl font-bold text-foreground">
                {bookmarkedJobs.filter(j => j.remote).length}
              </div>
              <div className="text-sm text-muted-foreground mt-1">
                Remote Positions
              </div>
            </Card>
            <Card className="p-4">
              <div className="text-2xl font-bold text-foreground">
                {bookmarkedJobs.filter(j => j.salary).length}
              </div>
              <div className="text-sm text-muted-foreground mt-1">
                With Salary Info
              </div>
            </Card>
          </div>
        </div>

        {/* Loading/Error States */}
        {isLoading && (
          <Card className="p-8 text-center">
            <p className="text-muted-foreground">Loading bookmarked jobs...</p>
          </Card>
        )}

        {error && (
          <Card className="p-8 text-center">
            <p className="text-red-500">Failed to load bookmarked jobs</p>
          </Card>
        )}

        {/* Empty State */}
        {!isLoading && !error && bookmarkedJobs.length === 0 && (
          <Card className="p-12 text-center">
            <p className="text-muted-foreground text-lg mb-4">No bookmarked jobs yet</p>
            <p className="text-sm text-muted-foreground mb-6">
              Start bookmarking jobs you're interested in to track them here
            </p>
            <Link to="/">
              <Button>Browse Jobs</Button>
            </Link>
          </Card>
        )}

        {/* Jobs Table */}
        {!isLoading && !error && bookmarkedJobs.length > 0 && (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">
                      Job Title
                    </th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">
                      Company
                    </th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">
                      Location
                    </th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">
                      Type
                    </th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">
                      Salary
                    </th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {bookmarkedJobs.map(job => (
                    <tr key={job.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-6 py-4">
                        <Link to={`/jobs/${job.id}`} className="font-medium text-primary hover:underline">
                          {job.title}
                        </Link>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-foreground">{job.company}</div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm text-muted-foreground flex items-center gap-2">
                          {job.location}
                          {job.remote && (
                            <Badge className="bg-primary/10 text-primary border-0">Remote</Badge>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <Badge variant="outline">{job.type}</Badge>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm text-foreground">
                          {job.salary || "—"}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <Link to={`/jobs/${job.id}`}>
                          <Button size="sm" variant="outline" className="gap-2">
                            <ExternalLink className="h-4 w-4" />
                            View
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
