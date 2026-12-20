import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { prisma } from './prisma';

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: 'postgresql',
  }),
  secret: process.env.BETTER_AUTH_SECRET || 'cams-dev-fallback-secret-change-in-prod',
  baseURL: process.env.BETTER_AUTH_URL || 'https://cams-web-app.vercel.app',
  trustedOrigins: [
    'https://cams-web-app.vercel.app',
    'https://cams-2f532.web.app',
    'https://cams-2f532.firebaseapp.com',
    'http://localhost:5173',
    'http://127.0.0.1:5173',
  ],
  emailAndPassword: {
    enabled: true,
    autoSignIn: true,
    minPasswordLength: 6,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24,
    cookieCache: {
      enabled: true,
      maxAge: 60 * 5,
    },
  },
  user: {
    additionalFields: {
      employeeId: {
        type: 'string',
        required: false,
      },
      initials: {
        type: 'string',
        required: false,
        defaultValue: 'US',
      },
      role: {
        type: 'string',
        required: false,
        defaultValue: 'FACULTY',
      },
      roleTitle: {
        type: 'string',
        required: false,
        defaultValue: 'Faculty Member',
      },
      department: {
        type: 'string',
        required: false,
        defaultValue: 'Unassigned',
      },
      assignedSections: {
        type: 'string[]',
        required: false,
        defaultValue: [],
      },
      isActive: {
        type: 'boolean',
        required: false,
        defaultValue: true,
      },
    },
  },
});
