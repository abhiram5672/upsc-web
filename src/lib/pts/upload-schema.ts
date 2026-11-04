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
    .transform((val) => {
      if (!val || val.trim() === '') return null
      const trimmed = val.trim()
      return /^\d{4}-\d{2}-\d{2}/.test(trimmed) ? trimmed.slice(0, 10) : null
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
