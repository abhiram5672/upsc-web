'use client'

import React, { useState } from 'react'
import {
  Award,
  Plus,
  RefreshCw,
  Search,
  Upload,
} from 'lucide-react'
import { AppLayout } from '@/components/layout/app-layout'
import { GlassCard } from '@/components/ui/glass-card'
import { usePtsCards, usePtsDashboard, usePtsMutations } from '@/hooks/use-pts-data'
import { PtsTestCard } from '@/components/features/pts/pts-test-card'
import { ShowAllList } from '@/components/shared/show-all-list'
import { PtsTestModal } from '@/components/features/pts/pts-test-modal'
import { UploadExamsModal } from '@/components/features/pts/upload-exams-modal'
import { type PtsCard } from '@/lib/pts'
import { cn } from '@/lib/utils'
import { useIsTourRunning } from '@/components/tour/tours'
import { ErrorMessage } from '@/components/shared/error-message'
import { translateError } from '@/lib/errors/translate-error'

export function PtsView() {
  const isTourRunning = useIsTourRunning()
  const { data: cards = [], isLoading, isFetching, isError, error, refetch } = usePtsCards()
  const { data: dashboard } = usePtsDashboard()
  const { importSchedule } = usePtsMutations()

  const [activeFilter, setActiveFilter] = useState<'All' | 'Upcoming' | 'Pending' | 'Completed'>('All')
  const [modalOpen, setModalOpen] = useState(false)
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false)
  const [testToEdit, setTestToEdit] = useState<PtsCard | null>(null)
  const [searchQuery, setSearchQuery] = useState('')

  const handleOpenAdd = () => {
    setTestToEdit(null)
    setModalOpen(true)
  }

  const handleOpenEdit = (test: PtsCard) => {
    setTestToEdit(test)
    setModalOpen(true)
  }

  // Filter cards
  const filteredCards = cards.filter((c) => {
    // 1. Tab filter
    if (activeFilter === 'Upcoming' && c.cardState !== 'upcoming') return false
    if (activeFilter === 'Pending' && c.cardState !== 'pending') return false
    if (activeFilter === 'Completed' && c.cardState !== 'completed') return false

    // 2. Search query filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      const matchNo = c.testNo.toLowerCase().includes(q)
      const matchTitle = c.title.toLowerCase().includes(q)
      const matchType = c.type.toLowerCase().includes(q)
      const matchTopics = c.topics.some((tp) => tp.label.toLowerCase().includes(q))
      if (!matchNo && !matchTitle && !matchType && !matchTopics) return false
    }

    return true
  })

  // Filter counts
  const countAll = cards.length
  const countUpcoming = cards.filter((c) => c.cardState === 'upcoming').length
  const countPending = cards.filter((c) => c.cardState === 'pending').length
  const countCompleted = cards.filter((c) => c.cardState === 'completed').length

  const filterTabs = [
    { label: 'All', count: countAll },
    { label: 'Upcoming', count: countUpcoming },
    { label: 'Pending', count: countPending },
    { label: 'Completed', count: countCompleted },
  ] as const

  return (
    <AppLayout>
      <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-300 pb-16">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-[28px] sm:text-[32px] font-bold tracking-[-0.02em] text-slate-900 dark:text-white leading-tight">
              Exam Series &amp; Revisions
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => refetch()}
              disabled={isLoading || isFetching}
              className="h-[40px] px-4 rounded-xl text-[14px] font-semibold inline-flex items-center gap-2 border border-black/5 dark:border-white/10 bg-white/50 dark:bg-white/5 text-slate-700 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-white/10 transition-all cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={cn('size-3.5', isFetching && 'animate-spin')} />
              <span>{isFetching ? 'Syncing...' : 'Refresh'}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsUploadModalOpen(true)}
              className="h-[40px] px-4 rounded-xl text-[14px] font-semibold inline-flex items-center gap-2 border border-black/10 dark:border-white/10 bg-white/70 dark:bg-white/5 text-slate-700 dark:text-slate-300 hover:bg-white/95 dark:hover:bg-white/10 transition-all cursor-pointer shadow-xs shrink-0"
              title="Upload exam series schedule from JSON or CSV"
            >
              <Upload className="size-4 text-slate-500 dark:text-slate-400 shrink-0" />
              <span className="hidden sm:inline">Upload Schedule</span>
              <span className="sm:hidden">Upload</span>
            </button>

            <button
              type="button"
              onClick={handleOpenAdd}
              className="h-[40px] px-4 rounded-xl text-[14px] font-semibold inline-flex items-center gap-2 shadow-md hover:opacity-95 active:scale-95 transition-all cursor-pointer bg-[#FFD93B] text-[#1B1A4B]"
            >
              <Plus className="size-4" />
              <span>Add Exam</span>
            </button>
          </div>
        </div>

        {/* Top Summary Banner */}
        <div className="rounded-3xl p-[24px] sm:p-7 bg-gradient-to-br from-[#5A5BD6] to-[#3D3FB8] text-white shadow-xl shadow-indigo-900/10 dark:shadow-indigo-950/40 relative overflow-hidden">
          <div className="absolute right-0 top-0 translate-x-8 -translate-y-8 size-48 rounded-full bg-white/10 blur-2xl pointer-events-none" />

          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="p-3 rounded-2xl bg-white/20 backdrop-blur-md shrink-0">
                <Award className="size-6 text-white" />
              </div>
              <div>
                <span className="text-[13px] font-semibold tracking-[0.08em] uppercase text-white/70">
                  EXAM TRACKER
                </span>
                <h2 className="text-[20px] sm:text-[22px] font-semibold tracking-[-0.01em] mt-0.5 tabular-nums">
                  {dashboard?.nextTestNo
                    ? `Next: ${dashboard.nextTestNo} in ${dashboard.daysToNextTest ?? 0} days`
                    : 'No upcoming exams scheduled'}
                </h2>
                <p className="text-[14px] font-normal text-white/80 mt-1 max-w-md line-clamp-1">
                  {dashboard?.nextTestTitle || 'Schedule an exam to start tracking syllabus and spaced revisions.'}
                </p>
              </div>
            </div>

            {/* Metrics Row */}
            <div className="flex items-center gap-6 sm:gap-8 pt-4 md:pt-0 border-t md:border-t-0 border-white/15">
              <div>
                <p className="text-2xl sm:text-3xl font-bold text-[#FFD93B] tabular-nums">
                  {dashboard?.overdueCount ?? 0}
                </p>
                <p className="text-[13px] font-medium text-white/70">Overdue</p>
              </div>
              <div className="w-px h-10 bg-white/20" />
              <div>
                <p className="text-2xl sm:text-3xl font-bold text-white tabular-nums">
                  {dashboard?.dueTodayCount ?? 0}
                </p>
                <p className="text-[13px] font-medium text-white/70">Due Today</p>
              </div>
              <div className="w-px h-10 bg-white/20" />
              <div>
                <p className="text-2xl sm:text-3xl font-bold text-white tabular-nums">
                  {dashboard ? `${dashboard.completedTests}/${dashboard.totalTests}` : '0/0'}
                </p>
                <p className="text-[13px] font-medium text-white/70">Completed</p>
              </div>
            </div>
          </div>
        </div>

        {/* Controls: Search & Filter Tabs */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-white/60 dark:bg-white/5 border border-black/5 dark:border-white/10 backdrop-blur-md overflow-x-auto">
            {filterTabs.map((tab) => {
              const active = activeFilter === tab.label
              return (
                <button
                  key={tab.label}
                  type="button"
                  onClick={() => setActiveFilter(tab.label)}
                  className={cn(
                    'h-[38px] px-3.5 rounded-xl text-[14px] font-semibold transition-all whitespace-nowrap flex items-center gap-2',
                    active
                      ? 'bg-[#1B1A4B] text-white shadow-sm dark:bg-white dark:text-slate-900'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  )}
                >
                  <span>{tab.label}</span>
                  <span
                    className={cn(
                      'px-2 py-0.5 rounded-full text-[12px] font-medium tabular-nums',
                      active
                        ? 'bg-white/20 text-white dark:bg-slate-900/20 dark:text-slate-900'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                    )}
                  >
                    {tab.count}
                  </span>
                </button>
              )
            })}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="size-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search exams or topics..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-[40px] pl-9 pr-4 rounded-xl text-[14px] bg-white/70 dark:bg-slate-900/70 border border-black/5 dark:border-white/10 backdrop-blur-md focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Error state */}
        {isError && (
          <ErrorMessage
            title="Couldn't load exams"
            message={translateError(error, 'pts').message}
            action="Check your connection or try again."
            onRetry={() => refetch()}
            retryLabel="Try again"
          />
        )}

        {/* Cards Grid */}
        {isLoading ? (
          <div id="tour-exams-list" className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-pulse">
            <div className="h-64 rounded-3xl bg-slate-200 dark:bg-slate-800/60" />
            <div className="h-64 rounded-3xl bg-slate-200 dark:bg-slate-800/60" />
          </div>
        ) : filteredCards.length === 0 ? (
          <div className="space-y-6">
            <GlassCard className="p-12 text-center flex flex-col items-center justify-center">
              <div className="size-16 rounded-full bg-indigo-50 dark:bg-indigo-950/60 flex items-center justify-center text-indigo-600 dark:text-indigo-400 mb-4">
                <Award className="size-8" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1">
                {cards.length === 0 ? 'No exams yet' : 'No exams match your filter'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mb-6">
                {cards.length === 0
                  ? 'Add your first exam to track topics and scheduled revisions.'
                  : searchQuery
                  ? `No exams found matching "${searchQuery}". Try a different keyword.`
                  : 'No exams found in this category. Try switching tabs.'}
              </p>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setIsUploadModalOpen(true)}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-2 border border-black/10 dark:border-white/10 bg-white/80 dark:bg-white/10 text-slate-800 dark:text-slate-200 hover:bg-white transition-all shadow-xs cursor-pointer"
                >
                  <Upload className="size-3.5 text-slate-500" />
                  <span>Upload Schedule</span>
                </button>
                <button
                  type="button"
                  onClick={handleOpenAdd}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold bg-[#FFD93B] text-[#1B1A4B] shadow-md hover:opacity-95 cursor-pointer"
                >
                  + Add Exam
                </button>
              </div>
            </GlassCard>

            {/* Empty-state sample exam card for tour & onboarding only */}
            {isTourRunning && (
              <GlassCard
                id="tour-exams-list"
                className="p-6 border border-dashed border-black/15 dark:border-white/15 space-y-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-xl text-[13px] font-bold bg-[#1B1A4B] text-white">
                      Test 1
                    </span>
                    <span className="px-2.5 py-0.5 rounded-lg text-[13px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      Sample Exam
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[13px] font-semibold bg-blue-100 text-blue-900 dark:bg-blue-950/60 dark:text-blue-300">
                      Upcoming
                    </span>
                    <div id="tour-exams-score">
                      <button
                        type="button"
                        onClick={handleOpenAdd}
                        className="px-2.5 py-0.5 rounded-lg text-[13px] font-semibold bg-black/5 dark:bg-white/10 text-slate-700 dark:text-slate-300 hover:bg-black/10 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Award className="size-3.5" />
                        <span>Record score</span>
                      </button>
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="text-[17px] font-semibold text-slate-900 dark:text-white">
                    Mock Test 1: General Studies Paper 1
                  </h4>
                  <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-1">
                    Add an exam to track test dates, syllabus topics and revision intervals.
                  </p>
                </div>

                <div
                  id="tour-exams-topics"
                  className="p-3.5 rounded-2xl bg-black/[0.02] dark:bg-white/[0.02] border border-black/5 dark:border-white/10 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                    <span>Exam Topics &amp; Revisions</span>
                    <span>1, 2, 4, 7 day gaps</span>
                  </div>
                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200/60 dark:border-slate-700/60">
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Modern Indian History &amp; Freedom Struggle
                    </span>
                    <span className="text-[11px] text-blue-600 dark:text-blue-400 font-semibold">
                      Revision 1 due in 1 day
                    </span>
                  </div>
                </div>
              </GlassCard>
            )}
          </div>
        ) : (
          <ShowAllList
            items={filteredCards}
            initialLimit={5}
            listClassName="grid grid-cols-1 lg:grid-cols-2 gap-6"
            keyExtractor={(card) => card.id}
            renderItem={(card, index) => (
              <PtsTestCard card={card} onEdit={handleOpenEdit} isFirstCard={index === 0} />
            )}
          />
        )}

        {/* Add / Edit Test Modal */}
        <PtsTestModal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          testToEdit={testToEdit}
        />

        {/* Upload Exam Schedule Modal */}
        <UploadExamsModal
          isOpen={isUploadModalOpen}
          onClose={() => setIsUploadModalOpen(false)}
          onImport={async (items) => {
            return await importSchedule(items)
          }}
          onSuccess={() => {
            refetch()
          }}
        />
      </div>
    </AppLayout>
  )
}
