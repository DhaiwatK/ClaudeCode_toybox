package models

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"time"
)

// Job represents a job listing from the database
type Job struct {
	ID         string          `json:"id"`
	ScrapedAt  time.Time       `json:"scraped_at"`
	JobURL     string          `json:"job_url"`
	RawData    json.RawMessage `json:"raw_data"`
	Processed  bool            `json:"processed"`
	CreatedAt  time.Time       `json:"created_at"`
}

// JobInfo represents extracted job information from raw_data
type JobInfo struct {
	Title       string `json:"title"`
	Company     string `json:"company"`
	Location    string `json:"location"`
	Description string `json:"description"`
}

// ScrapeRun represents a scrape run record
type ScrapeRun struct {
	ID              string          `json:"id"`
	StartedAt       time.Time       `json:"started_at"`
	CompletedAt     *time.Time      `json:"completed_at,omitempty"`
	Status          string          `json:"status"`
	JobsFound       int             `json:"jobs_found"`
	JobsSaved       int             `json:"jobs_saved"`
	PagesProcessed  int             `json:"pages_processed"`
	Errors          json.RawMessage `json:"errors,omitempty"`
	Metrics         json.RawMessage `json:"metrics,omitempty"`
	CreatedAt       time.Time       `json:"created_at"`
}

// JobRepository handles database operations for jobs
type JobRepository struct {
	db *sql.DB
}

// NewJobRepository creates a new job repository
func NewJobRepository(db *sql.DB) *JobRepository {
	return &JobRepository{db: db}
}

// GetJobs retrieves jobs with pagination
func (r *JobRepository) GetJobs(limit, offset int) ([]Job, error) {
	query := `
		SELECT id, scraped_at, job_url, raw_data, processed, created_at
		FROM jobs
		ORDER BY scraped_at DESC
		LIMIT $1 OFFSET $2
	`

	rows, err := r.db.Query(query, limit, offset)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var jobs []Job
	for rows.Next() {
		var job Job
		err := rows.Scan(
			&job.ID,
			&job.ScrapedAt,
			&job.JobURL,
			&job.RawData,
			&job.Processed,
			&job.CreatedAt,
		)
		if err != nil {
			return nil, err
		}
		jobs = append(jobs, job)
	}

	return jobs, rows.Err()
}

// GetJobByID retrieves a single job by ID
func (r *JobRepository) GetJobByID(id string) (*Job, error) {
	query := `
		SELECT id, scraped_at, job_url, raw_data, processed, created_at
		FROM jobs
		WHERE id = $1
	`

	var job Job
	err := r.db.QueryRow(query, id).Scan(
		&job.ID,
		&job.ScrapedAt,
		&job.JobURL,
		&job.RawData,
		&job.Processed,
		&job.CreatedAt,
	)

	if err == sql.ErrNoRows {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}

	return &job, nil
}

// CountJobs returns the total number of jobs
func (r *JobRepository) CountJobs() (int, error) {
	var count int
	err := r.db.QueryRow("SELECT COUNT(*) FROM jobs").Scan(&count)
	return count, err
}

// SearchJobs searches jobs by keyword in title or description
func (r *JobRepository) SearchJobs(keyword string, limit, offset int) ([]Job, error) {
	query := `
		SELECT id, scraped_at, job_url, raw_data, processed, created_at
		FROM jobs
		WHERE raw_data::text ILIKE $1
		ORDER BY scraped_at DESC
		LIMIT $2 OFFSET $3
	`

	rows, err := r.db.Query(query, "%"+keyword+"%", limit, offset)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var jobs []Job
	for rows.Next() {
		var job Job
		err := rows.Scan(
			&job.ID,
			&job.ScrapedAt,
			&job.JobURL,
			&job.RawData,
			&job.Processed,
			&job.CreatedAt,
		)
		if err != nil {
			return nil, err
		}
		jobs = append(jobs, job)
	}

	return jobs, rows.Err()
}

// JobFilters represents filter parameters for job search
type JobFilters struct {
	Keyword        string
	RemoteTypes    []string
	SeniorityLevel []string
	Benefits       []string
	Location       string
	MinSalary      int
	MaxSalary      int
}

// GetJobsFiltered retrieves jobs with advanced filtering
func (r *JobRepository) GetJobsFiltered(filters JobFilters, limit, offset int) ([]Job, int, error) {
	query := `
		SELECT id, scraped_at, job_url, raw_data, processed, created_at
		FROM jobs
		WHERE 1=1
	`
	countQuery := `SELECT COUNT(*) FROM jobs WHERE 1=1`

	var args []interface{}
	argNum := 1

	// Keyword search
	if filters.Keyword != "" {
		query += ` AND raw_data::text ILIKE $` + fmt.Sprintf("%d", argNum)
		countQuery += ` AND raw_data::text ILIKE $` + fmt.Sprintf("%d", argNum)
		args = append(args, "%"+filters.Keyword+"%")
		argNum++
	}

	// Remote type filter
	if len(filters.RemoteTypes) > 0 {
		orConditions := ""
		for i, rtype := range filters.RemoteTypes {
			if i > 0 {
				orConditions += " OR "
			}
			orConditions += fmt.Sprintf("raw_data->'v5_processed_job_data'->>'workplace_type' ILIKE $%d", argNum)
			args = append(args, rtype)
			argNum++
		}
		query += ` AND (` + orConditions + `)`
		countQuery += ` AND (` + orConditions + `)`
	}

	// Seniority level filter
	if len(filters.SeniorityLevel) > 0 {
		orConditions := ""
		for i, level := range filters.SeniorityLevel {
			if i > 0 {
				orConditions += " OR "
			}
			orConditions += fmt.Sprintf("raw_data->'v5_processed_job_data'->>'seniority_level' ILIKE $%d", argNum)
			args = append(args, level)
			argNum++
		}
		query += ` AND (` + orConditions + `)`
		countQuery += ` AND (` + orConditions + `)`
	}

	// Location filter
	if filters.Location != "" {
		query += ` AND (raw_data->'v5_processed_job_data'->'workplace_cities'->0 ILIKE $` + fmt.Sprintf("%d", argNum) + `)`
		countQuery += ` AND (raw_data->'v5_processed_job_data'->'workplace_cities'->0 ILIKE $` + fmt.Sprintf("%d", argNum) + `)`
		args = append(args, "%"+filters.Location+"%")
		argNum++
	}

	// Salary range filter
	if filters.MinSalary > 0 {
		query += ` AND (raw_data->'v5_processed_job_data'->>'yearly_max_compensation')::numeric >= $` + fmt.Sprintf("%d", argNum)
		countQuery += ` AND (raw_data->'v5_processed_job_data'->>'yearly_max_compensation')::numeric >= $` + fmt.Sprintf("%d", argNum)
		args = append(args, filters.MinSalary)
		argNum++
	}

	if filters.MaxSalary > 0 && filters.MaxSalary < 300000 {
		query += ` AND (raw_data->'v5_processed_job_data'->>'yearly_min_compensation')::numeric <= $` + fmt.Sprintf("%d", argNum)
		countQuery += ` AND (raw_data->'v5_processed_job_data'->>'yearly_min_compensation')::numeric <= $` + fmt.Sprintf("%d", argNum)
		args = append(args, filters.MaxSalary)
		argNum++
	}

	// Benefits filter
	if len(filters.Benefits) > 0 {
		orConditions := ""
		for i, benefit := range filters.Benefits {
			if i > 0 {
				orConditions += " OR "
			}
			// Map frontend benefit names to database fields
			var field string
			switch benefit {
			case "Visa Sponsorship":
				field = "visa_sponsorship"
			case "401k":
				field = "401k_matching"
			case "Equity":
				field = "retirement_plan"
			default:
				continue
			}
			orConditions += fmt.Sprintf("(raw_data->'v5_processed_job_data'->>'%s')::boolean = true", field)
		}
		if orConditions != "" {
			query += ` AND (` + orConditions + `)`
			countQuery += ` AND (` + orConditions + `)`
		}
	}

	// Get total count
	var totalCount int
	err := r.db.QueryRow(countQuery, args...).Scan(&totalCount)
	if err != nil {
		return nil, 0, err
	}

	// Add ordering and pagination
	query += ` ORDER BY scraped_at DESC LIMIT $` + fmt.Sprintf("%d", argNum) + ` OFFSET $` + fmt.Sprintf("%d", argNum+1)
	args = append(args, limit, offset)

	rows, err := r.db.Query(query, args...)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()

	var jobs []Job
	for rows.Next() {
		var job Job
		err := rows.Scan(
			&job.ID,
			&job.ScrapedAt,
			&job.JobURL,
			&job.RawData,
			&job.Processed,
			&job.CreatedAt,
		)
		if err != nil {
			return nil, 0, err
		}
		jobs = append(jobs, job)
	}

	return jobs, totalCount, rows.Err()
}

// GetLatestScrapeRun retrieves the most recent scrape run
func (r *JobRepository) GetLatestScrapeRun() (*ScrapeRun, error) {
	query := `
		SELECT id, started_at, completed_at, status, jobs_found, jobs_saved,
		       pages_processed, errors, metrics, created_at
		FROM scrape_runs
		ORDER BY started_at DESC
		LIMIT 1
	`

	var run ScrapeRun
	err := r.db.QueryRow(query).Scan(
		&run.ID,
		&run.StartedAt,
		&run.CompletedAt,
		&run.Status,
		&run.JobsFound,
		&run.JobsSaved,
		&run.PagesProcessed,
		&run.Errors,
		&run.Metrics,
		&run.CreatedAt,
	)

	if err == sql.ErrNoRows {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}

	return &run, nil
}

// Bookmark represents a bookmarked job
type Bookmark struct {
	ID        string     `json:"id"`
	JobID     string     `json:"job_id"`
	Status    string     `json:"status"`
	Notes     string     `json:"notes"`
	CreatedAt time.Time  `json:"created_at"`
	UpdatedAt time.Time  `json:"updated_at"`
}

// AddBookmark adds a job to bookmarks
func (r *JobRepository) AddBookmark(jobID string) error {
	query := `
		INSERT INTO bookmarks (job_id, status)
		VALUES ($1, 'saved')
		ON CONFLICT (job_id) DO NOTHING
	`
	_, err := r.db.Exec(query, jobID)
	return err
}

// RemoveBookmark removes a job from bookmarks
func (r *JobRepository) RemoveBookmark(jobID string) error {
	query := `DELETE FROM bookmarks WHERE job_id = $1`
	_, err := r.db.Exec(query, jobID)
	return err
}

// GetBookmarks retrieves all bookmarked jobs with pagination
func (r *JobRepository) GetBookmarks(limit, offset int) ([]Job, error) {
	query := `
		SELECT j.id, j.scraped_at, j.job_url, j.raw_data, j.processed, j.created_at
		FROM jobs j
		INNER JOIN bookmarks b ON j.id = b.job_id
		ORDER BY b.created_at DESC
		LIMIT $1 OFFSET $2
	`

	rows, err := r.db.Query(query, limit, offset)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var jobs []Job
	for rows.Next() {
		var job Job
		err := rows.Scan(
			&job.ID,
			&job.ScrapedAt,
			&job.JobURL,
			&job.RawData,
			&job.Processed,
			&job.CreatedAt,
		)
		if err != nil {
			return nil, err
		}
		jobs = append(jobs, job)
	}

	return jobs, rows.Err()
}

// IsBookmarked checks if a job is bookmarked
func (r *JobRepository) IsBookmarked(jobID string) (bool, error) {
	var exists bool
	query := `SELECT EXISTS(SELECT 1 FROM bookmarks WHERE job_id = $1)`
	err := r.db.QueryRow(query, jobID).Scan(&exists)
	return exists, err
}

// CountBookmarks returns the total number of bookmarked jobs
func (r *JobRepository) CountBookmarks() (int, error) {
	var count int
	err := r.db.QueryRow("SELECT COUNT(*) FROM bookmarks").Scan(&count)
	return count, err
}

// ExtractJobInfo extracts basic job information from raw_data
func ExtractJobInfo(rawData json.RawMessage) (*JobInfo, error) {
	var data map[string]interface{}
	if err := json.Unmarshal(rawData, &data); err != nil {
		return nil, err
	}

	info := &JobInfo{}

	// Extract job_information if it exists
	if jobInfo, ok := data["job_information"].(map[string]interface{}); ok {
		if title, ok := jobInfo["title"].(string); ok {
			info.Title = title
		}
		if desc, ok := jobInfo["description"].(string); ok {
			info.Description = desc
		}
	}

	// Extract company information
	if companyInfo, ok := data["company_information"].(map[string]interface{}); ok {
		if name, ok := companyInfo["name"].(string); ok {
			info.Company = name
		}
	}

	// Extract location
	if location, ok := data["location"].(string); ok {
		info.Location = location
	}

	return info, nil
}
