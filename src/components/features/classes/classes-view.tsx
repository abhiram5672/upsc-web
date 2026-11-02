'use client'

import React, { useState } from 'react'
import {
  GraduationCap,
  Plus,
  Clock,
  Calendar,
  User,
  Trash2,
  X,
  Loader2,
  Sparkles,
} from 'lucide-react'
import { AppLayout } from '@/components/layout/app-layout'
import { GlassCard, GlassCardInner } from '@/components/ui/glass-card'
import { Input } from '@/components/ui/input'
import { useAppTheme } from '@/context/theme-context'
import { useClassesData, type ClassStatus } from '@/hooks/use-classes-data'
import { getKolkataTodayString } from '@/lib/kolkata-date'

const STATUS_OPTIONS: ClassStatus[] = [
  'Pending',
  'Attended',
  'Missed',
  'Watch again',
  'Cancelled',
]

export function ClassesView() {
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const { classes, isLoading, setStatus, addClass, deleteClass } = useClassesData()
  const todayStr = getKolkataTodayString()

  const [statusFilter, setStatusFilter] = useState<string>('All')
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)

  // Add class form state
  const [date, setDate] = useState(todayStr)
  const [start, setStart] = useState('09:00')
  const [end, setEnd] = useState('11:00')
  const [subject, setSubject] = useState('')
  const [teacher, setTeacher] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const filteredClasses =
    statusFilter === 'All'
      ? classes
      : classes.filter((c) => c.status === statusFilter)

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!subject.trim()) {
      setFormError('Please enter a subject.')
      return
    }

    if (start >= end) {
      setFormError('End time must be after start time.')
      return
    }

    setSubmitting(true)
    setFormError(null)

    try {
      await addClass({
        date,
        start,
        end,
        subject: subject.trim(),
        teacher: teacher.trim(),
      })
      setSubject('')
      setTeacher('')
      setIsAddModalOpen(false)
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Failed to add class')
    } finally {
      setSubmitting(false)
    }
  }

  const attendedHoursToday = classes
    .filter((c) => c.class_date === todayStr && c.status === 'Attended')
    .reduce((sum, c) => sum + c.hours, 0)

  return (
    <AppLayout>
      <div className="animate-in fade-in duration-300 pb-16">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-[16px]">
          <div>
            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
              <span className="text-[13px] font-semibold tracking-[0.08em] uppercase text-slate-500 dark:text-slate-400">
                Coaching &amp; Lecture Schedule
              </span>
              <span className="size-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
              <span
                className="text-[13px] font-medium px-2.5 py-0.5 rounded-full tabular-nums"
                style={{
                  backgroundColor: `${currentAccentColor}1F`,
                  color: currentAccentColor,
                }}
              >
                {attendedHoursToday.toFixed(1)} h Attended Today
              </span>
            </div>
            <h1 className="text-[28px] sm:text-[32px] font-bold tracking-[-0.02em] text-slate-900 dark:text-white leading-tight">
              Classes &amp; Lectures
            </h1>
            <p className="text-[16px] font-normal leading-relaxed text-slate-600 dark:text-slate-400 mt-1">
              Track attendance and dynamically adjust daily self-study targets
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="inline-flex items-center gap-2 h-[40px] px-4 rounded-xl text-[14px] font-semibold shadow-md transition-all hover:opacity-95 active:scale-95 cursor-pointer self-start sm:self-auto"
            style={{
              backgroundColor: currentAccentColor,
              color: currentAccentForeground,
            }}
          >
            <Plus className="size-4" />
            <span>Add class</span>
          </button>
        </div>

        {/* Filter Chips */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 mb-[24px] scrollbar-none">
          {['All', ...STATUS_OPTIONS].map((s) => {
            const isSelected = statusFilter === s
            const count =
              s === 'All'
                ? classes.length
                : classes.filter((c) => c.status === s).length

            return (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={`inline-flex items-center gap-2 h-[38px] px-3.5 rounded-xl text-[14px] font-semibold transition-all shadow-xs shrink-0 cursor-pointer ${
                  isSelected
                    ? 'border border-transparent'
                    : 'bg-white/60 dark:bg-white/5 border border-black/5 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-white/90'
                }`}
                style={
                  isSelected
                    ? {
                        backgroundColor: currentAccentColor,
                        color: currentAccentForeground,
                      }
                    : undefined
                }
              >
                <span>{s}</span>
                <span
                  className={`text-[12px] font-semibold px-2 py-0.5 rounded-full tabular-nums ${
                    isSelected
                      ? 'bg-black/20 text-white'
                      : 'bg-black/5 dark:bg-white/10 text-slate-500'
                  }`}
                >
                  {count}
                </span>
              </button>
            )
          })}
        </div>

        {/* Loading */}
        {isLoading && (
          <div className="space-y-3 animate-pulse">
            <GlassCard className="p-6 h-24" />
            <GlassCard className="p-6 h-24" />
          </div>
        )}

        {/* Classes List */}
        {!isLoading && (
          <GlassCard className="p-[24px] sm:p-8">
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-black/5 dark:border-white/10">
              <div className="flex items-center gap-2">
                <GraduationCap
                  className="size-5"
                  style={{ color: currentAccentColor }}
                />
                <h3 className="font-semibold text-[13px] tracking-[0.08em] uppercase text-slate-700 dark:text-slate-300">
                  {statusFilter === 'All'
                    ? 'All Classes'
                    : `${statusFilter} Classes`}
                </h3>
              </div>
              <span className="text-[13px] font-medium text-slate-500 tabular-nums">
                {filteredClasses.length}{' '}
                {filteredClasses.length === 1 ? 'class' : 'classes'}
              </span>
            </div>

            {filteredClasses.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <div className="size-12 rounded-2xl bg-black/5 dark:bg-white/5 flex items-center justify-center text-slate-400 mx-auto">
                  <GraduationCap className="size-6" />
                </div>
                <p className="text-[15px] font-semibold text-slate-600 dark:text-slate-400">
                  No classes match this filter.
                </p>
                <p className="text-[14px] text-slate-400 max-w-sm mx-auto">
                  Add your coaching or lecture schedule above to keep your daily
                  target dynamically balanced.
                </p>
              </div>
            ) : (
              <div className="space-y-[12px]">
                {filteredClasses.map((c) => (
                  <GlassCardInner
                    key={c.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-[16px] font-semibold text-slate-900 dark:text-white truncate">
                          {c.subject}
                        </h4>
                        <span className="text-[14px] font-medium text-slate-400 tabular-nums">
                          ({c.hours.toFixed(1)} h)
                        </span>
                      </div>

                      <div className="flex items-center gap-3 text-[14px] text-slate-500 dark:text-slate-400 flex-wrap">
                        <span className="flex items-center gap-1">
                          <Calendar className="size-3.5" />
                          <span className="tabular-nums">{c.class_date}</span>
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="size-3.5" />
                          <span className="tabular-nums">
                            {c.start_time} - {c.end_time}
                          </span>
                        </span>
                        {c.teacher && (
                          <span className="flex items-center gap-1">
                            <User className="size-3.5" />
                            <span>{c.teacher}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0 self-end sm:self-auto">
                      <select
                        value={c.status}
                        onChange={(e) =>
                          setStatus({
                            id: c.id,
                            status: e.target.value as ClassStatus,
                          })
                        }
                        className="text-[13px] font-semibold rounded-xl px-3 py-1.5 border border-black/10 dark:border-white/10 bg-white/70 dark:bg-slate-900/60 text-slate-800 dark:text-slate-200 cursor-pointer shadow-xs focus:outline-none"
                      >
                        {STATUS_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => deleteClass({ id: c.id })}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-500/10 transition-colors"
                        title="Delete class"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </GlassCardInner>
                ))}
              </div>
            )}
          </GlassCard>
        )}

        {/* Add Class Modal */}
        {isAddModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in fade-in duration-200">
            <div
              className="absolute inset-0"
              onClick={() => setIsAddModalOpen(false)}
            />
            <div className="relative w-full max-w-lg z-10">
              <GlassCard className="p-6 sm:p-8 shadow-2xl border-white/20 dark:border-white/10">
                <div className="flex items-center justify-between pb-4 mb-5 border-b border-black/5 dark:border-white/10">
                  <h2 className="text-[20px] sm:text-[22px] font-semibold tracking-[-0.01em] text-slate-900 dark:text-white flex items-center gap-2">
                    <span>Add class</span>
                    <Sparkles
                      className="size-4"
                      style={{ color: currentAccentColor }}
                    />
                  </h2>
                  <button
                    type="button"
                    onClick={() => setIsAddModalOpen(false)}
                    className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    <X className="size-5" />
                  </button>
                </div>

                <form onSubmit={handleAddSubmit} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold tracking-[0.08em] uppercase text-slate-600 dark:text-slate-300">
                      Date
                    </label>
                    <Input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      disabled={submitting}
                      className="h-10 text-sm font-normal"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold tracking-[0.08em] uppercase text-slate-600 dark:text-slate-300">
                        Start Time
                      </label>
                      <Input
                        type="time"
                        value={start}
                        onChange={(e) => setStart(e.target.value)}
                        disabled={submitting}
                        className="h-10 text-sm font-normal"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold tracking-[0.08em] uppercase text-slate-600 dark:text-slate-300">
                        End Time
                      </label>
                      <Input
                        type="time"
                        value={end}
                        onChange={(e) => setEnd(e.target.value)}
                        disabled={submitting}
                        className="h-10 text-sm font-normal"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold tracking-[0.08em] uppercase text-slate-600 dark:text-slate-300">
                      Subject
                    </label>
                    <Input
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder="e.g. Indian Polity, Geography, Ethics"
                      disabled={submitting}
                      className="h-10 text-sm font-normal"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold tracking-[0.08em] uppercase text-slate-600 dark:text-slate-300">
                      Teacher (optional)
                    </label>
                    <Input
                      value={teacher}
                      onChange={(e) => setTeacher(e.target.value)}
                      placeholder="e.g. Dr. Sharma, Prof. Rao"
                      disabled={submitting}
                      className="h-10 text-sm"
                    />
                  </div>

                  {formError && (
                    <p className="text-xs text-red-600 dark:text-red-400 font-semibold">
                      {formError}
                    </p>
                  )}

                  <div className="pt-3 flex items-center justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => setIsAddModalOpen(false)}
                      disabled={submitting}
                      className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-black/5"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting || !subject.trim()}
                      className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-xs font-bold shadow-md hover:opacity-90 active:scale-95 disabled:opacity-50"
                      style={{
                        backgroundColor: currentAccentColor,
                        color: currentAccentForeground,
                      }}
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="size-4 animate-spin" />
                          <span>Adding...</span>
                        </>
                      ) : (
                        <>
                          <Plus className="size-4" />
                          <span>Add Class</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </GlassCard>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  )
}
