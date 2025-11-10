package main

import (
	"database/sql"
	"jobscraper/internal/handlers"
	"jobscraper/internal/models"
	"log"
	"net/http"
	"os"
	"time"

	"github.com/gorilla/mux"
	_ "github.com/lib/pq"
)

// corsMiddleware adds CORS headers to all responses
func corsMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")

		if r.Method == "OPTIONS" {
			w.WriteHeader(http.StatusOK)
			return
		}

		next.ServeHTTP(w, r)
	})
}

func main() {
	// Get configuration from environment
	dbURL := os.Getenv("DATABASE_URL")
	if dbURL == "" {
		dbURL = "postgresql://jobscraper:devpassword@localhost:5432/jobs?sslmode=disable"
	}

	port := os.Getenv("API_PORT")
	if port == "" {
		port = "8080"
	}

	// Connect to database
	db, err := sql.Open("postgres", dbURL)
	if err != nil {
		log.Fatalf("Failed to connect to database: %v", err)
	}
	defer db.Close()

	// Test connection
	if err := db.Ping(); err != nil {
		log.Fatalf("Failed to ping database: %v", err)
	}

	log.Println("Connected to database successfully")

	// Create repository and handlers
	repo := models.NewJobRepository(db)
	handler := handlers.NewHandler(repo)

	// Setup router
	r := mux.NewRouter()

	// Web routes
	r.HandleFunc("/", handler.HomeHandler).Methods("GET")
	r.HandleFunc("/jobs/{id}", handler.JobDetailHandler).Methods("GET")
	r.HandleFunc("/stats", handler.StatsHandler).Methods("GET")

	// API routes
	api := r.PathPrefix("/api").Subrouter()
	api.HandleFunc("/jobs", handler.APIJobsHandler).Methods("GET")
	api.HandleFunc("/jobs/{id}", handler.APIJobByIDHandler).Methods("GET")
	api.HandleFunc("/stats", handler.APIStatsHandler).Methods("GET")

	// API v2 routes for frontend
	apiv2 := r.PathPrefix("/api/v2").Subrouter()
	apiv2.HandleFunc("/jobs", handler.APIv2JobsHandler).Methods("GET")
	apiv2.HandleFunc("/jobs/{id}", handler.APIv2JobByIDHandler).Methods("GET")
	apiv2.HandleFunc("/stats", handler.APIStatsHandler).Methods("GET") // reuse existing
	apiv2.HandleFunc("/bookmarks", handler.APIv2BookmarksHandler).Methods("GET")
	apiv2.HandleFunc("/bookmarks/{id}", handler.APIv2AddBookmarkHandler).Methods("POST")
	apiv2.HandleFunc("/bookmarks/{id}", handler.APIv2RemoveBookmarkHandler).Methods("DELETE")

	// Static files
	r.PathPrefix("/static/").Handler(http.StripPrefix("/static/", http.FileServer(http.Dir("static"))))

	// Enable CORS
	r.Use(corsMiddleware)

	// Create server with timeouts
	srv := &http.Server{
		Addr:         ":" + port,
		Handler:      r,
		ReadTimeout:  15 * time.Second,
		WriteTimeout: 15 * time.Second,
		IdleTimeout:  60 * time.Second,
	}

	log.Printf("Server starting on port %s", port)
	if err := srv.ListenAndServe(); err != nil {
		log.Fatalf("Server failed to start: %v", err)
	}
}
