import { hashPassword } from 'better-auth/crypto';
import { Pool } from '@neondatabase/serverless';
import crypto from 'crypto';

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error('Missing DATABASE_URL');
  process.exit(1);
}

const ACCOUNTS = [
  {
    email: 'scanner@vignan.edu.in',
    employeeId: 'Scanner',
    password: process.env.SEED_SCANNER_PASSWORD || 'Scanner@123',
    name: 'CAMS Scanner Operator',
    initials: 'SC',
    role: 'ATTENDANCE_OPERATOR',
    roleTitle: 'Face Onboarding & Attendance Operator',
    department: 'Dept. of AI & DS',
    assignedSections: ['AI&DS-A', 'AI&DS-B', 'AI&DS-C'],
  },
  {
    email: 'r.srinivas@vignan.edu.in',
    employeeId: 'VIIT-CSE-0142',
    password: process.env.SEED_DEFAULT_PASSWORD || 'Vignan@2026',
    name: 'Dr. R. Srinivas',
    initials: 'RS',
    role: 'FACULTY',
    roleTitle: 'Professor & Course Coordinator',
    department: 'Dept. of CSE',
    assignedSections: ['CSE-A', 'CSE-B', 'CSE-C'],
  },
  {
    email: 'hod.cse@vignan.edu.in',
    employeeId: 'VIIT-CSE-0001',
    password: process.env.SEED_DEFAULT_PASSWORD || 'Vignan@2026',
    name: 'Dr. K. Madhavi',
    initials: 'KM',
    role: 'HOD',
    roleTitle: 'Head of Department · CSE',
    department: 'Dept. of CSE',
    assignedSections: ['CSE-A', 'CSE-B', 'CSE-C'],
  },
  {
    email: 'dean.academics@vignan.edu.in',
    employeeId: 'VIIT-ADMIN-0004',
    password: process.env.SEED_DEFAULT_PASSWORD || 'Vignan@2026',
    name: 'Dr. V. Narasimha',
    initials: 'VN',
    role: 'DEAN',
    roleTitle: 'Dean Academics',
    department: 'Academic Affairs',
    assignedSections: ['CSE-A', 'CSE-B', 'CSE-C', 'AI&DS-A', 'AI&DS-B', 'AI&DS-C'],
  },
  {
    email: 'auditor@vignan.edu.in',
    employeeId: 'VIIT-AUD-0012',
    password: process.env.SEED_DEFAULT_PASSWORD || 'Vignan@2026',
    name: 'S. Anitha Rao',
    initials: 'SA',
    role: 'AUDITOR',
    roleTitle: 'Institutional Auditor',
    department: 'Compliance & Audit',
    assignedSections: [],
  },
];

const pool = new Pool({ connectionString: DATABASE_URL });

for (const acc of ACCOUNTS) {
  const userId = `usr_${acc.employeeId.toLowerCase().replace(/[^a-z0-9]/g, '_')}`;
  const accountId = `acc_${acc.employeeId.toLowerCase().replace(/[^a-z0-9]/g, '_')}`;
  const passwordHash = await hashPassword(acc.password);

  await pool.query(
    `INSERT INTO "user" ("id", "name", "email", "emailVerified", "employeeId", "initials", "role", "roleTitle", "department", "assignedSections", "isActive")
     VALUES ($1, $2, $3, TRUE, $4, $5, $6, $7, $8, $9, TRUE)
     ON CONFLICT ("email") DO UPDATE SET
       "name" = EXCLUDED."name",
       "employeeId" = EXCLUDED."employeeId",
       "initials" = EXCLUDED."initials",
       "role" = EXCLUDED."role",
       "roleTitle" = EXCLUDED."roleTitle",
       "department" = EXCLUDED."department",
       "assignedSections" = EXCLUDED."assignedSections",
       "updatedAt" = CURRENT_TIMESTAMP`,
    [
      userId,
      acc.name,
      acc.email,
      acc.employeeId,
      acc.initials,
      acc.role,
      acc.roleTitle,
      acc.department,
      acc.assignedSections,
    ]
  );

  const existingAcc = await pool.query(
    `SELECT "id" FROM "account" WHERE "userId" = $1 AND "providerId" = 'credential'`,
    [userId]
  );

  if (existingAcc.rows.length === 0) {
    await pool.query(
      `INSERT INTO "account" ("id", "accountId", "providerId", "userId", "password")
       VALUES ($1, $2, 'credential', $3, $4)`,
      [accountId || crypto.randomUUID(), userId, userId, passwordHash]
    );
  } else {
    await pool.query(
      `UPDATE "account" SET "password" = $1, "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = $2`,
      [passwordHash, existingAcc.rows[0].id]
    );
  }
  console.log(`Seeded Better Auth user: ${acc.employeeId} (${acc.role})`);
}

await pool.end();
