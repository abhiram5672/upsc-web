export interface CaSubject {
  id: number
  name: string
  sort_order: number
}

export interface CaCue {
  prompt: string
  answer: string
  distractors: string[]
}

export interface CaRawTopic {
  id: number
  sort_order: number
  title: string
  year: number
  month: number
  subject: string
  source_page: number | null
  facts: string[]
  cue: CaCue
}

export interface CaTopic {
  id: number
  sort_order: number
  title: string
  year: number
  month: number
  subject_id: number
  subject: string
  source_page: number | null
  facts: string[]
  cue: CaCue
}

export interface CaJanuaryQuizQuestion {
  id?: number
  prompt: string
  options: string[]
  correct_index: number
  explanation: string | null
  item_id: number | null
}

export interface CaContentFile {
  source?: string
  topics: CaRawTopic[]
  january_quiz: CaJanuaryQuizQuestion[]
}

export interface CaCueOption {
  index: number
  text: string
  isCorrect: boolean
}

export interface CaValidationResult {
  valid: boolean
  errors: string[]
}
