-- Database Schema for ScholarFind (PostgreSQL / Supabase Compatible)
-- Automatically runnable for production deployment when DATABASE_URL is configured.

-- 1. Students Table
CREATE TABLE IF NOT EXISTS students (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    phone_number VARCHAR(32),
    date_of_birth DATE,
    gender VARCHAR(32),
    state VARCHAR(128),
    district VARCHAR(128),
    domicile VARCHAR(128),
    category VARCHAR(64),
    family_income NUMERIC(12, 2),
    income_certificate_available BOOLEAN DEFAULT FALSE,
    education_level VARCHAR(64),
    course VARCHAR(128),
    specialization VARCHAR(128),
    percentage NUMERIC(5, 2),
    college VARCHAR(255),
    current_year_of_study VARCHAR(32),
    passing_year INT,
    disability_status BOOLEAN DEFAULT FALSE,
    first_generation BOOLEAN DEFAULT FALSE,
    orphan_status BOOLEAN DEFAULT FALSE,
    single_parent BOOLEAN DEFAULT FALSE,
    minority_status BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. Scholarships Table
CREATE TABLE IF NOT EXISTS scholarships (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    provider VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    education_level JSONB NOT NULL DEFAULT '[]'::jsonb,
    courses JSONB NOT NULL DEFAULT '[]'::jsonb,
    states JSONB NOT NULL DEFAULT '[]'::jsonb,
    categories JSONB NOT NULL DEFAULT '[]'::jsonb,
    minimum_percentage NUMERIC(5, 2) DEFAULT 0,
    maximum_income NUMERIC(12, 2),
    gender_requirement VARCHAR(32) DEFAULT 'All',
    domicile_requirement JSONB NOT NULL DEFAULT '[]'::jsonb,
    award_amount VARCHAR(128) NOT NULL,
    award_amount_numeric NUMERIC(12, 2) DEFAULT 0,
    type VARCHAR(64) DEFAULT 'Government', -- Government, Private, Trust, Institutional
    scope VARCHAR(64) DEFAULT 'National',  -- National, State, International
    deadline DATE NOT NULL,
    application_url VARCHAR(512) NOT NULL,
    required_documents JSONB NOT NULL DEFAULT '[]'::jsonb,
    selection_process TEXT,
    eligibility_criteria JSONB NOT NULL DEFAULT '[]'::jsonb,
    requires_minority BOOLEAN DEFAULT FALSE,
    requires_disability BOOLEAN DEFAULT FALSE,
    requires_single_parent BOOLEAN DEFAULT FALSE,
    requires_first_gen BOOLEAN DEFAULT FALSE,
    status VARCHAR(32) DEFAULT 'Active',
    views_count INT DEFAULT 0,
    apply_clicks_count INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. Saved Scholarships Table
CREATE TABLE IF NOT EXISTS saved_scholarships (
    id VARCHAR(64) PRIMARY KEY,
    student_id VARCHAR(64) REFERENCES students(id) ON DELETE CASCADE,
    scholarship_id VARCHAR(64) REFERENCES scholarships(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(student_id, scholarship_id)
);

-- 4. Search History Table
CREATE TABLE IF NOT EXISTS search_history (
    id VARCHAR(64) PRIMARY KEY,
    student_id VARCHAR(64) REFERENCES students(id) ON DELETE SET NULL,
    search_parameters JSONB NOT NULL,
    result_count INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 5. Applications Tracked Table
CREATE TABLE IF NOT EXISTS applications_tracked (
    id VARCHAR(64) PRIMARY KEY,
    student_id VARCHAR(64) REFERENCES students(id) ON DELETE SET NULL,
    scholarship_id VARCHAR(64) REFERENCES scholarships(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create Indexes for performance
CREATE INDEX IF NOT EXISTS idx_scholarships_deadline ON scholarships(deadline);
CREATE INDEX IF NOT EXISTS idx_scholarships_status ON scholarships(status);
CREATE INDEX IF NOT EXISTS idx_saved_student ON saved_scholarships(student_id);
CREATE INDEX IF NOT EXISTS idx_search_student ON search_history(student_id);
