'use client'

import React, { useState, useMemo } from 'react'
import {
  Library,
  Plus,
  Trash2,
  Check,
  X,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Loader2,
} from 'lucide-react'
import { AppLayout } from '@/components/layout/app-layout'
import { GlassCard, GlassCardInner } from '@/components/ui/glass-card'
import { Input } from '@/components/ui/input'
import { useAppTheme } from '@/context/theme-context'
import { useNcertData, CLASS_LEVELS, type NcertChapter } from '@/hooks/use-ncert-data'
import { translateError, type TranslatedError } from '@/lib/errors/translate-error'
import { ErrorMessage, showError } from '@/components/shared/error-message'

export function NcertView() {
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const { chapters, isLoading, isError, error, refetch, toggleChapter, addBook, deleteBook } = useNcertData()

  const [selectedClass, setSelectedClass] = useState<string>('Class 6')
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [collapsedSubjects, setCollapsedSubjects] = useState<Record<string, boolean>>({})

  // Form state
  const [modalClass, setModalClass] = useState('Class 6')
  const [modalSubject, setModalSubject] = useState('')
  const [modalCount, setModalCount] = useState('10')
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<TranslatedError | null>(null)

  // Distinct classes present in chapters
  const availableClasses = useMemo(() => {
    const set = new Set<string>(chapters.map((c) => c.classLevel))
    const list = CLASS_LEVELS.filter((cls) => set.has(cls))
    return list.length > 0 ? list : CLASS_LEVELS.slice(0, 4)
  }, [chapters])

  const effectiveClass = availableClasses.includes(selectedClass)
    ? selectedClass
    : availableClasses[0] || 'Class 6'

  // Chapters in the selected class
  const classChapters = useMemo(() => {
    return chapters.filter((c) => c.classLevel === effectiveClass)
  }, [chapters, effectiveClass])

  // Grouped by subject
  const subjectsMap = useMemo(() => {
    const map: Record<string, NcertChapter[]> = {}
    classChapters.forEach((ch) => {
      if (!map[ch.subject]) map[ch.subject] = []
      map[ch.subject].push(ch)
    })
    return map
  }, [classChapters])

  const subjects = useMemo(() => Object.keys(subjectsMap).sort(), [subjectsMap])

  // Metrics
  const totalChapters = chapters.length
  const totalDone = chapters.filter((c) => c.done).length
  const overallPercent = totalChapters > 0 ? Math.round((totalDone / totalChapters) * 100) : 0

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const count = parseInt(modalCount, 10)
    if (!modalSubject.trim() || isNaN(count) || count < 1) {
      setFormError({
        title: 'Invalid book details',
        message: 'Please enter a subject and a valid chapter count (≥ 1).',
        action: 'Fill in the subject and chapter count.',
      })
      return
    }

    setSubmitting(true)
    setFormError(null)

    try {
      await addBook({
        classLevel: modalClass,
        subject: modalSubject.trim(),
        count,
      })
      setSelectedClass(modalClass)
      setModalSubject('')
      setModalCount('10')
      setIsAddModalOpen(false)
    } catch (err: unknown) {
      setFormError(translateError(err, 'Add NCERT book'))
    } finally {
      setSubmitting(false)
    }
  }

  const handleToggleChapter = async (id: string, done: boolean) => {
    try {
      await toggleChapter({ id, done })
    } catch (err) {
      showError(err, 'Toggle NCERT chapter')
    }
  }

  const handleDeleteBook = async (classLevel: string, subject: string) => {
    if (confirm(`Remove "${subject}" and all its chapters?`)) {
      try {
        await deleteBook({ classLevel, subject })
      } catch (err) {
        showError(err, 'Delete NCERT book')
      }
    }
  }

  const toggleSubjectCollapse = (subj: string) => {
    setCollapsedSubjects((prev) => ({ ...prev, [subj]: !prev[subj] }))
  }

  return (
    <AppLayout>
      <div className="animate-in fade-in duration-300 pb-16">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-[16px]">
          <div>
            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
              <span className="text-[13px] font-semibold tracking-[0.08em] uppercase text-slate-500 dark:text-slate-400">
                Foundational Reading &amp; Base Building
              </span>
              <span className="size-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
              <span
                className="text-[13px] font-medium px-2.5 py-0.5 rounded-full tabular-nums"
                style={{
                  backgroundColor: `${currentAccentColor}1F`,
                  color: currentAccentColor,
                }}
              >
                {totalDone}/{totalChapters} Chapters ({overallPercent}%)
              </span>
            </div>
            <h1 className="text-[28px] sm:text-[32px] font-bold tracking-[-0.02em] text-slate-900 dark:text-white leading-tight">
              NCERT Tracker
            </h1>
            <p className="text-[16px] font-normal leading-relaxed text-slate-600 dark:text-slate-400 mt-1">
              Class 6 to 12 textbook chapters across History, Geography, Polity &amp; Economics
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
            <span>Add NCERT book</span>
          </button>
        </div>

        {/* Class Filter Chips */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 mb-[24px] scrollbar-none">
          {availableClasses.map((cls) => {
            const isSelected = effectiveClass === cls
            const inThisClass = chapters.filter((c) => c.classLevel === cls)
            const doneInThis = inThisClass.filter((c) => c.done).length

            return (
              <button
                key={cls}
                type="button"
                onClick={() => setSelectedClass(cls)}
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
                <span>{cls}</span>
                <span
                  className={`text-[12px] font-semibold px-2 py-0.5 rounded-full tabular-nums ${
                    isSelected
                      ? 'bg-black/20 text-white'
                      : 'bg-black/5 dark:bg-white/10 text-slate-500'
                  }`}
                >
                  {doneInThis}/{inThisClass.length}
                </span>
              </button>
            )
          })}
        </div>

        {/* Loading Failure */}
        {isError && (
          <ErrorMessage
            title="Couldn't load NCERT"
            message={translateError(error, 'NCERT load').message}
            action={translateError(error, 'NCERT load').action}
            onRetry={() => refetch()}
            className="mb-6"
          />
        )}

        {/* Loading */}
        {isLoading && (
          <div className="space-y-4 animate-pulse">
            <GlassCard className="p-6 h-32" />
            <GlassCard className="p-6 h-32" />
          </div>
        )}

        {/* Subjects & Chapter Lists */}
        {!isLoading && (
          <div className="space-y-[16px]">
            {subjects.length === 0 ? (
              <GlassCard className="p-10 text-center space-y-3">
                <div className="size-12 rounded-2xl bg-black/5 dark:bg-white/5 flex items-center justify-center text-slate-400 mx-auto">
                  <Library className="size-6" />
                </div>
                <h3 className="text-[20px] font-semibold text-slate-900 dark:text-white">
                  Nothing here yet
                </h3>
                <p className="text-[15px] text-slate-500 max-w-sm mx-auto">
                  Add textbooks for {effectiveClass} to start checking off foundational chapters.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setModalClass(effectiveClass)
                    setIsAddModalOpen(true)
                  }}
                  className="inline-flex items-center gap-1.5 h-[40px] px-4 rounded-xl text-[14px] font-semibold shadow-xs hover:opacity-90 transition-all cursor-pointer"
                  style={{
                    backgroundColor: currentAccentColor,
                    color: currentAccentForeground,
                  }}
                >
                  <Plus className="size-4" />
                  <span>Add book to {effectiveClass}</span>
                </button>
              </GlassCard>
            ) : (
              subjects.map((subj) => {
                const subjChapters = subjectsMap[subj] || []
                const doneCount = subjChapters.filter((c) => c.done).length
                const totalCount = subjChapters.length
                const percent = Math.round((doneCount / totalCount) * 100)
                const isCollapsed = Boolean(collapsedSubjects[subj])

                return (
                  <GlassCard key={subj} className="overflow-hidden">
                    {/* Subject Header */}
                    <div
                      onClick={() => toggleSubjectCollapse(subj)}
                      className="p-[20px] sm:p-5 flex items-center justify-between gap-3 cursor-pointer hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors"
                    >
                      <div className="space-y-1.5 flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-[18px] sm:text-[20px] font-semibold text-slate-900 dark:text-white truncate">
                            {subj}
                          </h3>
                          <span className="text-[14px] font-medium text-slate-400 tabular-nums">
                            ({doneCount}/{totalCount} done)
                          </span>
                        </div>

                        {/* Progress Bar */}
                        <div className="w-full max-w-xs h-1.5 rounded-full bg-black/5 dark:bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-500 ease-out"
                            style={{
                              width: `${percent}%`,
                              backgroundColor: percent === 100 ? '#10B981' : currentAccentColor,
                            }}
                          />
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`text-[13px] font-semibold px-2.5 py-1 rounded-full tabular-nums ${
                            percent === 100
                              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                              : 'bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {percent}%
                        </span>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            handleDeleteBook(effectiveClass, subj)
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer"
                          title="Delete book"
                        >
                          <Trash2 className="size-4" />
                        </button>

                        <button
                          type="button"
                          aria-label={isCollapsed ? 'Expand' : 'Collapse'}
                          className="p-1 rounded-lg text-slate-400 hover:text-slate-600"
                        >
                          {isCollapsed ? <ChevronDown className="size-4" /> : <ChevronUp className="size-4" />}
                        </button>
                      </div>
                    </div>

                    {/* Chapters Grid */}
                    {!isCollapsed && (
                      <div className="px-4 pb-5 sm:px-5 border-t border-black/5 dark:border-white/10 pt-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                          {subjChapters.map((ch) => (
                            <GlassCardInner
                              key={ch.id}
                              onClick={() => handleToggleChapter(ch.id, !ch.done)}
                              className="p-3.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-black/[0.03] dark:hover:bg-white/[0.03] transition-colors"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <button
                                   type="button"
                                   onClick={(e) => {
                                     e.stopPropagation()
                                     handleToggleChapter(ch.id, !ch.done)
                                   }}
                                   className={`size-5 rounded-md flex items-center justify-center transition-all ${
                                     ch.done
                                       ? 'bg-emerald-500 text-white shadow-xs'
                                       : 'border border-slate-300 dark:border-slate-700 bg-white/50 dark:bg-slate-800/50'
                                   }`}
                                 >
                                   {ch.done && <Check className="size-3.5 stroke-[3]" />}
                                 </button>

                                 <span
                                   className={`text-[14px] font-medium truncate ${
                                     ch.done
                                       ? 'text-slate-400 line-through dark:text-slate-500'
                                       : 'text-slate-800 dark:text-slate-200'
                                   }`}
                                 >
                                   Chapter {ch.chapterNo}
                                 </span>
                               </div>

                               {ch.done && ch.doneOn && (
                                 <span className="text-[12px] text-slate-400 font-semibold shrink-0 tabular-nums">
                                   {ch.doneOn}
                                 </span>
                               )}
                             </GlassCardInner>
                           ))}
                         </div>
                       </div>
                     )}
                   </GlassCard>
                 )
               })
             )}
           </div>
         )}

         {/* Add NCERT Book Modal */}
         {isAddModalOpen && (
           <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in fade-in duration-200">
             <div className="absolute inset-0" onClick={() => setIsAddModalOpen(false)} />
             <div className="relative w-full max-w-lg z-10">
               <GlassCard className="p-6 sm:p-8 shadow-2xl border-white/20 dark:border-white/10">
                 <div className="flex items-center justify-between pb-4 mb-5 border-b border-black/5 dark:border-white/10">
                   <h2 className="text-[20px] sm:text-[22px] font-semibold tracking-[-0.01em] text-slate-900 dark:text-white flex items-center gap-2">
                     <span>Add NCERT book</span>
                     <Sparkles className="size-4" style={{ color: currentAccentColor }} />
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
                       Class Level
                     </label>
                     <select
                       value={modalClass}
                       onChange={(e) => setModalClass(e.target.value)}
                       disabled={submitting}
                       className="w-full h-10 px-3 text-sm font-normal rounded-xl border border-black/10 dark:border-white/10 bg-white/80 dark:bg-slate-900/80 text-slate-800 dark:text-slate-200 focus:outline-none"
                     >
                       {CLASS_LEVELS.map((cls) => (
                         <option key={cls} value={cls}>
                           {cls}
                         </option>
                       ))}
                     </select>
                   </div>

                   <div className="space-y-1.5">
                     <label className="text-xs font-semibold tracking-[0.08em] uppercase text-slate-600 dark:text-slate-300">
                       Subject / Book Title
                     </label>
                     <Input
                       value={modalSubject}
                       onChange={(e) => setModalSubject(e.target.value)}
                       placeholder="e.g. Our Pasts - I (History), Indian Constitution at Work"
                       disabled={submitting}
                       className="h-10 text-sm font-normal"
                     />
                   </div>

                   <div className="space-y-1.5">
                     <label className="text-xs font-semibold tracking-[0.08em] uppercase text-slate-600 dark:text-slate-300">
                       Number of Chapters
                     </label>
                     <Input
                       type="number"
                       min={1}
                       max={50}
                       value={modalCount}
                       onChange={(e) => setModalCount(e.target.value)}
                       placeholder="10"
                       disabled={submitting}
                       className="h-10 text-sm font-normal"
                     />
                   </div>

                   {formError && (
                     <ErrorMessage
                       title={formError.title}
                       message={formError.message}
                       action={formError.action}
                     />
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
                       disabled={submitting || !modalSubject.trim()}
                       className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-xs font-bold shadow-md hover:opacity-90 active:scale-95 disabled:opacity-50"
                       style={{
                         backgroundColor: currentAccentColor,
                         color: currentAccentForeground,
                       }}
                     >
                       {submitting ? (
                         <>
                           <Loader2 className="size-4 animate-spin" />
                           <span>Generating Chapters...</span>
                         </>
                       ) : (
                         <>
                           <Plus className="size-4" />
                           <span>Add Book</span>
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
