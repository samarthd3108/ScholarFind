import { StudentProfile, Scholarship, EligibilityResult, ApiStatus, UserSession, SearchHistoryItem, RegisteredStudentData, UserActivityRecord, SupabaseStatus, SupabaseSubmissionRecord } from '../types';

const TOKEN_KEY = 'scholarfind_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearStoredToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {})
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(endpoint, {
    ...options,
    headers
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const errorMsg = data.error || data.message || `Request failed with status ${response.status}`;
    throw new Error(errorMsg);
  }

  return data as T;
}

export const api = {
  // Health
  getHealth: async (): Promise<{ status: string; apiStatus: ApiStatus }> => {
    return request<{ status: string; apiStatus: ApiStatus }>('/api/health');
  },

  // Scholarships
  getScholarships: async (filters?: Record<string, string>): Promise<{ count: number; scholarships: Scholarship[] }> => {
    const params = new URLSearchParams(filters || {});
    return request<{ count: number; scholarships: Scholarship[] }>(`/api/scholarships?${params.toString()}`);
  },

  getScholarshipById: async (id: string): Promise<{ scholarship: Scholarship }> => {
    return request<{ scholarship: Scholarship }>(`/api/scholarships/${id}`);
  },

  // Eligibility
  checkEligibility: async (profile: StudentProfile): Promise<{
    totalEvaluated: number;
    eligibleCount: number;
    eligibleScholarships: EligibilityResult[];
    nearMissScholarships: EligibilityResult[];
    apiStatus: ApiStatus;
    supabaseSaved?: boolean;
  }> => {
    return request('/api/eligibility/check', {
      method: 'POST',
      body: JSON.stringify(profile)
    });
  },

  // Student Actions
  trackApply: async (scholarshipId: string): Promise<void> => {
    try {
      await request('/api/student/apply-track', {
        method: 'POST',
        body: JSON.stringify({ scholarshipId })
      });
    } catch {
      // Non-blocking
    }
  },

  toggleSave: async (scholarshipId: string): Promise<{ saved: boolean }> => {
    return request('/api/student/saved/toggle', {
      method: 'POST',
      body: JSON.stringify({ scholarshipId })
    });
  },

  saveScholarship: async (scholarshipId: string): Promise<{ saved: boolean }> => {
    return request('/api/student/saved/toggle', {
      method: 'POST',
      body: JSON.stringify({ scholarshipId })
    });
  },

  unsaveScholarship: async (scholarshipId: string): Promise<{ saved: boolean }> => {
    return request('/api/student/saved/toggle', {
      method: 'POST',
      body: JSON.stringify({ scholarshipId })
    });
  },

  getSaved: async (): Promise<{ saved: Scholarship[] }> => {
    return request('/api/student/saved');
  },

  getSearches: async (): Promise<{ searches: SearchHistoryItem[] }> => {
    return request('/api/student/searches');
  },

  getApplied: async (): Promise<{ applied: Scholarship[] }> => {
    return request('/api/student/applied');
  },

  // Auth - supports both object param and separate arguments
  register: async (
    arg1: { name: string; email: string; password: string; phone?: string } | string,
    arg2?: string,
    arg3?: string,
    arg4?: string
  ): Promise<{ token: string; user: UserSession }> => {
    let name = '';
    let email = '';
    let password = '';
    let phone: string | undefined = undefined;

    if (typeof arg1 === 'object') {
      name = arg1.name || '';
      email = arg1.email;
      password = arg1.password;
      phone = arg1.phone;
    } else {
      name = arg1;
      email = arg2 || '';
      password = arg3 || '';
      phone = arg4;
    }

    const data = await request<{ token: string; user: UserSession }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password, phone })
    });
    setStoredToken(data.token);
    return data;
  },

  login: async (arg1: { email: string; password: string } | string, arg2?: string): Promise<{ token: string; user: UserSession }> => {
    let email = '';
    let password = '';

    if (typeof arg1 === 'object') {
      email = arg1.email;
      password = arg1.password;
    } else {
      email = arg1;
      password = arg2 || '';
    }

    const data = await request<{ token: string; user: UserSession }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    setStoredToken(data.token);
    return data;
  },

  adminLogin: async (arg1: { email: string; password: string } | string, arg2?: string): Promise<{ token: string; user: UserSession }> => {
    let email = '';
    let password = '';

    if (typeof arg1 === 'object') {
      email = arg1.email;
      password = arg1.password;
    } else {
      email = arg1;
      password = arg2 || '';
    }

    const data = await request<{ token: string; user: UserSession }>('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    setStoredToken(data.token);
    return data;
  },

  requestPasswordReset: async (identifier: string, role?: 'student' | 'admin'): Promise<{
    success: boolean;
    message: string;
    maskedPhone: string;
    maskedEmail: string;
    code: string;
    role?: string;
  }> => {
    return request('/api/auth/forgot-password/request', {
      method: 'POST',
      body: JSON.stringify({ identifier, role })
    });
  },

  resetPasswordWithOtp: async (identifier: string, code: string, newPassword: string): Promise<{
    success: boolean;
    message: string;
    token: string;
    user: UserSession;
  }> => {
    const data = await request<{ success: boolean; message: string; token: string; user: UserSession }>('/api/auth/forgot-password/reset', {
      method: 'POST',
      body: JSON.stringify({ identifier, code, newPassword })
    });
    if (data.token) {
      setStoredToken(data.token);
    }
    return data;
  },

  getMe: async (): Promise<{ user: UserSession; savedCount: number; appliedCount: number }> => {
    return request('/api/auth/me');
  },

  getCurrentUser: async (): Promise<{ user: UserSession; savedCount: number; appliedCount: number }> => {
    return request('/api/auth/me');
  },

  logout: async (): Promise<void> => {
    clearStoredToken();
  },

  updateProfile: async (profile: StudentProfile): Promise<{ profile: StudentProfile }> => {
    return request('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(profile)
    });
  },

  // Admin
  getAdminMetrics: async (): Promise<{ metrics: any; apiStatus: ApiStatus; supabaseStatus?: SupabaseStatus }> => {
    return request('/api/admin/metrics');
  },

  getAdminSupabaseSubmissions: async (): Promise<{
    supabaseStatus: SupabaseStatus;
    source: 'supabase' | 'unavailable';
    submissions: SupabaseSubmissionRecord[];
    readNotice?: string | null;
  }> => {
    return request('/api/admin/supabase/submissions');
  },

  getRegisteredStudents: async (): Promise<{ count: number; students: RegisteredStudentData[] }> => {
    return request('/api/admin/students');
  },

  getAdminActivity: async (filters?: { studentId?: string; action?: string; limit?: number }): Promise<{ count: number; activities: UserActivityRecord[] }> => {
    const params = new URLSearchParams();
    if (filters?.studentId) params.set('studentId', filters.studentId);
    if (filters?.action) params.set('action', filters.action);
    if (filters?.limit) params.set('limit', String(filters.limit));
    const qs = params.toString();
    return request(`/api/admin/activity${qs ? `?${qs}` : ''}`);
  },

  createScholarship: async (scholarshipData: Partial<Scholarship>): Promise<{ scholarship: Scholarship }> => {
    return request('/api/admin/scholarships', {
      method: 'POST',
      body: JSON.stringify(scholarshipData)
    });
  },

  updateScholarship: async (id: string, scholarshipData: Partial<Scholarship>): Promise<{ scholarship: Scholarship }> => {
    return request(`/api/admin/scholarships/${id}`, {
      method: 'PUT',
      body: JSON.stringify(scholarshipData)
    });
  },

  deleteScholarship: async (id: string): Promise<{ success: boolean }> => {
    return request(`/api/admin/scholarships/${id}`, {
      method: 'DELETE'
    });
  }
};
