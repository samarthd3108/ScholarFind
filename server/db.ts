import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type {
  Scholarship,
  StudentProfile,
  SavedScholarshipRecord,
  SearchHistoryRecord,
  RegisteredStudentData,
  UserActivityRecord
} from './types.ts';
import { supabaseService } from './services/supabaseService.ts';

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  phone?: string;
  passwordHash: string;
  salt: string;
  role: 'student' | 'admin';
  profile?: StudentProfile;
  createdAt: string;
  resetOtp?: {
    code: string;
    expiresAt: number;
    phone: string;
  };
}

export interface ApplicationClickRecord {
  id: string;
  studentId?: string;
  scholarshipId: string;
  scholarshipName: string;
  createdAt: string;
}

interface DatabaseSchema {
  students: UserAccount[];
  scholarships: Scholarship[];
  savedScholarships: SavedScholarshipRecord[];
  searchHistory: SearchHistoryRecord[];
  applicationClicks: ApplicationClickRecord[];
  activityLogs: UserActivityRecord[];
}

const DATA_DIR = path.join(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'db.json');

// Initial seed scholarships representing national, state, private, gender-specific, and need-based scholarships
const INITIAL_SCHOLARSHIPS: Scholarship[] = [
  {
    id: 'sch_pm_merit_01',
    name: 'Central Sector Scheme of Scholarships for College and University Students',
    provider: 'Department of Higher Education, Ministry of Education (Govt. of India)',
    description: 'Provides financial assistance to meritorious students from low-income families to meet day-to-day expenses while pursuing higher studies in colleges and universities.',
    educationLevel: ['Undergraduate', 'Postgraduate'],
    eligibleStates: ['All'],
    eligibleCategories: ['General', 'OBC', 'SC', 'ST', 'EWS', 'Other'],
    minimumPercentage: 80,
    maximumFamilyIncome: 450000,
    eligibleGender: 'All',
    eligibleCourses: ['All'],
    domicileRequirements: ['All'],
    awardAmount: '₹20,000 / year',
    awardAmountNumeric: 20000,
    type: 'Government',
    scope: 'National',
    applicationDeadline: '2026-11-30',
    applicationUrl: 'https://scholarships.gov.in',
    requiredDocuments: [
      'Aadhaar Card',
      'Income Certificate issued by competent authority',
      'Class 12th Marksheet',
      'Bank Account passbook linked to Aadhaar',
      'Current College Fee Receipt / Bonafide Certificate'
    ],
    selectionProcess: 'State-wise quota allocation based on population of 18-25 age group and merit in Class 12 board examinations.',
    eligibilityCriteria: [
      'Must have scored above 80th percentile in the relevant stream in Class 12',
      'Enrolled in a regular (full-time) degree course in a recognized college/university',
      'Annual family income must not exceed ₹4.5 Lakhs per annum',
      'Not receiving any other government scholarship'
    ],
    status: 'Active',
    badge: 'Government',
    viewsCount: 1420,
    applyClicksCount: 310,
    createdAt: '2026-01-15T00:00:00Z',
    updatedAt: '2026-01-15T00:00:00Z'
  },
  {
    id: 'sch_aicte_pragati_02',
    name: 'AICTE Pragati Scholarship Scheme for Girl Students',
    provider: 'All India Council for Technical Education (AICTE)',
    description: 'Empowers young women to pursue technical education by providing financial assistance for tuition and incidental expenses in approved degree and diploma engineering programs.',
    educationLevel: ['Undergraduate', 'Diploma'],
    eligibleStates: ['All'],
    eligibleCategories: ['General', 'OBC', 'SC', 'ST', 'EWS', 'Other'],
    minimumPercentage: 60,
    maximumFamilyIncome: 800000,
    eligibleGender: 'Female',
    eligibleCourses: ['Engineering', 'Technology', 'Architecture', 'Pharmacy', 'Computer Science'],
    domicileRequirements: ['All'],
    awardAmount: '₹50,000 / year',
    awardAmountNumeric: 50000,
    type: 'Government',
    scope: 'National',
    applicationDeadline: '2026-12-15',
    applicationUrl: 'https://www.aicte-india.org/schemes/students-development-schemes/Pragati',
    requiredDocuments: [
      'Class 10 and 12 Marksheets',
      'Annual Family Income Certificate (< ₹8 Lakh)',
      'Admission allotment letter for 1st year degree/diploma',
      'Tuition fee receipt',
      'Bank Account passbook in student’s name'
    ],
    selectionProcess: 'Merit-based selection prepared on qualifying examination marks for admitted 1st year technical students (maximum 2 girls per family).',
    eligibilityCriteria: [
      'Must be a female student admitted to 1st year of technical degree/diploma program',
      'Institute must be AICTE approved',
      'Family income from all sources must be less than ₹8 Lakhs per annum',
      'Maximum 2 girl children per family eligible'
    ],
    status: 'Active',
    badge: 'Highly Matched',
    viewsCount: 2150,
    applyClicksCount: 580,
    createdAt: '2026-01-20T00:00:00Z',
    updatedAt: '2026-01-20T00:00:00Z'
  },
  {
    id: 'sch_reliance_found_03',
    name: 'Reliance Foundation Undergraduate Scholarships',
    provider: 'Reliance Foundation',
    description: 'Supports visionary undergraduate students across all streams of study with financial grants, mentorship programs, leadership development workshops, and strong alumni networking.',
    educationLevel: ['Undergraduate'],
    eligibleStates: ['All'],
    eligibleCategories: ['General', 'OBC', 'SC', 'ST', 'EWS', 'Other'],
    minimumPercentage: 60,
    maximumFamilyIncome: 1500000,
    eligibleGender: 'All',
    eligibleCourses: ['All'],
    domicileRequirements: ['All'],
    awardAmount: 'Up to ₹2,00,000',
    awardAmountNumeric: 200000,
    type: 'Private',
    scope: 'National',
    applicationDeadline: '2026-10-31',
    applicationUrl: 'https://www.scholarships.reliancefoundation.org',
    requiredDocuments: [
      'Class 12 Marksheet',
      'Family Income Proof / ITR / Salary Slip',
      'Proof of enrollment in recognized full-time UG program',
      'Government Photo ID Proof'
    ],
    selectionProcess: 'Online aptitude assessment followed by academic performance review and socio-economic background evaluation.',
    eligibilityCriteria: [
      'Resident Indian citizen',
      'Passed Class 12 with minimum 60% marks',
      'Enrolled in 1st year of a regular undergraduate degree program',
      'Household income preference below ₹2.5 Lakhs (up to ₹15 Lakhs eligible)'
    ],
    status: 'Active',
    badge: 'Highest Award',
    viewsCount: 3890,
    applyClicksCount: 940,
    createdAt: '2026-02-01T00:00:00Z',
    updatedAt: '2026-02-01T00:00:00Z'
  },
  {
    id: 'sch_post_matric_scst_04',
    name: 'Post-Matric Scholarship Scheme for SC/ST Students',
    provider: 'Ministry of Social Justice and Empowerment (Govt. of India)',
    description: 'Centrally sponsored scholarship designed to significantly increase the gross enrollment ratio of SC/ST students in post-matriculation courses by subsidizing tuition and maintenance allowances.',
    educationLevel: ['Class 11', 'Class 12', 'Diploma', 'Undergraduate', 'Postgraduate', 'PhD'] as any,
    eligibleStates: ['All'],
    eligibleCategories: ['SC', 'ST'],
    minimumPercentage: 50,
    maximumFamilyIncome: 250000,
    eligibleGender: 'All',
    eligibleCourses: ['All'],
    domicileRequirements: ['All'],
    awardAmount: 'Full Tuition + ₹13,500/yr',
    awardAmountNumeric: 65000,
    type: 'Government',
    scope: 'National',
    applicationDeadline: '2026-11-15',
    applicationUrl: 'https://scholarships.gov.in',
    requiredDocuments: [
      'Caste Certificate issued by designated Revenue Authority',
      'Income Certificate (less than ₹2.5 Lakhs)',
      'Previous qualifying exam marksheet',
      'Bonafide student certificate and fee structure'
    ],
    selectionProcess: 'Entitlement-based direct benefit transfer to student Aadhaar-linked bank accounts for all qualified eligible applicants.',
    eligibilityCriteria: [
      'Belongs to Scheduled Caste (SC) or Scheduled Tribe (ST) category',
      'Studying at post-matriculation or post-secondary level in recognized institutions',
      'Annual parental income from all sources does not exceed ₹2,50,000'
    ],
    status: 'Active',
    badge: 'Government',
    viewsCount: 1800,
    applyClicksCount: 420,
    createdAt: '2026-01-10T00:00:00Z',
    updatedAt: '2026-01-10T00:00:00Z'
  },
  {
    id: 'sch_mahadbt_ebc_05',
    name: 'Rajarshi Chhatrapati Shahu Maharaj Shikshan Shulkh Shishyavrutti (EBC)',
    provider: 'Directorate of Higher Education, Govt. of Maharashtra',
    description: 'Reimbursement of 50% tuition and examination fee for students from Economically Backward Class (EBC) pursuing professional and non-professional higher education in Maharashtra.',
    educationLevel: ['Undergraduate', 'Postgraduate', 'Diploma'],
    eligibleStates: ['Maharashtra'],
    eligibleCategories: ['General', 'OBC', 'EWS', 'Other'],
    minimumPercentage: 50,
    maximumFamilyIncome: 800000,
    eligibleGender: 'All',
    eligibleCourses: ['Engineering', 'Medical', 'Management', 'Arts', 'Commerce', 'Science', 'Law', 'Polytechnic'],
    domicileRequirements: ['Maharashtra'],
    awardAmount: '50% Tuition Fee Waiver',
    awardAmountNumeric: 45000,
    type: 'Government',
    scope: 'State',
    applicationDeadline: '2026-10-15',
    applicationUrl: 'https://mahadbt.maharashtra.gov.in',
    requiredDocuments: [
      'Maharashtra Domicile Certificate',
      'Tahasildar certified Income Certificate (< ₹8 Lakh)',
      'Cap Allotment Letter (for professional courses)',
      'Ration Card and Attendance Certificate'
    ],
    selectionProcess: 'Verification through MahaDBT state portal and direct fund transfer to educational institute and student.',
    eligibilityCriteria: [
      'Must be a permanent resident / Domicile of Maharashtra state',
      'Family annual income must not exceed ₹8,00,000',
      'Admitted through Centralized Admission Process (CAP) for professional courses',
      'Maximum 2 beneficiaries per family'
    ],
    status: 'Active',
    badge: 'Government',
    viewsCount: 3100,
    applyClicksCount: 890,
    createdAt: '2026-01-12T00:00:00Z',
    updatedAt: '2026-01-12T00:00:00Z'
  },
  {
    id: 'sch_tata_trust_stem_06',
    name: 'Tata Trusts Means Grant and Merit Scholarship for Higher Education',
    provider: 'Tata Trusts',
    description: 'Prestigious philanthropic grant assisting needy and outstanding students pursuing Bachelor or Master degrees in Engineering, Applied Sciences, Medicine, and Research.',
    educationLevel: ['Undergraduate', 'Postgraduate', 'PhD'],
    eligibleStates: ['All'],
    eligibleCategories: ['General', 'OBC', 'SC', 'ST', 'EWS', 'Other'],
    minimumPercentage: 70,
    maximumFamilyIncome: 600000,
    eligibleGender: 'All',
    eligibleCourses: ['Engineering', 'Computer Science', 'Medicine', 'Data Science', 'Biotechnology', 'Pure Sciences'],
    domicileRequirements: ['All'],
    awardAmount: '₹75,000 / year',
    awardAmountNumeric: 75000,
    type: 'Trust',
    scope: 'National',
    applicationDeadline: '2026-11-20',
    applicationUrl: 'https://www.tatatrusts.org/our-work/individual-grants-programme/education-grants',
    requiredDocuments: [
      'Previous semester / year marksheets with minimum 70% or 7.0 CGPA',
      'Official Fee statement from institute',
      'Income proof (Form 16 or Tahasildar certificate)',
      'Statement of Purpose (300 words)'
    ],
    selectionProcess: 'Scrutiny of financial hardship combined with academic consistency, followed by telephonic or video interview.',
    eligibilityCriteria: [
      'Pursuing full-time STEM, Medicine, or Research studies at accredited Indian university',
      'Minimum 70% marks in previous qualifying examinations',
      'Total annual family income must be under ₹6 Lakhs'
    ],
    status: 'Active',
    badge: 'Highly Matched',
    viewsCount: 2900,
    applyClicksCount: 710,
    createdAt: '2026-02-10T00:00:00Z',
    updatedAt: '2026-02-10T00:00:00Z'
  },
  {
    id: 'sch_disability_samarth_07',
    name: 'National Scholarship for Students with Disabilities (Divyangjan)',
    provider: 'Department of Empowerment of Persons with Disabilities, Govt. of India',
    description: 'Financial support to differently-abled students with 40% or more disability to pursue secondary, collegiate, and professional education without financial barrier.',
    educationLevel: ['Class 10', 'Class 12', 'Diploma', 'Undergraduate', 'Postgraduate', 'PhD'],
    eligibleStates: ['All'],
    eligibleCategories: ['General', 'OBC', 'SC', 'ST', 'EWS', 'Other'],
    minimumPercentage: 45,
    maximumFamilyIncome: 300000,
    eligibleGender: 'All',
    eligibleCourses: ['All'],
    domicileRequirements: ['All'],
    awardAmount: '₹4,000/mo + ₹2,000 book grant',
    awardAmountNumeric: 50000,
    type: 'Government',
    scope: 'National',
    applicationDeadline: '2026-12-31',
    applicationUrl: 'https://scholarships.gov.in',
    requiredDocuments: [
      'Disability Certificate (minimum 40% disability certified by medical authority)',
      'UDID Card (Unique Disability ID)',
      'Income Certificate (< ₹3 Lakh)',
      'Academic marksheets'
    ],
    selectionProcess: 'Direct allotment through National Scholarship Portal based on disability certification and enrollment verification.',
    eligibilityCriteria: [
      'Must have valid disability certificate showing 40% or greater disability',
      'Annual family income should not exceed ₹3,00,000',
      'Enrolled in recognized school, college, or university'
    ],
    requiresDisability: true,
    status: 'Active',
    badge: 'Government',
    viewsCount: 950,
    applyClicksCount: 220,
    createdAt: '2026-01-25T00:00:00Z',
    updatedAt: '2026-01-25T00:00:00Z'
  },
  {
    id: 'sch_minority_moma_08',
    name: 'Post-Matric Scholarship for Minority Communities (MOMA)',
    provider: 'Ministry of Minority Affairs (Govt. of India)',
    description: 'Designed to encourage higher educational attainment among notified minority communities (Muslims, Christians, Sikhs, Buddhists, Jains, and Parsis).',
    educationLevel: ['Class 11', 'Class 12', 'Diploma', 'Undergraduate', 'Postgraduate', 'PhD'] as any,
    eligibleStates: ['All'],
    eligibleCategories: ['General', 'OBC', 'EWS', 'Other'],
    minimumPercentage: 50,
    maximumFamilyIncome: 200000,
    eligibleGender: 'All',
    eligibleCourses: ['All'],
    domicileRequirements: ['All'],
    awardAmount: '₹10,000 / year + Admission fee',
    awardAmountNumeric: 15000,
    type: 'Government',
    scope: 'National',
    applicationDeadline: '2026-11-25',
    applicationUrl: 'https://scholarships.gov.in',
    requiredDocuments: [
      'Self-declaration of Minority Community',
      'Income Certificate (< ₹2 Lakhs)',
      'Previous Class Marksheet with at least 50%',
      'Fee receipt of current academic session'
    ],
    selectionProcess: 'Merit-cum-means list generated within state-allocated community quotas on the National Scholarship Portal.',
    eligibilityCriteria: [
      'Belong to one of the notified minority communities',
      'Secured at least 50% marks in the previous final examination',
      'Annual family income from all sources must not exceed ₹2,00,000'
    ],
    requiresMinority: true,
    status: 'Active',
    badge: 'Government',
    viewsCount: 2100,
    applyClicksCount: 510,
    createdAt: '2026-01-18T00:00:00Z',
    updatedAt: '2026-01-18T00:00:00Z'
  },
  {
    id: 'sch_google_generation_09',
    name: 'Generation Google Scholarship (APAC) for Women in Computer Science',
    provider: 'Google Inc.',
    description: 'Established to help aspiring students pursuing computer science degrees excel in technology and become active leaders in the computing field.',
    educationLevel: ['Undergraduate', 'Postgraduate'],
    eligibleStates: ['All'],
    eligibleCategories: ['General', 'OBC', 'SC', 'ST', 'EWS', 'Other'],
    minimumPercentage: 75,
    maximumFamilyIncome: null, // No strict income limit; evaluated holistically
    eligibleGender: 'Female',
    eligibleCourses: ['Computer Science', 'Computer Engineering', 'Information Technology', 'Software Engineering', 'Data Science'],
    domicileRequirements: ['All'],
    awardAmount: '$2,500 USD (~₹2,10,000)',
    awardAmountNumeric: 210000,
    type: 'Private',
    scope: 'International',
    applicationDeadline: '2026-10-01',
    applicationUrl: 'https://buildyourfuture.withgoogle.com/scholarships/generation-google-scholarship-apac',
    requiredDocuments: [
      'Resume/CV highlighting technical projects and community involvement',
      'Official academic transcripts',
      'Two essay responses on diversity, inclusion, and passion for computing',
      '15-minute Meet Your Match online assessment'
    ],
    selectionProcess: 'Evaluation of academic strength, leadership qualities, passion for diversity and computer science, and written essay responses.',
    eligibilityCriteria: [
      'Must be currently enrolled as a full-time student in a Bachelors/Masters degree in computer science or closely related technical field',
      'Exemplify leadership and demonstrate a passion for improving representation of underrepresented groups in computer science',
      'Strong academic record with 75% or equivalent CGPA'
    ],
    status: 'Active',
    badge: 'Highest Award',
    viewsCount: 5400,
    applyClicksCount: 1620,
    createdAt: '2026-02-05T00:00:00Z',
    updatedAt: '2026-02-05T00:00:00Z'
  },
  {
    id: 'sch_karnataka_epass_10',
    name: 'Karnataka Post-Matric ePASS Scholarship (SSP Karnataka)',
    provider: 'Department of Backward Classes Welfare, Govt. of Karnataka',
    description: 'Comprehensive financial incentive for eligible backward classes, minorities, and economically weaker students residing in Karnataka.',
    educationLevel: ['Diploma', 'Undergraduate', 'Postgraduate'],
    eligibleStates: ['Karnataka'],
    eligibleCategories: ['OBC', 'SC', 'ST', 'EWS'],
    minimumPercentage: 50,
    maximumFamilyIncome: 250000,
    eligibleGender: 'All',
    eligibleCourses: ['All'],
    domicileRequirements: ['Karnataka'],
    awardAmount: '₹25,000 / year + Tuition Subsidy',
    awardAmountNumeric: 25000,
    type: 'Government',
    scope: 'State',
    applicationDeadline: '2026-11-10',
    applicationUrl: 'https://ssp.postmatric.karnataka.gov.in',
    requiredDocuments: [
      'Karnataka Domicile / SSP Student ID',
      'RD Number for Caste and Income certificates from Nadakacheri',
      'Marksheet of qualifying exam',
      'Hostel certificate if applicable'
    ],
    selectionProcess: 'Automated verification through Karnataka State Scholarship Portal linked with Nadakacheri database.',
    eligibilityCriteria: [
      'Permanent domicile of Karnataka state',
      'Parental annual income within prescribed limits (Category 1: up to ₹2.5 Lakhs; 2A, 3A, 3B: up to ₹1 Lakh)',
      'Admitted in recognized educational institution in Karnataka'
    ],
    status: 'Active',
    badge: 'Government',
    viewsCount: 2200,
    applyClicksCount: 540,
    createdAt: '2026-01-22T00:00:00Z',
    updatedAt: '2026-01-22T00:00:00Z'
  },
  {
    id: 'sch_aditya_birla_11',
    name: 'Aditya Birla Capital COVID-19 and Crisis Relief Scholarship',
    provider: 'Aditya Birla Capital Foundation',
    description: 'A dedicated initiative to provide continuous education support to school, college, and professional students who have lost one or both earning parents or faced extreme medical family hardship.',
    educationLevel: ['Class 10', 'Class 12', 'Undergraduate', 'Postgraduate'],
    eligibleStates: ['All'],
    eligibleCategories: ['General', 'OBC', 'SC', 'ST', 'EWS', 'Other'],
    minimumPercentage: 55,
    maximumFamilyIncome: 600000,
    eligibleGender: 'All',
    eligibleCourses: ['All'],
    domicileRequirements: ['All'],
    awardAmount: 'Up to ₹60,000',
    awardAmountNumeric: 60000,
    type: 'Private',
    scope: 'National',
    applicationDeadline: '2026-10-25',
    applicationUrl: 'https://www.buddy4study.com/page/aditya-birla-capital-scholarship',
    requiredDocuments: [
      'Death Certificate of parent(s) or proof of single-parent household/crisis',
      'Family Income Proof (< ₹6 Lakhs)',
      'Current college admission proof & fee receipt',
      'Previous year marksheets'
    ],
    selectionProcess: 'Verification of family vulnerability and academic motivation followed by direct financial disbursement.',
    eligibilityCriteria: [
      'Students in Classes 9-12 or Undergraduate/Professional courses',
      'Orphaned or single-parent household, or families facing severe crisis/loss of primary earner',
      'Family annual income must not exceed ₹6 Lakhs'
    ],
    requiresSingleParent: true,
    status: 'Active',
    badge: 'Private',
    viewsCount: 1650,
    applyClicksCount: 390,
    createdAt: '2026-02-12T00:00:00Z',
    updatedAt: '2026-02-12T00:00:00Z'
  },
  {
    id: 'sch_phd_prime_minister_12',
    name: 'Prime Minister Research Fellowship (PMRF)',
    provider: 'Ministry of Education, Govt. of India',
    description: 'Flagship research fellowship to attract top talent into doctoral (Ph.D.) programs at IITs, IISc, IISERs, and central universities for cutting-edge scientific and technical innovation.',
    educationLevel: ['PhD'],
    eligibleStates: ['All'],
    eligibleCategories: ['General', 'OBC', 'SC', 'ST', 'EWS', 'Other'],
    minimumPercentage: 80,
    maximumFamilyIncome: null,
    eligibleGender: 'All',
    eligibleCourses: ['Engineering', 'Technology', 'Science', 'Mathematics', 'Computer Science', 'Biomedical'],
    domicileRequirements: ['All'],
    awardAmount: '₹70,000 - ₹80,000 / month + ₹2 Lakh Research Grant',
    awardAmountNumeric: 960000,
    type: 'Government',
    scope: 'National',
    applicationDeadline: '2026-12-01',
    applicationUrl: 'https://www.pmrf.in',
    requiredDocuments: [
      'Ph.D. admission letter from PMRF granting institution',
      'Detailed research proposal and abstract',
      'GATE/NET scorecard or qualifying degree transcripts with min. 8.0 CGPA',
      'Letters of recommendation from department head and research guide'
    ],
    selectionProcess: 'Rigorous national discipline-specific expert committee evaluation of research rigor and candidate interview.',
    eligibilityCriteria: [
      'Enrolled or admitted in regular Ph.D. program in designated host institutes',
      'Minimum CGPA of 8.0/10 or equivalent (80%) in qualifying degree (B.Tech / M.Sc / M.Tech)',
      'Selected based on national merit and research novelty'
    ],
    status: 'Active',
    badge: 'Highest Award',
    viewsCount: 4120,
    applyClicksCount: 980,
    createdAt: '2026-01-05T00:00:00Z',
    updatedAt: '2026-01-05T00:00:00Z'
  }
];

class Database {
  private data: DatabaseSchema;

  constructor() {
    this.data = this.loadData();
    this.ensureAdminUser();
    this.ensureSeedStudents();
  }

  private loadData(): DatabaseSchema {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }

      if (fs.existsSync(DATA_FILE)) {
        const raw = fs.readFileSync(DATA_FILE, 'utf-8');
        const parsed = JSON.parse(raw);
        return {
          students: parsed.students || [],
          scholarships: parsed.scholarships && parsed.scholarships.length > 0 ? parsed.scholarships : INITIAL_SCHOLARSHIPS,
          savedScholarships: parsed.savedScholarships || [],
          searchHistory: parsed.searchHistory || [],
          applicationClicks: parsed.applicationClicks || [],
          activityLogs: parsed.activityLogs || []
        };
      }
    } catch (err) {
      console.warn('Notice: Using in-memory fallback for database initial state', err);
    }

    return {
      students: [],
      scholarships: INITIAL_SCHOLARSHIPS,
      savedScholarships: [],
      searchHistory: [],
      applicationClicks: [],
      activityLogs: []
    };
  }

  private saveData(): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(DATA_FILE, JSON.stringify(this.data, null, 2), 'utf-8');
    } catch (err) {
      console.warn('Notice: Failed to persist to disk, keeping in memory', err);
    }
  }

  private hashPassword(password: string, salt: string): string {
    return crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
  }

  private ensureAdminUser(): void {
    const adminEmail = 'thopateatharva401@gmail.com';
    const adminPass = 'Atharva@1234';

    // Find existing admin (by email, previous email, id, or role)
    const existing = this.data.students.find(
      u => u.role === 'admin' || u.id === 'admin_root' || u.email.toLowerCase() === adminEmail || u.email.toLowerCase() === 'admin@scholarfind.org'
    );

    if (!existing) {
      const salt = crypto.randomBytes(16).toString('hex');
      const passwordHash = this.hashPassword(adminPass, salt);
      this.data.students.push({
        id: 'admin_root',
        name: 'System Administrator',
        email: adminEmail,
        phone: '+91 98765 43210',
        passwordHash,
        salt,
        role: 'admin',
        createdAt: new Date().toISOString()
      });
      this.saveData();
    } else {
      existing.email = adminEmail;
      existing.role = 'admin';
      const salt = crypto.randomBytes(16).toString('hex');
      existing.salt = salt;
      existing.passwordHash = this.hashPassword(adminPass, salt);
      if (!existing.phone) {
        existing.phone = '+91 98765 43210';
      }
      this.saveData();
    }
  }

  private ensureSeedStudents(): void {
    let modified = false;

    const demoPriyaEmail = 'priya.sharma@example.com';
    let priya = this.data.students.find(u => u.email.toLowerCase() === demoPriyaEmail);
    if (!priya) {
      const salt = crypto.randomBytes(16).toString('hex');
      const passwordHash = this.hashPassword('Password@123', salt);
      priya = {
        id: 'usr_priya_demo',
        name: 'Priya Sharma',
        email: demoPriyaEmail,
        phone: '+91 98111 22334',
        passwordHash,
        salt,
        role: 'student',
        createdAt: '2026-08-15T10:30:00.000Z',
        profile: {
          id: 'usr_priya_demo',
          fullName: 'Priya Sharma',
          dateOfBirth: '2004-05-18',
          gender: 'Female',
          email: demoPriyaEmail,
          phoneNumber: '+91 98111 22334',
          educationLevel: 'Undergraduate',
          course: 'B.Tech / B.E.',
          specialization: 'Computer Science and Engineering',
          percentage: 86.5,
          passingYear: 2026,
          college: 'College of Engineering Pune (COEP)',
          currentYearOfStudy: '3rd Year',
          familyIncome: 320000,
          incomeCertificateAvailable: true,
          state: 'Maharashtra',
          district: 'Pune',
          domicileState: 'Maharashtra',
          socialCategory: 'General',
          minorityStatus: false,
          disabilityStatus: false,
          firstGenerationStudent: true,
          orphanStatus: false,
          singleParentHousehold: false
        }
      };
      this.data.students.push(priya);
      this.data.savedScholarships.push(
        { id: 'save_demo_1', studentId: 'usr_priya_demo', scholarshipId: 'sch_pm_merit_01', createdAt: '2026-08-16T14:20:00.000Z' },
        { id: 'save_demo_2', studentId: 'usr_priya_demo', scholarshipId: 'sch_reliance_found_03', createdAt: '2026-08-20T09:15:00.000Z' }
      );
      this.data.applicationClicks.push(
        { id: 'app_demo_1', studentId: 'usr_priya_demo', scholarshipId: 'sch_pm_merit_01', scholarshipName: 'Central Sector Scheme of Scholarships for College and University Students', createdAt: '2026-08-21T11:00:00.000Z' }
      );
      this.data.searchHistory.push(
        { id: 'srch_demo_1', studentId: 'usr_priya_demo', searchParameters: { educationLevel: 'Undergraduate', state: 'Maharashtra', socialCategory: 'General', familyIncome: 320000, percentage: 86.5 }, resultCount: 7, createdAt: '2026-08-15T11:00:00.000Z' }
      );
      modified = true;
    } else if (!priya.phone) {
      priya.phone = '+91 98111 22334';
      modified = true;
    }

    const demoRahulEmail = 'rahul.verma@example.com';
    let rahul = this.data.students.find(u => u.email.toLowerCase() === demoRahulEmail);
    if (!rahul) {
      const salt = crypto.randomBytes(16).toString('hex');
      const passwordHash = this.hashPassword('Password@123', salt);
      rahul = {
        id: 'usr_rahul_demo',
        name: 'Rahul Verma',
        email: demoRahulEmail,
        phone: '+91 98222 33445',
        passwordHash,
        salt,
        role: 'student',
        createdAt: '2026-08-28T08:45:00.000Z',
        profile: {
          id: 'usr_rahul_demo',
          fullName: 'Rahul Verma',
          dateOfBirth: '2003-11-12',
          gender: 'Male',
          email: demoRahulEmail,
          phoneNumber: '+91 98222 33445',
          educationLevel: 'Postgraduate',
          course: 'M.Tech / M.E.',
          specialization: 'Structural Engineering',
          percentage: 78.2,
          passingYear: 2026,
          college: 'Indian Institute of Technology (BHU)',
          currentYearOfStudy: '2nd Year',
          familyIncome: 240000,
          incomeCertificateAvailable: true,
          state: 'Uttar Pradesh',
          district: 'Varanasi',
          domicileState: 'Uttar Pradesh',
          socialCategory: 'OBC',
          minorityStatus: false,
          disabilityStatus: false,
          firstGenerationStudent: false,
          orphanStatus: false,
          singleParentHousehold: false
        }
      };
      this.data.students.push(rahul);
      this.data.savedScholarships.push(
        { id: 'save_demo_3', studentId: 'usr_rahul_demo', scholarshipId: 'sch_mahadbt_ebc_05', createdAt: '2026-08-29T10:00:00.000Z' }
      );
      this.data.searchHistory.push(
        { id: 'srch_demo_2', studentId: 'usr_rahul_demo', searchParameters: { educationLevel: 'Postgraduate', state: 'Uttar Pradesh', socialCategory: 'OBC', familyIncome: 240000, percentage: 78.2 }, resultCount: 5, createdAt: '2026-08-28T09:00:00.000Z' }
      );
      modified = true;
    } else if (!rahul.phone) {
      rahul.phone = '+91 98222 33445';
      modified = true;
    }

    const demoAnanyaEmail = 'ananya.das@example.com';
    let ananya = this.data.students.find(u => u.email.toLowerCase() === demoAnanyaEmail);
    if (!ananya) {
      const salt = crypto.randomBytes(16).toString('hex');
      const passwordHash = this.hashPassword('Password@123', salt);
      ananya = {
        id: 'usr_ananya_demo',
        name: 'Ananya Das',
        email: demoAnanyaEmail,
        phone: '+91 98333 44556',
        passwordHash,
        salt,
        role: 'student',
        createdAt: '2026-09-02T16:15:00.000Z',
        profile: {
          id: 'usr_ananya_demo',
          fullName: 'Ananya Das',
          dateOfBirth: '2005-02-24',
          gender: 'Female',
          email: demoAnanyaEmail,
          phoneNumber: '+91 98333 44556',
          educationLevel: 'Undergraduate',
          course: 'B.Sc / M.Sc Integrated',
          specialization: 'Biotechnology & Genetics',
          percentage: 92.4,
          passingYear: 2027,
          college: 'Presidency University, Kolkata',
          currentYearOfStudy: '2nd Year',
          familyIncome: 180000,
          incomeCertificateAvailable: true,
          state: 'West Bengal',
          district: 'Kolkata',
          domicileState: 'West Bengal',
          socialCategory: 'SC',
          minorityStatus: false,
          disabilityStatus: false,
          firstGenerationStudent: true,
          orphanStatus: false,
          singleParentHousehold: true
        }
      };
      this.data.students.push(ananya);
      this.data.savedScholarships.push(
        { id: 'save_demo_4', studentId: 'usr_ananya_demo', scholarshipId: 'sch_post_matric_scst_04', createdAt: '2026-09-02T17:00:00.000Z' },
        { id: 'save_demo_5', studentId: 'usr_ananya_demo', scholarshipId: 'sch_aicte_pragati_02', createdAt: '2026-09-03T11:20:00.000Z' }
      );
      this.data.applicationClicks.push(
        { id: 'app_demo_2', studentId: 'usr_ananya_demo', scholarshipId: 'sch_aicte_pragati_02', scholarshipName: 'AICTE Pragati Scholarship Scheme for Girl Students', createdAt: '2026-09-03T11:25:00.000Z' }
      );
      this.data.searchHistory.push(
        { id: 'srch_demo_3', studentId: 'usr_ananya_demo', searchParameters: { educationLevel: 'Undergraduate', state: 'West Bengal', socialCategory: 'SC', familyIncome: 180000, percentage: 92.4 }, resultCount: 8, createdAt: '2026-09-02T16:30:00.000Z' }
      );
      modified = true;
    } else if (!ananya.phone) {
      ananya.phone = '+91 98333 44556';
      modified = true;
    }

    // Repair stale seed scholarship IDs in existing db.json if present
    const idMap: Record<string, string> = {
      sch_reliance_ug_02: 'sch_reliance_found_03',
      sch_postmatric_obc_05: 'sch_mahadbt_ebc_05',
      sch_postmatric_sc_04: 'sch_post_matric_scst_04',
      sch_pragati_girls_03: 'sch_aicte_pragati_02'
    };

    for (const saved of this.data.savedScholarships) {
      if (idMap[saved.scholarshipId]) {
        saved.scholarshipId = idMap[saved.scholarshipId];
        modified = true;
      }
    }
    for (const app of this.data.applicationClicks) {
      if (idMap[app.scholarshipId]) {
        app.scholarshipId = idMap[app.scholarshipId];
        modified = true;
      }
    }

    // Backfill baseline activity logs once if empty
    if (!this.data.activityLogs || this.data.activityLogs.length === 0) {
      this.data.activityLogs = this.buildBackfilledActivityLogs();
      modified = true;
    }

    if (modified) {
      this.saveData();
    }
  }

  // --- Student & Auth Operations ---
  public findUserByEmail(email: string): UserAccount | undefined {
    return this.data.students.find(u => u.email.toLowerCase() === email.toLowerCase());
  }

  public findUserById(id: string): UserAccount | undefined {
    return this.data.students.find(u => u.id === id);
  }

  public findUserByPhone(phone: string): UserAccount | undefined {
    const cleanDigits = phone.replace(/\D/g, '');
    if (cleanDigits.length < 7) return undefined;
    const last10 = cleanDigits.slice(-10);

    return this.data.students.find(u => {
      const uPhone = u.phone || u.profile?.phoneNumber;
      if (!uPhone) return false;
      const uDigits = uPhone.replace(/\D/g, '');
      return uDigits.endsWith(last10) || last10.endsWith(uDigits.slice(-10));
    });
  }

  public findUserByIdentifier(identifier: string, role?: 'student' | 'admin'): UserAccount | undefined {
    const trimmed = identifier.trim();
    if (!trimmed) return undefined;

    let candidate: UserAccount | undefined;

    // Try email first if it contains @
    if (trimmed.includes('@')) {
      candidate = this.data.students.find(u =>
        u.email.toLowerCase() === trimmed.toLowerCase() && (!role || u.role === role)
      );
      if (!candidate && role) {
        candidate = this.data.students.find(u => u.email.toLowerCase() === trimmed.toLowerCase());
      }
    }

    // If not found by email, try phone matching
    if (!candidate) {
      const cleanDigits = trimmed.replace(/\D/g, '');
      if (cleanDigits.length >= 7) {
        const last10 = cleanDigits.slice(-10);
        candidate = this.data.students.find(u => {
          const uPhone = u.phone || u.profile?.phoneNumber;
          if (!uPhone) return false;
          const uDigits = uPhone.replace(/\D/g, '');
          const matches = uDigits.endsWith(last10) || last10.endsWith(uDigits.slice(-10));
          return matches && (!role || u.role === role);
        });

        if (!candidate && role) {
          candidate = this.data.students.find(u => {
            const uPhone = u.phone || u.profile?.phoneNumber;
            if (!uPhone) return false;
            const uDigits = uPhone.replace(/\D/g, '');
            return uDigits.endsWith(last10) || last10.endsWith(uDigits.slice(-10));
          });
        }
      }
    }

    return candidate;
  }

  public registerUser(name: string, email: string, password: string, phone?: string, role: 'student' | 'admin' = 'student'): UserAccount {
    const existing = this.findUserByEmail(email);
    if (existing) {
      throw new Error('An account with this email address already exists.');
    }
    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = this.hashPassword(password, salt);
    const newUser: UserAccount = {
      id: 'usr_' + crypto.randomUUID().slice(0, 12),
      name,
      email: email.toLowerCase(),
      phone: phone ? phone.trim() : undefined,
      passwordHash,
      salt,
      role,
      createdAt: new Date().toISOString()
    };
    this.data.students.push(newUser);
    this.saveData();

    if (role === 'student') {
      this.recordActivity({
        studentId: newUser.id,
        studentName: newUser.name,
        studentEmail: newUser.email,
        action: 'register',
        title: 'New Student Registered',
        details: `Created student account (${newUser.email}${newUser.phone ? ` • ${newUser.phone}` : ''})`
      });
    }

    return newUser;
  }

  public recordLogin(userId: string): void {
    const user = this.findUserById(userId);
    if (!user || user.role !== 'student') return;
    this.recordActivity({
      studentId: user.id,
      studentName: user.name,
      studentEmail: user.email,
      action: 'login',
      title: 'Signed In',
      details: `Authenticated into student account (${user.email})`
    });
  }

  public verifyPassword(user: UserAccount, passwordAttempt: string): boolean {
    const computed = this.hashPassword(passwordAttempt, user.salt);
    return crypto.timingSafeEqual(Buffer.from(computed), Buffer.from(user.passwordHash));
  }

  public updateStudentProfile(userId: string, profile: StudentProfile): UserAccount {
    const user = this.findUserById(userId);
    if (!user) throw new Error('User not found');
    user.profile = { ...profile, id: userId };
    user.name = profile.fullName || user.name;
    if (profile.phoneNumber && !user.phone) {
      user.phone = profile.phoneNumber;
    }
    this.saveData();

    if (user.role === 'student') {
      this.recordActivity({
        studentId: user.id,
        studentName: user.name,
        studentEmail: user.email,
        action: 'profile_update',
        title: 'Profile Updated',
        details: `${profile.educationLevel} • ${profile.course || 'General'} (${profile.percentage}% • ${profile.state || 'India'})`
      });
    }

    return user;
  }

  // --- Phone-Based Password Recovery Operations ---
  public requestPasswordResetOtp(identifier: string, role?: 'student' | 'admin'): {
    success: boolean;
    code: string;
    phone: string;
    maskedPhone: string;
    maskedEmail: string;
    user: UserAccount;
  } {
    const user = this.findUserByIdentifier(identifier, role);
    if (!user) {
      throw new Error('No account found matching this mobile phone number or email address.');
    }

    // Determine phone number to send OTP to
    const targetPhone = user.phone || user.profile?.phoneNumber;
    if (!targetPhone) {
      throw new Error('This account does not have a registered mobile phone number. Please contact your system administrator.');
    }

    // Generate secure 6-digit OTP code
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    // Valid for 15 minutes
    const expiresAt = Date.now() + 15 * 60 * 1000;

    user.resetOtp = {
      code,
      expiresAt,
      phone: targetPhone
    };
    this.saveData();

    // Mask phone number for security display (e.g. +91 ******3210)
    const digits = targetPhone.replace(/\D/g, '');
    let maskedPhone = targetPhone;
    if (digits.length >= 4) {
      const last4 = digits.slice(-4);
      const prefix = digits.length > 10 ? '+' + digits.slice(0, digits.length - 10) : '+91';
      maskedPhone = `${prefix} ******${last4}`;
    }

    // Mask email
    const [localPart, domain] = user.email.split('@');
    const maskedEmail = localPart.length > 2
      ? `${localPart[0]}***${localPart[localPart.length - 1]}@${domain}`
      : user.email;

    return {
      success: true,
      code,
      phone: targetPhone,
      maskedPhone,
      maskedEmail,
      user
    };
  }

  public resetPasswordWithOtp(identifier: string, code: string, newPassword: string): UserAccount {
    const user = this.findUserByIdentifier(identifier);
    if (!user) {
      throw new Error('No account found matching this mobile phone number or email.');
    }

    if (!user.resetOtp) {
      throw new Error('No password recovery request was initiated for this account. Please request a new code.');
    }

    if (Date.now() > user.resetOtp.expiresAt) {
      delete user.resetOtp;
      this.saveData();
      throw new Error('The verification code has expired. Please request a new recovery code.');
    }

    if (user.resetOtp.code !== code.trim()) {
      throw new Error('Invalid 6-digit verification code. Please check the code sent to your phone.');
    }

    if (!newPassword || newPassword.length < 6) {
      throw new Error('New password must be at least 6 characters long.');
    }

    const salt = crypto.randomBytes(16).toString('hex');
    user.passwordHash = this.hashPassword(newPassword, salt);
    user.salt = salt;
    delete user.resetOtp;
    this.saveData();

    return user;
  }

  // --- Activity Spectating Operations ---
  private buildBackfilledActivityLogs(): UserActivityRecord[] {
    const logs: UserActivityRecord[] = [];
    const students = this.data.students.filter(u => u.role === 'student');

    for (const s of students) {
      logs.push({
        id: `act_reg_${s.id}`,
        studentId: s.id,
        studentName: s.name,
        studentEmail: s.email,
        action: 'register',
        title: 'New Student Registered',
        details: `Created student account (${s.email})`,
        createdAt: s.createdAt
      });
    }

    for (const srch of this.data.searchHistory) {
      const stu = srch.studentId ? this.findUserById(srch.studentId) : undefined;
      const p = srch.searchParameters;
      logs.push({
        id: `act_${srch.id}`,
        studentId: srch.studentId,
        studentName: stu?.name || p.fullName || 'Guest Visitor',
        studentEmail: stu?.email || p.email,
        action: 'eligibility_search',
        title: 'Ran Eligibility Search',
        details: `${p.educationLevel || 'Any Level'} • ${p.course || 'All Courses'} • ${p.state || 'All States'} → ${srch.resultCount} matches`,
        metadata: { resultCount: srch.resultCount, searchParameters: p },
        createdAt: srch.createdAt
      });
    }

    for (const saved of this.data.savedScholarships) {
      const stu = this.findUserById(saved.studentId);
      const sch = this.getScholarshipById(saved.scholarshipId);
      logs.push({
        id: `act_${saved.id}`,
        studentId: saved.studentId,
        studentName: stu?.name || 'Student',
        studentEmail: stu?.email,
        action: 'scholarship_save',
        title: 'Bookmarked Scholarship',
        details: sch ? `${sch.name} (${sch.awardAmount})` : `Scholarship ${saved.scholarshipId}`,
        scholarshipId: saved.scholarshipId,
        scholarshipName: sch?.name,
        createdAt: saved.createdAt
      });
    }

    for (const app of this.data.applicationClicks) {
      const stu = app.studentId ? this.findUserById(app.studentId) : undefined;
      logs.push({
        id: `act_${app.id}`,
        studentId: app.studentId,
        studentName: stu?.name || 'Guest Visitor',
        studentEmail: stu?.email,
        action: 'application_click',
        title: 'Dispatched Official Application',
        details: app.scholarshipName || `Scholarship ${app.scholarshipId}`,
        scholarshipId: app.scholarshipId,
        scholarshipName: app.scholarshipName,
        createdAt: app.createdAt
      });
    }

    return logs
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 500);
  }

  public recordActivity(entry: Omit<UserActivityRecord, 'id' | 'createdAt'>): void {
    if (!this.data.activityLogs) {
      this.data.activityLogs = [];
    }
    const newRecord: UserActivityRecord = {
      ...entry,
      id: 'act_' + crypto.randomUUID().slice(0, 10),
      createdAt: new Date().toISOString()
    };
    this.data.activityLogs.unshift(newRecord);
    if (this.data.activityLogs.length > 500) {
      this.data.activityLogs = this.data.activityLogs.slice(0, 500);
    }
    this.saveData();
    void supabaseService.logActivity(newRecord);
  }

  public getActivityLogs(filters?: { studentId?: string; action?: string; limit?: number }): UserActivityRecord[] {
    if (!this.data.activityLogs || this.data.activityLogs.length === 0) {
      this.data.activityLogs = this.buildBackfilledActivityLogs();
      this.saveData();
    }

    let logs = [...this.data.activityLogs];
    if (filters?.studentId) {
      logs = logs.filter(l => l.studentId === filters.studentId);
    }
    if (filters?.action && filters.action !== 'all') {
      logs = logs.filter(l => l.action === filters.action);
    }
    logs.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    const limit = filters?.limit || 100;
    return logs.slice(0, limit);
  }

  // --- Admin Student Management Operations ---
  public getAllRegisteredStudents(): RegisteredStudentData[] {
    const students = this.data.students.filter(u => u.role === 'student');

    return students.map(student => {
      // Find saved scholarships
      const saved = this.data.savedScholarships.filter(s => s.studentId === student.id);
      const savedDetails = saved.map(s => {
        const sch = this.getScholarshipById(s.scholarshipId);
        return {
          id: s.scholarshipId,
          name: sch ? sch.name : 'Unknown Scholarship',
          provider: sch?.provider || 'Scholarship Provider',
          scope: sch?.scope || 'National',
          awardAmount: sch ? sch.awardAmount : 'N/A',
          applicationUrl: sch?.applicationUrl || 'https://scholarships.gov.in',
          createdAt: s.createdAt
        };
      });

      // Find search history
      const studentSearches = this.data.searchHistory
        .filter(h => h.studentId === student.id)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

      // Find applications clicked
      const studentApps = this.data.applicationClicks
        .filter(a => a.studentId === student.id)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

      // Find chronological activity timeline for this student
      const activityTimeline = this.getActivityLogs({ studentId: student.id, limit: 30 });

      // Derive last active timestamp
      const timestamps = [
        student.createdAt,
        ...saved.map(s => s.createdAt),
        ...studentSearches.map(s => s.createdAt),
        ...studentApps.map(a => a.createdAt),
        ...activityTimeline.map(a => a.createdAt)
      ].filter(Boolean);

      timestamps.sort((a, b) => new Date(b).getTime() - new Date(a).getTime());
      const lastActive = timestamps[0] || student.createdAt;

      return {
        id: student.id,
        name: student.name,
        email: student.email,
        phone: student.phone || student.profile?.phoneNumber || 'Not provided',
        role: 'student' as const,
        createdAt: student.createdAt,
        profile: student.profile,
        savedScholarshipsCount: saved.length,
        savedScholarships: savedDetails,
        searchesCount: studentSearches.length,
        recentSearches: studentSearches.slice(0, 10),
        applicationsCount: studentApps.length,
        appliedScholarships: studentApps.map(a => ({
          scholarshipId: a.scholarshipId,
          scholarshipName: a.scholarshipName,
          createdAt: a.createdAt
        })),
        activityTimeline,
        lastActive
      };
    }).sort((a, b) => new Date(b.lastActive || b.createdAt).getTime() - new Date(a.lastActive || a.createdAt).getTime());
  }

  // --- Scholarship Operations ---
  public getAllScholarships(statusOnlyActive = false): Scholarship[] {
    if (statusOnlyActive) {
      return this.data.scholarships.filter(s => s.status === 'Active');
    }
    return [...this.data.scholarships];
  }

  public getScholarshipById(id: string): Scholarship | undefined {
    return this.data.scholarships.find(s => s.id === id);
  }

  public addScholarship(scholarshipData: Omit<Scholarship, 'id' | 'createdAt' | 'updatedAt'>): Scholarship {
    const newScholarship: Scholarship = {
      ...scholarshipData,
      id: 'sch_' + crypto.randomUUID().slice(0, 8),
      viewsCount: 0,
      applyClicksCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    this.data.scholarships.push(newScholarship);
    this.saveData();
    return newScholarship;
  }

  public updateScholarship(id: string, updates: Partial<Scholarship>): Scholarship {
    const index = this.data.scholarships.findIndex(s => s.id === id);
    if (index === -1) throw new Error('Scholarship not found');
    this.data.scholarships[index] = {
      ...this.data.scholarships[index],
      ...updates,
      updatedAt: new Date().toISOString()
    };
    this.saveData();
    return this.data.scholarships[index];
  }

  public deleteScholarship(id: string): boolean {
    const initialLen = this.data.scholarships.length;
    this.data.scholarships = this.data.scholarships.filter(s => s.id !== id);
    const changed = this.data.scholarships.length !== initialLen;
    if (changed) this.saveData();
    return changed;
  }

  public incrementViews(id: string, studentId?: string): void {
    const sch = this.getScholarshipById(id);
    if (sch) {
      sch.viewsCount = (sch.viewsCount || 0) + 1;
      const stu = studentId ? this.findUserById(studentId) : undefined;
      this.recordActivity({
        studentId: stu?.id,
        studentName: stu?.name || 'Guest Visitor',
        studentEmail: stu?.email,
        action: 'scholarship_view',
        title: 'Viewed Scholarship Details',
        details: `${sch.name} (${sch.awardAmount})`,
        scholarshipId: sch.id,
        scholarshipName: sch.name
      });
    }
  }

  public recordApplyClick(scholarshipId: string, studentId?: string): void {
    const sch = this.getScholarshipById(scholarshipId);
    if (sch) {
      sch.applyClicksCount = (sch.applyClicksCount || 0) + 1;
    }
    this.data.applicationClicks.push({
      id: 'app_' + crypto.randomUUID().slice(0, 8),
      studentId,
      scholarshipId,
      scholarshipName: sch ? sch.name : 'Unknown',
      createdAt: new Date().toISOString()
    });
    const stu = studentId ? this.findUserById(studentId) : undefined;
    this.recordActivity({
      studentId: stu?.id,
      studentName: stu?.name || 'Guest Visitor',
      studentEmail: stu?.email,
      action: 'application_click',
      title: 'Dispatched Official Application',
      details: sch ? `${sch.name} (${sch.provider})` : `Scholarship ID: ${scholarshipId}`,
      scholarshipId,
      scholarshipName: sch?.name || 'Unknown'
    });
  }

  // --- Saved Scholarships ---
  public getSavedScholarships(studentId: string): Scholarship[] {
    const savedIds = this.data.savedScholarships
      .filter(s => s.studentId === studentId)
      .map(s => s.scholarshipId);
    return this.data.scholarships.filter(s => savedIds.includes(s.id));
  }

  public toggleSavedScholarship(studentId: string, scholarshipId: string): { saved: boolean } {
    const index = this.data.savedScholarships.findIndex(
      s => s.studentId === studentId && s.scholarshipId === scholarshipId
    );
    const stu = this.findUserById(studentId);
    const sch = this.getScholarshipById(scholarshipId);

    if (index > -1) {
      this.data.savedScholarships.splice(index, 1);
      this.recordActivity({
        studentId,
        studentName: stu?.name || 'Student',
        studentEmail: stu?.email,
        action: 'scholarship_unsave',
        title: 'Removed Bookmark',
        details: sch ? sch.name : `Scholarship ${scholarshipId}`,
        scholarshipId,
        scholarshipName: sch?.name
      });
      return { saved: false };
    } else {
      this.data.savedScholarships.push({
        id: 'save_' + crypto.randomUUID().slice(0, 8),
        studentId,
        scholarshipId,
        createdAt: new Date().toISOString()
      });
      this.recordActivity({
        studentId,
        studentName: stu?.name || 'Student',
        studentEmail: stu?.email,
        action: 'scholarship_save',
        title: 'Bookmarked Scholarship',
        details: sch ? `${sch.name} (${sch.awardAmount})` : `Scholarship ${scholarshipId}`,
        scholarshipId,
        scholarshipName: sch?.name
      });
      return { saved: true };
    }
  }

  // --- Search History ---
  public recordSearch(params: Partial<StudentProfile>, resultCount: number, studentId?: string): void {
    this.data.searchHistory.unshift({
      id: 'srch_' + crypto.randomUUID().slice(0, 8),
      studentId,
      searchParameters: params,
      resultCount,
      createdAt: new Date().toISOString()
    });
    // keep last 100 entries
    if (this.data.searchHistory.length > 100) {
      this.data.searchHistory = this.data.searchHistory.slice(0, 100);
    }
    const stu = studentId ? this.findUserById(studentId) : undefined;
    this.recordActivity({
      studentId: stu?.id,
      studentName: stu?.name || params.fullName || 'Guest Visitor',
      studentEmail: stu?.email || params.email,
      action: 'eligibility_search',
      title: 'Ran Eligibility Search',
      details: `${params.educationLevel || 'Any Level'} • ${params.course || 'All Courses'} • ${params.state || 'All States'} → ${resultCount} matches`,
      metadata: { resultCount, searchParameters: params }
    });
  }

  public getSearchHistory(studentId?: string): SearchHistoryRecord[] {
    if (studentId) {
      return this.data.searchHistory.filter(h => h.studentId === studentId).slice(0, 10);
    }
    return this.data.searchHistory.slice(0, 20);
  }

  public getAppliedScholarships(studentId: string): Scholarship[] {
    const clickedIds = this.data.applicationClicks
      .filter(a => a.studentId === studentId)
      .map(a => a.scholarshipId);
    return this.data.scholarships.filter(s => clickedIds.includes(s.id));
  }

  // --- Admin Analytics ---
  public getAdminMetrics() {
    const totalScholarships = this.data.scholarships.length;
    const activeScholarships = this.data.scholarships.filter(s => s.status === 'Active').length;
    const totalSearches = this.data.searchHistory.length;
    const totalApplyClicks = this.data.applicationClicks.length;
    const totalStudents = this.data.students.filter(s => s.role === 'student').length;

    const popularScholarships = [...this.data.scholarships]
      .sort((a, b) => ((b.applyClicksCount || 0) + (b.viewsCount || 0)) - ((a.applyClicksCount || 0) + (a.viewsCount || 0)))
      .slice(0, 5);

    // Distribution by type
    const byType: Record<string, number> = {};
    for (const s of this.data.scholarships) {
      byType[s.type] = (byType[s.type] || 0) + 1;
    }

    const recentSearches = this.data.searchHistory.slice(0, 12).map(srch => {
      const stu = srch.studentId ? this.findUserById(srch.studentId) : undefined;
      return {
        ...srch,
        studentName: stu?.name || srch.searchParameters.fullName || 'Guest Visitor',
        studentEmail: stu?.email || srch.searchParameters.email
      };
    });

    return {
      totalScholarships,
      activeScholarships,
      totalSearches,
      totalApplyClicks,
      totalStudents,
      popularScholarships,
      byType,
      recentSearches
    };
  }
}

export const db = new Database();
