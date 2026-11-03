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
  Pencil,
  Search,
  CheckCheck,
  RotateCcw,
} from 'lucide-react'
import { AppLayout } from '@/components/layout/app-layout'
import { GlassCard, GlassCardInner } from '@/components/ui/glass-card'
import { Input } from '@/components/ui/input'
import { useAppTheme } from '@/context/theme-context'
import { useNcertData, CLASS_LEVELS, type NcertChapter } from '@/hooks/use-ncert-data'
import { translateError, type TranslatedError } from '@/lib/errors/translate-error'
import { ErrorMessage, showError } from '@/components/shared/error-message'
import { DeleteBookModal } from './delete-book-modal'
import { DeleteChapterModal } from './delete-chapter-modal'
import { EditBookModal } from './edit-book-modal'
import { ChapterModal } from './chapter-modal'

export function NcertView() {
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const {
    chapters,
    isLoading,
    isError,
    error,
    refetch,
    toggleChapter,
    addBook,
    editBook,
    deleteBook,
    addChapter,
    editChapter,
    deleteChapter,
    batchToggleBook,
  } = useNcertData()

  const [selectedClass, setSelectedClass] = useState<string>('Class 6')
  const [searchQuery, setSearchQuery] = useState('')
  const [collapsedSubjects, setCollapsedSubjects] = useState<Record<string, boolean>>({})

  // Add Book Form modal
  const [isAddBookModalOpen, setIsAddBookModalOpen] = useState(false)
  const [modalClass, setModalClass] = useState('Class 6')
  const [modalSubject, setModalSubject] = useState('')
  const [modalCount, setModalCount] = useState('10')
  const [submittingAdd, setSubmittingAdd] = useState(false)
  const [formError, setFormError] = useState<TranslatedError | null>(null)

  // Delete Book modal state
  const [deleteBookTarget, setDeleteBookTarget] = useState<{
    classLevel: string
    subject: string
    totalChapters: number
    doneChapters: number
  } | null>(null)
  const [isDeletingBook, setIsDeletingBook] = useState(false)

  // Edit Book modal state
  const [editBookTarget, setEditBookTarget] = useState<{
    classLevel: string
    subject: string
  } | null>(null)

  // Chapter modal state (Add or Edit)
  const [chapterModalState, setChapterModalState] = useState<{
    isOpen: boolean
    mode: 'add' | 'edit'
    classLevel: string
    subject: string
    chapter?: NcertChapter | null
    suggestedChapterNo?: number
  }>({
    isOpen: false,
    mode: 'add',
    classLevel: '',
    subject: '',
  })

  // Delete Chapter modal state
  const [deleteChapterTarget, setDeleteChapterTarget] = useState<NcertChapter | null>(null)
  const [isDeletingChapter, setIsDeletingChapter] = useState(false)

  // Batch action loading
  const [batchTogglingBook, setBatchTogglingBook] = useState<string | null>(null)

  // Distinct classes present in chapters, fallback to standard list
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
    // Sort chapters by chapterNo within each subject
    Object.keys(map).forEach((subj) => {
      map[subj].sort((a, b) => a.chapterNo - b.chapterNo)
    })
    return map
  }, [classChapters])

  const allSubjects = useMemo(() => Object.keys(subjectsMap).sort(), [subjectsMap])

  // Filtered subjects based on search query
  const filteredSubjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return allSubjects

    return allSubjects.filter((subj) => {
      if (subj.toLowerCase().includes(q)) return true
      const subjChapters = subjectsMap[subj] || []
      return subjChapters.some(
        (ch) =>
          ch.topic?.toLowerCase().includes(q) ||
          String(ch.chapterNo).includes(q) ||
          `chapter ${ch.chapterNo}`.includes(q)
      )
    })
  }, [allSubjects, searchQuery, subjectsMap])

  // Overall metrics
  const totalChapters = chapters.length
  const totalDone = chapters.filter((c) => c.done).length
  const overallPercent = totalChapters > 0 ? Math.round((totalDone / totalChapters) * 100) : 0

  // Handlers
  const handleAddBookSubmit = async (e: React.FormEvent) => {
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

    setSubmittingAdd(true)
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
      setIsAddBookModalOpen(false)
    } catch (err: unknown) {
      setFormError(translateError(err, 'Add NCERT book'))
    } finally {
      setSubmittingAdd(false)
    }
  }

  const handleToggleChapter = async (id: string, done: boolean) => {
    try {
      await toggleChapter({ id, done })
    } catch (err) {
      showError(err, 'Toggle NCERT chapter')
    }
  }

  const handleConfirmDeleteBook = async () => {
    if (!deleteBookTarget) return
    setIsDeletingBook(true)
    try {
      await deleteBook({
        classLevel: deleteBookTarget.classLevel,
        subject: deleteBookTarget.subject,
      })
      setDeleteBookTarget(null)
    } catch (err) {
      showError(err, 'Delete NCERT book')
    } finally {
      setIsDeletingBook(false)
    }
  }

  const handleConfirmDeleteChapter = async () => {
    if (!deleteChapterTarget) return
    setIsDeletingChapter(true)
    try {
      await deleteChapter({ id: deleteChapterTarget.id })
      setDeleteChapterTarget(null)
    } catch (err) {
      showError(err, 'Delete NCERT chapter')
    } finally {
      setIsDeletingChapter(false)
    }
  }

  const handleSaveEditBook = async (newClassLevel: string, newSubject: string) => {
    if (!editBookTarget) return
    await editBook({
      oldClassLevel: editBookTarget.classLevel,
      oldSubject: editBookTarget.subject,
      newClassLevel,
      newSubject,
    })
    setSelectedClass(newClassLevel)
  }

  const handleSaveChapterModal = async (data: { chapterNo: number; topic: string }) => {
    if (chapterModalState.mode === 'add') {
      await addChapter({
        classLevel: chapterModalState.classLevel,
        subject: chapterModalState.subject,
        chapterNo: data.chapterNo,
        topic: data.topic,
      })
    } else if (chapterModalState.chapter) {
      await editChapter({
        id: chapterModalState.chapter.id,
        chapterNo: data.chapterNo,
        topic: data.topic,
      })
    }
  }

  const handleBatchToggle = async (classLevel: string, subject: string, done: boolean) => {
    try {
      setBatchTogglingBook(subject)
      await batchToggleBook({ classLevel, subject, done })
    } catch (err) {
      showError(err, done ? 'Mark all completed' : 'Reset all chapters')
    } finally {
      setBatchTogglingBook(null)
    }
  }

  const toggleSubjectCollapse = (subj: string) => {
    setCollapsedSubjects((prev) => ({ ...prev, [subj]: !prev[subj] }))
  }

  return (
    <AppLayout>
      <div className="animate-in fade-in duration-300 pb-16">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-[20px]">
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
            <p className="text-[15px] sm:text-[16px] font-normal leading-relaxed text-slate-600 dark:text-slate-400 mt-1">
              Class 6 to 12 textbook chapters across History, Geography, Polity &amp; Economics
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => {
                setModalClass(effectiveClass)
                setModalSubject('')
                setModalCount('10')
                setIsAddBookModalOpen(true)
              }}
              className="inline-flex items-center gap-2 h-[40px] px-4 rounded-xl text-[14px] font-semibold shadow-md transition-all hover:opacity-95 active:scale-95 cursor-pointer"
              style={{
                backgroundColor: currentAccentColor,
                color: currentAccentForeground,
              }}
            >
              <Plus className="size-4" />
              <span>Add NCERT book</span>
            </button>
          </div>
        </div>

        {/* Search & Class Filter Row */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 mb-[20px]">
          {/* Class Filter Chips */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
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
                      : 'bg-white/60 dark:bg-white/5 border border-black/5 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-white/90 dark:hover:bg-white/10'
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

          {/* Search Box */}
          <div className="relative min-w-[220px] max-w-xs">
            <Search className="size-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search books or chapters…"
              className="h-[38px] pl-9 text-xs sm:text-sm bg-white/60 dark:bg-white/5 border-black/5 dark:border-white/10"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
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
            {filteredSubjects.length === 0 ? (
              <GlassCard className="p-10 text-center space-y-3">
                <div className="size-12 rounded-2xl bg-black/5 dark:bg-white/5 flex items-center justify-center text-slate-400 mx-auto">
                  <Library className="size-6" />
                </div>
                <h3 className="text-[20px] font-semibold text-slate-900 dark:text-white">
                  {searchQuery ? 'No matching books found' : 'Nothing here yet'}
                </h3>
                <p className="text-[15px] text-slate-500 max-w-sm mx-auto">
                  {searchQuery
                    ? `No textbooks or chapters matched "${searchQuery}". Try a different keyword.`
                    : `Add textbooks for ${effectiveClass} to start checking off foundational chapters.`}
                </p>
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="inline-flex items-center gap-1.5 h-[38px] px-4 rounded-xl text-[14px] font-semibold bg-white/80 dark:bg-slate-800 border border-black/10 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-black/5 transition-all cursor-pointer"
                  >
                    <span>Clear Search</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setModalClass(effectiveClass)
                      setModalSubject('')
                      setModalCount('10')
                      setIsAddBookModalOpen(true)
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
                )}
              </GlassCard>
            ) : (
              filteredSubjects.map((subj) => {
                const subjChapters = subjectsMap[subj] || []
                const doneCount = subjChapters.filter((c) => c.done).length
                const totalCount = subjChapters.length
                const percent = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0
                const isCollapsed = Boolean(collapsedSubjects[subj])
                const isAllDone = totalCount > 0 && doneCount === totalCount
                const isBatchLoading = batchTogglingBook === subj
                const maxChapterNo =
                  subjChapters.length > 0
                    ? Math.max(...subjChapters.map((c) => c.chapterNo))
                    : 0

                return (
                  <GlassCard key={subj} className="overflow-hidden">
                    {/* Subject Header */}
                    <div
                      onClick={() => toggleSubjectCollapse(subj)}
                      className="p-[18px] sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-3 cursor-pointer hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors"
                    >
                      {/* Left: Book Title & Progress bar */}
                      <div className="space-y-1.5 flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-[17px] sm:text-[19px] font-semibold text-slate-900 dark:text-white truncate">
                            {subj}
                          </h3>
                          <span className="text-[13px] font-medium text-slate-400 tabular-nums">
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

                      {/* Right: Percent badge & Action buttons */}
                      <div
                        className="flex items-center gap-1.5 sm:gap-2 shrink-0 self-end md:self-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span
                          className={`text-[12px] sm:text-[13px] font-semibold px-2.5 py-1 rounded-full tabular-nums mr-1 ${
                            percent === 100
                              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                              : 'bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {percent}%
                        </span>

                        {/* Mark All Done / Reset All */}
                        <button
                          type="button"
                          onClick={() => handleBatchToggle(effectiveClass, subj, !isAllDone)}
                          disabled={isBatchLoading}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
                          title={isAllDone ? 'Reset all chapters' : 'Mark all as done'}
                        >
                          {isBatchLoading ? (
                            <Loader2 className="size-4 animate-spin text-slate-400" />
                          ) : isAllDone ? (
                            <RotateCcw className="size-4" />
                          ) : (
                            <CheckCheck className="size-4" />
                          )}
                        </button>

                        {/* Add Chapter to Book */}
                        <button
                          type="button"
                          onClick={() =>
                            setChapterModalState({
                              isOpen: true,
                              mode: 'add',
                              classLevel: effectiveClass,
                              subject: subj,
                              suggestedChapterNo: maxChapterNo + 1,
                            })
                          }
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
                          title="Add chapter to this book"
                        >
                          <Plus className="size-4" />
                        </button>

                        {/* Edit Book (Rename / Move Class) */}
                        <button
                          type="button"
                          onClick={() =>
                            setEditBookTarget({
                              classLevel: effectiveClass,
                              subject: subj,
                            })
                          }
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
                          title="Edit book details"
                        >
                          <Pencil className="size-4" />
                        </button>

                        {/* Delete Book (Opens Custom Delete Modal - NO window.confirm!) */}
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteBookTarget({
                              classLevel: effectiveClass,
                              subject: subj,
                              totalChapters: totalCount,
                              doneChapters: doneCount,
                            })
                          }
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer"
                          title="Delete book"
                        >
                          <Trash2 className="size-4" />
                        </button>

                        {/* Collapse toggle */}
                        <button
                          type="button"
                          onClick={() => toggleSubjectCollapse(subj)}
                          aria-label={isCollapsed ? 'Expand' : 'Collapse'}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                        >
                          {isCollapsed ? (
                            <ChevronDown className="size-4" />
                          ) : (
                            <ChevronUp className="size-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Chapters Grid */}
                    {!isCollapsed && (
                      <div className="px-4 pb-5 sm:px-5 border-t border-black/5 dark:border-white/10 pt-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                          {subjChapters.map((ch) => (
                            <GlassCardInner
                              key={ch.id}
                              onClick={() => handleToggleChapter(ch.id, !ch.done)}
                              className="group p-3 flex items-center justify-between gap-2.5 cursor-pointer hover:bg-black/[0.03] dark:hover:bg-white/[0.03] transition-colors relative"
                            >
                              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    handleToggleChapter(ch.id, !ch.done)
                                  }}
                                  className={`size-5 rounded-md flex items-center justify-center shrink-0 transition-all ${
                                    ch.done
                                      ? 'bg-emerald-500 text-white shadow-xs'
                                      : 'border border-slate-300 dark:border-slate-700 bg-white/50 dark:bg-slate-800/50 hover:border-slate-400'
                                  }`}
                                >
                                  {ch.done && <Check className="size-3.5 stroke-[3]" />}
                                </button>

                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5">
                                    <span
                                      className={`text-[13px] font-semibold ${
                                        ch.done
                                          ? 'text-slate-400 dark:text-slate-500'
                                          : 'text-slate-900 dark:text-slate-100'
                                      }`}
                                    >
                                      Chapter {ch.chapterNo}
                                    </span>
                                  </div>
                                  {ch.topic && (
                                    <p
                                      className={`text-[12px] truncate leading-tight ${
                                        ch.done
                                          ? 'text-slate-400 line-through dark:text-slate-500'
                                          : 'text-slate-600 dark:text-slate-400'
                                      }`}
                                      title={ch.topic}
                                    >
                                      {ch.topic}
                                    </p>
                                  )}
                                </div>
                              </div>

                              {/* Right side: Done Date & Chapter actions */}
                              <div className="flex items-center gap-1.5 shrink-0">
                                {ch.done && ch.doneOn && (
                                  <span className="text-[11px] text-slate-400 font-semibold tabular-nums">
                                    {ch.doneOn}
                                  </span>
                                )}

                                {/* Chapter actions (Edit & Delete) */}
                                <div
                                  className="flex items-center opacity-80 sm:opacity-0 group-hover:opacity-100 transition-opacity"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setChapterModalState({
                                        isOpen: true,
                                        mode: 'edit',
                                        classLevel: ch.classLevel,
                                        subject: ch.subject,
                                        chapter: ch,
                                      })
                                    }
                                    className="p-1 rounded text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                                    title="Edit chapter"
                                  >
                                    <Pencil className="size-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDeleteChapterTarget(ch)}
                                    className="p-1 rounded text-slate-400 hover:text-red-500 transition-colors"
                                    title="Delete chapter"
                                  >
                                    <Trash2 className="size-3.5" />
                                  </button>
                                </div>
                              </div>
                            </GlassCardInner>
                          ))}

                          {/* Quick Add Chapter Card */}
                          <button
                            type="button"
                            onClick={() =>
                              setChapterModalState({
                                isOpen: true,
                                mode: 'add',
                                classLevel: effectiveClass,
                                subject: subj,
                                suggestedChapterNo: maxChapterNo + 1,
                              })
                            }
                            className="p-3 rounded-xl border border-dashed border-black/15 dark:border-white/15 hover:border-black/30 dark:hover:border-white/30 bg-transparent flex items-center justify-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-all cursor-pointer min-h-[50px]"
                          >
                            <Plus className="size-3.5" />
                            <span>Add Chapter {maxChapterNo + 1}</span>
                          </button>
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
        {isAddBookModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
            <div
              className="absolute inset-0"
              onClick={submittingAdd ? undefined : () => setIsAddBookModalOpen(false)}
            />
            <div className="relative w-full max-w-lg z-10 animate-in zoom-in-95 duration-200">
              <GlassCard className="p-6 sm:p-8 shadow-2xl border-white/20 dark:border-white/10">
                <div className="flex items-center justify-between pb-4 mb-5 border-b border-black/5 dark:border-white/10">
                  <h2 className="text-[20px] sm:text-[22px] font-semibold tracking-[-0.01em] text-slate-900 dark:text-white flex items-center gap-2">
                    <span>Add NCERT book</span>
                    <Sparkles className="size-4" style={{ color: currentAccentColor }} />
                  </h2>
                  <button
                    type="button"
                    onClick={() => setIsAddBookModalOpen(false)}
                    disabled={submittingAdd}
                    className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 disabled:opacity-50 cursor-pointer"
                  >
                    <X className="size-5" />
                  </button>
                </div>

                <form onSubmit={handleAddBookSubmit} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold tracking-[0.08em] uppercase text-slate-600 dark:text-slate-300">
                      Class Level
                    </label>
                    <select
                      value={modalClass}
                      onChange={(e) => setModalClass(e.target.value)}
                      disabled={submittingAdd}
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
                      disabled={submittingAdd}
                      className="h-10 text-sm font-normal"
                      autoFocus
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
                      disabled={submittingAdd}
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

                  <div className="pt-3 flex items-center justify-end gap-3 border-t border-black/5 dark:border-white/10">
                    <button
                      type="button"
                      onClick={() => setIsAddBookModalOpen(false)}
                      disabled={submittingAdd}
                      className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-400 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submittingAdd || !modalSubject.trim()}
                      className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-xs sm:text-sm font-bold shadow-md hover:opacity-90 active:scale-95 disabled:opacity-50 cursor-pointer"
                      style={{
                        backgroundColor: currentAccentColor,
                        color: currentAccentForeground,
                      }}
                    >
                      {submittingAdd ? (
                        <>
                          <Loader2 className="size-4 animate-spin" />
                          <span>Generating Chapters…</span>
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

        {/* Delete Book Modal (Replaces browser confirm alert!) */}
        <DeleteBookModal
          isOpen={deleteBookTarget !== null}
          classLevel={deleteBookTarget?.classLevel || ''}
          subject={deleteBookTarget?.subject || ''}
          totalChapters={deleteBookTarget?.totalChapters || 0}
          doneChapters={deleteBookTarget?.doneChapters || 0}
          onClose={() => setDeleteBookTarget(null)}
          onConfirm={handleConfirmDeleteBook}
          isDeleting={isDeletingBook}
        />

        {/* Delete Chapter Modal */}
        <DeleteChapterModal
          isOpen={deleteChapterTarget !== null}
          chapter={deleteChapterTarget}
          onClose={() => setDeleteChapterTarget(null)}
          onConfirm={handleConfirmDeleteChapter}
          isDeleting={isDeletingChapter}
        />

        {/* Edit Book Modal */}
        <EditBookModal
          isOpen={editBookTarget !== null}
          currentClassLevel={editBookTarget?.classLevel || 'Class 6'}
          currentSubject={editBookTarget?.subject || ''}
          onClose={() => setEditBookTarget(null)}
          onSave={handleSaveEditBook}
        />

        {/* Add / Edit Chapter Modal */}
        <ChapterModal
          isOpen={chapterModalState.isOpen}
          mode={chapterModalState.mode}
          classLevel={chapterModalState.classLevel}
          subject={chapterModalState.subject}
          initialChapter={chapterModalState.chapter}
          suggestedChapterNo={chapterModalState.suggestedChapterNo}
          onClose={() =>
            setChapterModalState((prev) => ({
              ...prev,
              isOpen: false,
              chapter: null,
            }))
          }
          onSave={handleSaveChapterModal}
        />
      </div>
    </AppLayout>
  )
}
