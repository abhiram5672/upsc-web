'use client'

import React, { useState, Suspense } from 'react'
import {
  Award,
  Plus,
  RefreshCw,
  Search,
  Filter,
  Layers,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Sparkles,
} from 'lucide-react'
import { AppLayout } from '@/components/layout/app-layout'
import { GlassCard } from '@/components/ui/glass-card'
import { useAppTheme } from '@/context/theme-context'
import { usePtsCards, usePtsDashboard } from '@/hooks/use-pts-data'
import { PtsTestCard } from '@/components/pts/pts-test-card'
import { PtsTestModal } from '@/components/pts/pts-test-modal'
import { type PtsCard } from '@/lib/pts'
import { cn } from '@/lib/utils'

function PtsContent() {
  const { currentAccentColor, currentAccentForeground, resolvedTheme } = useAppTheme()
  const { data: cards = [], isLoading, isFetching, refetch } = usePtsCards()
  const { data: dashboard } = usePtsDashboard()

  const [activeFilter, setActiveFilter] = useState<'All' | 'Upcoming' | 'Pending' | 'Completed'>('All')
  const [modalOpen, setModalOpen] = useState(false)
  const [testToEdit, setTestToEdit] = useState<PtsCard | null>(null)
  const [searchQuery, setSearchQuery] = useState('')

  const isDark = resolvedTheme === 'dark'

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
        {/* ========================================================= */}
        {/* Page Header                                               */}
        {/* ========================================================= */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="text-xs font-bold tracking-wider uppercase text-slate-500 dark:text-slate-400">
                Evaluation &amp; Revisions
              </span>
              <span className="size-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
              <span
                className="text-xs font-bold px-2 py-0.5 rounded-full"
                style={{
                  backgroundColor: `${currentAccentColor}1F`,
                  color: currentAccentColor,
                }}
              >
                PTS Module
              </span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Prelims Test Series (PTS)
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Sectional test coverage, test syllabus breakdown, and 4-tier spaced repetitions
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => refetch()}
              disabled={isLoading || isFetching}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border border-black/5 dark:border-white/10 bg-white/50 dark:bg-white/5 text-slate-700 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-white/10 transition-all cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={cn('size-3.5', isFetching && 'animate-spin')} />
              <span>{isFetching ? 'Syncing...' : 'Refresh'}</span>
            </button>

            <button
              type="button"
              onClick={handleOpenAdd}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold shadow-md hover:opacity-95 active:scale-95 transition-all cursor-pointer bg-[#FFD93B] text-[#1B1A4B]"
            >
              <Plus className="size-4" />
              <span>Create Test</span>
            </button>
          </div>
        </div>

        {/* ========================================================= */}
        {/* Top Summary Banner                                        */}
        {/* ========================================================= */}
        <div className="rounded-3xl p-6 sm:p-7 bg-gradient-to-br from-[#5A5BD6] to-[#3D3FB8] text-white shadow-xl shadow-indigo-900/10 dark:shadow-indigo-950/40 relative overflow-hidden">
          <div className="absolute right-0 top-0 translate-x-8 -translate-y-8 size-48 rounded-full bg-white/10 blur-2xl pointer-events-none" />

          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="p-3 rounded-2xl bg-white/20 backdrop-blur-md">
                <Award className="size-6 text-white" />
              </div>
              <div>
                <span className="text-[11px] font-bold tracking-wider uppercase text-white/70">
                  PRELIMS TEST TRACKER
                </span>
                <h2 className="text-xl sm:text-2xl font-extrabold mt-0.5">
                  {dashboard?.nextTestNo
                    ? `Next: ${dashboard.nextTestNo} in ${dashboard.daysToNextTest ?? 0} days`
                    : 'No upcoming tests scheduled'}
                </h2>
                <p className="text-xs text-white/80 mt-1 max-w-md line-clamp-1">
                  {dashboard?.nextTestTitle || 'Schedule a test to start tracking syllabus and spaced revisions.'}
                </p>
              </div>
            </div>

            {/* Metrics Row */}
            <div className="flex items-center gap-6 sm:gap-8 pt-4 md:pt-0 border-t md:border-t-0 border-white/15">
              <div>
                <p className="text-2xl sm:text-3xl font-black text-[#FFD93B]">
                  {dashboard?.overdueCount ?? 0}
                </p>
                <p className="text-xs font-semibold text-white/70">Overdue</p>
              </div>
              <div className="w-px h-10 bg-white/20" />
              <div>
                <p className="text-2xl sm:text-3xl font-black text-white">
                  {dashboard?.dueTodayCount ?? 0}
                </p>
                <p className="text-xs font-semibold text-white/70">Due Today</p>
              </div>
              <div className="w-px h-10 bg-white/20" />
              <div>
                <p className="text-2xl sm:text-3xl font-black text-white">
                  {dashboard ? `${dashboard.completedTests}/${dashboard.totalTests}` : '0/0'}
                </p>
                <p className="text-xs font-semibold text-white/70">Completed</p>
              </div>
            </div>
          </div>
        </div>

        {/* ========================================================= */}
        {/* Controls: Search & Filter Tabs                            */}
        {/* ========================================================= */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          {/* Tabs */}
          <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-white/60 dark:bg-white/5 border border-black/5 dark:border-white/10 backdrop-blur-md overflow-x-auto">
            {filterTabs.map((tab) => {
              const active = activeFilter === tab.label
              return (
                <button
                  key={tab.label}
                  type="button"
                  onClick={() => setActiveFilter(tab.label)}
                  className={cn(
                    'px-4 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap flex items-center gap-1.5',
                    active
                      ? 'bg-[#1B1A4B] text-white shadow-sm dark:bg-white dark:text-slate-900'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  )}
                >
                  <span>{tab.label}</span>
                  <span
                    className={cn(
                      'px-1.5 py-0.2 rounded-full text-[10px]',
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

          {/* Search Bar */}
          <div className="relative w-full sm:w-64">
            <Search className="size-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search tests or topics..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 rounded-xl text-xs bg-white/70 dark:bg-slate-900/70 border border-black/5 dark:border-white/10 backdrop-blur-md focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* ========================================================= */}
        {/* Loading / Cards Grid / Empty State                        */}
        {/* ========================================================= */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-pulse">
            <div className="h-64 rounded-3xl bg-slate-200 dark:bg-slate-800/60" />
            <div className="h-64 rounded-3xl bg-slate-200 dark:bg-slate-800/60" />
          </div>
        ) : filteredCards.length === 0 ? (
          <GlassCard className="p-12 text-center flex flex-col items-center justify-center">
            <div className="size-16 rounded-full bg-indigo-50 dark:bg-indigo-950/60 flex items-center justify-center text-indigo-600 dark:text-indigo-400 mb-4">
              <Award className="size-8" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1">
              No tests match your filter
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mb-6">
              {searchQuery
                ? `No tests found matching "${searchQuery}". Try a different keyword.`
                : 'Create your first Prelims Test Series card to track topics and scheduled revisions.'}
            </p>
            <button
              type="button"
              onClick={handleOpenAdd}
              className="px-5 py-2.5 rounded-xl text-xs font-bold bg-[#FFD93B] text-[#1B1A4B] shadow-md hover:opacity-95"
            >
              + Create Test
            </button>
          </GlassCard>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {filteredCards.map((card) => (
              <PtsTestCard key={card.id} card={card} onEdit={handleOpenEdit} />
            ))}
          </div>
        )}

        {/* Add / Edit Test Modal */}
        <PtsTestModal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          testToEdit={testToEdit}
        />
      </div>
    </AppLayout>
  )
}

export default function PtsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#E6ECF5] dark:bg-[#0B1220]">
          <div className="size-8 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
        </div>
      }
    >
      <PtsContent />
    </Suspense>
  )
}
