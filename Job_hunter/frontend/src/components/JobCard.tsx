import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Bookmark, MapPin, Building2, DollarSign, Clock } from "lucide-react";
import { Link } from "react-router-dom";

interface JobCardProps {
  id: string;
  title: string;
  company: string;
  location: string;
  salary?: string;
  type: string;
  remote: boolean;
  posted: string;
  description: string;
  tags: string[];
}

export const JobCard = ({
  id,
  title,
  company,
  location,
  salary,
  type,
  remote,
  posted,
  description,
  tags,
}: JobCardProps) => {
  return (
    <Card className="p-6 hover:shadow-lg transition-all duration-200 bg-gradient-card border border-border">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1">
          <Link to={`/jobs/${id}`}>
            <h3 className="text-xl font-semibold text-foreground hover:text-primary transition-colors mb-2">
              {title}
            </h3>
          </Link>
          <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground mb-3">
            <div className="flex items-center gap-1">
              <Building2 className="h-4 w-4" />
              <span>{company}</span>
            </div>
            <div className="flex items-center gap-1">
              <MapPin className="h-4 w-4" />
              <span>{location}</span>
            </div>
            {salary && (
              <div className="flex items-center gap-1 text-primary font-medium">
                <DollarSign className="h-4 w-4" />
                <span>{salary}</span>
              </div>
            )}
            <div className="flex items-center gap-1">
              <Clock className="h-4 w-4" />
              <span>{posted}</span>
            </div>
          </div>
          <p className="text-sm text-muted-foreground mb-4 line-clamp-2">{description}</p>
          <div className="flex flex-wrap gap-2">
            {remote && (
              <Badge variant="secondary" className="bg-primary/10 text-primary border-0">
                Remote
              </Badge>
            )}
            <Badge variant="outline">{type}</Badge>
            {tags.slice(0, 3).map((tag) => (
              <Badge key={tag} variant="secondary">
                {tag}
              </Badge>
            ))}
          </div>
        </div>
        <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-primary">
          <Bookmark className="h-5 w-5" />
        </Button>
      </div>
    </Card>
  );
};
