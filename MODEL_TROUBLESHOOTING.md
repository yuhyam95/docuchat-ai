# Model Troubleshooting Guide

## Current Model
The app is currently set to use: `gemini-2.0-flash`

## If You Get a 404 Model Not Found Error

The model name might not be available in your API version. Try these models in order:

### Option 1: `gemini-2.0-flash` (Current)
- Most widely available
- Fast responses
- Good balance of speed and quality

### Option 2: `gemini-2.5-flash`
- If 2.0 doesn't work, try this
- Similar performance to 2.0

### Option 3: `gemini-1.5-flash`
- Older but stable
- Widely supported
- Still fast

### Option 4: `gemini-2.0-flash-exp`
- Experimental version
- Fastest if available
- May not be available in all regions

## How to Change the Model

Edit `constants.ts`:

```typescript
export const GEMINI_MODEL = 'gemini-2.0-flash'; // Change this line
```

Try these in order:
1. `'gemini-2.0-flash'` ← Try this first
2. `'gemini-2.5-flash'`
3. `'gemini-1.5-flash'`
4. `'gemini-2.0-flash-exp'`

## Check Available Models

You can check what models are available by calling the Gemini API directly:

```bash
curl "https://generativelanguage.googleapis.com/v1beta/models?key=YOUR_API_KEY"
```

Or check the [Google AI Studio](https://aistudio.google.com/) to see available models.

## Common Issues

### Error: "model is not found for API version v1beta"
- **Solution**: Try a different model name from the list above
- The model might not be available in your region or API version

### Error: "API key is invalid"
- **Solution**: Check your `.env.local` file has the correct `GEMINI_API_KEY`

### Error: "Rate limit exceeded" or 429
- **Solution**: You've hit the API rate limit, wait a bit and try again
- The app will automatically retry with exponential backoff

### Error: "The model is overloaded" or 503
- **Solution**: The app will automatically retry up to 3 times with exponential backoff
- If errors persist:
  1. Wait a few minutes and try again (the model may be temporarily overloaded)
  2. Try switching to a different model (see "How to Change the Model" above)
  3. Reduce document size - very large documents (>300K chars) are automatically truncated
  4. Check [Google AI Studio Status](https://status.cloud.google.com/) for service issues

## Performance Notes

All flash models are optimized for speed:
- `gemini-2.0-flash-exp` - Fastest (if available)
- `gemini-2.0-flash` - Fast and widely available
- `gemini-2.5-flash` - Fast, newer version
- `gemini-1.5-flash` - Fast, stable

The performance difference between them is usually minimal (1-2 seconds).

