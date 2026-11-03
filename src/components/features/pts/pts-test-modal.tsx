'use client'

import React, { useState, useEffect } from 'react'
import { X, Calendar, Clock, Award, FileText, Layers, AlertCircle } from 'lucide-react'
import { type PtsCard, PTS_TEST_TYPES } from '@/lib/pts'
import { usePtsMutations } from '@/hooks/use-pts-data'
import { translateError, type TranslatedError } from '@/lib/errors/translate-error'
import { ErrorMessage } from '@/components/shared/error-message'

interface PtsTestModalProps {
  isOpen: boolean
  onClose: () => void
  testToEdit?: PtsCard | null
}

export function PtsTestModal({ isOpen, onClose, testToEdit }: PtsTestModalProps) {
  const { upsertTest } = usePtsMutations()

  const [title, setTitle] = useState('')
  const [type, setType] = useState('PTS test')
  const [testDate, setTestDate] = useState('')
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [covers, setCovers] = useState('')
  const [notes, setNotes] = useState('')
  const [score, setScore] = useState('')
  const [error, setError] = useState<TranslatedError | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (testToEdit) {
      setTitle(testToEdit.title)
      setType(testToEdit.type)
      setTestDate(testToEdit.testDate || '')
      setCovers(testToEdit.covers?.join(', ') || '')
      setNotes(testToEdit.notes || '')
      setScore(testToEdit.score != null ? String(testToEdit.score) : '')

      if (testToEdit.startTime) {
        const d = new Date(testToEdit.startTime)
        const hh = String(d.getHours()).padStart(2, '0')
        const mm = String(d.getMinutes()).padStart(2, '0')
        setStartTime(`${hh}:${mm}`)
      } else {
        setStartTime('')
      }

      if (testToEdit.endTime) {
        const d = new Date(testToEdit.endTime)
        const hh = String(d.getHours()).padStart(2, '0')
        const mm = String(d.getMinutes()).padStart(2, '0')
        setEndTime(`${hh}:${mm}`)
      } else {
        setEndTime('')
      }
    } else {
      setTitle('')
      setType('PTS test')
      setTestDate(new Date().toISOString().split('T')[0])
      setStartTime('09:30')
      setEndTime('11:30')
      setCovers('')
      setNotes('')
      setScore('')
    }
    setError(null)
  }, [testToEdit, isOpen])

  if (!isOpen) return null

  const isArt = type === 'Revision (ART)' || type === 'ART'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    const trimmedTitle = title.trim()
    if (!trimmedTitle) {
      setError({
        title: 'Missing information',
        message: 'Please enter a test title.',
        action: 'Fill in the test title.',
      })
      return
    }

    const coversList = covers
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0)

    if (isArt && coversList.length === 0) {
      setError({
        title: 'Invalid test configuration',
        message: 'Revision (ART) test requires at least one covered test number (e.g. PTS 01, PTS 02).',
        action: 'Enter covered test numbers.',
      })
      return
    }

    let startIso: string | null = null
    let endIso: string | null = null

    if (testDate && startTime) {
      startIso = `${testDate}T${startTime}:00Z`
    }
    if (testDate && endTime) {
      endIso = `${testDate}T${endTime}:00Z`
    }

    const parsedScore = score.trim() ? parseFloat(score.trim()) : null

    setSaving(true)
    try {
      await upsertTest({
        id: testToEdit?.id,
        title: trimmedTitle,
        type,
        testDate: testDate || null,
        startTime: startIso,
        endTime: endIso,
        covers: coversList,
        notes: notes.trim(),
        score: parsedScore != null && !isNaN(parsedScore) ? parsedScore : null,
      })
      onClose()
    } catch (err) {
      setError(translateError(err, 'PTS test save'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-6 pb-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-[20px] sm:text-[22px] font-semibold tracking-[-0.01em] text-slate-900 dark:text-white">
              {testToEdit ? 'Edit Prelims Test' : 'Add Prelims Test'}
            </h2>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
              Track mock series, sectional syllabus, and spaced topic revisions
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="size-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4 flex-1">
          {error && (
            <ErrorMessage
              title={error.title}
              message={error.message}
              action={error.action}
            />
          )}

          {/* Test Title */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-[0.08em] text-slate-500 mb-1.5">
              Test Title *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Modern Indian History & National Movement"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl text-sm font-normal bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Type Dropdown */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-[0.08em] text-slate-500 mb-1.5">
              Test Type
            </label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl text-sm font-normal bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {PTS_TEST_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          {/* Covers (for ART / Revision tests) */}
          {isArt && (
            <div>
              <label className="block text-xs font-semibold uppercase tracking-[0.08em] text-slate-500 mb-1.5">
                Covered Tests * (comma-separated)
              </label>
              <input
                type="text"
                placeholder="e.g. PTS 01, PTS 02"
                value={covers}
                onChange={(e) => setCovers(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-sm font-normal bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          )}

          {/* Test Date */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-[0.08em] text-slate-500 mb-1.5">
              Scheduled Date
            </label>
            <input
              type="date"
              value={testDate}
              onChange={(e) => setTestDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl text-sm font-normal bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Time Slot */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-[0.08em] text-slate-500 mb-1.5">
                Start Time
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-sm font-normal bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-[0.08em] text-slate-500 mb-1.5">
                End Time
              </label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-sm font-normal bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Score */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-[0.08em] text-slate-500 mb-1.5">
              Score (Optional)
            </label>
            <input
              type="number"
              step="0.01"
              placeholder="e.g. 108.66"
              value={score}
              onChange={(e) => setScore(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl text-sm font-normal bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 tabular-nums"
            />
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-[0.08em] text-slate-500 mb-1.5">
              Notes &amp; Strategy
            </label>
            <textarea
              rows={2}
              placeholder="Key focus areas, revision priorities, or weak subjects..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl text-sm font-normal bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            />
          </div>

          {/* Buttons */}
          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2 rounded-xl text-xs font-bold bg-[#1B1A4B] text-white hover:opacity-90 disabled:opacity-50 transition-opacity"
            >
              {saving ? 'Saving...' : testToEdit ? 'Save Changes' : 'Create Test'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
