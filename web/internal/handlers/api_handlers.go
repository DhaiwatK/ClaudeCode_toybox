package handlers

import (
	"encoding/json"
	"jobscraper/internal/models"
	"log"
	"net/http"
	"strconv"
	"strings"

	"github.com/gorilla/mux"
)

// APIv2JobsHandler returns jobs in frontend-expected format
func (h *Handler) APIv2JobsHandler(w http.ResponseWriter, r *http.Request) {
	limit := 20
	offset := 0

	if limitStr := r.URL.Query().Get("limit"); limitStr != "" {
		if l, err := strconv.Atoi(limitStr); err == nil && l > 0 && l <= 100 {
			limit = l
		}
	}

	page := 1
	if pageStr := r.URL.Query().Get("page"); pageStr != "" {
		if p, err := strconv.Atoi(pageStr); err == nil && p > 0 {
			page = p
			offset = (page - 1) * limit
		}
	}

	// Build filters from query parameters
	filters := models.JobFilters{
		Keyword:  r.URL.Query().Get("q"),
		Location: r.URL.Query().Get("location"),
	}

	// Parse remote types
	if remote := r.URL.Query().Get("remote"); remote != "" {
		filters.RemoteTypes = strings.Split(remote, ",")
	}

	// Parse seniority levels
	if seniority := r.URL.Query().Get("seniority"); seniority != "" {
		filters.SeniorityLevel = strings.Split(seniority, ",")
	}

	// Parse benefits
	if benefits := r.URL.Query().Get("benefits"); benefits != "" {
		filters.Benefits = strings.Split(benefits, ",")
	}

	// Parse salary range
	if minSalaryStr := r.URL.Query().Get("minSalary"); minSalaryStr != "" {
		if ms, err := strconv.Atoi(minSalaryStr); err == nil {
			filters.MinSalary = ms
		}
	}
	if maxSalaryStr := r.URL.Query().Get("maxSalary"); maxSalaryStr != "" {
		if ms, err := strconv.Atoi(maxSalaryStr); err == nil {
			filters.MaxSalary = ms
		}
	}

	// Get filtered jobs
	jobs, totalCount, err := h.repo.GetJobsFiltered(filters, limit, offset)
	if err != nil {
		log.Printf("Error fetching jobs: %v", err)
		http.Error(w, "Failed to fetch jobs", http.StatusInternalServerError)
		return
	}

	// Transform jobs to frontend format
	var transformedJobs []*models.JobListResponse
	for _, job := range jobs {
		transformed, err := models.TransformJobForList(&job)
		if err != nil {
			log.Printf("Error transforming job %s: %v", job.ID, err)
			continue
		}
		transformedJobs = append(transformedJobs, transformed)
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"jobs":       transformedJobs,
		"total":      totalCount,
		"page":       page,
		"limit":      limit,
		"totalPages": (totalCount + limit - 1) / limit,
	})
}

// APIv2JobByIDHandler returns single job in frontend-expected format
func (h *Handler) APIv2JobByIDHandler(w http.ResponseWriter, r *http.Request) {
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

	transformed, err := models.TransformJobForDetail(job)
	if err != nil {
		log.Printf("Error transforming job: %v", err)
		http.Error(w, "Failed to parse job data", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(transformed)
}

// APIv2AddBookmarkHandler adds a job to bookmarks
func (h *Handler) APIv2AddBookmarkHandler(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	jobID := vars["id"]

	err := h.repo.AddBookmark(jobID)
	if err != nil {
		log.Printf("Error adding bookmark: %v", err)
		http.Error(w, "Failed to add bookmark", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"success": true,
		"message": "Job bookmarked successfully",
	})
}

// APIv2RemoveBookmarkHandler removes a job from bookmarks
func (h *Handler) APIv2RemoveBookmarkHandler(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	jobID := vars["id"]

	err := h.repo.RemoveBookmark(jobID)
	if err != nil {
		log.Printf("Error removing bookmark: %v", err)
		http.Error(w, "Failed to remove bookmark", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"success": true,
		"message": "Bookmark removed successfully",
	})
}

// APIv2BookmarksHandler returns all bookmarked jobs
func (h *Handler) APIv2BookmarksHandler(w http.ResponseWriter, r *http.Request) {
	limit := 20
	offset := 0

	if limitStr := r.URL.Query().Get("limit"); limitStr != "" {
		if l, err := strconv.Atoi(limitStr); err == nil && l > 0 && l <= 100 {
			limit = l
		}
	}

	page := 1
	if pageStr := r.URL.Query().Get("page"); pageStr != "" {
		if p, err := strconv.Atoi(pageStr); err == nil && p > 0 {
			page = p
			offset = (page - 1) * limit
		}
	}

	jobs, err := h.repo.GetBookmarks(limit, offset)
	if err != nil {
		log.Printf("Error fetching bookmarks: %v", err)
		http.Error(w, "Failed to fetch bookmarks", http.StatusInternalServerError)
		return
	}

	// Transform jobs to frontend format
	var transformedJobs []*models.JobListResponse
	for _, job := range jobs {
		transformed, err := models.TransformJobForList(&job)
		if err != nil {
			log.Printf("Error transforming job %s: %v", job.ID, err)
			continue
		}
		transformedJobs = append(transformedJobs, transformed)
	}

	// Get total count
	totalCount, err := h.repo.CountBookmarks()
	if err != nil {
		log.Printf("Error counting bookmarks: %v", err)
		totalCount = 0
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"jobs":       transformedJobs,
		"total":      totalCount,
		"page":       page,
		"limit":      limit,
		"totalPages": (totalCount + limit - 1) / limit,
	})
}
