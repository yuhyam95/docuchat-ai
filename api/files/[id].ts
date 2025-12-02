import type { VercelRequest, VercelResponse } from '@vercel/node';
import { loadFiles, saveFiles } from '../storage';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Enable CORS
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  try {
    if (req.method === 'DELETE') {
      // DELETE /api/files/:id - Delete a specific file
      const { id } = req.query;
      
      if (!id || typeof id !== 'string') {
        return res.status(400).json({ error: 'File ID is required' });
      }

      const files = await loadFiles();
      const filtered = files.filter(f => f.id !== id);

      await saveFiles(filtered);
      res.json({ success: true, deleted: files.length - filtered.length });
    } else {
      res.status(405).json({ error: 'Method not allowed' });
    }
  } catch (error) {
    console.error('Error deleting file:', error);
    res.status(500).json({ error: 'Failed to delete file' });
  }
}

