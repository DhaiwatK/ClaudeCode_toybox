"""Core scraper implementation using Botasaurus."""
import json
import logging
import time
from typing import Dict, Any, List, Optional
from botasaurus.browser import browser, Driver

logger = logging.getLogger(__name__)


def build_search_payload(page: int, days_back: int = 60, search_query: str = "") -> Dict[str, Any]:
    """
    Build the search payload for hiring.cafe API.

    Args:
        page: Page number (0-indexed)
        days_back: Number of days to look back for jobs
        search_query: Search query string (e.g., "mba intern")

    Returns:
        Complete payload dict for API request
    """
    return {
        "size": 40,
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
            "searchQuery": search_query,
            "dateFetchedPastNDays": days_back,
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
def scrape_page(driver: Driver, data) -> List[Dict[str, Any]]:
    """
    Scrape a single page of jobs.

    Args:
        driver: Botasaurus driver instance
        data: Dict with 'page', 'days_back', and 'search_query' keys

    Returns:
        List of job dictionaries
    """
    page = data['page']
    days_back = data.get('days_back', 60)
    search_query = data.get('search_query', '')
    base_url = "https://hiring.cafe"
    api_url = "https://hiring.cafe/api/search-jobs"

    try:
        # Navigate to hiring.cafe
        driver.get(base_url)

        # Wait for page to load and pass security checkpoint
        time.sleep(5)

        # Build payload
        payload = build_search_payload(page, days_back, search_query)

        # Execute JavaScript to call API
        script = f"""
        return fetch('{api_url}', {{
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
        time.sleep(2)

        if "error" in response:
            logger.error(f"API error on page {page}: {response['error']}")
            return []

        # API returns 'results' key, not 'jobs'
        jobs = response.get("results", [])
        logger.info(f"Scraped page {page}: {len(jobs)} jobs found")

        return jobs

    except Exception as e:
        logger.error(f"Error scraping page {page}: {e}")
        return []
