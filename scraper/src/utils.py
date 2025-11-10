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
