export type EducationLevel =
  | 'Class 10'
  | 'Class 12'
  | 'Diploma'
  | 'Undergraduate'
  | 'Postgraduate'
  | 'PhD';

export type SocialCategory = 'General' | 'OBC' | 'SC' | 'ST' | 'EWS' | 'Other';

export type Gender = 'Male' | 'Female' | 'Other' | 'Prefer not to say';

export interface StudentProfile {
  id?: string;
  fullName: string;
  dateOfBirth: string;
  gender: Gender;
  email: string;
  phoneNumber: string;

  // Academic Information
  educationLevel: EducationLevel;
  course: string;
  specialization?: string;
  percentage: number; // 0 - 100 or converted from CGPA
  passingYear: number;
  college: string;
  currentYearOfStudy: string;

  // Financial Information
  familyIncome: number;
  incomeCertificateAvailable: boolean;

  // Category and Location
  state: string;
  district: string;
  domicileState: string;
  socialCategory: SocialCategory;
  minorityStatus: boolean;

  // Additional Information
  disabilityStatus: boolean;
  firstGenerationStudent: boolean;
  orphanStatus: boolean;
  singleParentHousehold: boolean;
  sportsNational?: boolean;
}

export interface Scholarship {
  id: string;
  name: string;
  provider: string;
  description: string;
  schemeCode?: string;
  educationLevel: EducationLevel[]; // Which levels are eligible
  eligibleStates: string[]; // empty or contains "All" means all states
  eligibleCategories: SocialCategory[]; // empty or contains "All" means all
  minimumPercentage: number;
  maximumFamilyIncome: number | null; // null means no income cap
  incomeCertificateMandatory?: boolean;
  eligibleGender: 'All' | 'Female' | 'Male' | 'Other';
  eligibleCourses: string[]; // empty or contains "All" means all courses
  currentYearOfStudy?: string;
  passingYearRestriction?: string;
  institutionType?: string;
  domicileRequirements: string[]; // empty or contains "All" means any domicile
  awardAmount: string; // e.g. "₹50,000 / year"
  awardAmountNumeric: number; // e.g. 50000 for sorting
  disbursalType?: 'Annual Grant' | 'Monthly Stipend' | 'One-Time Payment' | 'Per-Semester' | 'Full Tuition Waiver';
  disbursalMethod?: 'Direct Benefit Transfer (DBT)' | 'Direct Bank Credit' | 'College Fee Adjustment' | 'Cheque / DD';
  totalSlots?: string;
  type: 'Government' | 'Private' | 'Trust' | 'Institutional';
  scope: 'National' | 'State' | 'International';
  applicationStartDate?: string; // YYYY-MM-DD
  applicationDeadline: string; // YYYY-MM-DD
  academicSession?: string;
  applicationUrl: string;
  requiredDocuments: string[];
  selectionProcess?: string;
  renewalConditions?: string;
  termsAndConditions?: string;
  helpdeskEmail?: string;
  helpdeskPhone?: string;
  eligibilityCriteria: string[]; // Human-readable bullet list
  requiresMinority?: boolean;
  requiresDisability?: boolean;
  requiresSingleParent?: boolean;
  requiresFirstGen?: boolean;
  status: 'Active' | 'Inactive' | 'Draft';
  badge?: 'Highly Matched' | 'Deadline Soon' | 'Government' | 'Private' | 'New' | 'Highest Award';
  viewsCount?: number;
  applyClicksCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface EligibilityResult {
  scholarship: Scholarship;
  eligible: boolean;
  matchPercentage: number;
  reasons: string[];
  missingRequirements: string[];
  isDeadlineSoon?: boolean;
}

export interface UserSession {
  id: string;
  email: string;
  name: string;
  role: 'student' | 'admin';
  phone?: string;
  profile?: StudentProfile;
}

export type UserActivityType =
  | 'register'
  | 'login'
  | 'profile_update'
  | 'eligibility_search'
  | 'scholarship_view'
  | 'scholarship_save'
  | 'scholarship_unsave'
  | 'application_click';

export interface UserActivityRecord {
  id: string;
  studentId?: string;
  studentName: string;
  studentEmail?: string;
  action: UserActivityType;
  title: string;
  details: string;
  scholarshipId?: string;
  scholarshipName?: string;
  metadata?: Record<string, any>;
  createdAt: string;
}

export interface RegisteredStudentData {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: 'student';
  createdAt: string;
  profile?: StudentProfile;
  savedScholarshipsCount: number;
  savedScholarships: Array<{
    id: string;
    name: string;
    provider?: string;
    scope?: string;
    awardAmount: string;
    applicationUrl?: string;
    createdAt?: string;
  }>;
  searchesCount: number;
  recentSearches?: SearchHistoryRecord[];
  applicationsCount: number;
  appliedScholarships: Array<{ scholarshipId: string; scholarshipName: string; createdAt: string }>;
  activityTimeline?: UserActivityRecord[];
  lastActive?: string;
}

export interface SavedScholarshipRecord {
  id: string;
  studentId: string;
  scholarshipId: string;
  createdAt: string;
}

export interface SearchHistoryRecord {
  id: string;
  studentId?: string;
  searchParameters: Partial<StudentProfile>;
  resultCount: number;
  createdAt: string;
}

export interface ApiStatus {
  isConfigured: boolean;
  apiUrl: string;
  hasApiKey: boolean;
  useMockData: boolean;
  lastChecked: string;
  connectionStatus: 'connected' | 'degraded' | 'mock_fallback' | 'not_configured';
  message: string;
}
