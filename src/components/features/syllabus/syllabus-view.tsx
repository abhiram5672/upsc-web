'use client'

import React, { useState, useMemo } from 'react'
import {
  Search,
  Plus,
  BookOpen,
  AlertCircle,
  RefreshCw,
  Folder,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import { AppLayout } from '@/components/layout/app-layout'
import { GlassCard } from '@/components/ui/glass-card'
import { Input } from '@/components/ui/input'
import { useAppTheme } from '@/context/theme-context'
import { useSyllabus, type TopicItem } from '@/hooks/use-syllabus'
import { TopicCard } from '@/components/features/syllabus/topic-card'
import { AddTopicModal } from '@/components/features/syllabus/add-topic-modal'
import { DeleteTopicModal } from '@/components/features/syllabus/delete-topic-modal'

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
    addTopic,
    updateTopic,
    deleteTopic,
    isDeletingTopic,
  } = useSyllabus()

  const [searchQuery, setSearchQuery] = useState('')
  const [selectedPaper, setSelectedPaper] = useState<string | null>(null)
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [topicToEdit, setTopicToEdit] = useState<TopicItem | null>(null)
  const [topicToDelete, setTopicToDelete] = useState<TopicItem | null>(null)
  const [collapsedSubjects, setCollapsedSubjects] = useState<Record<string, boolean>>({})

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

  const toggleSubjectCollapsed = (key: string) => {
    setCollapsedSubjects((prev) => ({
      ...prev,
      [key]: !prev[key],
    }))
  }

  const isSearching = searchQuery.trim().length > 0

  return (
    <AppLayout>
      <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-300 pb-16">
        {/* Header & Quick Action Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
              <span className="text-[13px] font-semibold tracking-[0.08em] uppercase text-slate-500 dark:text-slate-400">
                UPSC Civil Services Examination
              </span>
              <span className="size-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
              <span
                className="text-[13px] font-medium px-2.5 py-0.5 rounded-full tabular-nums"
                style={{
                  backgroundColor: `${currentAccentColor}1F`,
                  color: currentAccentColor,
                }}
              >
                {overallDone}/{overallTotal} Topics Mastered
              </span>
            </div>
            <h1 className="text-[28px] sm:text-[32px] font-bold tracking-[-0.02em] text-slate-900 dark:text-white leading-tight">
              Syllabus Coverage
            </h1>
            <p className="text-[16px] font-normal leading-relaxed text-slate-600 dark:text-slate-400 mt-1">
              Micro-topic master tracker with automated spaced revisions
            </p>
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
            <span>New topic</span>
          </button>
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
          <GlassCard className="p-6 border-red-500/30 bg-red-50/40 dark:bg-red-950/20">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="size-10 rounded-2xl bg-red-500/10 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                  <AlertCircle className="size-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-semibold text-red-900 dark:text-red-200">
                    Failed to load syllabus topics
                  </h3>
                  <p className="text-xs text-red-700 dark:text-red-300 mt-0.5">
                    {error?.message || 'Error communicating with Supabase database.'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => refetch()}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-red-600 text-white hover:bg-red-700 transition-colors shadow-sm cursor-pointer"
              >
                <RefreshCw className="size-3.5" />
                <span>Retry</span>
              </button>
            </div>
          </GlassCard>
        )}

        {/* Main Content */}
        {!isLoading && (
          <div className="space-y-6">
            {/* 1. Filter Chips Row for Papers */}
            {papers.length > 0 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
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
                        </div>
                      </div>
                    )
                  })}
                </div>
              </GlassCard>
            )}

            {/* 3. TOPICS LIST GROUPED BY SUBJECT */}
            {sortedGroupKeys.length === 0 ? (
              <GlassCard className="p-8 text-center space-y-3">
                <div className="size-12 rounded-2xl bg-black/5 dark:bg-white/5 flex items-center justify-center text-slate-400 mx-auto">
                  <BookOpen className="size-6" />
                </div>
                <h3 className="text-base sm:text-lg font-semibold text-slate-800 dark:text-slate-200">
                  {isSearching
                    ? 'No matching topics found'
                    : 'Nothing to show yet'}
                </h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  {isSearching
                    ? 'Try searching with a different term, or clear the search to view all topics.'
                    : 'Add a topic to get started building your UPSC study tracker.'}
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
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold tracking-[0.08em] uppercase text-slate-500 dark:text-slate-400">
                    {isSearching
                      ? 'SEARCH RESULTS'
                      : (effectivePaper || 'TOPICS').toUpperCase()}
                  </h3>
                  <span className="text-xs text-slate-400 font-medium tabular-nums">
                    {filteredTopics.length}{' '}
                    {filteredTopics.length === 1 ? 'topic' : 'topics'}
                  </span>
                </div>

                {sortedGroupKeys.map((key) => {
                  const subjectTopics = groupedBySubject[key] || []
                  const subjectDone = subjectTopics.filter((t) => t.isDone).length
                  const subjectTotal = subjectTopics.length
                  const isAllDone = subjectDone === subjectTotal && subjectTotal > 0
                  const isCollapsed = Boolean(collapsedSubjects[key])

                  const subjectLabel = isSearching
                    ? `${subjectTopics[0].paper} · ${subjectTopics[0].subject}`
                    : subjectTopics[0].subject

                  return (
                    <div key={key} className="space-y-3">
                      {/* Subject Section Header */}
                      <div
                        onClick={() => toggleSubjectCollapsed(key)}
                        className="flex items-center justify-between p-3.5 rounded-2xl bg-white/40 dark:bg-white/[0.03] border border-black/5 dark:border-white/10 backdrop-blur-sm cursor-pointer hover:bg-white/60 dark:hover:bg-white/[0.06] transition-all"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Folder
                            className="size-4 shrink-0"
                            style={{ color: currentAccentColor }}
                          />
                          <h4 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white truncate">
                            {subjectLabel}
                          </h4>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`text-xs font-semibold px-2.5 py-0.5 rounded-full tabular-nums ${
                              isAllDone
                                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                : 'bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {subjectDone}/{subjectTotal}
                          </span>

                          <button
                            type="button"
                            aria-label={isCollapsed ? 'Expand subject' : 'Collapse subject'}
                            className="p-1 rounded-md text-slate-400"
                          >
                            {isCollapsed ? (
                              <ChevronDown className="size-4" />
                            ) : (
                              <ChevronUp className="size-4" />
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Topic Cards under this Subject */}
                      {!isCollapsed && (
                        <div className="space-y-3 pl-1 sm:pl-2">
                          {subjectTopics.map((topic) => (
                            <TopicCard
                              key={topic.id}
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
                              onEditTopic={(t) => {
                                setTopicToEdit(t)
                                setIsAddModalOpen(true)
                              }}
                              onDeleteTopic={(t) => {
                                setTopicToDelete(t)
                              }}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  )
                })}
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
              await deleteTopic({ id: topicToDelete.id })
              setTopicToDelete(null)
            }
          }}
        />
      </div>
    </AppLayout>
  )
}
