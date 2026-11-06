import { z } from 'zod'

export const PTS_TEST_TYPES = [
  'PTS test',
  'CSAT test',
  'Revision (ART)',
  'Comprehensive test',
  'Mock test',
  'Own test',
] as const

export type PtsUploadTestType = (typeof PTS_TEST_TYPES)[number]

export const ptsUploadItemSchema = z.object({
  test_no: z
    .string()
    .trim()
    .max(50, 'Max 50 characters')
    .optional()
    .default(''),
  title: z
    .string({ error: 'Title is required' })
    .trim()
    .min(1, 'Title is required')
    .max(200, 'Max 200 characters'),
  type: z
    .string()
    .trim()
    .optional()
    .default('PTS test')
    .transform((val) => {
      const v = (val || '').trim().toLowerCase()
      if (v.includes('csat')) return 'CSAT test'
      if (v.includes('revision') || v === 'art' || v.includes('(art)')) return 'Revision (ART)'
      if (v.includes('comp') || v.includes('full length') || v.includes('flt')) return 'Comprehensive test'
      if (v.includes('mock')) return 'Mock test'
      if (v.includes('own')) return 'Own test'
      return 'PTS test'
    }),
  test_date: z
    .string()
    .trim()
    .nullable()
    .optional()
    .transform((val, ctx) => {
      if (!val || val.trim() === '') return null
      const trimmed = val.trim()

      // 1. ISO format: YYYY-MM-DD
      const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed)
      if (isoMatch) {
        const [, y, m, d] = isoMatch
        const month = Number(m)
        const day = Number(d)
        if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
          return `${y}-${m}-${d}`
        }
      }

      // 2. DD-MM-YYYY or DD/MM/YYYY
      const dmyMatch = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(trimmed)
      if (dmyMatch) {
        const [, d, m, y] = dmyMatch
        const month = Number(m)
        const day = Number(d)
        if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
          return `${y}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
        }
      }

      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Invalid date: "${trimmed}". Expected YYYY-MM-DD, DD-MM-YYYY, or DD/MM/YYYY.`,
      })
      return z.NEVER
    }),
  covers: z
    .array(z.string().trim().min(1))
    .optional()
    .default([]),
  notes: z
    .string()
    .trim()
    .max(1000, 'Max 1000 characters')
    .optional()
    .default(''),
  topics: z
    .array(
      z
        .string({ error: 'Topic must be a string' })
        .trim()
        .min(1, 'Topic cannot be empty')
        .max(300, 'Max 300 characters')
    )
    .default([]),
})

export type PtsUploadItem = z.infer<typeof ptsUploadItemSchema>
