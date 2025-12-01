import fs from 'fs/promises';
import { fileURLToPath } from 'url';
import { dirname, join, basename } from 'path';
import { readFileSync } from 'fs';
import { convertPdfToText } from './pdfConverter.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const STORAGE_FILE = join(__dirname, 'storage', 'files.json');
const STORAGE_DIR = join(__dirname, 'storage');

interface UploadedFile {
  id: string;
  name: string;
  content: string;
  type: string;
  size: number;
}

// Load existing files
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

// Save files
const saveFiles = async (files: UploadedFile[]): Promise<void> => {
  await fs.writeFile(STORAGE_FILE, JSON.stringify({ files }, null, 2), 'utf-8');
};

// Import a file from the storage directory
const importFile = async (filename: string): Promise<void> => {
  const filePath = join(STORAGE_DIR, filename);
  
  try {
    // Check if file exists
    await fs.access(filePath);
    
    // Read file
    const fileBuffer = readFileSync(filePath);
    const stats = await fs.stat(filePath);
    
    // Determine MIME type and convert PDFs to text
    let mimeType = 'application/octet-stream';
    let content: string;
    let finalName = basename(filename);
    
    if (filename.toLowerCase().endsWith('.pdf')) {
      // Convert PDF to text for faster processing
      console.log(`Converting PDF "${filename}" to text...`);
      const startTime = Date.now();
      content = await convertPdfToText(fileBuffer);
      const conversionTime = Date.now() - startTime;
      console.log(`✅ Converted to text in ${conversionTime}ms (${content.length} chars)`);
      mimeType = 'text/plain';
      finalName = finalName.replace(/\.pdf$/i, '.txt'); // Change extension to .txt
    } else {
      // For text files, read as text
      content = fileBuffer.toString('utf-8');
      if (filename.toLowerCase().endsWith('.txt')) {
        mimeType = 'text/plain';
      } else if (filename.toLowerCase().endsWith('.md')) {
        mimeType = 'text/markdown';
      } else if (filename.toLowerCase().endsWith('.json')) {
        mimeType = 'application/json';
      }
    }
    
    // Create file object
    const file: UploadedFile = {
      id: crypto.randomUUID(),
      name: finalName,
      content: content,
      type: mimeType,
      size: content.length // Use text length instead of original file size
    };
    
    // Load existing files
    const existingFiles = await loadFiles();
    
    // Check for duplicates (by name and size)
    const isDuplicate = existingFiles.some(
      f => f.name === file.name && f.size === file.size
    );
    
    if (isDuplicate) {
      console.log(`File "${filename}" already exists in storage. Skipping.`);
      return;
    }
    
    // Add new file
    const updatedFiles = [...existingFiles, file];
    await saveFiles(updatedFiles);
    
    console.log(`✅ Successfully imported "${filename}"`);
    console.log(`   ID: ${file.id}`);
    console.log(`   Size: ${(file.size / 1024).toFixed(2)} KB`);
    console.log(`   Type: ${file.type}`);
  } catch (error) {
    console.error(`❌ Failed to import "${filename}":`, error);
    throw error;
  }
};

// Main function
const main = async () => {
  const args = process.argv.slice(2);
  
  if (args.length === 0) {
    console.log('Usage: tsx server/importFile.ts <filename>');
    console.log('Example: tsx server/importFile.ts "2025 SCP.pdf"');
    console.log('\nAvailable files in storage directory:');
    
    try {
      const files = await fs.readdir(STORAGE_DIR);
      const fileList = files.filter(f => f !== 'files.json');
      if (fileList.length === 0) {
        console.log('  (no files found)');
      } else {
        fileList.forEach(f => console.log(`  - ${f}`));
      }
    } catch (error) {
      console.error('Error reading storage directory:', error);
    }
    process.exit(1);
  }
  
  const filename = args[0];
  
  try {
    await importFile(filename);
    console.log('\n✅ Import complete! Files are now available in the app.');
  } catch (error) {
    console.error('\n❌ Import failed:', error);
    process.exit(1);
  }
};

main();

