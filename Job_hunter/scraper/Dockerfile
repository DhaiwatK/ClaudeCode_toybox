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

# For testing: run scraper immediately
# For production: use CMD ["cron", "-f"]
CMD ["python", "src/scraper.py"]
