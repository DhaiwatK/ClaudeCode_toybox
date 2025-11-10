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
