import type { Scholarship, ApiStatus } from '../types.ts';
import { db } from '../db.ts';

export interface ScholarshipApiFilters {
  educationLevel?: string;
  course?: string;
  state?: string;
  category?: string;
  familyIncome?: number;
  percentage?: number;
  gender?: string;
  domicile?: string;
  type?: string;
  scope?: string;
  q?: string;
}

export class ScholarshipApiService {
  private apiUrl: string;
  private apiKey: string;
  private useMockData: boolean;

  constructor() {
    this.apiUrl = (process.env.SCHOLARSHIP_API_URL || '').trim();
    this.apiKey = (process.env.SCHOLARSHIP_API_KEY || '').trim();
    // Default to true for dev mode unless explicitly set to false
    this.useMockData = process.env.USE_MOCK_DATA !== 'false';
  }

  public getStatus(): ApiStatus {
    const isConfigured = Boolean(this.apiUrl);
    let connectionStatus: ApiStatus['connectionStatus'] = 'not_configured';
    let message = 'Scholarship API is not configured.';

    if (isConfigured) {
      connectionStatus = 'connected';
      message = `External Live API configured at ${this.apiUrl}`;
    } else if (this.useMockData) {
      connectionStatus = 'mock_fallback';
      message = 'Development Mode: Using local scholarship database (USE_MOCK_DATA=true). Configure SCHOLARSHIP_API_URL and SCHOLARSHIP_API_KEY for live external endpoint.';
    } else {
      connectionStatus = 'not_configured';
      message = 'External API not configured and mock fallback is disabled (USE_MOCK_DATA=false).';
    }

    return {
      isConfigured,
      apiUrl: this.apiUrl ? this.maskUrl(this.apiUrl) : '',
      hasApiKey: Boolean(this.apiKey),
      useMockData: this.useMockData,
      lastChecked: new Date().toISOString(),
      connectionStatus,
      message
    };
  }

  private maskUrl(url: string): string {
    try {
      const u = new URL(url);
      return `${u.protocol}//${u.host}${u.pathname}`;
    } catch {
      return url.length > 25 ? url.substring(0, 25) + '...' : url;
    }
  }

  /**
   * Normalizes disparate external API responses into canonical internal Scholarship model
   */
  public normalizeExternalRecord(raw: any, fallbackId?: string): Scholarship {
    const id = String(raw.id || raw._id || raw.scholarship_id || fallbackId || `ext_${Math.random().toString(36).slice(2, 8)}`);
    const name = String(raw.name || raw.title || raw.scholarship_name || 'Unnamed Scholarship');
    const provider = String(raw.provider || raw.organization || raw.agency || raw.sponsor || 'Scholarship Foundation');
    const description = String(raw.description || raw.summary || raw.details || 'No description provided.');

    let educationLevel: any[] = [];
    if (Array.isArray(raw.education_level || raw.educationLevel || raw.levels)) {
      educationLevel = raw.education_level || raw.educationLevel || raw.levels;
    } else if (typeof raw.education_level === 'string') {
      educationLevel = [raw.education_level];
    } else {
      educationLevel = ['Undergraduate', 'Postgraduate'];
    }

    const eligibleStates = Array.isArray(raw.eligible_states || raw.eligibleStates || raw.states)
      ? (raw.eligible_states || raw.eligibleStates || raw.states)
      : ['All'];

    const eligibleCategories = Array.isArray(raw.eligible_categories || raw.eligibleCategories || raw.categories)
      ? (raw.eligible_categories || raw.eligibleCategories || raw.categories)
      : ['General', 'OBC', 'SC', 'ST', 'EWS', 'Other'];

    const minimumPercentage = Number(raw.minimum_percentage ?? raw.minimumPercentage ?? raw.min_percent ?? 50);
    const maximumFamilyIncome = raw.maximum_income !== undefined
      ? (raw.maximum_income === null ? null : Number(raw.maximum_income))
      : (raw.maximumFamilyIncome !== undefined ? (raw.maximumFamilyIncome === null ? null : Number(raw.maximumFamilyIncome)) : null);

    const eligibleGender = (raw.eligible_gender || raw.eligibleGender || raw.gender || 'All') as any;
    const eligibleCourses = Array.isArray(raw.eligible_courses || raw.eligibleCourses || raw.courses)
      ? (raw.eligible_courses || raw.eligibleCourses || raw.courses)
      : ['All'];

    const domicileRequirements = Array.isArray(raw.domicile_requirements || raw.domicileRequirements || raw.domicile)
      ? (raw.domicile_requirements || raw.domicileRequirements || raw.domicile)
      : ['All'];

    const awardAmount = String(raw.award_amount || raw.awardAmount || raw.amount || 'Financial Assistance');
    const awardAmountNumeric = Number(raw.award_amount_numeric || raw.awardAmountNumeric || 25000);

    const type = (raw.type || 'Government') as any;
    const scope = (raw.scope || 'National') as any;
    const applicationDeadline = String(raw.deadline || raw.applicationDeadline || raw.expiry || '2026-12-31');
    const applicationUrl = String(raw.application_url || raw.applicationUrl || raw.url || 'https://scholarships.gov.in');

    const requiredDocuments = Array.isArray(raw.required_documents || raw.requiredDocuments)
      ? (raw.required_documents || raw.requiredDocuments)
      : ['Mark sheets', 'Income Certificate', 'ID Proof'];

    const eligibilityCriteria = Array.isArray(raw.eligibility_criteria || raw.eligibilityCriteria)
      ? (raw.eligibility_criteria || raw.eligibilityCriteria)
      : ['Academic achievement and fulfillment of eligibility guidelines.'];

    return {
      id,
      name,
      provider,
      description,
      educationLevel,
      eligibleStates,
      eligibleCategories,
      minimumPercentage,
      maximumFamilyIncome,
      eligibleGender,
      eligibleCourses,
      domicileRequirements,
      awardAmount,
      awardAmountNumeric,
      type,
      scope,
      applicationDeadline,
      applicationUrl,
      requiredDocuments,
      selectionProcess: raw.selectionProcess || raw.selection_process,
      eligibilityCriteria,
      requiresMinority: Boolean(raw.requires_minority || raw.requiresMinority),
      requiresDisability: Boolean(raw.requires_disability || raw.requiresDisability),
      requiresSingleParent: Boolean(raw.requires_single_parent || raw.requiresSingleParent),
      requiresFirstGen: Boolean(raw.requires_first_gen || raw.requiresFirstGen),
      status: (raw.status || 'Active') as any,
      badge: raw.badge,
      createdAt: raw.createdAt || new Date().toISOString(),
      updatedAt: raw.updatedAt || new Date().toISOString()
    };
  }

  /**
   * Fetches scholarships from the configured live external API or local repository
   */
  public async getScholarships(filters?: ScholarshipApiFilters): Promise<Scholarship[]> {
    // If live API is configured, attempt fetch with timeout & credentials
    if (this.apiUrl) {
      try {
        const queryParams = new URLSearchParams();
        if (filters?.educationLevel) queryParams.append('educationLevel', filters.educationLevel);
        if (filters?.course) queryParams.append('course', filters.course);
        if (filters?.state) queryParams.append('state', filters.state);
        if (filters?.category) queryParams.append('category', filters.category);
        if (filters?.gender) queryParams.append('gender', filters.gender);
        if (filters?.q) queryParams.append('q', filters.q);

        const targetUrl = `${this.apiUrl}${this.apiUrl.includes('?') ? '&' : '?'}${queryParams.toString()}`;

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 8000); // 8s timeout

        const headers: Record<string, string> = {
          'Accept': 'application/json',
          'User-Agent': 'ScholarFind-Backend/1.0'
        };
        if (this.apiKey) {
          headers['Authorization'] = `Bearer ${this.apiKey}`;
          headers['X-API-Key'] = this.apiKey;
        }

        const response = await fetch(targetUrl, {
          method: 'GET',
          headers,
          signal: controller.signal
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
          console.error(`Live scholarship API returned HTTP ${response.status}: ${response.statusText}`);
          if (response.status === 401 || response.status === 403) {
            throw new Error('Invalid or unauthorized external scholarship API key.');
          }
          if (response.status === 429) {
            throw new Error('External scholarship API rate limit reached.');
          }
          throw new Error(`External scholarship API error: HTTP ${response.status}`);
        }

        const data: any = await response.json();
        let items: any[] = [];
        if (Array.isArray(data)) {
          items = data;
        } else if (Array.isArray(data.scholarships)) {
          items = data.scholarships;
        } else if (Array.isArray(data.data)) {
          items = data.data;
        } else if (Array.isArray(data.results)) {
          items = data.results;
        } else {
          console.warn('Malformed API response received from external source:', data);
          throw new Error('Malformed response from external scholarship API.');
        }

        return items.map((item, idx) => this.normalizeExternalRecord(item, `live_${idx}`));
      } catch (err: any) {
        console.error('External API request failed:', err.message);

        // Strict non-fallback check when USE_MOCK_DATA is false
        if (!this.useMockData) {
          throw new Error(`Failed to connect to configured scholarship API: ${err.message}`);
        }

        console.warn('Falling back to local scholarship database because USE_MOCK_DATA=true');
      }
    }

    // When API is not configured and mock data is disabled
    if (!this.apiUrl && !this.useMockData) {
      throw new Error('Scholarship API is not configured and USE_MOCK_DATA is false. Please configure SCHOLARSHIP_API_URL.');
    }

    // Default development / local database query
    return this.queryLocalDatabase(filters);
  }

  private queryLocalDatabase(filters?: ScholarshipApiFilters): Scholarship[] {
    let list = db.getAllScholarships(true);

    if (filters?.educationLevel) {
      list = list.filter(s =>
        s.educationLevel.some(lvl => lvl.toLowerCase() === filters.educationLevel?.toLowerCase())
      );
    }

    if (filters?.type && filters.type !== 'All') {
      list = list.filter(s => s.type.toLowerCase() === filters.type?.toLowerCase());
    }

    if (filters?.scope && filters.scope !== 'All') {
      list = list.filter(s => s.scope.toLowerCase() === filters.scope?.toLowerCase());
    }

    if (filters?.q) {
      const q = filters.q.toLowerCase();
      list = list.filter(s =>
        s.name.toLowerCase().includes(q) ||
        s.provider.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q)
      );
    }

    return list;
  }

  public async getScholarshipById(id: string): Promise<Scholarship | null> {
    const list = await this.getScholarships();
    return list.find(s => s.id === id) || null;
  }

  public async searchScholarships(query: string): Promise<Scholarship[]> {
    return this.getScholarships({ q: query });
  }
}

export const scholarshipApiService = new ScholarshipApiService();
