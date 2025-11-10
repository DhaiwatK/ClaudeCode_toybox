package models

import (
	"encoding/json"
	"fmt"
	"regexp"
	"strings"
	"time"
)

// JobListResponse is what the frontend expects for job listings
type JobListResponse struct {
	ID          string   `json:"id"`
	Title       string   `json:"title"`
	Company     string   `json:"company"`
	Location    string   `json:"location"`
	Salary      string   `json:"salary,omitempty"`
	Type        string   `json:"type"`
	Remote      bool     `json:"remote"`
	Posted      string   `json:"posted"`
	Description string   `json:"description"`
	Tags        []string `json:"tags"`
}

// JobDetailResponse includes full job information
type JobDetailResponse struct {
	JobListResponse
	CompanySize      string   `json:"companySize,omitempty"`
	Responsibilities []string `json:"responsibilities"`
	Requirements     []string `json:"requirements"`
	Benefits         []string `json:"benefits"`
	ApplyURL         string   `json:"applyUrl"`
}

// TransformJobForList converts database Job to frontend JobListResponse
func TransformJobForList(job *Job) (*JobListResponse, error) {
	var rawData map[string]interface{}
	if err := json.Unmarshal(job.RawData, &rawData); err != nil {
		return nil, err
	}

	response := &JobListResponse{
		ID:     job.ID,
		Posted: formatTimeAgo(job.ScrapedAt),
		Tags:   []string{},
	}

	// Extract job_information
	if jobInfo, ok := rawData["job_information"].(map[string]interface{}); ok {
		if title, ok := jobInfo["title"].(string); ok {
			response.Title = title
		}
		if desc, ok := jobInfo["description"].(string); ok {
			response.Description = stripHTML(truncateDescription(desc, 300))
		}
	}

	// Extract v5_processed_company_data
	if companyData, ok := rawData["v5_processed_company_data"].(map[string]interface{}); ok {
		if name, ok := companyData["name"].(string); ok {
			response.Company = name
		}
	}

	// Extract v5_processed_job_data
	if jobData, ok := rawData["v5_processed_job_data"].(map[string]interface{}); ok {
		// Location
		if cities, ok := jobData["workplace_cities"].([]interface{}); ok && len(cities) > 0 {
			if city, ok := cities[0].(string); ok {
				response.Location = city
			}
		}

		// Job type (commitment)
		if commitment, ok := jobData["commitment"].([]interface{}); ok && len(commitment) > 0 {
			if commitmentType, ok := commitment[0].(string); ok {
				response.Type = commitmentType
			}
		} else {
			response.Type = "Full-time" // default
		}

		// Remote status (workplace_type)
		if workplaceType, ok := jobData["workplace_type"].(string); ok {
			response.Remote = strings.EqualFold(workplaceType, "remote")
		}

		// Salary
		yearlyMin := jobData["yearly_min_compensation"]
		yearlyMax := jobData["yearly_max_compensation"]
		if yearlyMin != nil || yearlyMax != nil {
			response.Salary = formatSalary(yearlyMin, yearlyMax)
		}

		// Tags (technical_tools)
		if tools, ok := jobData["technical_tools"].([]interface{}); ok {
			for _, tool := range tools {
				if toolStr, ok := tool.(string); ok {
					response.Tags = append(response.Tags, toolStr)
				}
			}
			// Limit to first 5 tags for list view
			if len(response.Tags) > 5 {
				response.Tags = response.Tags[:5]
			}
		}
	}

	return response, nil
}

// TransformJobForDetail converts database Job to frontend JobDetailResponse
func TransformJobForDetail(job *Job) (*JobDetailResponse, error) {
	listResp, err := TransformJobForList(job)
	if err != nil {
		return nil, err
	}

	var rawData map[string]interface{}
	if err := json.Unmarshal(job.RawData, &rawData); err != nil {
		return nil, err
	}

	response := &JobDetailResponse{
		JobListResponse:  *listResp,
		Responsibilities: []string{},
		Requirements:     []string{},
		Benefits:         []string{},
	}

	// Get apply URL
	if applyURL, ok := rawData["apply_url"].(string); ok {
		response.ApplyURL = applyURL
	} else {
		response.ApplyURL = job.JobURL
	}

	// Get full description (not truncated)
	if jobInfo, ok := rawData["job_information"].(map[string]interface{}); ok {
		if desc, ok := jobInfo["description"].(string); ok {
			response.Description = stripHTML(desc)
		}
	}

	// Extract additional detail fields from v5_processed_job_data
	if jobData, ok := rawData["v5_processed_job_data"].(map[string]interface{}); ok {
		// Get all technical tools (not limited to 5)
		response.Tags = []string{}
		if tools, ok := jobData["technical_tools"].([]interface{}); ok {
			for _, tool := range tools {
				if toolStr, ok := tool.(string); ok {
					response.Tags = append(response.Tags, toolStr)
				}
			}
		}

		// Try to extract requirements summary
		if reqSummary, ok := jobData["requirements_summary"].(string); ok && reqSummary != "" {
			response.Requirements = []string{reqSummary}
		}

		// Extract role activities as responsibilities
		if activities, ok := jobData["role_activities"].([]interface{}); ok {
			for _, activity := range activities {
				if actStr, ok := activity.(string); ok {
					response.Responsibilities = append(response.Responsibilities, actStr)
				}
			}
		}

		// Extract benefits from various fields
		if visa, ok := jobData["visa_sponsorship"].(bool); ok && visa {
			response.Benefits = append(response.Benefits, "Visa Sponsorship")
		}
		if retirement, ok := jobData["retirement_plan"].(bool); ok && retirement {
			response.Benefits = append(response.Benefits, "Retirement Plan")
		}
		if matching, ok := jobData["401k_matching"].(bool); ok && matching {
			response.Benefits = append(response.Benefits, "401k Matching")
		}
		if pto, ok := jobData["generous_paid_time_off"].(bool); ok && pto {
			response.Benefits = append(response.Benefits, "Generous Paid Time Off")
		}
		if parental, ok := jobData["generous_parental_leave"].(bool); ok && parental {
			response.Benefits = append(response.Benefits, "Parental Leave")
		}
		if tuition, ok := jobData["tuition_reimbursement"].(bool); ok && tuition {
			response.Benefits = append(response.Benefits, "Tuition Reimbursement")
		}
		if relocation, ok := jobData["relocation_assistance"].(bool); ok && relocation {
			response.Benefits = append(response.Benefits, "Relocation Assistance")
		}
	}

	// Extract company data
	// Could extract company size from v5_processed_company_data in the future if needed

	return response, nil
}

// Helper functions
func formatTimeAgo(t time.Time) string {
	duration := time.Since(t)

	days := int(duration.Hours() / 24)
	if days == 0 {
		return "Today"
	} else if days == 1 {
		return "1 day ago"
	} else if days < 7 {
		return fmt.Sprintf("%d days ago", days)
	} else if days < 30 {
		weeks := days / 7
		if weeks == 1 {
			return "1 week ago"
		}
		return fmt.Sprintf("%d weeks ago", weeks)
	} else {
		months := days / 30
		if months == 1 {
			return "1 month ago"
		}
		return fmt.Sprintf("%d months ago", months)
	}
}

func truncateDescription(s string, maxLen int) string {
	if len(s) <= maxLen {
		return s
	}

	// Truncate at word boundary
	truncated := s[:maxLen]
	lastSpace := strings.LastIndex(truncated, " ")
	if lastSpace > 0 {
		truncated = truncated[:lastSpace]
	}

	return truncated + "..."
}

func stripHTML(s string) string {
	// Convert common block elements to line breaks
	s = regexp.MustCompile(`</?(p|div|br|h[1-6]|li|tr)[^>]*>`).ReplaceAllString(s, "\n")

	// Convert list items to bullet points
	s = regexp.MustCompile(`<li[^>]*>`).ReplaceAllString(s, "\n• ")

	// Remove all remaining HTML tags
	re := regexp.MustCompile(`<[^>]*>`)
	stripped := re.ReplaceAllString(s, "")

	// Clean up multiple newlines (keep max 2)
	re = regexp.MustCompile(`\n{3,}`)
	stripped = re.ReplaceAllString(stripped, "\n\n")

	// Clean up spaces at start/end of lines
	lines := strings.Split(stripped, "\n")
	for i, line := range lines {
		lines[i] = strings.TrimSpace(line)
	}
	stripped = strings.Join(lines, "\n")

	return strings.TrimSpace(stripped)
}

func formatSalary(minComp, maxComp interface{}) string {
	var minVal, maxVal float64

	// Try to convert to float64
	switch v := minComp.(type) {
	case float64:
		minVal = v
	case int:
		minVal = float64(v)
	}

	switch v := maxComp.(type) {
	case float64:
		maxVal = v
	case int:
		maxVal = float64(v)
	}

	// Format salary range
	if minVal > 0 && maxVal > 0 {
		return fmt.Sprintf("$%.0fk - $%.0fk", minVal/1000, maxVal/1000)
	} else if minVal > 0 {
		return fmt.Sprintf("$%.0fk+", minVal/1000)
	} else if maxVal > 0 {
		return fmt.Sprintf("Up to $%.0fk", maxVal/1000)
	}

	return ""
}
