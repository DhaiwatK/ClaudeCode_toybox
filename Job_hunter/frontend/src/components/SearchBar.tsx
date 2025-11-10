import { Search, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useState } from "react";

interface SearchBarProps {
  onSearch?: (query: string) => void;
  onLocationChange?: (location: string) => void;
}

export const SearchBar = ({ onSearch, onLocationChange }: SearchBarProps) => {
  const [keywords, setKeywords] = useState("");
  const [location, setLocation] = useState("");

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (onSearch) {
      onSearch(keywords);
    }
    if (onLocationChange) {
      onLocationChange(location);
    }
  };

  return (
    <form
      onSubmit={handleSearch}
      className="w-full max-w-4xl mx-auto p-2 bg-card rounded-2xl shadow-lg border border-border"
    >
      <div className="flex flex-col md:flex-row gap-2">
        <div className="flex items-center flex-1 px-4 py-2 bg-background rounded-xl border border-border">
          <Search className="h-5 w-5 text-muted-foreground mr-3" />
          <Input
            type="text"
            placeholder="Job title, keywords, or company"
            value={keywords}
            onChange={(e) => setKeywords(e.target.value)}
            className="border-0 bg-transparent p-0 focus-visible:ring-0 focus-visible:ring-offset-0"
          />
        </div>
        <div className="flex items-center flex-1 px-4 py-2 bg-background rounded-xl border border-border">
          <MapPin className="h-5 w-5 text-muted-foreground mr-3" />
          <Input
            type="text"
            placeholder="City, state, or remote"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="border-0 bg-transparent p-0 focus-visible:ring-0 focus-visible:ring-offset-0"
          />
        </div>
        <Button type="submit" size="lg" className="md:w-auto rounded-xl h-14">
          Search Jobs
        </Button>
      </div>
    </form>
  );
};
