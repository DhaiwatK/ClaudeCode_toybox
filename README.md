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
