// Storage utility for Vercel - uses in-memory storage
// For production, consider using Vercel KV or a database

interface UploadedFile {
  id: string;
  name: string;
  content: string;
  type: string;
  size: number;
  category?: string;
}

// In-memory storage (resets on cold start)
// For persistent storage, use Vercel KV or a database
let fileStorage: UploadedFile[] = [];

export const loadFiles = async (): Promise<UploadedFile[]> => {
  // In production, you might want to use Vercel KV:
  // const kv = await import('@vercel/kv');
  // const files = await kv.get<UploadedFile[]>('files') || [];
  // return files;
  
  return fileStorage;
};

export const saveFiles = async (files: UploadedFile[]): Promise<void> => {
  // In production, you might want to use Vercel KV:
  // const kv = await import('@vercel/kv');
  // await kv.set('files', files);
  
  fileStorage = files;
};

