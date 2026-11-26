import { Router } from 'express';
import type { Request, Response } from 'express';
import { db } from '../db.ts';
import { scholarshipApiService } from '../services/scholarshipApiService.ts';
import { eligibilityEngine } from '../services/eligibilityEngine.ts';
import { authService, requireAuth, requireAdmin } from '../services/authService.ts';
import { supabaseService } from '../services/supabaseService.ts';
import type { TokenPayload } from '../services/authService.ts';
import type { StudentProfile } from '../types.ts';

const router = Router();

// 1. Health & Connection Status
router.get('/health', (req: Request, res: Response) => {
  const apiStatus = scholarshipApiService.getStatus();
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    apiStatus
  });
});

// 2. Get All Scholarships (normalized, filterable)
router.get('/scholarships', async (req: Request, res: Response) => {
  try {
    const { educationLevel, course, state, category, type, scope, q } = req.query;

    const scholarships = await scholarshipApiService.getScholarships({
      educationLevel: educationLevel as string,
      course: course as string,
      state: state as string,
      category: category as string,
      type: type as string,
      scope: scope as string,
      q: q as string
    });

    res.json({
      count: scholarships.length,
      scholarships
    });
  } catch (err: any) {
    console.error('Error fetching scholarships:', err);
    res.status(500).json({
      error: 'We couldn’t connect to the scholarship database right now. Please try again in a few minutes.',
      details: process.env.NODE_ENV !== 'production' ? err.message : undefined
    });
  }
});

// 3. Get Single Scholarship by ID
router.get('/scholarships/:id', async (req: Request, res: Response) => {
  try {
    const id = req.params.id;
    const scholarship = await scholarshipApiService.getScholarshipById(id);

    if (!scholarship) {
      res.status(404).json({ error: 'Scholarship not found' });
      return;
    }

    // Increment views & log user activity asynchronously
    const viewer = authService.extractUser(req);
    db.incrementViews(id, viewer?.userId);

    res.json({ scholarship });
  } catch (err: any) {
    console.error('Error retrieving scholarship:', err);
    res.status(500).json({ error: 'Failed to retrieve scholarship details.' });
  }
});

// 4. POST /api/eligibility/check - Core Matching Endpoint + Supabase Student Form Persistence
router.post('/eligibility/check', async (req: Request, res: Response) => {
  try {
    const student: StudentProfile = req.body;

    // Validate minimal mandatory criteria exist
    const pct = Number(student?.percentage);
    const inc = Number(student?.familyIncome);
    if (
      !student ||
      typeof student.educationLevel !== 'string' ||
      !student.educationLevel.trim() ||
      student.percentage === undefined ||
      student.percentage === null ||
      Number.isNaN(pct) ||
      student.familyIncome === undefined ||
      student.familyIncome === null ||
      Number.isNaN(inc)
    ) {
      res.status(400).json({
        error: 'Missing required academic or financial information for eligibility determination.'
      });
      return;
    }

    // 1. Fetch available scholarships from live API adapter
    const allScholarships = await scholarshipApiService.getScholarships();

    // 2. Compare student profile against all scholarships using Eligibility Matching Engine
    const evaluation = eligibilityEngine.evaluateAll(student, allScholarships);

    // 3. Check for logged in student to associate search history
    const user = authService.extractUser(req);
    db.recordSearch(student, evaluation.eligibleCount, user?.userId);

    // If logged in student, also update their stored profile
    if (user && user.role === 'student') {
      try {
        const updatedUser = db.updateStudentProfile(user.userId, student);
        void supabaseService.upsertStudentAccount(updatedUser);
      } catch {
        // non-blocking
      }
    }

    // 4. Persist student form submission to Supabase
    const matchedIds = evaluation.eligibleResults.map(r => r.scholarship.id);
    const supaResult = await supabaseService.saveStudentSubmission(
      student,
      evaluation.eligibleCount,
      matchedIds,
      user?.userId
    );
    if (!supaResult.saved && supaResult.error && supaResult.error !== 'Supabase is not configured') {
      console.warn('Supabase student submission sync notice:', supaResult.error);
    }

    res.json({
      totalEvaluated: allScholarships.length,
      eligibleCount: evaluation.eligibleCount,
      eligibleScholarships: evaluation.eligibleResults,
      nearMissScholarships: evaluation.ineligibleResults.slice(0, 5), // Provide helpful alternatives
      apiStatus: scholarshipApiService.getStatus(),
      supabaseSaved: supaResult.saved
    });
  } catch (err: any) {
    console.error('Eligibility check error:', err);
    res.status(500).json({
      error: 'We couldn’t connect to the scholarship database right now. Please try again in a few minutes.',
      details: process.env.NODE_ENV !== 'production' ? err.message : undefined
    });
  }
});

// 5. Authentication: Register
router.post('/auth/register', (req: Request, res: Response) => {
  try {
    const { name, email, password, phone } = req.body;
    if (!name || !email || !password) {
      res.status(400).json({ error: 'Name, email, and password are required.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters long.' });
      return;
    }

    const newUser = db.registerUser(name, email, password, phone, 'student');
    void supabaseService.upsertStudentAccount(newUser);
    const token = authService.generateToken(newUser);

    res.status(201).json({
      message: 'Registration successful',
      token,
      user: {
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        phone: newUser.phone,
        role: newUser.role
      }
    });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// 6. Authentication: Login
router.post('/auth/login', (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const user = db.findUserByEmail(email);
    if (!user || !db.verifyPassword(user, password)) {
      res.status(401).json({ error: 'Invalid email address or password.' });
      return;
    }

    if (user.role === 'student') {
      db.recordLogin(user.id);
    }

    const token = authService.generateToken(user);
    res.json({
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone || user.profile?.phoneNumber,
        role: user.role,
        profile: user.profile
      }
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Login failed. Please try again.' });
  }
});

// 7. Authentication: Admin Login
router.post('/admin/login', (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const user = db.findUserByEmail(email);
    if (!user || user.role !== 'admin' || !db.verifyPassword(user, password)) {
      res.status(401).json({ error: 'Invalid administrative credentials.' });
      return;
    }

    const token = authService.generateToken(user);
    res.json({
      message: 'Admin authorization granted',
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role
      }
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Admin login failed.' });
  }
});

// 7a. Password Recovery: Request OTP to Phone
router.post('/auth/forgot-password/request', (req: Request, res: Response) => {
  try {
    const { identifier, role } = req.body;
    if (!identifier || typeof identifier !== 'string' || !identifier.trim()) {
      res.status(400).json({ error: 'Please enter your registered mobile phone number or email address.' });
      return;
    }

    const result = db.requestPasswordResetOtp(identifier, role);
    res.json({
      success: true,
      message: `A 6-digit verification code has been dispatched to ${result.maskedPhone}.`,
      maskedPhone: result.maskedPhone,
      maskedEmail: result.maskedEmail,
      code: result.code, // Returned for instant verification & simulation in demo environment
      role: result.user.role
    });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// 7b. Password Recovery: Reset with OTP
router.post('/auth/forgot-password/reset', (req: Request, res: Response) => {
  try {
    const { identifier, code, newPassword } = req.body;
    if (!identifier || !code || !newPassword) {
      res.status(400).json({ error: 'Identifier, verification code, and new password are required.' });
      return;
    }

    const user = db.resetPasswordWithOtp(identifier, code, newPassword);
    const token = authService.generateToken(user);

    res.json({
      success: true,
      message: 'Password successfully reset. You are now logged in.',
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone || user.profile?.phoneNumber,
        role: user.role,
        profile: user.profile
      }
    });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// 8. Auth Me (Current User)
router.get('/auth/me', (req: Request, res: Response) => {
  const userPayload = authService.extractUser(req);
  if (!userPayload) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }
  const user = db.findUserById(userPayload.userId);
  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }

  const savedCount = db.getSavedScholarships(user.id).length;
  const appliedCount = db.getAppliedScholarships(user.id).length;

  res.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone || user.profile?.phoneNumber,
      role: user.role,
      profile: user.profile
    },
    savedCount,
    appliedCount
  });
});

// 9. Update Student Profile
router.put('/auth/profile', requireAuth, async (req: Request & { user?: TokenPayload }, res: Response) => {
  try {
    const studentProfile: StudentProfile = req.body;
    const updatedUser = db.updateStudentProfile(req.user!.userId, studentProfile);
    void supabaseService.upsertStudentAccount(updatedUser);
    void supabaseService.saveStudentSubmission(studentProfile, 0, [], updatedUser.id);
    res.json({
      message: 'Profile updated successfully',
      profile: updatedUser.profile
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to update profile' });
  }
});

// 10. Saved Scholarships
router.get('/student/saved', requireAuth, (req: Request & { user?: TokenPayload }, res: Response) => {
  const saved = db.getSavedScholarships(req.user!.userId);
  res.json({ saved });
});

router.post('/student/saved/toggle', requireAuth, (req: Request & { user?: TokenPayload }, res: Response) => {
  const { scholarshipId } = req.body;
  if (!scholarshipId) {
    res.status(400).json({ error: 'scholarshipId is required' });
    return;
  }
  const result = db.toggleSavedScholarship(req.user!.userId, scholarshipId);
  res.json(result);
});

// 11. Student Search History & Applications
router.get('/student/searches', (req: Request, res: Response) => {
  const user = authService.extractUser(req);
  const searches = db.getSearchHistory(user?.userId);
  res.json({ searches });
});

router.get('/student/applied', requireAuth, (req: Request & { user?: TokenPayload }, res: Response) => {
  const applied = db.getAppliedScholarships(req.user!.userId);
  res.json({ applied });
});

router.post('/student/apply-track', (req: Request, res: Response) => {
  const { scholarshipId } = req.body;
  const user = authService.extractUser(req);
  if (scholarshipId) {
    db.recordApplyClick(scholarshipId, user?.userId);
  }
  res.json({ tracked: true });
});

// 12. Admin Endpoints
router.get('/admin/metrics', requireAdmin, async (req: Request, res: Response) => {
  const metrics = db.getAdminMetrics();
  const apiStatus = scholarshipApiService.getStatus();
  const supabaseStatus = await supabaseService.getStatus();
  res.json({
    metrics,
    apiStatus,
    supabaseStatus
  });
});

router.get('/admin/supabase/submissions', requireAdmin, async (req: Request, res: Response) => {
  try {
    const supabaseStatus = await supabaseService.getStatus();
    const supaData = await supabaseService.getSubmissions(100);

    // Fall back to local searchHistory form submissions if service_role read is not configured
    const localSubmissions = db.getSearchHistory().map(h => {
      const stu = h.studentId ? db.findUserById(h.studentId) : undefined;
      const p = h.searchParameters;
      return {
        id: h.id,
        student_id: h.studentId || null,
        full_name: p.fullName || stu?.name || 'Student Applicant',
        date_of_birth: p.dateOfBirth || null,
        gender: p.gender || null,
        email: p.email || stu?.email || 'Not provided',
        phone_number: p.phoneNumber || stu?.phone || null,
        education_level: p.educationLevel || 'Undergraduate',
        course: p.course || null,
        specialization: p.specialization || null,
        percentage: p.percentage ?? null,
        passing_year: p.passingYear ?? null,
        college: p.college || null,
        current_year_of_study: p.currentYearOfStudy || null,
        family_income: p.familyIncome ?? null,
        income_certificate_available: p.incomeCertificateAvailable ?? false,
        state: p.state || null,
        district: p.district || null,
        domicile_state: p.domicileState || null,
        social_category: p.socialCategory || null,
        minority_status: p.minorityStatus ?? false,
        disability_status: p.disabilityStatus ?? false,
        first_generation_student: p.firstGenerationStudent ?? false,
        orphan_status: p.orphanStatus ?? false,
        single_parent_household: p.singleParentHousehold ?? false,
        eligible_count: h.resultCount,
        matched_scholarship_ids: [],
        created_at: h.createdAt
      };
    });

    res.json({
      supabaseStatus,
      source: supaData.source,
      submissions: supaData.source === 'supabase' ? supaData.submissions : localSubmissions,
      readNotice: supaData.error || null
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch student form submissions.' });
  }
});

router.get('/admin/students', requireAdmin, (req: Request, res: Response) => {
  try {
    const students = db.getAllRegisteredStudents();
    res.json({
      count: students.length,
      students
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch registered students.' });
  }
});

router.get('/admin/activity', requireAdmin, (req: Request, res: Response) => {
  try {
    const { studentId, action, limit } = req.query;
    const activities = db.getActivityLogs({
      studentId: studentId as string | undefined,
      action: action as string | undefined,
      limit: limit ? Number(limit) : 100
    });
    res.json({
      count: activities.length,
      activities
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch user activity logs.' });
  }
});

router.post('/admin/scholarships', requireAdmin, (req: Request, res: Response) => {
  try {
    const newScholarship = db.addScholarship(req.body);
    res.status(201).json({ scholarship: newScholarship });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.put('/admin/scholarships/:id', requireAdmin, (req: Request, res: Response) => {
  try {
    const updated = db.updateScholarship(req.params.id, req.body);
    res.json({ scholarship: updated });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.delete('/admin/scholarships/:id', requireAdmin, (req: Request, res: Response) => {
  try {
    const deleted = db.deleteScholarship(req.params.id);
    res.json({ success: deleted });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
