#!/usr/bin/env python3
"""Main scraper entry point."""
import logging
import time
from datetime import datetime
from typing import Dict, Any

from config import config
from database import Database
from scraper_core import scrape_page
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
                f"search_query='{config.search_query}', "
                f"retry_attempts={config.retry_attempts}")

    db = Database(config.database_url)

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
                    jobs = scrape_page({
                        'page': page,
                        'days_back': config.hiring_cafe_days_back,
                        'search_query': config.search_query
                    })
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
