import { toNodeHandler } from 'better-auth/node';
import type { IncomingMessage, ServerResponse } from 'http';
import { auth } from '../_lib/auth';
import { prisma } from '../_lib/prisma';

const ALLOWED_ORIGINS = [
  'https://cams-web-app.vercel.app',
  'https://cams-2f532.web.app',
  'https://cams-2f532.firebaseapp.com',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
];

function applyCors(req: IncomingMessage, res: ServerResponse): void {
  const origin = req.headers.origin;
  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Cache-Control', 'no-store');
}

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const existingBody = (req as IncomingMessage & { body?: unknown }).body;
  if (existingBody && typeof existingBody === 'object') {
    return existingBody as Record<string, unknown>;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
}

const nodeHandler = toNodeHandler(auth);

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  applyCors(req, res);

  if (req.method === 'OPTIONS') {
    res.statusCode = 200;
    res.end();
    return;
  }

  const url = req.url || '';

  // Custom identifier login: resolves Employee ID (e.g. "Scanner", "VIIT-CSE-0142") or email
  // and delegates to Better Auth's signInEmail with full scrypt verification & HttpOnly session cookie.
  if (req.method === 'POST' && url.includes('/api/auth/identifier-sign-in')) {
    try {
      const body = await readJsonBody(req);
      const identifier = String(body.identifier || '').trim();
      const password = String(body.password || '');

      if (!identifier || !password) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: 'Enter both username and password.' }));
        return;
      }

      const lower = identifier.toLowerCase();
      const dbUser = await prisma.user.findFirst({
        where: {
          OR: [
            { email: { equals: lower, mode: 'insensitive' } },
            { employeeId: { equals: identifier, mode: 'insensitive' } },
          ],
        },
        select: {
          id: true,
          email: true,
          isActive: true,
          role: true,
          assignedSections: true,
          department: true,
        },
      });

      if (!dbUser) {
        res.statusCode = 401;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: 'Invalid username or password. Please check your credentials.' }));
        return;
      }

      if (!dbUser.isActive) {
        res.statusCode = 403;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: 'Account is deactivated. Contact System Administrator.' }));
        return;
      }

      const authRes = await auth.api.signInEmail({
        body: {
          email: dbUser.email,
          password,
        },
        asResponse: true,
        headers: new Headers(
          Object.entries(req.headers)
            .filter(([, v]) => typeof v === 'string')
            .map(([k, v]) => [k, v as string])
        ),
      });

      const setCookies = authRes.headers.getSetCookie?.() ?? [];
      if (setCookies.length > 0) {
        res.setHeader('Set-Cookie', setCookies);
      }

      const responseText = await authRes.text();
      res.statusCode = authRes.status;
      res.setHeader('Content-Type', 'application/json');

      if (authRes.ok) {
        await prisma.auditLog.create({
          data: {
            actorUserId: dbUser.id,
            actorRole: dbUser.role,
            action: 'AUTH_SIGN_IN',
            targetType: 'session',
            targetId: dbUser.id,
            department: dbUser.department,
            details: { method: 'better-auth', identifier },
          },
        });
      }

      res.end(responseText);
      return;
    } catch (err) {
      res.statusCode = 401;
      res.setHeader('Content-Type', 'application/json');
      res.end(
        JSON.stringify({
          error:
            err instanceof Error && err.message
              ? err.message
              : 'Invalid username or password.',
        })
      );
      return;
    }
  }

  return nodeHandler(req, res);
}
