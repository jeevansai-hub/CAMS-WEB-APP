import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { IncomingMessage, ServerResponse } from 'http';

interface VercelLikeRequest extends IncomingMessage {
  body?: unknown;
  method?: string;
}

interface VercelLikeResponse extends ServerResponse {
  status: (code: number) => VercelLikeResponse;
  json: (data: unknown) => void;
}

interface UploadBatchItem {
  key: string;
  contentType?: string;
}

interface PresignRequestBody {
  action?: 'upload-batch' | 'read';
  items?: UploadBatchItem[];
  keys?: string[];
  expiresIn?: number;
}

const ALLOWED_ORIGINS = [
  'https://cams-web-app.vercel.app',
  'https://cams-2f532.web.app',
  'https://cams-2f532.firebaseapp.com',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
];

function applyCors(req: VercelLikeRequest, res: VercelLikeResponse): void {
  const origin = req.headers.origin;
  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  } else {
    res.setHeader('Access-Control-Allow-Origin', '*');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Cache-Control', 'no-store');
}

function getR2Config() {
  const accountId = process.env.R2_ACCOUNT_ID?.trim() || '';
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim() || '';
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim() || '';
  const bucketName = process.env.R2_BUCKET_NAME?.trim() || '';

  return {
    accountId,
    accessKeyId,
    secretAccessKey,
    bucketName,
    configured: Boolean(accountId && accessKeyId && secretAccessKey && bucketName),
  };
}

function isSafeObjectKey(key: string): boolean {
  return (
    typeof key === 'string' &&
    key.length > 0 &&
    key.length <= 512 &&
    !key.startsWith('/') &&
    !key.includes('..') &&
    /^[a-zA-Z0-9/_\-.]+$/.test(key)
  );
}

async function readJsonBody(req: VercelLikeRequest): Promise<PresignRequestBody> {
  if (req.body && typeof req.body === 'object') {
    return req.body as PresignRequestBody;
  }
  if (typeof req.body === 'string' && req.body.trim()) {
    return JSON.parse(req.body) as PresignRequestBody;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  return JSON.parse(raw) as PresignRequestBody;
}

export default async function handler(req: VercelLikeRequest, res: VercelLikeResponse) {
  applyCors(req, res);

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  const config = getR2Config();

  if (req.method === 'GET') {
    res.status(200).json({
      configured: config.configured,
      bucketName: config.bucketName || null,
      endpointConfigured: Boolean(config.accountId),
      provider: 'cloudflare-r2',
    });
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  if (!config.configured) {
    res.status(503).json({
      configured: false,
      error:
        'Cloudflare R2 credentials are not configured yet (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME).',
    });
    return;
  }

  try {
    const body = await readJsonBody(req);
    const s3Client = new S3Client({
      region: 'auto',
      endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
    });

    if (body.action === 'upload-batch') {
      const items = Array.isArray(body.items) ? body.items.slice(0, 10) : [];
      if (items.length === 0) {
        res.status(400).json({ error: 'items array is required for upload-batch' });
        return;
      }

      const uploadExpiresIn = 900; // 15 minutes for direct browser PUT
      const readExpiresIn = Math.min(Math.max(Number(body.expiresIn) || 604800, 60), 604800);

      const signedItems = await Promise.all(
        items.map(async (item) => {
          if (!isSafeObjectKey(item.key)) {
            throw new Error(`Invalid object key: ${String(item.key)}`);
          }
          const contentType = item.contentType || 'image/png';
          const putCmd = new PutObjectCommand({
            Bucket: config.bucketName,
            Key: item.key,
            ContentType: contentType,
          });
          const getCmd = new GetObjectCommand({
            Bucket: config.bucketName,
            Key: item.key,
          });

          const [uploadUrl, readUrl] = await Promise.all([
            getSignedUrl(s3Client, putCmd, { expiresIn: uploadExpiresIn }),
            getSignedUrl(s3Client, getCmd, { expiresIn: readExpiresIn }),
          ]);

          return {
            key: item.key,
            contentType,
            uploadUrl,
            readUrl,
            uploadExpiresIn,
            readExpiresIn,
          };
        })
      );

      res.status(200).json({
        configured: true,
        provider: 'cloudflare-r2',
        bucketName: config.bucketName,
        items: signedItems,
      });
      return;
    }

    if (body.action === 'read') {
      const keys = Array.isArray(body.keys) ? body.keys.slice(0, 20) : [];
      if (keys.length === 0) {
        res.status(400).json({ error: 'keys array is required for read' });
        return;
      }
      const readExpiresIn = Math.min(Math.max(Number(body.expiresIn) || 900, 60), 604800);

      const signedItems = await Promise.all(
        keys.map(async (key) => {
          if (!isSafeObjectKey(key)) {
            throw new Error(`Invalid object key: ${String(key)}`);
          }
          const getCmd = new GetObjectCommand({
            Bucket: config.bucketName,
            Key: key,
          });
          const readUrl = await getSignedUrl(s3Client, getCmd, { expiresIn: readExpiresIn });
          return {
            key,
            readUrl,
            expiresIn: readExpiresIn,
          };
        })
      );

      res.status(200).json({
        configured: true,
        provider: 'cloudflare-r2',
        bucketName: config.bucketName,
        items: signedItems,
      });
      return;
    }

    res.status(400).json({ error: 'Unsupported action. Use upload-batch or read.' });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to sign R2 URL';
    res.status(500).json({ configured: true, error: message });
  }
}
