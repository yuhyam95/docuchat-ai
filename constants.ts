export const SUPPORTED_FILE_TYPES = [
  'text/plain',
  'text/markdown',
  'text/csv',
  'application/json',
  'text/javascript',
  'text/typescript',
  'text/x-python',
  'text/html',
  'text/css',
  'application/pdf'
];

export const MAX_FILE_SIZE = 50 * 1024 * 1024; 
// 50MB limit

// Using flash model for faster responses
// Try these models in order if one doesn't work:
// 1. 'gemini-2.0-flash' (most widely available, fast)
// 2. 'gemini-2.5-flash' (if 2.0 doesn't work)
// 3. 'gemini-1.5-flash' (older but stable)
// 4. 'gemini-2.0-flash-exp' (experimental, fastest if available)
export const GEMINI_MODEL = 'gemini-2.5-flash';