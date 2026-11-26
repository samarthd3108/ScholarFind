import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { StudentProfile, UserActivityRecord } from '../types.ts';

export interface SupabaseStatus {
  configured: boolean;
  projectId: string | null;
  url: string | null;
  hasServiceRole: boolean;
  connectionState: 'connected' | 'table_missing' | 'not_configured' | 'error';
  message: string;
  lastChecked: string;
}

export interface SupabaseSubmissionRecord {
  id: string;
  student_id?: string | null;
  full_name: string;
  date_of_birth?: string | null;
  gender?: string | null;
  email: string;
  phone_number?: string | null;
  education_level: string;
  course?: string | null;
  specialization?: string | null;
  percentage?: number | null;
  passing_year?: number | null;
  college?: string | null;
  current_year_of_study?: string | null;
  family_income?: number | null;
  income_certificate_available?: boolean;
  state?: string | null;
  district?: string | null;
  domicile_state?: string | null;
  social_category?: string | null;
  minority_status?: boolean;
  disability_status?: boolean;
  first_generation_student?: boolean;
  orphan_status?: boolean;
  single_parent_household?: boolean;
  eligible_count?: number;
  matched_scholarship_ids?: string[];
  created_at: string;
}

class SupabaseService {
  private cachedClient: SupabaseClient | null = null;
  private cachedConfigKey = '';

  private getConfig(): {
    projectId: string | null;
    url: string | null;
    key: string | null;
    hasServiceRole: boolean;
  } {
    const rawUrl = process.env.SUPABASE_URL?.trim() || '';
    const rawProjectId = process.env.SUPABASE_PROJECT_ID?.trim() || '';
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || '';
    const publicKey =
      process.env.SUPABASE_KEY?.trim() ||
      process.env.SUPABASE_ANON_KEY?.trim() ||
      '';

    let projectId: string | null = rawProjectId || null;
    if (!projectId && rawUrl) {
      try {
        const parsed = new URL(rawUrl);
        const hostParts = parsed.hostname.split('.');
        if (hostParts.length >= 3 && hostParts[1] === 'supabase') {
          projectId = hostParts[0];
        }
      } catch {
        // ignore invalid URL
      }
    }

    const url = rawUrl || (projectId ? `https://${projectId}.supabase.co` : null);
    const key = serviceRoleKey || publicKey || null;

    return {
      projectId,
      url,
      key,
      hasServiceRole: Boolean(serviceRoleKey)
    };
  }

  private getClient(): SupabaseClient | null {
    const { url, key } = this.getConfig();
    if (!url || !key) return null;

    const configKey = `${url}::${key.slice(0, 12)}`;
    if (this.cachedClient && this.cachedConfigKey === configKey) {
      return this.cachedClient;
    }

    this.cachedClient = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false
      }
    });
    this.cachedConfigKey = configKey;
    return this.cachedClient;
  }

  public isConfigured(): boolean {
    const { url, key } = this.getConfig();
    return Boolean(url && key);
  }

  public async getStatus(): Promise<SupabaseStatus> {
    const { projectId, url, hasServiceRole, key } = this.getConfig();
    const now = new Date().toISOString();

    if (!url || !key) {
      return {
        configured: false,
        projectId,
        url,
        hasServiceRole,
        connectionState: 'not_configured',
        message: 'Set SUPABASE_URL (or SUPABASE_PROJECT_ID) and SUPABASE_KEY in Settings -> Secrets to enable Supabase persistence.',
        lastChecked: now
      };
    }

    const client = this.getClient();
    if (!client) {
      return {
        configured: false,
        projectId,
        url,
        hasServiceRole,
        connectionState: 'not_configured',
        message: 'Supabase client could not be initialized.',
        lastChecked: now
      };
    }

    try {
      const { error } = await client
        .from('student_submissions')
        .select('id', { head: true, count: 'exact' })
        .limit(1);

      if (!error) {
        return {
          configured: true,
          projectId,
          url,
          hasServiceRole,
          connectionState: 'connected',
          message: 'Connected to Supabase project and student_submissions table is ready.',
          lastChecked: now
        };
      }

      if (error.code === 'PGRST205' || error.message?.includes('schema cache')) {
        return {
          configured: true,
          projectId,
          url,
          hasServiceRole,
          connectionState: 'table_missing',
          message: 'Connected to Supabase, but the student_submissions table has not been created yet. Run supabase/schema.sql in the Supabase SQL Editor.',
          lastChecked: now
        };
      }

      // RLS may block SELECT for publishable keys while still allowing INSERT
      if (error.code === '42501') {
        return {
          configured: true,
          projectId,
          url,
          hasServiceRole,
          connectionState: 'connected',
          message: 'Connected to Supabase (insert-only publishable key active; add SUPABASE_SERVICE_ROLE_KEY to read rows in Admin Console).',
          lastChecked: now
        };
      }

      return {
        configured: true,
        projectId,
        url,
        hasServiceRole,
        connectionState: 'error',
        message: error.message || 'Unable to query Supabase table.',
        lastChecked: now
      };
    } catch (err: any) {
      return {
        configured: true,
        projectId,
        url,
        hasServiceRole,
        connectionState: 'error',
        message: err?.message || 'Network error while connecting to Supabase.',
        lastChecked: now
      };
    }
  }

  public async saveStudentSubmission(
    profile: StudentProfile,
    eligibleCount: number,
    matchedScholarshipIds: string[],
    studentId?: string
  ): Promise<{ saved: boolean; error?: string; code?: string }> {
    const client = this.getClient();
    if (!client) {
      return { saved: false, error: 'Supabase is not configured' };
    }

    const row = {
      student_id: studentId || null,
      full_name: String(profile.fullName || '').trim() || 'Student Applicant',
      date_of_birth: profile.dateOfBirth || null,
      gender: profile.gender || null,
      email: String(profile.email || '').trim().toLowerCase(),
      phone_number: profile.phoneNumber || null,
      education_level: profile.educationLevel,
      course: profile.course || null,
      specialization: profile.specialization || null,
      percentage: Number.isFinite(Number(profile.percentage)) ? Number(profile.percentage) : null,
      passing_year: Number.isFinite(Number(profile.passingYear)) ? Number(profile.passingYear) : null,
      college: profile.college || null,
      current_year_of_study: profile.currentYearOfStudy || null,
      family_income: Number.isFinite(Number(profile.familyIncome)) ? Number(profile.familyIncome) : null,
      income_certificate_available: Boolean(profile.incomeCertificateAvailable),
      state: profile.state || null,
      district: profile.district || null,
      domicile_state: profile.domicileState || null,
      social_category: profile.socialCategory || null,
      minority_status: Boolean(profile.minorityStatus),
      disability_status: Boolean(profile.disabilityStatus),
      first_generation_student: Boolean(profile.firstGenerationStudent),
      orphan_status: Boolean(profile.orphanStatus),
      single_parent_household: Boolean(profile.singleParentHousehold),
      eligible_count: eligibleCount,
      matched_scholarship_ids: matchedScholarshipIds
    };

    try {
      const { error } = await client.from('student_submissions').insert([row]);
      if (error) {
        return { saved: false, error: error.message, code: error.code };
      }
      return { saved: true };
    } catch (err: any) {
      return { saved: false, error: err?.message || 'Supabase insert failed' };
    }
  }

  public async upsertStudentAccount(user: {
    id: string;
    name: string;
    email: string;
    phone?: string;
    role: 'student' | 'admin';
    profile?: StudentProfile;
    createdAt: string;
  }): Promise<{ saved: boolean; error?: string }> {
    const client = this.getClient();
    if (!client || user.role !== 'student') {
      return { saved: false };
    }

    try {
      const { error } = await client.from('students').upsert(
        [
          {
            id: user.id,
            name: user.name,
            email: user.email.toLowerCase(),
            phone: user.phone || null,
            role: user.role,
            profile: user.profile || null,
            created_at: user.createdAt,
            updated_at: new Date().toISOString()
          }
        ],
        { onConflict: 'id' }
      );
      if (error) {
        return { saved: false, error: error.message };
      }
      return { saved: true };
    } catch (err: any) {
      return { saved: false, error: err?.message };
    }
  }

  public async logActivity(activity: UserActivityRecord): Promise<void> {
    const client = this.getClient();
    if (!client) return;

    try {
      await client.from('student_activity_logs').insert([
        {
          id: activity.id,
          student_id: activity.studentId || null,
          student_name: activity.studentName,
          student_email: activity.studentEmail || null,
          action: activity.action,
          title: activity.title,
          details: activity.details,
          scholarship_id: activity.scholarshipId || null,
          scholarship_name: activity.scholarshipName || null,
          metadata: activity.metadata || null,
          created_at: activity.createdAt
        }
      ]);
    } catch {
      // Non-blocking telemetry sync
    }
  }

  public async getSubmissions(limit = 100): Promise<{
    submissions: SupabaseSubmissionRecord[];
    source: 'supabase' | 'unavailable';
    error?: string;
  }> {
    const client = this.getClient();
    if (!client) {
      return { submissions: [], source: 'unavailable', error: 'Supabase is not configured' };
    }

    try {
      const { data, error } = await client
        .from('student_submissions')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) {
        return { submissions: [], source: 'unavailable', error: error.message };
      }

      return {
        submissions: (data as SupabaseSubmissionRecord[]) || [],
        source: 'supabase'
      };
    } catch (err: any) {
      return { submissions: [], source: 'unavailable', error: err?.message };
    }
  }
}

export const supabaseService = new SupabaseService();
