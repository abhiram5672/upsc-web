'use client'

import React, { useState, useMemo, useEffect } from 'react'
import {
  Search,
  Plus,
  BookOpen,
  AlertCircle,
  RefreshCw,
  Folder,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Trash2,
  Upload,
} from 'lucide-react'
import { AppLayout } from '@/components/layout/app-layout'
import { GlassCard } from '@/components/ui/glass-card'
import { Input } from '@/components/ui/input'
import { useAppTheme } from '@/context/theme-context'
import { useSyllabus, type TopicItem } from '@/hooks/use-syllabus'
import { TopicCard } from '@/components/features/syllabus/topic-card'
import { ShowAllList } from '@/components/shared/show-all-list'
import { AddTopicModal } from '@/components/features/syllabus/add-topic-modal'
import { DeleteTopicModal } from '@/components/features/syllabus/delete-topic-modal'
import { DeletePaperModal } from '@/components/features/syllabus/delete-paper-modal'
import { UploadSyllabusModal } from '@/components/features/syllabus/upload-syllabus-modal'
import {
  FirstVisitCard,
  START_OWN_TOPICS_STORAGE_KEY,
} from '@/components/features/syllabus/first-visit-card'
import { ErrorMessage, showError } from '@/components/shared/error-message'
import { translateError } from '@/lib/errors/translate-error'

export function SyllabusView() {
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const {
    data: topics = [],
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
    setSubtopicDone,
    addSubtopic,
    updateSubtopic,
    deleteSubtopic,
    setTopicDone,
    completeRevision,
    undoRevision,
    completeSubtopicRevision,
    undoSubtopicRevision,
    addTopic,
    updateTopic,
    deleteTopic,
    isDeletingTopic,
    deletePaper,
    isDeletingPaper,
    importSyllabus,
  } = useSyllabus()

  const [searchQuery, setSearchQuery] = useState('')
  const [selectedPaper, setSelectedPaper] = useState<string | null>(null)
  const [visibleSubjectsCount, setVisibleSubjectsCount] = useState(20)
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false)
  const [topicToEdit, setTopicToEdit] = useState<TopicItem | null>(null)
  const [topicToDelete, setTopicToDelete] = useState<TopicItem | null>(null)
  const [paperToDelete, setPaperToDelete] = useState<string | null>(null)
  const [expandedSubjects, setExpandedSubjects] = useState<Record<string, boolean>>({})
  const [dismissedFirstVisit, setDismissedFirstVisit] = useState(false)
  const [loadResult, setLoadResult] = useState<{
    count: number
    gsCount?: number
    optionalCount?: number
    note?: string
  } | null>(null)

  useEffect(() => {
    queueMicrotask(() => {
      try {
        const stored = localStorage.getItem(START_OWN_TOPICS_STORAGE_KEY)
        if (stored === 'true') {
          setDismissedFirstVisit(true)
        }
      } catch {
        // Ignore localStorage restrictions
      }
    })
  }, [])

  const handleLoadSuccess = (result: {
    count: number
    gsCount?: number
    optionalCount?: number
    note?: string
  }) => {
    setLoadResult(result)
    setExpandedSubjects({})
    refetch()
  }

  // Active (non-archived) topics
  const activeTopics = useMemo(() => {
    return topics.filter((t) => !t.archived)
  }, [topics])

  // Distinct papers sorted
  const papers = useMemo(() => {
    const set = new Set<string>()
    activeTopics.forEach((t) => set.add(t.paper))
    return Array.from(set).sort()
  }, [activeTopics])

  // Automatically select the first paper if none selected or if selectedPaper no longer exists
  const effectivePaper = useMemo(() => {
    if (selectedPaper && papers.includes(selectedPaper)) {
      return selectedPaper
    }
    return papers.length > 0 ? papers[0] : null
  }, [selectedPaper, papers])

  // Summary counts for paper pending deletion
  const paperToDeleteStats = useMemo(() => {
    if (!paperToDelete) {
      return { subjectCount: 0, topicCount: 0, subtopicCount: 0 }
    }
    const paperTopics = activeTopics.filter(
      (t) => t.paper.trim().toLowerCase() === paperToDelete.trim().toLowerCase()
    )
    const subjects = new Set(
      paperTopics.map((t) => t.subject.trim().toLowerCase())
    )
    const subtopicsCount = paperTopics.reduce(
      (sum, t) => sum + (t.subtopics?.length || 0),
      0
    )
    return {
      subjectCount: subjects.size,
      topicCount: paperTopics.length,
      subtopicCount: subtopicsCount,
    }
  }, [paperToDelete, activeTopics])

  // Counts and progress metrics per paper
  const { counts, progress, overallDone, overallTotal } = useMemo(() => {
    const cMap: Record<string, number> = {}
    const pMap: Record<string, { done: number; total: number }> = {}
    let totalDone = 0

    activeTopics.forEach((t) => {
      cMap[t.paper] = (cMap[t.paper] || 0) + 1
      const current = pMap[t.paper] || { done: 0, total: 0 }
      const doneCount = current.done + (t.isDone ? 1 : 0)
      const totalCount = current.total + 1
      pMap[t.paper] = { done: doneCount, total: totalCount }
      if (t.isDone) totalDone += 1
    })

    return {
      counts: cMap,
      progress: pMap,
      overallDone: totalDone,
      overallTotal: activeTopics.length,
    }
  }, [activeTopics])

  // Filter topics by query or selected paper
  const filteredTopics = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (q.length === 0) {
      return activeTopics.filter((t) => t.paper === effectivePaper)
    }

    return activeTopics.filter((t) => {
      const subNames = t.subtopics.map((s) => s.name).join(' ')
      const hay = [t.paper, t.subject, t.topic, subNames].join(' ').toLowerCase()
      return hay.includes(q)
    })
  }, [activeTopics, searchQuery, effectivePaper])

  // Group topics by paper|subject
  const groupedBySubject = useMemo(() => {
    const groups: Record<string, TopicItem[]> = {}
    filteredTopics.forEach((t) => {
      const key = `${t.paper}|${t.subject}`
      if (!groups[key]) groups[key] = []
      groups[key].push(t)
    })
    return groups
  }, [filteredTopics])

  const sortedGroupKeys = useMemo(() => {
    return Object.keys(groupedBySubject).sort()
  }, [groupedBySubject])

  // Reset pagination to 20 when search query or paper tab changes
  useEffect(() => {
    queueMicrotask(() => {
      setVisibleSubjectsCount(20)
    })
  }, [searchQuery, effectivePaper])

  // Slice visible subjects to avoid massive DOM trees (show 20 at a time)
  const visibleGroupKeys = useMemo(() => {
    return sortedGroupKeys.slice(0, visibleSubjectsCount)
  }, [sortedGroupKeys, visibleSubjectsCount])

  const hasMoreSubjects = sortedGroupKeys.length > visibleSubjectsCount
  const remainingSubjectsCount = sortedGroupKeys.length - visibleSubjectsCount

  const toggleSubjectExpanded = (key: string) => {
    setExpandedSubjects((prev) => ({
      ...prev,
      [key]: !prev[key],
    }))
  }

  const areAllExpanded = useMemo(() => {
    return (
      visibleGroupKeys.length > 0 &&
      visibleGroupKeys.every((key) => Boolean(expandedSubjects[key]))
    )
  }, [visibleGroupKeys, expandedSubjects])

  const areAllCollapsed = useMemo(() => {
    return (
      visibleGroupKeys.length > 0 &&
      visibleGroupKeys.every((key) => !expandedSubjects[key])
    )
  }, [visibleGroupKeys, expandedSubjects])

  const handleExpandAll = () => {
    setExpandedSubjects((prev) => {
      const next = { ...prev }
      visibleGroupKeys.forEach((key) => {
        next[key] = true
      })
      return next
    })
  }

  const handleCollapseAll = () => {
    setExpandedSubjects((prev) => {
      const next = { ...prev }
      visibleGroupKeys.forEach((key) => {
        next[key] = false
      })
      return next
    })
  }

  const isSearching = searchQuery.trim().length > 0

  return (
    <AppLayout>
      <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-300 pb-16">
        {/* Header & Quick Action Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-[28px] sm:text-[32px] font-bold tracking-[-0.02em] text-slate-900 dark:text-white leading-tight">
              Syllabus Coverage
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => refetch()}
              disabled={isLoading || isFetching}
              className="h-[40px] px-4 rounded-xl text-[14px] font-semibold inline-flex items-center gap-2 border border-black/5 dark:border-white/10 bg-white/50 dark:bg-white/5 text-slate-700 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-white/10 transition-all cursor-pointer disabled:opacity-50"
              title="Refresh syllabus state"
            >
              <RefreshCw
                className={`size-3.5 ${isFetching ? 'animate-spin' : ''}`}
              />
              <span>{isFetching ? 'Syncing...' : 'Sync'}</span>
            </button>
          </div>
        </div>

        {/* Top Action Bar: Search Input + Add Topic Button */}
        <div className="flex items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-slate-400" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search topics or subtopics..."
              className="pl-10 h-11 text-[15px] rounded-xl border-black/10 dark:border-white/10 bg-white/70 dark:bg-slate-900/60 backdrop-blur-md"
            />
            {isSearching && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                Clear
              </button>
            )}
          </div>

          <div id="tour-syllabus-actions" className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setIsUploadModalOpen(true)}
              className="h-11 px-4 rounded-xl text-[14px] font-semibold inline-flex items-center gap-2 border border-black/10 dark:border-white/10 bg-white/70 dark:bg-white/5 text-slate-700 dark:text-slate-300 hover:bg-white/95 dark:hover:bg-white/10 transition-all cursor-pointer shadow-xs shrink-0"
              title="Upload syllabus from JSON or CSV"
            >
              <Upload className="size-4 text-slate-500 dark:text-slate-400 shrink-0" />
              <span className="hidden sm:inline">Upload syllabus</span>
              <span className="sm:hidden">Upload</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setTopicToEdit(null)
                setIsAddModalOpen(true)
              }}
              className="inline-flex items-center justify-center gap-2 px-5 h-11 rounded-xl text-[14px] font-semibold shadow-md transition-all hover:opacity-95 active:scale-95 cursor-pointer shrink-0"
              style={{
                backgroundColor: currentAccentColor,
                color: currentAccentForeground,
              }}
            >
              <Plus className="size-4" />
              <span className="hidden sm:inline">Add topic</span>
              <span className="sm:hidden">Add</span>
            </button>
          </div>
        </div>

        {/* Loading Placeholder */}
        {isLoading && (
          <div className="space-y-4 animate-pulse">
            <GlassCard className="p-6">
              <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-1/4 mb-4" />
              <div className="space-y-3">
                <div className="h-6 bg-slate-200 dark:bg-slate-800 rounded" />
                <div className="h-6 bg-slate-200 dark:bg-slate-800 rounded w-5/6" />
              </div>
            </GlassCard>
            <div className="space-y-3">
              <div className="h-20 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
              <div className="h-20 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
            </div>
          </div>
        )}

        {/* Error State with Retry */}
        {isError && (
          <ErrorMessage
            title="Couldn't load syllabus"
            message={translateError(error, 'Syllabus load').message}
            action={translateError(error, 'Syllabus load').action}
            onRetry={() => refetch()}
          />
        )}

        {/* Main Content */}
        {!isLoading && (
          <div className="space-y-6">
            {/* Success / Status Note after loading */}
            {loadResult && (
              <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-800 dark:text-emerald-300 space-y-1">
                <div className="flex items-center gap-2 font-semibold text-sm">
                  <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>
                    Successfully loaded {loadResult.count} topics into your syllabus
                    {loadResult.gsCount !== undefined && loadResult.optionalCount !== undefined
                      ? ` (${loadResult.gsCount} GS, ${loadResult.optionalCount} Optional)`
                      : ''}!
                  </span>
                </div>
                {loadResult.note && (
                  <p
                    className={
                      loadResult.optionalCount === 0 &&
                      loadResult.note.startsWith('No optional')
                        ? 'text-xs text-amber-700 dark:text-amber-400 pl-6'
                        : 'text-xs text-emerald-700 dark:text-emerald-300 pl-6'
                    }
                  >
                    {loadResult.note}
                  </p>
                )}
              </div>
            )}

            {/* 1. Filter Chips Row for Papers */}
            {papers.length > 0 ? (
              <div id="tour-syllabus-papers" className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                {papers.map((p) => {
                  const isSelected = !isSearching && p === effectivePaper
                  const count = counts[p] || 0

                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => {
                        setSelectedPaper(p)
                        setSearchQuery('')
                      }}
                      className={`h-[38px] px-3.5 rounded-xl text-[14px] font-semibold inline-flex items-center gap-2 transition-all shadow-xs shrink-0 cursor-pointer ${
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
                      <span>{p}</span>
                      <span
                        className={`text-[12px] font-medium px-2 py-0.5 rounded-full tabular-nums ${
                          isSelected
                            ? 'bg-black/20 text-white'
                            : 'bg-black/5 dark:bg-white/10 text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  )
                })}
              </div>
            ) : (
              <div id="tour-syllabus-papers" className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none opacity-60 pointer-events-none">
                {['GS 1', 'GS 2', 'GS 3', 'GS 4', 'Optional'].map((p) => (
                  <div
                    key={p}
                    className="h-[38px] px-3.5 rounded-xl text-[14px] font-semibold inline-flex items-center gap-2 bg-white/40 dark:bg-white/5 border border-black/5 dark:border-white/10 text-slate-500 shrink-0"
                  >
                    <span>{p}</span>
                    <span className="text-[12px] font-medium px-2 py-0.5 rounded-full bg-black/5 dark:bg-white/10 text-slate-400">
                      0
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* 2. PROGRESS SUMMARY CARD AT THE TOP */}
            {papers.length > 0 && (
              <GlassCard className="p-[24px] sm:p-6">
                <div className="flex items-center justify-between pb-3 mb-4 border-b border-black/5 dark:border-white/10">
                  <div className="flex items-center gap-2">
                    <BookOpen
                      className="size-4"
                      style={{ color: currentAccentColor }}
                    />
                    <h2 className="text-[13px] font-semibold tracking-[0.08em] uppercase text-slate-500 dark:text-slate-400">
                      PROGRESS
                    </h2>
                  </div>

                  <div className="text-[13px] font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                    Overall:{' '}
                    <span style={{ color: currentAccentColor }}>
                      {overallTotal > 0
                        ? Math.round((overallDone / overallTotal) * 100)
                        : 0}
                      %
                    </span>
                  </div>
                </div>

                <div className="space-y-3">
                  {papers.map((p) => {
                    const prog = progress[p] || { done: 0, total: 0 }
                    const percent =
                      prog.total > 0
                        ? Math.round((prog.done / prog.total) * 100)
                        : 0

                    return (
                      <div
                        key={p}
                        onClick={() => {
                          setSelectedPaper(p)
                          setSearchQuery('')
                        }}
                        className="flex items-center justify-between gap-4 p-2 rounded-xl hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors cursor-pointer"
                        title={`Click to view ${p} topics`}
                      >
                        <div className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200 min-w-32 truncate tabular-nums">
                          {p} · {prog.done}/{prog.total}
                        </div>

                        <div className="flex items-center gap-3 flex-1 max-w-xs sm:max-w-sm justify-end">
                          <div className="w-full h-2 rounded-full bg-black/5 dark:bg-white/10 overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-500 ease-out"
                              style={{
                                width: `${percent}%`,
                                backgroundColor:
                                  percent === 100
                                    ? '#10B981'
                                    : currentAccentColor,
                              }}
                            />
                          </div>

                          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 w-9 text-right tabular-nums">
                            {percent}%
                          </span>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              setPaperToDelete(p)
                            }}
                            className="p-1 rounded-md text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10 transition-colors shrink-0"
                            title={`Delete ${p}`}
                            aria-label={`Delete ${p}`}
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </GlassCard>
            )}

            {/* 3. TOPICS LIST GROUPED BY SUBJECT OR FIRST-VISIT / EMPTY STATE */}
            {activeTopics.length === 0 && !dismissedFirstVisit ? (
              <FirstVisitCard
                id="tour-syllabus-subject"
                onSuccess={handleLoadSuccess}
                onStartOwnTopics={() => setDismissedFirstVisit(true)}
              />
            ) : sortedGroupKeys.length === 0 ? (
              <GlassCard id="tour-syllabus-subject" className="p-8 text-center space-y-3 min-h-[140px]">
                <div className="size-12 rounded-2xl bg-black/5 dark:bg-white/5 flex items-center justify-center text-slate-400 mx-auto">
                  <BookOpen className="size-6" />
                </div>
                <h3 className="text-base sm:text-lg font-semibold text-slate-800 dark:text-slate-200">
                  {isSearching
                    ? 'No matching topics found'
                    : 'Nothing here yet'}
                </h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  {isSearching
                    ? 'Try searching with a different term, or clear the search to view all topics.'
                    : 'Add a topic to get started building your revizora syllabus tracker.'}
                </p>
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold shadow-sm transition-all"
                  style={{
                    backgroundColor: currentAccentColor,
                    color: currentAccentForeground,
                  }}
                >
                  <Plus className="size-3.5" />
                  <span>Add topic</span>
                </button>
              </GlassCard>
            ) : (
              <div className="space-y-6">
                {/* Paper Header with Muted Topic Counts, Divider & Expand/Collapse All Control */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-black/5 dark:border-white/10">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2.5">
                      <h3 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                        {isSearching
                          ? 'Search Results'
                          : effectivePaper || 'Topics'}
                      </h3>
                      {!isSearching && effectivePaper && (
                        <button
                          type="button"
                          onClick={() => setPaperToDelete(effectivePaper)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                          title={`Delete ${effectivePaper} and all its topics`}
                        >
                          <Trash2 className="size-3.5" />
                          <span>Delete paper</span>
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-medium tabular-nums">
                      {isSearching
                        ? `${filteredTopics.length} ${filteredTopics.length === 1 ? 'topic' : 'topics'} found`
                        : `${progress[effectivePaper || '']?.total ?? filteredTopics.length} topics · ${progress[effectivePaper || '']?.done ?? 0} completed`}
                    </p>
                  </div>

                  {visibleGroupKeys.length > 0 && (
                    <div className="flex items-center self-start sm:self-auto shrink-0">
                      <div className="inline-flex items-center rounded-xl border border-black/5 dark:border-white/10 bg-white/60 dark:bg-white/5 p-0.5 text-xs font-semibold shadow-2xs">
                        <button
                          type="button"
                          onClick={handleExpandAll}
                          className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                            areAllExpanded
                              ? 'bg-white dark:bg-white/15 text-slate-900 dark:text-white shadow-2xs font-bold'
                              : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                          }`}
                        >
                          Expand all
                        </button>
                        <button
                          type="button"
                          onClick={handleCollapseAll}
                          className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                            areAllCollapsed
                              ? 'bg-white dark:bg-white/15 text-slate-900 dark:text-white shadow-2xs font-bold'
                              : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                          }`}
                        >
                          Collapse all
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {visibleGroupKeys.map((key, groupIndex) => {
                  const subjectTopics = groupedBySubject[key] || []
                  const subjectDone = subjectTopics.filter((t) => t.isDone).length
                  const subjectTotal = subjectTopics.length
                  const isAllDone = subjectDone === subjectTotal && subjectTotal > 0
                  const subjectPercent =
                    subjectTotal > 0
                      ? Math.round((subjectDone / subjectTotal) * 100)
                      : 0
                  const isExpanded = Boolean(expandedSubjects[key])

                  const subjectLabel = isSearching
                    ? `${subjectTopics[0].paper} · ${subjectTopics[0].subject}`
                    : subjectTopics[0].subject

                  return (
                    <div key={key} className="space-y-3">
                      {/* Subject Section Header */}
                      <div
                        id={groupIndex === 0 ? 'tour-syllabus-subject' : undefined}
                        onClick={() => toggleSubjectExpanded(key)}
                        className="flex items-center justify-between gap-3 p-4 min-h-[58px] rounded-2xl bg-white/60 dark:bg-white/[0.04] border border-black/5 dark:border-white/10 hover:bg-white/80 dark:hover:bg-white/[0.08] hover:border-black/10 dark:hover:border-white/15 backdrop-blur-sm cursor-pointer transition-all shadow-2xs"
                      >
                        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                          <Folder
                            className="size-4 shrink-0"
                            style={{ color: currentAccentColor }}
                          />
                          <h4 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white truncate">
                            {subjectLabel}
                          </h4>
                        </div>

                        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
                          <div className="flex flex-col sm:flex-row items-end sm:items-center gap-1 sm:gap-2.5">
                            <div className="w-14 sm:w-20 h-1.5 rounded-full bg-black/5 dark:bg-white/10 overflow-hidden">
                              <div
                                className="h-full rounded-full transition-all duration-300"
                                style={{
                                  width: `${subjectPercent}%`,
                                  backgroundColor: isAllDone
                                    ? '#10B981'
                                    : currentAccentColor,
                                }}
                              />
                            </div>

                            <span
                              className={`text-xs font-semibold px-2.5 py-0.5 rounded-full tabular-nums ${
                                isAllDone
                                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                  : 'bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-400'
                              }`}
                            >
                              {subjectDone}/{subjectTotal}
                            </span>
                          </div>

                          <button
                            type="button"
                            aria-label={isExpanded ? 'Collapse subject' : 'Expand subject'}
                            className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                          >
                            {isExpanded ? (
                              <ChevronUp className="size-4" />
                            ) : (
                              <ChevronDown className="size-4" />
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Topic Cards under this Subject */}
                      {isExpanded && (
                        <ShowAllList
                          items={subjectTopics}
                          initialLimit={10}
                          listClassName="space-y-3 pl-1 sm:pl-2"
                          keyExtractor={(topic) => topic.id}
                          renderItem={(topic, topicIndex) => (
                            <TopicCard
                              key={topic.id}
                              isFirstTopic={groupIndex === 0 && topicIndex === 0}
                              topic={topic}
                              onToggleTopicDone={async (topicId, done) => {
                                await setTopicDone({ topicId, done })
                              }}
                              onToggleSubtopicDone={async (subtopicId, done) => {
                                await setSubtopicDone({ subtopicId, done })
                              }}
                              onAddSubtopic={async (topicId, name) => {
                                await addSubtopic({ topicId, name })
                              }}
                              onUpdateSubtopic={async (subtopicId, name) => {
                                await updateSubtopic({ id: subtopicId, name })
                              }}
                              onDeleteSubtopic={async (subtopicId, topicId) => {
                                await deleteSubtopic({ id: subtopicId, topicId })
                              }}
                              onCompleteRevision={async (topicId) => {
                                await completeRevision({ topicId })
                              }}
                              onUndoRevision={async (topicId) => {
                                await undoRevision({ topicId })
                              }}
                              onCompleteSubtopicRevision={async (subtopicId, topicId) => {
                                await completeSubtopicRevision({ subtopicId, topicId })
                              }}
                              onUndoSubtopicRevision={async (subtopicId, topicId) => {
                                await undoSubtopicRevision({ subtopicId, topicId })
                              }}
                              onEditTopic={(t) => {
                                setTopicToEdit(t)
                                setIsAddModalOpen(true)
                              }}
                              onDeleteTopic={(t) => {
                                setTopicToDelete(t)
                              }}
                            />
)}
                        />
                      )}
                    </div>
                  )
                })}

                {/* Pagination: Show more button when subjects exceed 20 */}
                {hasMoreSubjects && (
                  <div className="pt-2 flex flex-col items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => setVisibleSubjectsCount((prev) => prev + 20)}
                      className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border border-black/10 dark:border-white/10 bg-white/80 dark:bg-white/5 hover:bg-white dark:hover:bg-white/10 transition-all shadow-xs cursor-pointer text-slate-800 dark:text-slate-200"
                    >
                      <ChevronDown className="size-4" />
                      <span>
                        Show more ({Math.min(20, remainingSubjectsCount)} of {remainingSubjectsCount} remaining)
                      </span>
                    </button>
                    <span className="text-xs text-slate-400 tabular-nums">
                      Showing {visibleGroupKeys.length} of {sortedGroupKeys.length} subjects
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Add/Edit Topic Modal */}
        <AddTopicModal
          isOpen={isAddModalOpen}
          onClose={() => {
            setIsAddModalOpen(false)
            setTopicToEdit(null)
          }}
          existingPapers={papers}
          existingTopics={activeTopics}
          topicToEdit={topicToEdit}
          onSave={async (data) => {
            if (topicToEdit) {
              await updateTopic({
                id: topicToEdit.id,
                paper: data.paper,
                subject: data.subject,
                topic: data.topic,
              })
            } else {
              await addTopic(data)
            }
          }}
        />

        {/* Delete Confirmation Modal */}
        <DeleteTopicModal
          isOpen={Boolean(topicToDelete)}
          topic={topicToDelete}
          onClose={() => setTopicToDelete(null)}
          isDeleting={isDeletingTopic}
          onConfirm={async () => {
            if (topicToDelete) {
              try {
                await deleteTopic({ id: topicToDelete.id })
                setTopicToDelete(null)
              } catch (err) {
                showError(err, 'Delete topic')
              }
            }
          }}
        />

        {/* Delete Paper Confirmation Warning Modal */}
        <DeletePaperModal
          isOpen={Boolean(paperToDelete)}
          paper={paperToDelete}
          subjectCount={paperToDeleteStats.subjectCount}
          topicCount={paperToDeleteStats.topicCount}
          subtopicCount={paperToDeleteStats.subtopicCount}
          onClose={() => setPaperToDelete(null)}
          isDeleting={isDeletingPaper}
          onConfirm={async () => {
            if (paperToDelete) {
              try {
                const targetPaper = paperToDelete
                await deletePaper({ paper: targetPaper })
                setPaperToDelete(null)
                if (selectedPaper === targetPaper) {
                  setSelectedPaper(null)
                }
              } catch (err) {
                showError(err, 'Delete paper')
              }
            }
          }}
        />

        {/* Upload Syllabus Modal */}
        <UploadSyllabusModal
          isOpen={isUploadModalOpen}
          onClose={() => setIsUploadModalOpen(false)}
          onImport={async (items) => {
            const res = await importSyllabus(items)
            return res
          }}
          onSuccess={() => {
            setExpandedSubjects({})
            refetch()
          }}
        />
      </div>
    </AppLayout>
  )
}
