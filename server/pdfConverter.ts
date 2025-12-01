import pdf from 'pdf-parse';
import { Buffer } from 'buffer';

/**
 * Converts PDF buffer to plain text
 * This significantly speeds up processing by extracting text upfront
 */
export const convertPdfToText = async (pdfBuffer: Buffer): Promise<string> => {
  try {
    const data = await pdf(pdfBuffer);
    // Extract text content
    let text = data.text || '';
    
    // Clean up the text - remove excessive whitespace but preserve structure
    text = text
      .replace(/\n{3,}/g, '\n\n') // Replace 3+ newlines with 2
      .replace(/[ \t]+/g, ' ') // Replace multiple spaces/tabs with single space
      .trim();
    
    return text;
  } catch (error) {
    console.error('Error converting PDF to text:', error);
    throw new Error(`Failed to convert PDF to text: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
};

/**
 * Converts base64 PDF string to text
 */
export const convertBase64PdfToText = async (base64String: string): Promise<string> => {
  try {
    const pdfBuffer = Buffer.from(base64String, 'base64');
    return await convertPdfToText(pdfBuffer);
  } catch (error) {
    console.error('Error converting base64 PDF to text:', error);
    throw error;
  }
};

