import type { VercelRequest, VercelResponse } from '@vercel/node';
import { loadFiles, saveFiles } from './storage';
import pdf from 'pdf-parse';
import { Buffer } from 'buffer';

// PDF conversion utility (inline to avoid import issues)
const convertBase64PdfToText = async (base64String: string): Promise<string> => {
  try {
    const pdfBuffer = Buffer.from(base64String, 'base64');
    const data = await pdf(pdfBuffer);
    let text = data.text || '';
    text = text
      .replace(/\n{3,}/g, '\n\n')
      .replace(/[ \t]+/g, ' ')
      .trim();
    return text;
  } catch (error) {
    console.error('Error converting base64 PDF to text:', error);
    throw error;
  }
};

interface UploadedFile {
  id: string;
  name: string;
  content: string;
  type: string;
  size: number;
  category?: string;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Enable CORS
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  try {
    if (req.method === 'GET') {
      // GET /api/files - Get all files
      const files = await loadFiles();
      res.json({ files });
    } else if (req.method === 'POST') {
      // POST /api/files - Save files
      const { files } = req.body;

      if (!Array.isArray(files)) {
        return res.status(400).json({ error: 'Files must be an array' });
      }

      // Process files: convert PDFs to text for faster processing
      const processedFiles = await Promise.all(
        files.map(async (file: any) => {
          // Validate file structure
          if (!file.id || !file.name || file.content === undefined || !file.type || typeof file.size !== 'number') {
            return null;
          }

          // If it's a PDF, convert to text
          if (file.type === 'application/pdf' && file.content) {
            try {
              console.log(`Converting PDF "${file.name}" to text...`);
              const startTime = Date.now();
              const textContent = await convertBase64PdfToText(file.content);
              const conversionTime = Date.now() - startTime;
              console.log(`✅ Converted "${file.name}" to text in ${conversionTime}ms (${textContent.length} chars)`);

              // Update file to be text instead of PDF
              return {
                ...file,
                content: textContent,
                type: 'text/plain',
                name: file.name.replace(/\.pdf$/i, '.txt') // Change extension to .txt
              };
            } catch (error) {
              console.error(`Failed to convert PDF "${file.name}":`, error);
              // Return original file if conversion fails (fallback)
              return file;
            }
          }

          return file;
        })
      );

      // Filter out null values (invalid files)
      const validFiles = processedFiles.filter((file): file is UploadedFile => file !== null);

      await saveFiles(validFiles);
      res.json({ success: true, count: validFiles.length });
    } else if (req.method === 'DELETE') {
      // DELETE /api/files - Clear all files
      await saveFiles([]);
      res.json({ success: true });
    } else {
      res.status(405).json({ error: 'Method not allowed' });
    }
  } catch (error) {
    console.error('Error in files API:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}

