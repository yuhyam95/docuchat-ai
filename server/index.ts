import express from 'express';
import cors from 'cors';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import fs from 'fs/promises';
import { convertBase64PdfToText } from './pdfConverter.js';
// Define UploadedFile interface locally to avoid import issues
interface UploadedFile {
  id: string;
  name: string;
  content: string;
  type: string;
  size: number;
  category?: string; // Optional category for organizing files
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;
const STORAGE_FILE = join(__dirname, 'storage', 'files.json');

// Middleware
app.use(cors());
app.use(express.json({ limit: '100mb' })); // Allow large file uploads

// Ensure storage directory exists
const ensureStorageDir = async () => {
  const storageDir = join(__dirname, 'storage');
  try {
    await fs.access(storageDir);
  } catch {
    await fs.mkdir(storageDir, { recursive: true });
  }
};

// Initialize storage file if it doesn't exist
const initStorageFile = async () => {
  try {
    await fs.access(STORAGE_FILE);
  } catch {
    await fs.writeFile(STORAGE_FILE, JSON.stringify({ files: [] }), 'utf-8');
  }
};

// Load files from storage
const loadFiles = async (): Promise<UploadedFile[]> => {
  try {
    const data = await fs.readFile(STORAGE_FILE, 'utf-8');
    const parsed = JSON.parse(data);
    return parsed.files || [];
  } catch (error) {
    console.error('Error loading files:', error);
    return [];
  }
};

// Save files to storage
const saveFiles = async (files: UploadedFile[]): Promise<void> => {
  try {
    await fs.writeFile(STORAGE_FILE, JSON.stringify({ files }, null, 2), 'utf-8');
  } catch (error) {
    console.error('Error saving files:', error);
    throw error;
  }
};

// API Routes

// GET /api/files - Get all files
app.get('/api/files', async (req, res) => {
  try {
    const files = await loadFiles();
    res.json({ files });
  } catch (error) {
    console.error('Error getting files:', error);
    res.status(500).json({ error: 'Failed to load files' });
  }
});

// POST /api/files - Save files
app.post('/api/files', async (req, res) => {
  try {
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
  } catch (error) {
    console.error('Error saving files:', error);
    res.status(500).json({ error: 'Failed to save files' });
  }
});

// DELETE /api/files/:id - Delete a specific file
app.delete('/api/files/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const files = await loadFiles();
    const filtered = files.filter(f => f.id !== id);
    
    await saveFiles(filtered);
    res.json({ success: true, deleted: files.length - filtered.length });
  } catch (error) {
    console.error('Error deleting file:', error);
    res.status(500).json({ error: 'Failed to delete file' });
  }
});

// DELETE /api/files - Clear all files
app.delete('/api/files', async (req, res) => {
  try {
    await saveFiles([]);
    res.json({ success: true });
  } catch (error) {
    console.error('Error clearing files:', error);
    res.status(500).json({ error: 'Failed to clear files' });
  }
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Initialize and start server
const startServer = async () => {
  await ensureStorageDir();
  await initStorageFile();
  
  app.listen(PORT, () => {
    console.log(`🚀 Backend server running on http://localhost:${PORT}`);
    console.log(`📁 Storage location: ${STORAGE_FILE}`);
  });
};

startServer().catch(console.error);

