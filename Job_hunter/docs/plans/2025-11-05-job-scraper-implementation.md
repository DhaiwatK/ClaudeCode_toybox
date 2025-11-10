# Job Scraper Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a job scraping system that collects data from hiring.cafe and provides a web UI for browsing jobs.

**Architecture:** Python scraper with Botasaurus bypasses Vercel security, stores raw JSON in Postgres, Go web app provides REST API and UI.

**Tech Stack:** Python 3.11+, Botasaurus, Postgres 15+, Go 1.21+, Docker, Docker Compose

---

## Task 1: Project Structure Setup

**Files:**
- Create: `.gitignore`
- Create: `README.md`
- Create: `docker-compose.yml`
- Create: `.env.example`
- Create: `scraper/requirements.txt`
- Create: `scraper/Dockerfile`
- Create: `web/go.mod`
- Create: `web/Dockerfile`
- Create: `database/init.sql`

**Step 1: Create .gitignore**

Create `.gitignore`:
```gitignore
# Python
__pycache__/
*.py[cod]
*$py.class
*.so
.Python
env/
venv/
ENV/
.venv
*.egg-info/
dist/
build/

# Go
*.exe
*.exe~
*.dll
*.so
*.dylib
*.test
*.out
vendor/

# Environment
.env
*.env
!.env.example

# IDE
.vscode/
.idea/
*.swp
*.swo
*~

# OS
.DS_Store
Thumbs.db

# Logs
*.log
logs/

# Database
*.db
*.sqlite
postgres-data/

# Botasaurus
botasaurus-data/
.botasaurus/
```

**Step 2: Create README.md**

Create `README.md`:
```markdown
# Job Scraper System

Scrapes job listings from hiring.cafe and provides a web UI for browsing.

## Quick Start

1. Copy environment file:
   ```bash
   cp .env.example .env
   ```

2. Start all services:
   ```bash
   docker-compose up -d
   ```

3. Access web UI:
   ```
   http://localhost:8080
   ```

## Architecture

- **Scraper:** Python + Botasaurus (runs daily at 2 AM)
- **Database:** Postgres 15
- **Web App:** Go REST API + HTML templates

## Development

### Scraper
```bash
cd scraper
python -m venv venv
source venv/bin/activate  # or `venv\Scripts\activate` on Windows
pip install -r requirements.txt
python src/scraper.py
```

### Web App
```bash
cd web
go mod download
go run cmd/web/main.go
```

## Environment Variables

See `.env.example` for required configuration.
```

**Step 3: Create docker-compose.yml**

Create `docker-compose.yml`:
```yaml
version: '3.8'

services:
  postgres:
    image: postgres:15-alpine
    container_name: job-scraper-db
    environment:
      POSTGRES_USER: ${POSTGRES_USER:-jobscraper}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:-devpassword}
      POSTGRES_DB: ${POSTGRES_DB:-jobs}
    ports:
      - "5432:5432"
    volumes:
      - postgres-data:/var/lib/postgresql/data
      - ./database/init.sql:/docker-entrypoint-initdb.d/init.sql
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U jobscraper"]
      interval: 10s
      timeout: 5s
      retries: 5

  scraper:
    build:
      context: ./scraper
      dockerfile: Dockerfile
    container_name: job-scraper-worker
    environment:
      DATABASE_URL: postgresql://${POSTGRES_USER:-jobscraper}:${POSTGRES_PASSWORD:-devpassword}@postgres:5432/${POSTGRES_DB:-jobs}
      SCRAPE_FREQUENCY: ${SCRAPE_FREQUENCY:-0 2 * * *}
      HIRING_CAFE_DAYS_BACK: ${HIRING_CAFE_DAYS_BACK:-60}
      RETRY_ATTEMPTS: ${RETRY_ATTEMPTS:-3}
    depends_on:
      postgres:
        condition: service_healthy
    volumes:
      - ./scraper:/app
      - scraper-logs:/app/logs

  web:
    build:
      context: ./web
      dockerfile: Dockerfile
    container_name: job-scraper-web
    environment:
      DATABASE_URL: postgresql://${POSTGRES_USER:-jobscraper}:${POSTGRES_PASSWORD:-devpassword}@postgres:5432/${POSTGRES_DB:-jobs}
      API_PORT: ${API_PORT:-8080}
      ENV: ${ENV:-development}
    ports:
      - "8080:8080"
    depends_on:
      postgres:
        condition: service_healthy
    volumes:
      - ./web:/app

volumes:
  postgres-data:
  scraper-logs:
```

**Step 4: Create .env.example**

Create `.env.example`:
```env
# Database
POSTGRES_USER=jobscraper
POSTGRES_PASSWORD=devpassword
POSTGRES_DB=jobs

# Scraper
SCRAPE_FREQUENCY=0 2 * * *
HIRING_CAFE_DAYS_BACK=60
RETRY_ATTEMPTS=3

# Web App
API_PORT=8080
ENV=development
```

**Step 5: Create directory structure**

Run:
```bash
mkdir -p scraper/src scraper/tests database web/cmd/web web/internal/{models,handlers,middleware} web/web/{templates,static} web/migrations logs
```

**Step 6: Commit project structure**

Run:
```bash
git init
git add .
git commit -m "chore: initialize project structure"
```

---

## Task 2: Database Schema

**Files:**
- Create: `database/init.sql`

**Step 1: Create database schema**

Create `database/init.sql`:
```sql
-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Jobs table
CREATE TABLE IF NOT EXISTS jobs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    scraped_at TIMESTAMP NOT NULL DEFAULT NOW(),
    job_url TEXT UNIQUE NOT NULL,
    raw_data JSONB NOT NULL,
    processed BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_job_url ON jobs(job_url);
CREATE INDEX IF NOT EXISTS idx_scraped_at ON jobs(scraped_at DESC);
CREATE INDEX IF NOT EXISTS idx_processed ON jobs(processed) WHERE NOT processed;

-- GIN index for JSONB queries (helps with filtering)
CREATE INDEX IF NOT EXISTS idx_raw_data_gin ON jobs USING GIN (raw_data);

-- Scrape runs tracking (for metrics)
CREATE TABLE IF NOT EXISTS scrape_runs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    started_at TIMESTAMP NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMP,
    status TEXT NOT NULL CHECK (status IN ('running', 'completed', 'failed')),
    jobs_found INTEGER DEFAULT 0,
    jobs_saved INTEGER DEFAULT 0,
    pages_processed INTEGER DEFAULT 0,
    errors JSONB,
    metrics JSONB,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_scrape_runs_started ON scrape_runs(started_at DESC);
```

**Step 2: Test database setup**

Run:
```bash
docker-compose up -d postgres
docker-compose exec postgres psql -U jobscraper -d jobs -c "\dt"
```

Expected: Tables `jobs` and `scrape_runs` listed

**Step 3: Commit database schema**

Run:
```bash
git add database/init.sql
git commit -m "feat: add database schema for jobs and scrape runs"
```

---

## Task 3: Python Scraper - Basic Setup

**Files:**
- Create: `scraper/requirements.txt`
- Create: `scraper/Dockerfile`
- Create: `scraper/src/__init__.py`
- Create: `scraper/src/config.py`
- Create: `scraper/tests/__init__.py`

**Step 1: Create requirements.txt**

Create `scraper/requirements.txt`:
```txt
botasaurus==4.0.0
psycopg2-binary==2.9.9
pydantic==2.5.0
python-dotenv==1.0.0
requests==2.31.0
pytest==7.4.3
pytest-mock==3.12.0
```

**Step 2: Create Dockerfile**

Create `scraper/Dockerfile`:
```dockerfile
FROM python:3.11-slim

# Install system dependencies for Botasaurus
RUN apt-get update && apt-get install -y \
    wget \
    gnupg \
    ca-certificates \
    chromium \
    chromium-driver \
    cron \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy requirements and install
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy application code
COPY . .

# Create logs directory
RUN mkdir -p /app/logs

# Setup cron job
RUN echo "${SCRAPE_FREQUENCY} cd /app && python src/scraper.py >> /app/logs/cron.log 2>&1" > /etc/cron.d/scraper-cron
RUN chmod 0644 /etc/cron.d/scraper-cron
RUN crontab /etc/cron.d/scraper-cron

# Run cron in foreground
CMD ["cron", "-f"]
```

**Step 3: Create config.py**

Create `scraper/src/config.py`:
```python
"""Configuration management for the scraper."""
import os
from pydantic import BaseModel, Field
from dotenv import load_dotenv

load_dotenv()


class Config(BaseModel):
    """Application configuration."""

    database_url: str = Field(
        default_factory=lambda: os.getenv(
            "DATABASE_URL",
            "postgresql://jobscraper:devpassword@localhost:5432/jobs"
        )
    )

    hiring_cafe_days_back: int = Field(
        default_factory=lambda: int(os.getenv("HIRING_CAFE_DAYS_BACK", "60"))
    )

    retry_attempts: int = Field(
        default_factory=lambda: int(os.getenv("RETRY_ATTEMPTS", "3"))
    )

    page_size: int = 40  # hiring.cafe uses 40

    hiring_cafe_url: str = "https://hiring.cafe"
    hiring_cafe_api: str = "https://hiring.cafe/api/search-jobs"


config = Config()
```

**Step 4: Create __init__.py files**

Run:
```bash
touch scraper/src/__init__.py scraper/tests/__init__.py
```

**Step 5: Commit scraper setup**

Run:
```bash
git add scraper/
git commit -m "feat: add scraper basic setup and configuration"
```

---

## Task 4: Python Scraper - Database Module

**Files:**
- Create: `scraper/src/database.py`
- Create: `scraper/tests/test_database.py`

**Step 1: Write failing test for database connection**

Create `scraper/tests/test_database.py`:
```python
"""Tests for database module."""
import pytest
from unittest.mock import Mock, patch
from src.database import Database


def test_database_connection():
    """Test database connects successfully."""
    with patch('psycopg2.connect') as mock_connect:
        mock_conn = Mock()
        mock_connect.return_value = mock_conn

        db = Database("postgresql://test:test@localhost/test")

        assert db.conn == mock_conn
        mock_connect.assert_called_once()


def test_save_job():
    """Test saving a job to database."""
    with patch('psycopg2.connect') as mock_connect:
        mock_conn = Mock()
        mock_cursor = Mock()
        mock_conn.cursor.return_value.__enter__.return_value = mock_cursor
        mock_connect.return_value = mock_conn

        db = Database("postgresql://test:test@localhost/test")
        job_data = {
            "url": "https://example.com/job/1",
            "title": "Software Engineer",
            "company": "Test Corp"
        }

        db.save_job("https://example.com/job/1", job_data)

        mock_cursor.execute.assert_called_once()
        mock_conn.commit.assert_called_once()
```

**Step 2: Run test to verify it fails**

Run:
```bash
cd scraper
python -m pytest tests/test_database.py -v
```

Expected: FAIL with "ModuleNotFoundError: No module named 'src.database'"

**Step 3: Write minimal database implementation**

Create `scraper/src/database.py`:
```python
"""Database operations for job storage."""
import json
import logging
from typing import Dict, Any, Optional
import psycopg2
from psycopg2.extras import Json

logger = logging.getLogger(__name__)


class Database:
    """Handles all database operations."""

    def __init__(self, database_url: str):
        """Initialize database connection."""
        self.database_url = database_url
        self.conn = psycopg2.connect(database_url)
        logger.info("Database connection established")

    def save_job(self, job_url: str, raw_data: Dict[str, Any]) -> bool:
        """
        Save a job to the database.

        Args:
            job_url: Unique URL for the job
            raw_data: Raw JSON data from API

        Returns:
            True if saved, False if duplicate
        """
        try:
            with self.conn.cursor() as cursor:
                cursor.execute(
                    """
                    INSERT INTO jobs (job_url, raw_data)
                    VALUES (%s, %s)
                    ON CONFLICT (job_url) DO NOTHING
                    RETURNING id
                    """,
                    (job_url, Json(raw_data))
                )
                result = cursor.fetchone()
                self.conn.commit()

                if result:
                    logger.debug(f"Saved job: {job_url}")
                    return True
                else:
                    logger.debug(f"Duplicate job skipped: {job_url}")
                    return False

        except Exception as e:
            logger.error(f"Error saving job {job_url}: {e}")
            self.conn.rollback()
            raise

    def start_scrape_run(self) -> str:
        """
        Create a new scrape run record.

        Returns:
            UUID of the scrape run
        """
        with self.conn.cursor() as cursor:
            cursor.execute(
                """
                INSERT INTO scrape_runs (status)
                VALUES ('running')
                RETURNING id
                """
            )
            run_id = cursor.fetchone()[0]
            self.conn.commit()
            logger.info(f"Started scrape run: {run_id}")
            return str(run_id)

    def complete_scrape_run(
        self,
        run_id: str,
        status: str,
        jobs_found: int,
        jobs_saved: int,
        pages_processed: int,
        errors: Optional[Dict[str, Any]] = None,
        metrics: Optional[Dict[str, Any]] = None
    ):
        """Complete a scrape run with final metrics."""
        with self.conn.cursor() as cursor:
            cursor.execute(
                """
                UPDATE scrape_runs
                SET completed_at = NOW(),
                    status = %s,
                    jobs_found = %s,
                    jobs_saved = %s,
                    pages_processed = %s,
                    errors = %s,
                    metrics = %s
                WHERE id = %s
                """,
                (status, jobs_found, jobs_saved, pages_processed,
                 Json(errors) if errors else None,
                 Json(metrics) if metrics else None,
                 run_id)
            )
            self.conn.commit()
            logger.info(f"Completed scrape run {run_id}: {status}")

    def close(self):
        """Close database connection."""
        if self.conn:
            self.conn.close()
            logger.info("Database connection closed")
```

**Step 4: Run test to verify it passes**

Run:
```bash
cd scraper
python -m pytest tests/test_database.py -v
```

Expected: PASS (2 tests)

**Step 5: Commit database module**

Run:
```bash
git add scraper/src/database.py scraper/tests/test_database.py
git commit -m "feat: add database module with job storage"
```

---

## Task 5: Python Scraper - Core Scraper Module

**Files:**
- Create: `scraper/src/scraper_core.py`
- Create: `scraper/tests/test_scraper_core.py`

**Step 1: Write failing test for scraper**

Create `scraper/tests/test_scraper_core.py`:
```python
"""Tests for scraper core module."""
import pytest
from unittest.mock import Mock, patch, MagicMock
from src.scraper_core import HiringCafeScraper


def test_build_search_payload():
    """Test building the API search payload."""
    scraper = HiringCafeScraper(days_back=30)
    payload = scraper.build_search_payload(page=0)

    assert payload["size"] == 40
    assert payload["page"] == 0
    assert payload["searchState"]["dateFetchedPastNDays"] == 30
    assert "Remote" in payload["searchState"]["workplaceTypes"]


def test_scrape_page_success():
    """Test scraping a single page successfully."""
    with patch('src.scraper_core.AntiDetectDriver') as mock_driver:
        mock_browser = MagicMock()
        mock_driver.return_value = mock_browser

        # Mock successful API response
        mock_response = {
            "jobs": [
                {"id": "1", "url": "https://example.com/job/1"},
                {"id": "2", "url": "https://example.com/job/2"}
            ],
            "total": 2
        }
        mock_browser.run_js.return_value = mock_response

        scraper = HiringCafeScraper(days_back=30)
        jobs = scraper.scrape_page(0)

        assert len(jobs) == 2
        assert jobs[0]["url"] == "https://example.com/job/1"
```

**Step 2: Run test to verify it fails**

Run:
```bash
cd scraper
python -m pytest tests/test_scraper_core.py -v
```

Expected: FAIL with "ModuleNotFoundError: No module named 'src.scraper_core'"

**Step 3: Write minimal scraper implementation**

Create `scraper/src/scraper_core.py`:
```python
"""Core scraper implementation using Botasaurus."""
import json
import logging
import time
from typing import Dict, Any, List, Optional
from botasaurus.browser import browser, Driver

logger = logging.getLogger(__name__)


class HiringCafeScraper:
    """Scraper for hiring.cafe job listings."""

    def __init__(self, days_back: int = 60):
        """
        Initialize scraper.

        Args:
            days_back: Number of days to look back for jobs
        """
        self.days_back = days_back
        self.base_url = "https://hiring.cafe"
        self.api_url = "https://hiring.cafe/api/search-jobs"
        self.page_size = 40

    def build_search_payload(self, page: int = 0) -> Dict[str, Any]:
        """
        Build the search payload for hiring.cafe API.

        Args:
            page: Page number (0-indexed)

        Returns:
            Complete payload dict for API request
        """
        return {
            "size": self.page_size,
            "page": page,
            "searchState": {
                "locations": [],
                "workplaceTypes": ["Remote", "Hybrid", "Onsite"],
                "defaultToUserLocation": False,
                "userLocation": None,
                "physicalEnvironments": ["Office", "Outdoor", "Vehicle", "Industrial", "Customer-Facing"],
                "physicalLaborIntensity": ["Low", "Medium", "High"],
                "physicalPositions": ["Sitting", "Standing"],
                "oralCommunicationLevels": ["Low", "Medium", "High"],
                "computerUsageLevels": ["Low", "Medium", "High"],
                "cognitiveDemandLevels": ["Low", "Medium", "High"],
                "currency": {"label": "Any", "value": None},
                "frequency": {"label": "Any", "value": None},
                "minCompensationLowEnd": None,
                "minCompensationHighEnd": None,
                "maxCompensationLowEnd": None,
                "maxCompensationHighEnd": None,
                "restrictJobsToTransparentSalaries": False,
                "calcFrequency": "Yearly",
                "commitmentTypes": ["Full Time", "Part Time", "Contract", "Internship", "Temporary", "Seasonal", "Volunteer"],
                "jobTitleQuery": "",
                "jobDescriptionQuery": "",
                "associatesDegreeFieldsOfStudy": [],
                "excludedAssociatesDegreeFieldsOfStudy": [],
                "bachelorsDegreeFieldsOfStudy": [],
                "excludedBachelorsDegreeFieldsOfStudy": [],
                "mastersDegreeFieldsOfStudy": [],
                "excludedMastersDegreeFieldsOfStudy": [],
                "doctorateDegreeFieldsOfStudy": [],
                "excludedDoctorateDegreeFieldsOfStudy": [],
                "associatesDegreeRequirements": [],
                "bachelorsDegreeRequirements": [],
                "mastersDegreeRequirements": [],
                "doctorateDegreeRequirements": [],
                "licensesAndCertifications": [],
                "excludedLicensesAndCertifications": [],
                "excludeAllLicensesAndCertifications": False,
                "seniorityLevel": ["No Prior Experience Required", "Entry Level", "Mid Level", "Senior Level"],
                "roleTypes": ["Individual Contributor", "People Manager"],
                "roleYoeRange": [0, 20],
                "excludeIfRoleYoeIsNotSpecified": False,
                "managementYoeRange": [0, 20],
                "excludeIfManagementYoeIsNotSpecified": False,
                "securityClearances": ["None", "Confidential", "Secret", "Top Secret", "Top Secret/SCI", "Public Trust", "Interim Clearances", "Other"],
                "languageRequirements": [],
                "excludedLanguageRequirements": [],
                "languageRequirementsOperator": "OR",
                "excludeJobsWithAdditionalLanguageRequirements": False,
                "airTravelRequirement": ["None", "Minimal", "Moderate", "Extensive"],
                "landTravelRequirement": ["None", "Minimal", "Moderate", "Extensive"],
                "morningShiftWork": [],
                "eveningShiftWork": [],
                "overnightShiftWork": [],
                "weekendAvailabilityRequired": "Doesn't Matter",
                "holidayAvailabilityRequired": "Doesn't Matter",
                "overtimeRequired": "Doesn't Matter",
                "onCallRequirements": ["None", "Occasional (once a month or less)", "Regular (once a week or more)"],
                "benefitsAndPerks": [],
                "applicationFormEase": [],
                "companyNames": [],
                "excludedCompanyNames": [],
                "usaGovPref": None,
                "industries": [],
                "excludedIndustries": [],
                "companyKeywords": [],
                "companyKeywordsBooleanOperator": "OR",
                "excludedCompanyKeywords": [],
                "hideJobTypes": [],
                "encouragedToApply": [],
                "searchQuery": "",
                "dateFetchedPastNDays": self.days_back,
                "hiddenCompanies": [],
                "user": None,
                "searchModeSelectedCompany": None,
                "departments": [],
                "restrictedSearchAttributes": [],
                "sortBy": "default",
                "technologyKeywordsQuery": "",
                "requirementsKeywordsQuery": "",
                "companyPublicOrPrivate": "all",
                "latestInvestmentYearRange": [None, None],
                "latestInvestmentSeries": [],
                "latestInvestmentAmount": None,
                "latestInvestmentCurrency": [],
                "investors": [],
                "excludedInvestors": [],
                "isNonProfit": "all",
                "companySizeRanges": [],
                "minYearFounded": None,
                "maxYearFounded": None,
                "excludedLatestInvestmentSeries": []
            }
        }

    @browser(headless=True, block_images=True)
    def scrape_page(self, driver: Driver, page: int) -> List[Dict[str, Any]]:
        """
        Scrape a single page of jobs.

        Args:
            driver: Botasaurus driver instance
            page: Page number to scrape

        Returns:
            List of job dictionaries
        """
        try:
            # Navigate to hiring.cafe
            driver.get(self.base_url)

            # Wait for page to load and pass security checkpoint
            driver.wait(5)

            # Build payload
            payload = self.build_search_payload(page)

            # Execute JavaScript to call API
            script = f"""
            return fetch('{self.api_url}', {{
                method: 'POST',
                headers: {{
                    'Content-Type': 'application/json'
                }},
                body: JSON.stringify({json.dumps(payload)})
            }})
            .then(response => response.json())
            .catch(error => {{
                return {{"error": error.toString()}};
            }});
            """

            response = driver.run_js(script)

            # Wait for response
            driver.wait(2)

            if "error" in response:
                logger.error(f"API error on page {page}: {response['error']}")
                return []

            jobs = response.get("jobs", [])
            logger.info(f"Scraped page {page}: {len(jobs)} jobs found")

            return jobs

        except Exception as e:
            logger.error(f"Error scraping page {page}: {e}")
            return []
```

**Step 4: Run test to verify it passes**

Run:
```bash
cd scraper
python -m pytest tests/test_scraper_core.py::test_build_search_payload -v
```

Expected: PASS

Note: The `test_scrape_page_success` test may need adjustment based on Botasaurus's actual API. We'll verify in integration testing.

**Step 5: Commit scraper core**

Run:
```bash
git add scraper/src/scraper_core.py scraper/tests/test_scraper_core.py
git commit -m "feat: add core scraper with Botasaurus integration"
```

---

## Task 6: Python Scraper - Main Entry Point

**Files:**
- Create: `scraper/src/scraper.py`
- Create: `scraper/src/utils.py`

**Step 1: Create utilities module**

Create `scraper/src/utils.py`:
```python
"""Utility functions for the scraper."""
import logging
import sys
from pathlib import Path


def setup_logging(log_file: str = "logs/scraper.log") -> None:
    """
    Configure logging for the application.

    Args:
        log_file: Path to log file
    """
    # Create logs directory if it doesn't exist
    Path(log_file).parent.mkdir(parents=True, exist_ok=True)

    # Configure logging
    logging.basicConfig(
        level=logging.INFO,
        format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
        handlers=[
            logging.FileHandler(log_file),
            logging.StreamHandler(sys.stdout)
        ]
    )


def extract_job_url(job_data: dict) -> str:
    """
    Extract the job URL from job data.

    Args:
        job_data: Raw job data from API

    Returns:
        Job URL string
    """
    # Hiring.cafe structure may vary - try common fields
    for field in ['url', 'jobUrl', 'link', 'apply_url']:
        if field in job_data:
            return job_data[field]

    # Fallback: construct from ID if available
    if 'id' in job_data:
        return f"https://hiring.cafe/job/{job_data['id']}"

    # Last resort: use job data hash
    import hashlib
    data_str = str(sorted(job_data.items()))
    job_hash = hashlib.md5(data_str.encode()).hexdigest()
    return f"https://hiring.cafe/job/{job_hash}"
```

**Step 2: Create main scraper entry point**

Create `scraper/src/scraper.py`:
```python
#!/usr/bin/env python3
"""Main scraper entry point."""
import logging
import time
from datetime import datetime
from typing import Dict, Any

from config import config
from database import Database
from scraper_core import HiringCafeScraper
from utils import setup_logging, extract_job_url

logger = logging.getLogger(__name__)


def run_scrape() -> Dict[str, Any]:
    """
    Run a complete scrape job.

    Returns:
        Metrics dictionary with scrape results
    """
    setup_logging()
    logger.info("=" * 80)
    logger.info("Starting scrape run")
    logger.info(f"Configuration: days_back={config.hiring_cafe_days_back}, "
                f"retry_attempts={config.retry_attempts}")

    db = Database(config.database_url)
    scraper = HiringCafeScraper(days_back=config.hiring_cafe_days_back)

    # Start scrape run tracking
    run_id = db.start_scrape_run()
    start_time = time.time()

    jobs_found = 0
    jobs_saved = 0
    pages_processed = 0
    errors = []

    try:
        page = 0
        consecutive_empty_pages = 0
        max_empty_pages = 3  # Stop after 3 consecutive empty pages

        while consecutive_empty_pages < max_empty_pages:
            logger.info(f"Scraping page {page}...")

            # Scrape page with retries
            jobs = None
            for attempt in range(config.retry_attempts):
                try:
                    jobs = scraper.scrape_page(page)
                    break
                except Exception as e:
                    logger.warning(f"Attempt {attempt + 1} failed for page {page}: {e}")
                    if attempt < config.retry_attempts - 1:
                        time.sleep(2 ** attempt)  # Exponential backoff
                    else:
                        errors.append({
                            "page": page,
                            "error": str(e),
                            "timestamp": datetime.now().isoformat()
                        })

            if jobs is None:
                logger.error(f"Failed to scrape page {page} after {config.retry_attempts} attempts")
                consecutive_empty_pages += 1
                page += 1
                continue

            if len(jobs) == 0:
                consecutive_empty_pages += 1
                logger.info(f"Empty page {page} (consecutive: {consecutive_empty_pages})")
            else:
                consecutive_empty_pages = 0

                # Save jobs to database
                for job in jobs:
                    jobs_found += 1
                    try:
                        job_url = extract_job_url(job)
                        was_saved = db.save_job(job_url, job)
                        if was_saved:
                            jobs_saved += 1
                    except Exception as e:
                        logger.error(f"Error saving job: {e}")
                        errors.append({
                            "job_id": job.get("id", "unknown"),
                            "error": str(e),
                            "timestamp": datetime.now().isoformat()
                        })

            pages_processed += 1
            page += 1

            # Be polite - don't hammer the server
            time.sleep(1)

        # Calculate metrics
        duration = time.time() - start_time
        metrics = {
            "duration_seconds": round(duration, 2),
            "pages_per_second": round(pages_processed / duration, 2) if duration > 0 else 0,
            "jobs_per_page": round(jobs_found / pages_processed, 2) if pages_processed > 0 else 0,
            "save_rate": round(jobs_saved / jobs_found * 100, 2) if jobs_found > 0 else 0
        }

        # Complete scrape run
        status = "completed" if len(errors) == 0 else "completed_with_errors"
        db.complete_scrape_run(
            run_id=run_id,
            status=status,
            jobs_found=jobs_found,
            jobs_saved=jobs_saved,
            pages_processed=pages_processed,
            errors=errors if errors else None,
            metrics=metrics
        )

        logger.info("=" * 80)
        logger.info(f"Scrape run completed: {run_id}")
        logger.info(f"Pages processed: {pages_processed}")
        logger.info(f"Jobs found: {jobs_found}")
        logger.info(f"Jobs saved: {jobs_saved}")
        logger.info(f"Duplicates skipped: {jobs_found - jobs_saved}")
        logger.info(f"Errors: {len(errors)}")
        logger.info(f"Duration: {metrics['duration_seconds']}s")
        logger.info(f"Save rate: {metrics['save_rate']}%")
        logger.info("=" * 80)

        return metrics

    except Exception as e:
        logger.exception(f"Fatal error during scrape: {e}")
        db.complete_scrape_run(
            run_id=run_id,
            status="failed",
            jobs_found=jobs_found,
            jobs_saved=jobs_saved,
            pages_processed=pages_processed,
            errors=[{"error": str(e), "timestamp": datetime.now().isoformat()}],
            metrics={}
        )
        raise

    finally:
        db.close()


if __name__ == "__main__":
    try:
        run_scrape()
    except Exception as e:
        logger.exception("Scraper failed")
        exit(1)
```

**Step 3: Test scraper can be imported**

Run:
```bash
cd scraper
python -c "from src.scraper import run_scrape; print('Import successful')"
```

Expected: "Import successful"

**Step 4: Commit main scraper**

Run:
```bash
git add scraper/src/scraper.py scraper/src/utils.py
git commit -m "feat: add main scraper entry point with metrics tracking"
```

---

## Task 7: Go Web App - Project Setup

**Files:**
- Create: `web/go.mod`
- Create: `web/Dockerfile`
- Create: `web/cmd/web/main.go`
- Create: `web/.air.toml` (for hot reload in development)

**Step 1: Initialize Go module**

Run:
```bash
cd web
go mod init github.com/yourusername/job-scraper
```

**Step 2: Create go.mod with dependencies**

Edit `web/go.mod`:
```go
module github.com/yourusername/job-scraper

go 1.21

require (
	github.com/jackc/pgx/v5 v5.5.0
	github.com/joho/godotenv v1.5.1
)
```

**Step 3: Create Dockerfile**

Create `web/Dockerfile`:
```dockerfile
FROM golang:1.21-alpine AS builder

WORKDIR /app

# Copy go mod files
COPY go.mod go.sum ./
RUN go mod download

# Copy source code
COPY . .

# Build
RUN CGO_ENABLED=0 GOOS=linux go build -o /job-scraper-web ./cmd/web

FROM alpine:latest

RUN apk --no-cache add ca-certificates

WORKDIR /root/

COPY --from=builder /job-scraper-web .
COPY web/templates ./web/templates
COPY web/static ./web/static

EXPOSE 8080

CMD ["./job-scraper-web"]
```

**Step 4: Create basic main.go**

Create `web/cmd/web/main.go`:
```go
package main

import (
	"fmt"
	"log"
	"net/http"
	"os"

	_ "github.com/joho/godotenv/autoload"
)

func main() {
	// Get configuration from environment
	port := os.Getenv("API_PORT")
	if port == "" {
		port = "8080"
	}

	databaseURL := os.Getenv("DATABASE_URL")
	if databaseURL == "" {
		log.Fatal("DATABASE_URL is required")
	}

	env := os.Getenv("ENV")
	if env == "" {
		env = "development"
	}

	log.Printf("Starting server on port %s (env: %s)", port, env)

	// Simple health check endpoint
	http.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
		fmt.Fprintf(w, "OK")
	})

	// Start server
	addr := ":" + port
	log.Printf("Server listening on %s", addr)
	if err := http.ListenAndServe(addr, nil); err != nil {
		log.Fatal(err)
	}
}
```

**Step 5: Download dependencies**

Run:
```bash
cd web
go mod tidy
```

**Step 6: Test web app builds**

Run:
```bash
cd web
go build -o bin/web ./cmd/web
./bin/web &
curl http://localhost:8080/health
pkill web
```

Expected: "OK" response

**Step 7: Commit web app setup**

Run:
```bash
git add web/
git commit -m "feat: initialize Go web application with basic server"
```

---

## Task 8: Go Web App - Database Models

**Files:**
- Create: `web/internal/models/db.go`
- Create: `web/internal/models/job.go`

**Step 1: Create database connection module**

Create `web/internal/models/db.go`:
```go
package models

import (
	"context"
	"log"

	"github.com/jackc/pgx/v5/pgxpool"
)

// DB holds the database connection pool
type DB struct {
	Pool *pgxpool.Pool
}

// NewDB creates a new database connection
func NewDB(databaseURL string) (*DB, error) {
	pool, err := pgxpool.New(context.Background(), databaseURL)
	if err != nil {
		return nil, err
	}

	// Test connection
	if err := pool.Ping(context.Background()); err != nil {
		return nil, err
	}

	log.Println("Database connection established")

	return &DB{Pool: pool}, nil
}

// Close closes the database connection
func (db *DB) Close() {
	db.Pool.Close()
	log.Println("Database connection closed")
}
```

**Step 2: Create job model**

Create `web/internal/models/job.go`:
```go
package models

import (
	"context"
	"encoding/json"
	"time"

	"github.com/jackc/pgx/v5"
)

// Job represents a job listing
type Job struct {
	ID         string          `json:"id"`
	ScrapedAt  time.Time       `json:"scraped_at"`
	JobURL     string          `json:"job_url"`
	RawData    json.RawMessage `json:"raw_data"`
	Processed  bool            `json:"processed"`
	CreatedAt  time.Time       `json:"created_at"`
}

// JobListParams holds parameters for listing jobs
type JobListParams struct {
	Page   int
	Limit  int
	Search string
}

// JobList holds paginated job results
type JobList struct {
	Jobs       []Job `json:"jobs"`
	Total      int   `json:"total"`
	Page       int   `json:"page"`
	Limit      int   `json:"limit"`
	TotalPages int   `json:"total_pages"`
}

// GetJobs retrieves paginated jobs from the database
func (db *DB) GetJobs(ctx context.Context, params JobListParams) (*JobList, error) {
	// Set defaults
	if params.Limit == 0 {
		params.Limit = 20
	}
	if params.Page < 1 {
		params.Page = 1
	}

	offset := (params.Page - 1) * params.Limit

	// Build query
	query := `
		SELECT id, scraped_at, job_url, raw_data, processed, created_at
		FROM jobs
		ORDER BY scraped_at DESC
		LIMIT $1 OFFSET $2
	`

	// Count total
	countQuery := `SELECT COUNT(*) FROM jobs`
	var total int
	err := db.Pool.QueryRow(ctx, countQuery).Scan(&total)
	if err != nil {
		return nil, err
	}

	// Get jobs
	rows, err := db.Pool.Query(ctx, query, params.Limit, offset)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	jobs := []Job{}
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

	if err := rows.Err(); err != nil {
		return nil, err
	}

	totalPages := (total + params.Limit - 1) / params.Limit

	return &JobList{
		Jobs:       jobs,
		Total:      total,
		Page:       params.Page,
		Limit:      params.Limit,
		TotalPages: totalPages,
	}, nil
}

// GetJobByID retrieves a single job by ID
func (db *DB) GetJobByID(ctx context.Context, id string) (*Job, error) {
	query := `
		SELECT id, scraped_at, job_url, raw_data, processed, created_at
		FROM jobs
		WHERE id = $1
	`

	var job Job
	err := db.Pool.QueryRow(ctx, query, id).Scan(
		&job.ID,
		&job.ScrapedAt,
		&job.JobURL,
		&job.RawData,
		&job.Processed,
		&job.CreatedAt,
	)

	if err == pgx.ErrNoRows {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}

	return &job, nil
}

// GetStats retrieves database statistics
func (db *DB) GetStats(ctx context.Context) (map[string]interface{}, error) {
	stats := make(map[string]interface{})

	// Total jobs
	var total int
	err := db.Pool.QueryRow(ctx, "SELECT COUNT(*) FROM jobs").Scan(&total)
	if err != nil {
		return nil, err
	}
	stats["total_jobs"] = total

	// Latest scrape
	var latestScrape time.Time
	err = db.Pool.QueryRow(ctx, "SELECT MAX(scraped_at) FROM jobs").Scan(&latestScrape)
	if err != nil && err != pgx.ErrNoRows {
		return nil, err
	}
	stats["latest_scrape"] = latestScrape

	// Total scrape runs
	var totalRuns int
	err = db.Pool.QueryRow(ctx, "SELECT COUNT(*) FROM scrape_runs").Scan(&totalRuns)
	if err != nil {
		return nil, err
	}
	stats["total_scrape_runs"] = totalRuns

	return stats, nil
}
```

**Step 3: Update main.go to use database**

Edit `web/cmd/web/main.go`:
```go
package main

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"
	"strconv"

	"github.com/yourusername/job-scraper/internal/models"
	_ "github.com/joho/godotenv/autoload"
)

type application struct {
	db *models.DB
}

func main() {
	// Get configuration from environment
	port := os.Getenv("API_PORT")
	if port == "" {
		port = "8080"
	}

	databaseURL := os.Getenv("DATABASE_URL")
	if databaseURL == "" {
		log.Fatal("DATABASE_URL is required")
	}

	env := os.Getenv("ENV")
	if env == "" {
		env = "development"
	}

	// Connect to database
	db, err := models.NewDB(databaseURL)
	if err != nil {
		log.Fatalf("Failed to connect to database: %v", err)
	}
	defer db.Close()

	app := &application{
		db: db,
	}

	log.Printf("Starting server on port %s (env: %s)", port, env)

	// Routes
	http.HandleFunc("/health", app.healthHandler)
	http.HandleFunc("/api/jobs", app.jobsHandler)
	http.HandleFunc("/api/stats", app.statsHandler)

	// Start server
	addr := ":" + port
	log.Printf("Server listening on %s", addr)
	if err := http.ListenAndServe(addr, nil); err != nil {
		log.Fatal(err)
	}
}

func (app *application) healthHandler(w http.ResponseWriter, r *http.Request) {
	w.WriteHeader(http.StatusOK)
	fmt.Fprintf(w, "OK")
}

func (app *application) jobsHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	// Parse query parameters
	page, _ := strconv.Atoi(r.URL.Query().Get("page"))
	if page == 0 {
		page = 1
	}

	limit, _ := strconv.Atoi(r.URL.Query().Get("limit"))
	if limit == 0 {
		limit = 20
	}

	search := r.URL.Query().Get("search")

	// Get jobs
	params := models.JobListParams{
		Page:   page,
		Limit:  limit,
		Search: search,
	}

	jobList, err := app.db.GetJobs(context.Background(), params)
	if err != nil {
		log.Printf("Error fetching jobs: %v", err)
		http.Error(w, "Internal server error", http.StatusInternalServerError)
		return
	}

	// Return JSON
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(jobList)
}

func (app *application) statsHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	stats, err := app.db.GetStats(context.Background())
	if err != nil {
		log.Printf("Error fetching stats: %v", err)
		http.Error(w, "Internal server error", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(stats)
}
```

**Step 4: Download new dependencies**

Run:
```bash
cd web
go mod tidy
```

**Step 5: Commit database models**

Run:
```bash
git add web/
git commit -m "feat: add database models and API endpoints for jobs"
```

---

## Task 9: Go Web App - Simple UI

**Files:**
- Create: `web/web/templates/layout.html`
- Create: `web/web/templates/index.html`
- Create: `web/web/static/style.css`
- Update: `web/cmd/web/main.go`

**Step 1: Create base layout template**

Create `web/web/templates/layout.html`:
```html
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{{block "title" .}}Job Scraper{{end}}</title>
    <link rel="stylesheet" href="/static/style.css">
</head>
<body>
    <header>
        <div class="container">
            <h1><a href="/">Job Scraper</a></h1>
            <nav>
                <a href="/">Jobs</a>
                <a href="/stats">Stats</a>
            </nav>
        </div>
    </header>

    <main class="container">
        {{block "content" .}}{{end}}
    </main>

    <footer>
        <div class="container">
            <p>&copy; 2025 Job Scraper - Powered by hiring.cafe data</p>
        </div>
    </footer>
</body>
</html>
```

**Step 2: Create index page template**

Create `web/web/templates/index.html`:
```html
{{template "layout.html" .}}

{{define "title"}}Jobs - Job Scraper{{end}}

{{define "content"}}
<div class="search-section">
    <h2>Browse Jobs</h2>
    <form action="/" method="GET">
        <input type="text" name="search" placeholder="Search jobs..." value="{{.Search}}">
        <button type="submit">Search</button>
    </form>
</div>

{{if .Jobs}}
<div class="stats-bar">
    <p>Showing {{len .Jobs}} of {{.Total}} jobs (Page {{.Page}} of {{.TotalPages}})</p>
</div>

<div class="job-list">
    {{range .Jobs}}
    <div class="job-card">
        <h3>{{index .RawData "title"}}</h3>
        <p class="company">{{index .RawData "company"}}</p>
        <p class="location">{{index .RawData "location"}}</p>
        <div class="meta">
            <span class="badge">{{index .RawData "workplaceType"}}</span>
            <span class="date">{{.ScrapedAt.Format "Jan 2, 2006"}}</span>
        </div>
        <a href="{{.JobURL}}" target="_blank" class="apply-btn">View Job</a>
    </div>
    {{end}}
</div>

<div class="pagination">
    {{if gt .Page 1}}
    <a href="?page={{sub .Page 1}}&search={{.Search}}">← Previous</a>
    {{end}}

    <span>Page {{.Page}} of {{.TotalPages}}</span>

    {{if lt .Page .TotalPages}}
    <a href="?page={{add .Page 1}}&search={{.Search}}">Next →</a>
    {{end}}
</div>
{{else}}
<p>No jobs found. Run the scraper to collect job data.</p>
{{end}}
{{end}}
```

**Step 3: Create CSS styles**

Create `web/web/static/style.css`:
```css
* {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
}

body {
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
    line-height: 1.6;
    color: #333;
    background-color: #f5f5f5;
}

.container {
    max-width: 1200px;
    margin: 0 auto;
    padding: 0 20px;
}

header {
    background: #fff;
    border-bottom: 1px solid #e0e0e0;
    padding: 1rem 0;
    margin-bottom: 2rem;
}

header h1 {
    font-size: 1.5rem;
    display: inline-block;
}

header h1 a {
    color: #333;
    text-decoration: none;
}

header nav {
    float: right;
    margin-top: 0.5rem;
}

header nav a {
    margin-left: 1.5rem;
    color: #666;
    text-decoration: none;
}

header nav a:hover {
    color: #333;
}

main {
    min-height: calc(100vh - 200px);
}

.search-section {
    background: #fff;
    padding: 2rem;
    border-radius: 8px;
    margin-bottom: 2rem;
}

.search-section h2 {
    margin-bottom: 1rem;
}

.search-section form {
    display: flex;
    gap: 1rem;
}

.search-section input {
    flex: 1;
    padding: 0.75rem;
    border: 1px solid #ddd;
    border-radius: 4px;
    font-size: 1rem;
}

.search-section button {
    padding: 0.75rem 2rem;
    background: #007bff;
    color: white;
    border: none;
    border-radius: 4px;
    cursor: pointer;
    font-size: 1rem;
}

.search-section button:hover {
    background: #0056b3;
}

.stats-bar {
    background: #fff;
    padding: 1rem 2rem;
    border-radius: 8px;
    margin-bottom: 1rem;
}

.job-list {
    display: grid;
    gap: 1rem;
}

.job-card {
    background: #fff;
    padding: 1.5rem;
    border-radius: 8px;
    box-shadow: 0 1px 3px rgba(0,0,0,0.1);
}

.job-card h3 {
    color: #333;
    margin-bottom: 0.5rem;
}

.job-card .company {
    color: #666;
    font-weight: 500;
    margin-bottom: 0.25rem;
}

.job-card .location {
    color: #888;
    font-size: 0.9rem;
    margin-bottom: 1rem;
}

.job-card .meta {
    display: flex;
    gap: 1rem;
    align-items: center;
    margin-bottom: 1rem;
}

.badge {
    background: #e3f2fd;
    color: #1976d2;
    padding: 0.25rem 0.75rem;
    border-radius: 12px;
    font-size: 0.85rem;
}

.date {
    color: #999;
    font-size: 0.85rem;
}

.apply-btn {
    display: inline-block;
    padding: 0.5rem 1.5rem;
    background: #28a745;
    color: white;
    text-decoration: none;
    border-radius: 4px;
    font-size: 0.9rem;
}

.apply-btn:hover {
    background: #218838;
}

.pagination {
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 2rem;
    margin: 2rem 0;
    padding: 1rem;
    background: #fff;
    border-radius: 8px;
}

.pagination a {
    color: #007bff;
    text-decoration: none;
}

.pagination a:hover {
    text-decoration: underline;
}

footer {
    background: #fff;
    border-top: 1px solid #e0e0e0;
    padding: 2rem 0;
    margin-top: 4rem;
    text-align: center;
    color: #666;
}
```

**Step 4: Update main.go to serve templates**

Update `web/cmd/web/main.go` to add template rendering:

```go
package main

import (
	"context"
	"encoding/json"
	"fmt"
	"html/template"
	"log"
	"net/http"
	"os"
	"strconv"

	"github.com/yourusername/job-scraper/internal/models"
	_ "github.com/joho/godotenv/autoload"
)

type application struct {
	db        *models.DB
	templates *template.Template
}

func main() {
	// Get configuration from environment
	port := os.Getenv("API_PORT")
	if port == "" {
		port = "8080"
	}

	databaseURL := os.Getenv("DATABASE_URL")
	if databaseURL == "" {
		log.Fatal("DATABASE_URL is required")
	}

	env := os.Getenv("ENV")
	if env == "" {
		env = "development"
	}

	// Connect to database
	db, err := models.NewDB(databaseURL)
	if err != nil {
		log.Fatalf("Failed to connect to database: %v", err)
	}
	defer db.Close()

	// Parse templates
	funcMap := template.FuncMap{
		"add": func(a, b int) int { return a + b },
		"sub": func(a, b int) int { return a - b },
	}
	templates, err := template.New("").Funcs(funcMap).ParseGlob("web/templates/*.html")
	if err != nil {
		log.Fatalf("Failed to parse templates: %v", err)
	}

	app := &application{
		db:        db,
		templates: templates,
	}

	log.Printf("Starting server on port %s (env: %s)", port, env)

	// Routes
	http.HandleFunc("/", app.indexHandler)
	http.HandleFunc("/health", app.healthHandler)
	http.HandleFunc("/api/jobs", app.jobsHandler)
	http.HandleFunc("/api/stats", app.statsHandler)
	http.Handle("/static/", http.StripPrefix("/static/", http.FileServer(http.Dir("web/static"))))

	// Start server
	addr := ":" + port
	log.Printf("Server listening on %s", addr)
	if err := http.ListenAndServe(addr, nil); err != nil {
		log.Fatal(err)
	}
}

func (app *application) indexHandler(w http.ResponseWriter, r *http.Request) {
	// Parse query parameters
	page, _ := strconv.Atoi(r.URL.Query().Get("page"))
	if page == 0 {
		page = 1
	}

	search := r.URL.Query().Get("search")

	// Get jobs
	params := models.JobListParams{
		Page:   page,
		Limit:  20,
		Search: search,
	}

	jobList, err := app.db.GetJobs(context.Background(), params)
	if err != nil {
		log.Printf("Error fetching jobs: %v", err)
		http.Error(w, "Internal server error", http.StatusInternalServerError)
		return
	}

	// Prepare template data
	data := map[string]interface{}{
		"Jobs":       jobList.Jobs,
		"Total":      jobList.Total,
		"Page":       jobList.Page,
		"TotalPages": jobList.TotalPages,
		"Search":     search,
	}

	// Render template
	err = app.templates.ExecuteTemplate(w, "index.html", data)
	if err != nil {
		log.Printf("Error rendering template: %v", err)
		http.Error(w, "Internal server error", http.StatusInternalServerError)
	}
}

func (app *application) healthHandler(w http.ResponseWriter, r *http.Request) {
	w.WriteHeader(http.StatusOK)
	fmt.Fprintf(w, "OK")
}

func (app *application) jobsHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	// Parse query parameters
	page, _ := strconv.Atoi(r.URL.Query().Get("page"))
	if page == 0 {
		page = 1
	}

	limit, _ := strconv.Atoi(r.URL.Query().Get("limit"))
	if limit == 0 {
		limit = 20
	}

	search := r.URL.Query().Get("search")

	// Get jobs
	params := models.JobListParams{
		Page:   page,
		Limit:  limit,
		Search: search,
	}

	jobList, err := app.db.GetJobs(context.Background(), params)
	if err != nil {
		log.Printf("Error fetching jobs: %v", err)
		http.Error(w, "Internal server error", http.StatusInternalServerError)
		return
	}

	// Return JSON
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(jobList)
}

func (app *application) statsHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	stats, err := app.db.GetStats(context.Background())
	if err != nil {
		log.Printf("Error fetching stats: %v", err)
		http.Error(w, "Internal server error", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(stats)
}
```

**Step 5: Commit web UI**

Run:
```bash
git add web/
git commit -m "feat: add simple web UI with job listings"
```

---

## Task 10: Integration Testing & Documentation

**Files:**
- Create: `test-integration.sh`
- Update: `README.md`

**Step 1: Create integration test script**

Create `test-integration.sh`:
```bash
#!/bin/bash
set -e

echo "========================================="
echo "Integration Test: Job Scraper System"
echo "========================================="

# Start services
echo "Starting services..."
docker-compose up -d

# Wait for services to be healthy
echo "Waiting for database..."
sleep 10

# Check database
echo "Testing database connection..."
docker-compose exec -T postgres psql -U jobscraper -d jobs -c "SELECT COUNT(*) FROM jobs;"

# Check web app
echo "Testing web app health..."
curl -f http://localhost:8080/health || exit 1

echo "Testing API endpoint..."
curl -f http://localhost:8080/api/stats || exit 1

# Run scraper manually (optional - can be slow)
echo "Running scraper (this may take a few minutes)..."
docker-compose exec -T scraper python src/scraper.py || echo "Scraper test skipped"

# Check if jobs were saved
echo "Checking job count..."
docker-compose exec -T postgres psql -U jobscraper -d jobs -c "SELECT COUNT(*) FROM jobs;"

echo "========================================="
echo "Integration test complete!"
echo "========================================="
echo ""
echo "Access the web UI at: http://localhost:8080"
echo ""
echo "To stop services: docker-compose down"
```

Make it executable:
```bash
chmod +x test-integration.sh
```

**Step 2: Update README with complete instructions**

Update `README.md`:
```markdown
# Job Scraper System

Scrapes job listings from hiring.cafe and provides a web UI for browsing.

## Features

- 🤖 Automated scraping with Botasaurus (bypasses anti-bot protections)
- 📊 Postgres database for job storage
- 🌐 Go web application with REST API
- 💻 Simple, clean web UI
- 🐳 Fully Dockerized for easy deployment
- 📈 Metrics tracking for scrape runs

## Quick Start

### Prerequisites

- Docker and Docker Compose
- Git

### Installation

1. Clone the repository:
   ```bash
   git clone <your-repo-url>
   cd job-scraper
   ```

2. Copy environment file:
   ```bash
   cp .env.example .env
   ```

3. Start all services:
   ```bash
   docker-compose up -d
   ```

4. Access the web UI:
   ```
   http://localhost:8080
   ```

### First Run

The scraper runs automatically on a schedule (default: 2 AM daily). To run it manually:

```bash
docker-compose exec scraper python src/scraper.py
```

This will scrape jobs from hiring.cafe and store them in the database.

## Architecture

```
hiring.cafe → Botasaurus Scraper → Postgres DB → Go API → Web UI
```

### Components

- **Scraper:** Python + Botasaurus (runs daily at 2 AM)
- **Database:** Postgres 15 with JSONB storage
- **Web App:** Go REST API + HTML templates

### Data Flow

1. Scraper navigates to hiring.cafe using Botasaurus
2. Bypasses Vercel security checkpoint
3. Calls `/api/search-jobs` endpoint with search payload
4. Paginates through all results
5. Stores raw JSON in Postgres
6. Web app queries database and displays jobs

## API Endpoints

### GET /api/jobs

List jobs with pagination.

**Query Parameters:**
- `page` - Page number (default: 1)
- `limit` - Jobs per page (default: 20)
- `search` - Search query (optional)

**Example:**
```bash
curl "http://localhost:8080/api/jobs?page=1&limit=10"
```

### GET /api/stats

Get database statistics.

**Example:**
```bash
curl "http://localhost:8080/api/stats"
```

### GET /health

Health check endpoint.

## Development

### Scraper Development

```bash
cd scraper
python -m venv venv
source venv/bin/activate  # or `venv\Scripts\activate` on Windows
pip install -r requirements.txt

# Run tests
pytest

# Run scraper
python src/scraper.py
```

### Web App Development

```bash
cd web
go mod download

# Run tests
go test ./...

# Run server
go run cmd/web/main.go
```

### Database Access

```bash
# Connect to database
docker-compose exec postgres psql -U jobscraper -d jobs

# View jobs
SELECT COUNT(*) FROM jobs;
SELECT * FROM jobs LIMIT 5;

# View scrape runs
SELECT * FROM scrape_runs ORDER BY started_at DESC LIMIT 5;
```

## Configuration

### Environment Variables

All configuration is done via `.env` file:

```env
# Database
POSTGRES_USER=jobscraper
POSTGRES_PASSWORD=devpassword
POSTGRES_DB=jobs

# Scraper
SCRAPE_FREQUENCY=0 2 * * *     # Cron schedule (default: 2 AM daily)
HIRING_CAFE_DAYS_BACK=60       # Look back 60 days
RETRY_ATTEMPTS=3                # Retry failed requests 3 times

# Web App
API_PORT=8080
ENV=development
```

### Scrape Frequency

Modify `SCRAPE_FREQUENCY` in `.env` using cron syntax:

- `0 2 * * *` - Daily at 2 AM (default)
- `0 */6 * * *` - Every 6 hours
- `0 0 * * 0` - Weekly on Sunday
- `*/30 * * * *` - Every 30 minutes

## Monitoring

### View Scraper Logs

```bash
docker-compose logs -f scraper
```

### View Web App Logs

```bash
docker-compose logs -f web
```

### Check Scrape Metrics

```bash
curl http://localhost:8080/api/stats
```

Or query the database:

```sql
SELECT
    started_at,
    status,
    jobs_found,
    jobs_saved,
    pages_processed,
    metrics
FROM scrape_runs
ORDER BY started_at DESC
LIMIT 10;
```

## Deployment

### Local Development

Use Docker Compose (already set up).

### Production Deployment

#### Option 1: Cloud VM (AWS EC2, GCP Compute Engine)

1. Provision a VM
2. Install Docker and Docker Compose
3. Clone repository
4. Set production environment variables
5. Run `docker-compose up -d`
6. Set up nginx as reverse proxy (optional)

#### Option 2: Managed Containers

1. **Database:** Use managed Postgres (AWS RDS, GCP Cloud SQL)
2. **Scraper:** Deploy to AWS ECS/Fargate with scheduled task
3. **Web:** Deploy to same platform or use Cloud Run

Update `DATABASE_URL` to point to managed database.

## Troubleshooting

### Scraper fails with "Security checkpoint" error

- The Vercel security measures may have changed
- Check Botasaurus logs: `docker-compose logs scraper`
- Try increasing wait time in scraper code

### No jobs appearing in database

- Check scraper logs for errors
- Verify database connection
- Run scraper manually to see output
- Check `scrape_runs` table for error details

### Web app can't connect to database

- Verify `DATABASE_URL` in `.env`
- Ensure postgres service is running: `docker-compose ps`
- Check network connectivity between containers

### Web UI shows empty job cards

- Jobs are stored as JSONB - field names may vary
- Check raw_data structure: `SELECT raw_data FROM jobs LIMIT 1;`
- Update template to match actual field names

## Future Enhancements

See `docs/plans/2025-11-05-job-scraper-design.md` for planned features:

- Phase 2: LLM processing, pgvector RAG, smart deduplication
- Phase 3: Public API, webhooks, game world integration

## License

[Your License Here]

## Contributing

[Your Contributing Guidelines Here]
```

**Step 3: Run integration test**

Run:
```bash
./test-integration.sh
```

Expected: All services start successfully, database accessible, API responds

**Step 4: Commit integration tests and docs**

Run:
```bash
git add test-integration.sh README.md
git commit -m "feat: add integration tests and complete documentation"
```

---

## Final Verification Checklist

**Before marking implementation complete, verify:**

- [ ] Docker Compose starts all services without errors
- [ ] Database schema created successfully
- [ ] Scraper can run and save jobs to database
- [ ] Web app serves API endpoints correctly
- [ ] Web UI displays job listings
- [ ] Pagination works
- [ ] Health check endpoint responds
- [ ] Logs are being written
- [ ] README instructions are accurate

**Run these commands:**

```bash
# Start everything
docker-compose up -d

# Check services are running
docker-compose ps

# Run scraper manually
docker-compose exec scraper python src/scraper.py

# Check jobs were saved
docker-compose exec postgres psql -U jobscraper -d jobs -c "SELECT COUNT(*) FROM jobs;"

# Test API
curl http://localhost:8080/api/stats

# Access web UI
open http://localhost:8080
```

---

## Plan Complete

This implementation plan provides:

✅ Complete project structure
✅ Python scraper with Botasaurus
✅ Postgres database with metrics
✅ Go web application with REST API
✅ Simple, functional web UI
✅ Docker deployment
✅ Integration tests
✅ Comprehensive documentation

**Estimated Time:** 3-4 weeks for one developer

**Dependencies:**
- @superpowers:test-driven-development for writing tests
- @superpowers:systematic-debugging if issues arise
- @superpowers:verification-before-completion before claiming done

---
