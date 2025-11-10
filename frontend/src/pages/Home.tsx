import { Header } from "@/components/Header";
import { SearchBar } from "@/components/SearchBar";
import { JobCard } from "@/components/JobCard";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Card } from "@/components/ui/card";
import { SlidersHorizontal, X } from "lucide-react";
import { useState } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

interface Filters {
  remoteTypes: string[];
  experienceLevels: string[];
  benefits: string[];
  location: string;
}

export default function Home() {
  const [showFilters, setShowFilters] = useState(false);
  const [salaryRange, setSalaryRange] = useState([0, 300]);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");
  const [filters, setFilters] = useState<Filters>({
    remoteTypes: [],
    experienceLevels: [],
    benefits: [],
    location: "",
  });

  // Fetch jobs with React Query
  const { data, isLoading, error } = useQuery({
    queryKey: ['jobs', currentPage, searchQuery, filters, salaryRange],
    queryFn: () => api.getJobs({
      page: currentPage,
      limit: 20,
      q: searchQuery || undefined,
      remote: filters.remoteTypes.join(',') || undefined,
      seniority: filters.experienceLevels.join(',') || undefined,
      benefits: filters.benefits.join(',') || undefined,
      location: filters.location || undefined,
      minSalary: salaryRange[0] * 1000,
      maxSalary: salaryRange[1] * 1000,
    }),
  });

  const jobs = data?.jobs || [];
  const totalPages = data?.totalPages || 1;
  const totalJobs = data?.total || 0;

  const toggleFilter = (category: keyof Filters, value: string) => {
    if (category === 'location') {
      return; // Location is handled by SearchBar
    }

    setFilters(prev => {
      const current = prev[category] as string[];
      const updated = current.includes(value)
        ? current.filter(v => v !== value)
        : [...current, value];
      return { ...prev, [category]: updated };
    });
    setCurrentPage(1); // Reset to first page
  };

  const removeFilter = (category: keyof Filters, value?: string) => {
    if (category === 'location') {
      setFilters(prev => ({ ...prev, location: "" }));
    } else if (value) {
      setFilters(prev => ({
        ...prev,
        [category]: (prev[category] as string[]).filter(v => v !== value),
      }));
    }
    setCurrentPage(1);
  };

  const clearAllFilters = () => {
    setFilters({
      remoteTypes: [],
      experienceLevels: [],
      benefits: [],
      location: "",
    });
    setSalaryRange([0, 300]);
    setCurrentPage(1);
  };

  const getActiveFiltersCount = () => {
    return (
      filters.remoteTypes.length +
      filters.experienceLevels.length +
      filters.benefits.length +
      (filters.location ? 1 : 0) +
      (salaryRange[0] > 0 || salaryRange[1] < 300 ? 1 : 0)
    );
  };

  const FilterPanel = () => (
    <div className="space-y-6">
      <div>
        <h3 className="font-semibold text-foreground mb-3">Remote Type</h3>
        <div className="space-y-2">
          {["Remote", "Hybrid", "Onsite"].map((type) => (
            <div key={type} className="flex items-center space-x-2">
              <Checkbox
                id={type}
                checked={filters.remoteTypes.includes(type)}
                onCheckedChange={() => toggleFilter('remoteTypes', type)}
              />
              <Label htmlFor={type} className="text-sm cursor-pointer">
                {type}
              </Label>
            </div>
          ))}
        </div>
      </div>

      <div>
        <h3 className="font-semibold text-foreground mb-3">Experience Level</h3>
        <div className="space-y-2">
          {["No Prior Experience Required", "Entry Level", "Mid Level", "Senior Level"].map((level) => (
            <div key={level} className="flex items-center space-x-2">
              <Checkbox
                id={level}
                checked={filters.experienceLevels.includes(level)}
                onCheckedChange={() => toggleFilter('experienceLevels', level)}
              />
              <Label htmlFor={level} className="text-sm cursor-pointer">
                {level}
              </Label>
            </div>
          ))}
        </div>
      </div>

      <div>
        <h3 className="font-semibold text-foreground mb-3">
          Salary Range: ${salaryRange[0]}k - ${salaryRange[1]}k
        </h3>
        <Slider
          value={salaryRange}
          onValueChange={(val) => {
            setSalaryRange(val);
            setCurrentPage(1);
          }}
          min={0}
          max={300}
          step={10}
          className="my-4"
        />
      </div>

      <div>
        <h3 className="font-semibold text-foreground mb-3">Benefits</h3>
        <div className="space-y-2">
          {["Visa Sponsorship", "Health Insurance", "Equity", "401k", "Remote", "Flexible Hours"].map((benefit) => (
            <div key={benefit} className="flex items-center space-x-2">
              <Checkbox
                id={benefit}
                checked={filters.benefits.includes(benefit)}
                onCheckedChange={() => toggleFilter('benefits', benefit)}
              />
              <Label htmlFor={benefit} className="text-sm cursor-pointer">
                {benefit}
              </Label>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <div className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <SearchBar
            onSearch={(query) => {
              setSearchQuery(query);
              setCurrentPage(1);
            }}
            onLocationChange={(location) => {
              setFilters(prev => ({ ...prev, location }));
              setCurrentPage(1);
            }}
          />
        </div>

        <div className="flex gap-6">
          {/* Desktop Filters */}
          <aside className="hidden lg:block w-64 flex-shrink-0">
            <Card className="p-6 sticky top-24">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-foreground">Filters</h2>
                {getActiveFiltersCount() > 0 && (
                  <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={clearAllFilters}>
                    Clear all
                  </Button>
                )}
              </div>
              <FilterPanel />
            </Card>
          </aside>

          {/* Main Content */}
          <main className="flex-1 min-w-0">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h1 className="text-2xl font-bold text-foreground">All Jobs</h1>
                <p className="text-sm text-muted-foreground mt-1">
                  {isLoading ? 'Loading...' : `${totalJobs} jobs found`}
                </p>
              </div>

              <div className="flex items-center gap-2">
                {/* Mobile Filter Button */}
                <Sheet open={showFilters} onOpenChange={setShowFilters}>
                  <SheetTrigger asChild>
                    <Button variant="outline" className="lg:hidden gap-2">
                      <SlidersHorizontal className="h-4 w-4" />
                      Filters {getActiveFiltersCount() > 0 && `(${getActiveFiltersCount()})`}
                    </Button>
                  </SheetTrigger>
                  <SheetContent side="left" className="w-[300px] overflow-y-auto">
                    <SheetHeader>
                      <SheetTitle>Filters</SheetTitle>
                    </SheetHeader>
                    <div className="mt-6">
                      <FilterPanel />
                    </div>
                  </SheetContent>
                </Sheet>

                <select className="px-4 py-2 rounded-lg border border-border bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary">
                  <option>Most Relevant</option>
                  <option>Newest</option>
                  <option>Highest Salary</option>
                </select>
              </div>
            </div>

            {/* Active Filters */}
            {getActiveFiltersCount() > 0 && (
              <div className="flex flex-wrap gap-2 mb-6">
                {filters.remoteTypes.map(type => (
                  <Badge key={type} variant="secondary" className="gap-2">
                    {type}
                    <X
                      className="h-3 w-3 cursor-pointer"
                      onClick={() => removeFilter('remoteTypes', type)}
                    />
                  </Badge>
                ))}
                {filters.experienceLevels.map(level => (
                  <Badge key={level} variant="secondary" className="gap-2">
                    {level}
                    <X
                      className="h-3 w-3 cursor-pointer"
                      onClick={() => removeFilter('experienceLevels', level)}
                    />
                  </Badge>
                ))}
                {filters.benefits.map(benefit => (
                  <Badge key={benefit} variant="secondary" className="gap-2">
                    {benefit}
                    <X
                      className="h-3 w-3 cursor-pointer"
                      onClick={() => removeFilter('benefits', benefit)}
                    />
                  </Badge>
                ))}
                {filters.location && (
                  <Badge variant="secondary" className="gap-2">
                    Location: {filters.location}
                    <X
                      className="h-3 w-3 cursor-pointer"
                      onClick={() => removeFilter('location')}
                    />
                  </Badge>
                )}
                {(salaryRange[0] > 0 || salaryRange[1] < 300) && (
                  <Badge variant="secondary" className="gap-2">
                    ${salaryRange[0]}k - ${salaryRange[1]}k
                    <X
                      className="h-3 w-3 cursor-pointer"
                      onClick={() => {
                        setSalaryRange([0, 300]);
                        setCurrentPage(1);
                      }}
                    />
                  </Badge>
                )}
              </div>
            )}

            {/* Job Results */}
            <div className="space-y-4">
              {isLoading && <div className="text-center py-8">Loading jobs...</div>}
              {error && <div className="text-center py-8 text-red-500">Failed to load jobs</div>}
              {!isLoading && !error && jobs.length === 0 && (
                <div className="text-center py-8">
                  <p className="text-muted-foreground">No jobs found matching your criteria</p>
                  <Button onClick={clearAllFilters} variant="outline" className="mt-4">
                    Clear Filters
                  </Button>
                </div>
              )}
              {!isLoading && !error && jobs.map((job) => (
                <JobCard key={job.id} {...job} />
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex justify-center mt-8">
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                  >
                    Previous
                  </Button>

                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    const pageNum = i + 1;
                    return (
                      <Button
                        key={pageNum}
                        variant={currentPage === pageNum ? "default" : "outline"}
                        onClick={() => setCurrentPage(pageNum)}
                      >
                        {pageNum}
                      </Button>
                    );
                  })}

                  <Button
                    variant="outline"
                    onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
