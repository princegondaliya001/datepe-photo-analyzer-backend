# DatePe Profile Photo Analyzer — Backend API

Fastify + TypeScript backend that combines code-based image checks (`sharp`) with structured Gemini Vision signals and a transparent, pure-function scoring rubric.

## Setup (pnpm)

```bash
pnpm install
cp .env.example .env
# Add your GEMINI_API_KEY in .env
pnpm dev
```

The server listens on `http://localhost:4000` by default.

## Scripts

- `pnpm dev` — Start development server with hot reload
- `pnpm typecheck` — Run TypeScript type check
- `pnpm build` — Compile to `dist/`
- `pnpm start` — Run compiled server
- `pnpm test` — Run Jest unit tests

## API Examples (curl)

### Health Check
```bash
curl -s http://localhost:4000/health
```

### Analyze 1 Photo (`POST /analyze`)
```bash
curl -X POST http://localhost:4000/analyze \
  -F "photo=@/path/to/profile.jpg"
```

### Compare 3 Photos (`POST /analyze/compare`)
```bash
curl -X POST http://localhost:4000/analyze/compare \
  -F "photos=@/path/to/photo1.jpg" \
  -F "photos=@/path/to/photo2.jpg" \
  -F "photos=@/path/to/photo3.jpg"
```

## Key Design Notes

- **Scoring Rules:** Edit weights, hard caps, and verdict thresholds in `src/constants/scoringRules.ts`.
- **Improvement Templates & Fairness:** Edit text guidance in `src/constants/improvementTemplates.ts`.
- **Gemini Prompt:** Edit the vision prompt and schema in `src/constants/geminiPrompt.ts`.
- **Privacy:** Images are processed strictly in memory—never saved to disk—and EXIF metadata is stripped before resizing and sending to Gemini. HEIC/HEIF files are rejected with a clear `400` message.
