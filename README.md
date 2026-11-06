This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

## Testing

Run the full automated test suite with a single command:

```bash
npm test
```

This runs both root integration/unit/security test suites in `tests/` and domain logic tests in `src/` using Node's test runner and `tsx`:
- `tests/unit-logic.test.ts`: Spaced repetition, allocation, timezone, date formatting, and settings parsing logic.
- `tests/pts-logic.test.ts`: Prelims Test Series (PTS) dashboard, next test calculations, CSV/JSON parser, and metrics.
- `tests/schemas-and-errors.test.ts`: Zod schema validation, Postgres/RLS error translation, and API cron auth checks.
- `tests/responsive-and-security.test.ts`: Breakpoint verification, secrets leak audit, injection resilience, upload DOS limits, and stress testing.
- `src/lib/**/*.test.ts`: Existing unit tests for date helpers, notification helpers, syllabus parser, and subject normalization.

