# ScholarFind — Scholarship Eligibility Finder Web Application

A modern, responsive, full-stack application that allows students to enter their personal, academic, financial, and demographic profile, connects to a **configurable LIVE Scholarship API adapter**, and dynamically determines scholarship eligibility using an itemized matching engine.

---

## 1. Core Architecture

The system is structured as a decoupled full-stack application:

```
Student (Browser)
   ↓ [React Hook Form + Zod Client Validation]
Express Backend (/api/eligibility/check)
   ↓
ScholarshipApiService Adapter
   ↓
[Configurable External Live API: SCHOLARSHIP_API_URL + SCHOLARSHIP_API_KEY]
   ↓ (Normalized Scholarship Schema)
Eligibility Matching Engine
   ↓ (Calculates mandatory criteria, match %, itemized reasons)
Results Output:
   • Total eligible count
   • Eligible scholarship cards with badges
   • Itemized "Why you are eligible" bulleted proof
   • Near-miss suggestions if criteria incomplete
```

---

## 2. API Endpoints

### Get All Scholarships
```http
GET /api/scholarships
```
**Query Parameters (optional):**
- `educationLevel` (e.g. `Undergraduate`, `Postgraduate`, `Class 12`)
- `course` (e.g. `Computer Science`, `Engineering`)
- `state` (e.g. `Maharashtra`, `Karnataka`)
- `category` (e.g. `General`, `OBC`, `SC`, `ST`, `EWS`)
- `type` (e.g. `Government`, `Private`, `Trust`)
- `scope` (e.g. `National`, `State`, `International`)
- `q` (search keywords)

### Get Scholarship Details
```http
GET /api/scholarships/:id
```
Returns complete scholarship details including documents required, selection process, and application link. Automatically tracks view count.

### Check Eligibility (Core Matching API)
```http
POST /api/eligibility/check
Content-Type: application/json
```
**Request Body:**
```json
{
  "fullName": "Aarav Sharma",
  "dateOfBirth": "2004-05-14",
  "gender": "Male",
  "email": "aarav.sharma@example.com",
  "phoneNumber": "9876543210",
  "educationLevel": "Undergraduate",
  "course": "Computer Science",
  "specialization": "Software Engineering",
  "percentage": 84,
  "passingYear": 2026,
  "college": "National Institute of Technology",
  "currentYearOfStudy": "3rd Year",
  "familyIncome": 320000,
  "incomeCertificateAvailable": true,
  "state": "Maharashtra",
  "district": "Pune",
  "domicileState": "Maharashtra",
  "socialCategory": "General",
  "minorityStatus": false,
  "disabilityStatus": false,
  "firstGenerationStudent": true,
  "orphanStatus": false,
  "singleParentHousehold": false
}
```

**Response Body:**
```json
{
  "totalEvaluated": 12,
  "eligibleCount": 3,
  "eligibleScholarships": [
    {
      "scholarship": {
        "id": "sch_pm_merit_01",
        "name": "Central Sector Scheme of Scholarships for College and University Students",
        "provider": "Department of Higher Education, Ministry of Education",
        "awardAmount": "₹20,000 / year",
        "applicationDeadline": "2026-11-30",
        "applicationUrl": "https://scholarships.gov.in"
      },
      "eligible": true,
      "matchPercentage": 95,
      "reasons": [
        "Student is in Undergraduate, matching the required education tier (Undergraduate, Postgraduate)",
        "Academic score of 84% satisfies the minimum requirement of 80%",
        "Annual family income (₹3,20,000) is within the permissible limit of ₹4,50,000",
        "Open to all genders",
        "Open to students of all social categories",
        "Nationwide eligibility across all states and union territories"
      ],
      "missingRequirements": []
    }
  ],
  "nearMissScholarships": []
}
```

### Authentication Endpoints
- `POST /api/auth/register` — Register student account
- `POST /api/auth/login` — Sign in student
- `POST /api/admin/login` — Sign in administrator
- `GET /api/auth/me` — Retrieve current authenticated session
- `PUT /api/auth/profile` — Update saved student profile

### Student Interactions
- `GET /api/student/saved` — List saved scholarships
- `POST /api/student/saved/toggle` — Save/unsave a scholarship
- `GET /api/student/searches` — Search history
- `POST /api/student/apply-track` — Track official application outbound click

### Admin Management
- `GET /api/admin/metrics` — Aggregate search and view analytics
- `POST /api/admin/scholarships` — Add new scholarship
- `PUT /api/admin/scholarships/:id` — Update scholarship
- `DELETE /api/admin/scholarships/:id` — Delete scholarship

---

## 3. Environment Variables Configuration

The application is configured via environment variables. See `.env.example`:

```env
# Configurable External Live Scholarship REST API
SCHOLARSHIP_API_URL="https://api.example.com/scholarships"

# External API Secret Key (kept strictly server-side)
SCHOLARSHIP_API_KEY="your-secret-api-key"

# Database Connection (PostgreSQL / Supabase)
DATABASE_URL="postgresql://user:password@host:5432/scholarfind"

# JWT / Token Signature Secret
AUTH_SECRET="secure-random-secret-key"

# Development Mock Data Mode
# "true" allows testing with realistic seeded data when no external API is present.
# "false" strictly enforces external live API connection.
USE_MOCK_DATA="true"
```

---

## 4. Default Administrative Account

To access the Admin Dashboard:
- **Email:** `thopateatharva401@gmail.com`
- **Password:** `Atharva@1234`
