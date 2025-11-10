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
