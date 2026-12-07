import { promises as fs } from 'fs';
import path from 'path';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import download from 'download';
import { generateFilename } from './UtilService';

const { S3_KEY, S3_SECRET, S3_BUCKET, UPLOAD_DIR } = process.env;
export const hasS3 = S3_KEY && S3_SECRET && S3_BUCKET;

// When UPLOAD_DIR is set, files are written there (served as cdn.surge.fm by
// the web server). Otherwise they go to the S3-compatible bucket.
export const hasStorage = Boolean(UPLOAD_DIR || hasS3);

export const s3 = hasS3 ? new S3Client({
  // The key apiVersion is no longer supported in v3, and can be removed.
  // @deprecated The client uses the "latest" apiVersion.
  apiVersion: '2006-03-01',

  endpoint: 'https://sfo3.digitaloceanspaces.com',
  region: 'sfo3',

  credentials: {
    accessKeyId: process.env.S3_KEY,
    secretAccessKey: process.env.S3_SECRET,
  },
}) : null;

export async function saveFile(filename: string, body: Buffer): Promise<string> {
  if (UPLOAD_DIR) {
    const name = path.basename(filename); // generated names are flat; never allow paths
    const target = path.join(UPLOAD_DIR, name);
    const tmp = `${target}.tmp-${process.pid}`;
    await fs.writeFile(tmp, body, { mode: 0o644 });
    await fs.rename(tmp, target);
    return name;
  }

  await s3.send(
    new PutObjectCommand({
      Bucket: S3_BUCKET,
      Key: filename,
      Body: body,
      ACL: 'public-read',
      StorageClass: 'INTELLIGENT_TIERING',
    }),
  );
  return filename;
}

export const uploadFromUrl = async (url: string, extension: string): Promise<string> => {
  if (!hasStorage) return;
  const filename = generateFilename({ originalname: extension });
  const buffer = await download(url, 'dist');
  return saveFile(filename, buffer);
};
