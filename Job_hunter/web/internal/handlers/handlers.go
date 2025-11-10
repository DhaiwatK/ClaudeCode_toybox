package handlers

import (
	"encoding/json"
	"html/template"
	"jobscraper/internal/models"
	"log"
	"net/http"
	"strconv"

	"github.com/gorilla/mux"
)

type Handler struct {
	repo      *models.JobRepository
	templates *template.Template
}

func NewHandler(repo *models.JobRepository) *Handler {
	// Create custom template functions
	funcMap := template.FuncMap{
		"add": func(a, b int) int {
			return a + b
		},
	}

	// Parse templates with custom functions
	templates := template.Must(template.New("").Funcs(funcMap).ParseGlob("templates/*.html"))

	return &Handler{
		repo:      repo,
		templates: templates,
	}
}

// HomeHandler serves the main jobs listing page
func (h *Handler) HomeHandler(w http.ResponseWriter, r *http.Request) {
	// Get pagination parameters
	page := 1
	if pageStr := r.URL.Query().Get("page"); pageStr != "" {
		if p, err := strconv.Atoi(pageStr); err == nil && p > 0 {
			page = p
		}
	}

	limit := 20
	offset := (page - 1) * limit

	// Get search keyword if provided
	keyword := r.URL.Query().Get("q")

	var jobs []models.Job
	var err error

	if keyword != "" {
		jobs, err = h.repo.SearchJobs(keyword, limit, offset)
	} else {
		jobs, err = h.repo.GetJobs(limit, offset)
	}

	if err != nil {
		log.Printf("Error fetching jobs: %v", err)
		http.Error(w, "Failed to fetch jobs", http.StatusInternalServerError)
		return
	}

	// Extract job info for display
	type JobDisplay struct {
		ID          string
		Title       string
		Company     string
		Location    string
		URL         string
		ScrapedAt   string
		Description string
	}

	var displayJobs []JobDisplay
	for _, job := range jobs {
		info, err := models.ExtractJobInfo(job.RawData)
		if err != nil {
			log.Printf("Error extracting job info: %v", err)
			continue
		}

		displayJobs = append(displayJobs, JobDisplay{
			ID:          job.ID,
			Title:       info.Title,
			Company:     info.Company,
			Location:    info.Location,
			URL:         job.JobURL,
			ScrapedAt:   job.ScrapedAt.Format("Jan 2, 2006"),
			Description: truncate(info.Description, 200),
		})
	}

	// Get total count for pagination
	totalCount, err := h.repo.CountJobs()
	if err != nil {
		log.Printf("Error counting jobs: %v", err)
		totalCount = 0
	}

	totalPages := (totalCount + limit - 1) / limit

	data := map[string]interface{}{
		"Jobs":       displayJobs,
		"Page":       page,
		"TotalPages": totalPages,
		"TotalJobs":  totalCount,
		"Keyword":    keyword,
		"HasPrev":    page > 1,
		"HasNext":    page < totalPages,
	}

	if err := h.templates.ExecuteTemplate(w, "index.html", data); err != nil {
		log.Printf("Error rendering template: %v", err)
		http.Error(w, "Failed to render page", http.StatusInternalServerError)
	}
}

// JobDetailHandler serves the job detail page
func (h *Handler) JobDetailHandler(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	jobID := vars["id"]

	job, err := h.repo.GetJobByID(jobID)
	if err != nil {
		log.Printf("Error fetching job: %v", err)
		http.Error(w, "Failed to fetch job", http.StatusInternalServerError)
		return
	}

	if job == nil {
		http.NotFound(w, r)
		return
	}

	info, err := models.ExtractJobInfo(job.RawData)
	if err != nil {
		log.Printf("Error extracting job info: %v", err)
		http.Error(w, "Failed to parse job data", http.StatusInternalServerError)
		return
	}

	data := map[string]interface{}{
		"Job":         job,
		"Title":       info.Title,
		"Company":     info.Company,
		"Location":    info.Location,
		"Description": info.Description,
	}

	if err := h.templates.ExecuteTemplate(w, "detail.html", data); err != nil {
		log.Printf("Error rendering template: %v", err)
		http.Error(w, "Failed to render page", http.StatusInternalServerError)
	}
}

// StatsHandler serves the stats page
func (h *Handler) StatsHandler(w http.ResponseWriter, r *http.Request) {
	totalJobs, err := h.repo.CountJobs()
	if err != nil {
		log.Printf("Error counting jobs: %v", err)
		totalJobs = 0
	}

	latestRun, err := h.repo.GetLatestScrapeRun()
	if err != nil {
		log.Printf("Error fetching latest run: %v", err)
	}

	data := map[string]interface{}{
		"TotalJobs":  totalJobs,
		"LatestRun":  latestRun,
	}

	if err := h.templates.ExecuteTemplate(w, "stats.html", data); err != nil {
		log.Printf("Error rendering template: %v", err)
		http.Error(w, "Failed to render page", http.StatusInternalServerError)
	}
}

// API Handlers

// APIJobsHandler returns jobs as JSON
func (h *Handler) APIJobsHandler(w http.ResponseWriter, r *http.Request) {
	limit := 20
	offset := 0

	if limitStr := r.URL.Query().Get("limit"); limitStr != "" {
		if l, err := strconv.Atoi(limitStr); err == nil && l > 0 && l <= 100 {
			limit = l
		}
	}

	if offsetStr := r.URL.Query().Get("offset"); offsetStr != "" {
		if o, err := strconv.Atoi(offsetStr); err == nil && o >= 0 {
			offset = o
		}
	}

	keyword := r.URL.Query().Get("q")

	var jobs []models.Job
	var err error

	if keyword != "" {
		jobs, err = h.repo.SearchJobs(keyword, limit, offset)
	} else {
		jobs, err = h.repo.GetJobs(limit, offset)
	}

	if err != nil {
		log.Printf("Error fetching jobs: %v", err)
		http.Error(w, "Failed to fetch jobs", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"jobs":   jobs,
		"limit":  limit,
		"offset": offset,
	})
}

// APIJobByIDHandler returns a single job as JSON
func (h *Handler) APIJobByIDHandler(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	jobID := vars["id"]

	job, err := h.repo.GetJobByID(jobID)
	if err != nil {
		log.Printf("Error fetching job: %v", err)
		http.Error(w, "Failed to fetch job", http.StatusInternalServerError)
		return
	}

	if job == nil {
		http.NotFound(w, r)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(job)
}

// APIStatsHandler returns stats as JSON
func (h *Handler) APIStatsHandler(w http.ResponseWriter, r *http.Request) {
	totalJobs, err := h.repo.CountJobs()
	if err != nil {
		log.Printf("Error counting jobs: %v", err)
		http.Error(w, "Failed to fetch stats", http.StatusInternalServerError)
		return
	}

	latestRun, err := h.repo.GetLatestScrapeRun()
	if err != nil {
		log.Printf("Error fetching latest run: %v", err)
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"total_jobs":  totalJobs,
		"latest_run":  latestRun,
	})
}

// Helper functions

func truncate(s string, length int) string {
	if len(s) <= length {
		return s
	}
	return s[:length] + "..."
}
