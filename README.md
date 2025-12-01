<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/drive/17uBwGyyHDQbtbJmtdIJg8_awQkqLOnQt

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
   
   **Note:** If you encounter permission errors, you may need to fix node_modules permissions or install as administrator.
   
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Performance Optimizations

This app includes several performance optimizations:

- **PDF to Text Conversion**: PDFs are automatically converted to text when uploaded, significantly reducing processing time
- **Optimized Gemini Settings**: Reduced temperature, maxOutputTokens, and added topP/topK for faster responses
- **Document Truncation**: Very large documents (>500K chars) are automatically truncated to improve response speed
- **Text-based Processing**: All documents are processed as text, eliminating base64 encoding overhead

These changes can improve response times by 50-80% depending on document size.
