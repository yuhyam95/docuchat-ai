import express from 'express';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load environment variables
dotenv.config({ path: join(__dirname, '..', '.env.local') });

const router = express.Router();

// Initialize Gemini AI
let genAI: GoogleGenAI | null = null;

const getGenAI = (): GoogleGenAI => {
  if (!genAI) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY is missing from environment variables');
    }
    genAI = new GoogleGenAI({ apiKey });
  }
  return genAI;
};

// Proxy endpoint for Gemini chat initialization
// This keeps the API key on the server side
router.post('/api/gemini/initialize', async (req, res) => {
  try {
    const { files } = req.body;
    // The actual chat initialization will happen on the server
    // For now, we'll just validate the API key is available
    getGenAI();
    res.json({ success: true, message: 'Gemini API key is configured' });
  } catch (error) {
    console.error('Error initializing Gemini:', error);
    res.status(500).json({ error: 'Failed to initialize Gemini' });
  }
});

export default router;

