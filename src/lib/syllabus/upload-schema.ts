import { z } from 'zod'

export const SYLLABUS_PAPERS = ['GS1', 'GS2', 'GS3', 'GS4', 'Optional'] as const
export type SyllabusPaper = (typeof SYLLABUS_PAPERS)[number]

export const syllabusItemSchema = z.object({
  paper: z.preprocess(
    (val) => (typeof val === 'string' ? val.trim() : val),
    z.enum(SYLLABUS_PAPERS, {
      message: 'must be one of GS1, GS2, GS3, GS4, Optional',
    })
  ),
  subject: z
    .string({ error: 'required' })
    .trim()
    .min(1, 'required')
    .max(100, 'max 100 characters'),
  topic: z
    .string({ error: 'required' })
    .trim()
    .min(1, 'required')
    .max(200, 'max 200 characters'),
  subtopics: z
    .array(
      z
        .string({ error: 'required' })
        .trim()
        .min(1, 'required')
        .max(200, 'max 200 characters')
    )
    .default([]),
})

export const syllabusUploadSchema = syllabusItemSchema
export const uploadSchema = syllabusItemSchema

export type SyllabusUploadItem = z.infer<typeof syllabusItemSchema>
export type SyllabusItem = SyllabusUploadItem
