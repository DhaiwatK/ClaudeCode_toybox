# Job Scraping & Database System Design

**Date:** November 5, 2025
**Status:** Approved for Implementation

## Overview

Build a stable foundation for an MBA job placement company by scraping and storing job listings from hiring.cafe, with a simple web UI to browse and search the database.

## Goals

- **Primary:** Collect active job market data to build initial database
- **Secondary:** Provide simple UI for exploring collected jobs
- **Future:** Enable RAG/semantic search and game world integration

## High-Level Architecture

```
hiring.cafe → Botasaurus Scraper → Postgres DB → Go API → Web UI
                                         ↓
                                   Future: RAG/Embeddings
```

## Component 1: Python Scraper

### Technology Stack
- Python 3.11+
- Botasaurus (browser automation, bypasses anti-bot protections)
- psycopg2 or SQLAlchemy (Postgres connection)
- Pydantic (data validation)

### Workflow

1. Launch headless browser via Botasaurus
2. Navigate to hiring.cafe and wait for Vercel security checkpoint to pass
3. Execute JavaScript to POST to `/api/search-jobs` endpoint
4. Extract JSON response from API
5. Paginate through results (increment `page` parameter until empty)
6. Store raw JSON in Postgres with metadata
7. Run post-processing: exact-match deduplication on `job_url`

### API Payload Strategy

Start with wide-open filters to capture everything:
- All locations, workplace types (Remote/Hybrid/Onsite)
- All commitment types (Full Time/Part Time/Contract/Internship/etc.)
- All seniority levels and role types
- No salary restrictions
- `dateFetchedPastNDays`: 60 (configurable)
- `size`: 40 (max per page)
- `page`: increment for pagination

### Error Handling

- Retry security checkpoint failures (3 attempts with exponential backoff)
- Log failed API calls but continue processing remaining pages
- If entire scrape fails after retries, write detailed error log
- Graceful shutdown preserves partial data

### Scheduling

- Runs daily at 2 AM (default, configurable via environment variable)
- Implemented via cron job in Docker container
- Can be adjusted to hourly or weekly as needed

### Metrics Logged

- Total jobs scraped in run
- Pages processed successfully
- Success rate (jobs saved / jobs found)
- Runtime duration
- Errors encountered with details
- Duplicate jobs skipped

## Component 2: Postgres Database

### Schema

```sql
CREATE TABLE jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scraped_at TIMESTAMP NOT NULL DEFAULT NOW(),
    job_url TEXT UNIQUE NOT NULL,  -- for deduplication
    raw_data JSONB NOT NULL,       -- full API response
    processed BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_job_url ON jobs(job_url);
CREATE INDEX idx_scraped_at ON jobs(scraped_at DESC);
CREATE INDEX idx_processed ON jobs(processed) WHERE NOT processed;
```

### Design Decisions

- **JSONB for raw_data:** Store everything from API, decide what to use later
- **job_url as unique:** Simple deduplication strategy for MVP
- **processed flag:** Marks jobs ready for future LLM processing
- **Future-ready:** Easy to add pgvector extension for embeddings later

### Data Quality

- Basic validation: ensure required fields present (title, company, url)
- No transformation at scrape time - store raw, process later
- LLM post-processing in Phase 2 for extraction and normalization

## Component 3: Go Web Application

### Technology Stack

- Go 1.21+
- `net/http` (standard library web server)
- `database/sql` with `pgx` driver (Postgres)
- `html/template` (server-side rendering)
- Minimal JavaScript (search, filters, interactivity)

### Application Structure

```
/cmd/web          - main.go (entry point)
/internal/
  /models         - database models and queries
  /handlers       - HTTP handlers
  /middleware     - logging, CORS, etc.
/web/
  /templates      - HTML templates
  /static         - CSS, JS, images
/migrations       - SQL migration files
```

### API Endpoints

- `GET /api/jobs` - List jobs with pagination and filters
  - Query params: `page`, `limit`, `search`, `location`, `workplace_type`, `commitment_type`, `min_salary`, `max_salary`
  - Returns: JSON with jobs array + pagination metadata
- `GET /api/jobs/:id` - Single job details
- `GET /api/stats` - Dashboard stats (total jobs, latest scrape time, jobs by category)

### Web UI Pages

- `/` - Homepage with job listings (paginated cards)
- `/jobs/:id` - Individual job detail page
- `/search` - Advanced search with filters sidebar

### UI Components

**Job Card:**
- Job title
- Company name
- Location
- Salary (if available)
- Posted date
- Workplace type badge (Remote/Hybrid/Onsite)

**Filter Sidebar:**
- Workplace type checkboxes
- Commitment type checkboxes
- Salary range slider
- Location search

**Search Bar:**
- Real-time search with debounce
- Full-text search on title, company, description

**Pagination:**
- Previous/Next buttons
- Page numbers

### Search Capabilities

- **Keyword search:** Postgres full-text search (`tsvector`) on job title, company, description
- **Filters:** Location, workplace type, commitment type, salary range
- **Sorting:** Date posted (newest first), salary, relevance

### Design Inspiration

Simple, clean interface inspired by hiring.cafe's design aesthetic.

## Component 4: Deployment & Infrastructure

### Docker Setup

**Three containers:**

1. **postgres:** Database container (or managed Postgres in cloud)
2. **scraper:** Python scraper with cron scheduler
3. **web:** Go web application

### Docker Compose (Local Development)

- All services networked together
- Volume mounts for local development
- Environment variables for configuration
- Hot reload for development
- Simple `docker-compose up` to run everything

### Environment Variables

**Scraper:**
- `DATABASE_URL` - Postgres connection string
- `SCRAPE_FREQUENCY` - Cron schedule (default: "0 2 * * *")
- `HIRING_CAFE_DAYS_BACK` - Days to look back (default: 60)
- `RETRY_ATTEMPTS` - Number of retries (default: 3)

**Web App:**
- `DATABASE_URL` - Postgres connection string
- `API_PORT` - Server port (default: 8080)
- `ENV` - Environment (development/production)

**Database:**
- `POSTGRES_USER` - Database user
- `POSTGRES_PASSWORD` - Database password
- `POSTGRES_DB` - Database name

### Cloud Migration Path

When ready to scale:

1. **Database:** Migrate to managed Postgres (AWS RDS, GCP Cloud SQL)
2. **Scraper:** Deploy to AWS ECS/Fargate or GCP Cloud Run with scheduled execution
3. **Web App:** Same container deployment to cloud platform
4. **Monitoring:** Add CloudWatch/Stackdriver logging and metrics

Easy migration: same Docker containers, different infrastructure.

## Future Enhancements

### Phase 2: Data Enhancement (Post-MVP)

- **LLM Processing:** Extract structured fields from raw descriptions
  - Normalize job titles
  - Categorize roles by industry/function
  - Extract required skills and qualifications
  - Identify remote-friendly indicators
- **pgvector + RAG:** Add embeddings for semantic job search
- **Smart Deduplication:** Beyond exact URL matching
  - Compare company + title + location
  - Handle multiple postings of same role
- **Additional Sources:** Expand beyond hiring.cafe if needed

### Phase 3: Game World Integration

- **Public API:** Authentication, rate limiting
- **Webhooks:** Notify when new jobs match criteria
- **Player Integration:** Connect to game world platform
- **Personalization:** Job recommendations based on player profile

## Success Criteria (MVP)

- ✅ Successfully scrapes hiring.cafe daily without manual intervention
- ✅ Stores jobs in Postgres with all available data
- ✅ Simple web UI allows browsing and searching jobs
- ✅ System runs reliably in Docker locally
- ✅ Basic metrics logged for monitoring scrape health

## Non-Goals (Out of Scope for MVP)

- Complex deduplication algorithms
- LLM processing or data normalization
- User accounts or authentication
- Integration with game world platform
- Advanced analytics or visualizations
- Mobile app
- Email notifications

## Risks & Mitigations

**Risk:** hiring.cafe changes API or security measures
**Mitigation:** Botasaurus handles most anti-bot measures; monitor logs for failures; store raw responses for reprocessing

**Risk:** Data quality issues (missing fields, inconsistent formats)
**Mitigation:** Store everything as JSONB; validate minimally; defer normalization to Phase 2 LLM processing

**Risk:** Legal/ToS concerns with scraping
**Mitigation:** hiring.cafe is a job aggregator; review their ToS; implement polite scraping (reasonable rate limits, proper user agent)

**Risk:** Scraper breaks and goes unnoticed
**Mitigation:** Log metrics after each run; implement basic monitoring; can add alerting in Phase 2

## Timeline Estimate

- **Week 1:** Set up Docker environment, Postgres schema, basic scraper
- **Week 2:** Complete scraper with pagination and error handling, test reliability
- **Week 3:** Build Go API and basic web UI
- **Week 4:** Polish UI, end-to-end testing, documentation

Total: ~4 weeks to MVP

## Open Questions

None - design is validated and ready for implementation.

## Next Steps

1. Set up git repository and initialize project structure
2. Create Docker Compose configuration
3. Implement scraper (start with simple version, add robustness)
4. Build database schema and test data storage
5. Create Go web application
6. End-to-end testing
7. Documentation and deployment guide
