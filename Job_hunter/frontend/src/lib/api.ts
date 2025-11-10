const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080';

export interface Job {
  id: string;
  title: string;
  company: string;
  location: string;
  salary?: string;
  type: string;
  remote: boolean;
  posted: string;
  description: string;
  tags: string[];
}

export interface JobDetail extends Job {
  companySize?: string;
  responsibilities?: string[];
  requirements?: string[];
  benefits?: string[];
  applyUrl: string;
}

export interface JobsResponse {
  jobs: Job[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface StatsResponse {
  total_jobs: number;
  latest_run?: {
    id: string;
    started_at: string;
    completed_at?: string;
    status: string;
    jobs_found: number;
    jobs_saved: number;
    pages_processed: number;
  };
}

export const api = {
  async getJobs(params?: {
    page?: number;
    limit?: number;
    q?: string;
    remote?: string;
    seniority?: string;
    benefits?: string;
    location?: string;
    minSalary?: number;
    maxSalary?: number;
  }): Promise<JobsResponse> {
    const queryParams = new URLSearchParams();
    if (params?.page) queryParams.append('page', params.page.toString());
    if (params?.limit) queryParams.append('limit', params.limit.toString());
    if (params?.q) queryParams.append('q', params.q);
    if (params?.remote) queryParams.append('remote', params.remote);
    if (params?.seniority) queryParams.append('seniority', params.seniority);
    if (params?.benefits) queryParams.append('benefits', params.benefits);
    if (params?.location) queryParams.append('location', params.location);
    if (params?.minSalary !== undefined) queryParams.append('minSalary', params.minSalary.toString());
    if (params?.maxSalary !== undefined) queryParams.append('maxSalary', params.maxSalary.toString());

    const response = await fetch(
      `${API_BASE_URL}/api/v2/jobs?${queryParams.toString()}`
    );

    if (!response.ok) {
      throw new Error('Failed to fetch jobs');
    }

    return response.json();
  },

  async getJob(id: string): Promise<JobDetail> {
    const response = await fetch(`${API_BASE_URL}/api/v2/jobs/${id}`);

    if (!response.ok) {
      throw new Error('Failed to fetch job');
    }

    return response.json();
  },

  async getStats(): Promise<StatsResponse> {
    const response = await fetch(`${API_BASE_URL}/api/v2/stats`);

    if (!response.ok) {
      throw new Error('Failed to fetch stats');
    }

    return response.json();
  },

  async addBookmark(jobId: string): Promise<void> {
    const response = await fetch(`${API_BASE_URL}/api/v2/bookmarks/${jobId}`, {
      method: 'POST',
    });

    if (!response.ok) {
      throw new Error('Failed to add bookmark');
    }
  },

  async removeBookmark(jobId: string): Promise<void> {
    const response = await fetch(`${API_BASE_URL}/api/v2/bookmarks/${jobId}`, {
      method: 'DELETE',
    });

    if (!response.ok) {
      throw new Error('Failed to remove bookmark');
    }
  },

  async getBookmarks(params?: {
    page?: number;
    limit?: number;
  }): Promise<JobsResponse> {
    const queryParams = new URLSearchParams();
    if (params?.page) queryParams.append('page', params.page.toString());
    if (params?.limit) queryParams.append('limit', params.limit.toString());

    const response = await fetch(
      `${API_BASE_URL}/api/v2/bookmarks?${queryParams.toString()}`
    );

    if (!response.ok) {
      throw new Error('Failed to fetch bookmarks');
    }

    return response.json();
  },
};
