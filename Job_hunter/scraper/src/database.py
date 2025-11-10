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
