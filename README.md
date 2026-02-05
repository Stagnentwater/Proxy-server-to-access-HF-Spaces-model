This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).
# Voice Detection REST API (Vercel)

Vercel-deployable REST API that accepts one Base64-encoded MP3 and classifies the voice as `AI_GENERATED` or `HUMAN` for these fixed languages:

- Tamil
- English
- Hindi
- Malayalam
- Telugu

This API calls the Hugging Face Space (Gradio) backend: `Stagnent-water/voice-detection-api`.

## Endpoint

`POST /api/voice-detection`

### Headers

- `Content-Type: application/json`
- `x-api-key: <YOUR_SECRET_API_KEY>`

### Body

```json
{
	"language": "Tamil",
	"audioFormat": "mp3",
	"audioBase64": "SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjU2LjM2LjEwMAAAAAAA..."
}
```

### Response (success)

```json
{
	"status": "success",
	"language": "Tamil",
	"classification": "AI_GENERATED",
	"confidenceScore": 0.91,
	"explanation": "Unnatural pitch consistency and robotic speech patterns detected"
}
```

### Response (error)

```json
{
	"status": "error",
	"message": "Invalid API key or malformed request"
}
```

## Environment Variables

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

- `VOICE_API_KEY` (required): expected value for the `x-api-key` header
- `HF_SPACE_ID` (optional): defaults to `Stagnent-water/voice-detection-api`
- `HF_TOKEN` (optional): only needed if the Space is private

## Run locally

```bash
npm install
npm run dev
```

Then test:

```bash
curl -X POST http://localhost:3000/api/voice-detection \
	-H "Content-Type: application/json" \
	-H "x-api-key: sk_test_123456789" \
	-d '{
		"language": "English",
		"audioFormat": "mp3",
		"audioBase64": "<BASE64_MP3_HERE>"
	}'
```

## Notes

- The API forwards `audioBase64` as-is to the Hugging Face Space (no decoding/re-encoding).
- Vercel has request payload limits; keep the Base64 MP3 reasonably small.
