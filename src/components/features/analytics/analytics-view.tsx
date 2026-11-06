'use client'

import React from 'react'
import {
  BarChart3,
  Flame,
  Clock,
  TrendingUp,
  PieChart,
  BookOpen,
  Award,
} from 'lucide-react'
import { AppLayout } from '@/components/layout/app-layout'
import { GlassCard } from '@/components/ui/glass-card'
import { useAppTheme } from '@/context/theme-context'
import { useAnalyticsData } from '@/hooks/use-analytics-data'
import { translateError } from '@/lib/errors/translate-error'
import { ErrorMessage } from '@/components/shared/error-message'
import { ShowAllList } from '@/components/shared/show-all-list'

export function AnalyticsView() {
  const { currentAccentColor } = useAppTheme()
  const { data, isLoading, isError, error, refetch } = useAnalyticsData()

  const maxVal =
    data?.chartPoints.reduce((max, p) => (p.hours > max ? p.hours : max), 0) || 1

  return (
    <AppLayout>
      <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-300 pb-16">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
              <span className="text-[13px] font-semibold tracking-[0.08em] uppercase text-slate-500 dark:text-slate-400">
                Performance &amp; Time Insights
              </span>
              <span className="size-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
              <span
                className="text-[13px] font-medium px-2.5 py-0.5 rounded-full tabular-nums"
                style={{
                  backgroundColor: `${currentAccentColor}1F`,
                  color: currentAccentColor,
                }}
              >
                {data?.streakDays || 0} Day Study Streak 🔥
              </span>
            </div>
            <h1 className="text-[28px] sm:text-[32px] font-bold tracking-[-0.02em] text-slate-900 dark:text-white leading-tight">
              Study Analytics
            </h1>
            <p className="text-[16px] font-normal leading-relaxed text-slate-600 dark:text-slate-400 mt-1">
              Time distribution, daily focus consistency, and subject allocation
            </p>
          </div>
        </div>

        {/* Loading Failure */}
        {isError && (
          <ErrorMessage
            title="Couldn't load analytics"
            message={translateError(error, 'Analytics load').message}
            action={translateError(error, 'Analytics load').action}
            onRetry={() => refetch()}
            className="mb-6"
          />
        )}

        {/* 1. TOP METRIC TILES */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-[16px] lg:gap-[20px] mb-[24px]">
          {/* Weekly Hours */}
          <GlassCard className="p-[24px] flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[13px] font-semibold tracking-[0.08em] uppercase text-slate-500 dark:text-slate-400">
                Last 7 Days
              </span>
              <div className="text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
                {data?.totalWeekHours.toFixed(1) || '0.0'}{' '}
                <span className="text-base font-semibold text-slate-400">h</span>
              </div>
              <p className="text-[13px] font-medium text-slate-400">Total deep focus hours</p>
            </div>
            <div
              className="size-12 rounded-2xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: `${currentAccentColor}1A`,
                color: currentAccentColor,
              }}
            >
              <Clock className="size-6" />
            </div>
          </GlassCard>

          {/* Daily Average */}
          <GlassCard className="p-[24px] flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[13px] font-semibold tracking-[0.08em] uppercase text-slate-500 dark:text-slate-400">
                Daily Average
              </span>
              <div className="text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
                {data?.dailyAverage.toFixed(1) || '0.0'}{' '}
                <span className="text-base font-semibold text-slate-400">h/d</span>
              </div>
              <p className="text-[13px] font-medium text-slate-400">Target consistency: 85%</p>
            </div>
            <div className="size-12 rounded-2xl bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <TrendingUp className="size-6" />
            </div>
          </GlassCard>

          {/* Study Streak */}
          <GlassCard className="p-[24px] flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[13px] font-semibold tracking-[0.08em] uppercase text-slate-500 dark:text-slate-400">
                Current Streak
              </span>
              <div className="text-3xl font-bold text-amber-500 tabular-nums">
                {data?.streakDays || 0}{' '}
                <span className="text-base font-semibold text-slate-400">days</span>
              </div>
              <p className="text-[13px] font-medium text-slate-400">Consecutive study days</p>
            </div>
            <div className="size-12 rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0">
              <Flame className="size-6" />
            </div>
          </GlassCard>

          {/* Today's Focus */}
          <GlassCard className="p-[24px] flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[13px] font-semibold tracking-[0.08em] uppercase text-slate-500 dark:text-slate-400">
                Today&apos;s Focus
              </span>
              <div className="text-3xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {data?.todayTotalHours.toFixed(1) || '0.0'}{' '}
                <span className="text-base font-semibold text-slate-400">h</span>
              </div>
              <p className="text-[13px] font-medium text-slate-400">Logged since 00:00 IST</p>
            </div>
            <div className="size-12 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Award className="size-6" />
            </div>
          </GlassCard>
        </div>

        {/* 2. 7-DAY BAR CHART */}
        <GlassCard className="p-[24px] sm:p-8">
          <div className="flex items-center justify-between pb-4 mb-6 border-b border-black/5 dark:border-white/10">
            <div className="flex items-center gap-2">
              <BarChart3 className="size-5" style={{ color: currentAccentColor }} />
              <h3 className="font-semibold text-[13px] tracking-[0.08em] uppercase text-slate-700 dark:text-slate-300">
                Last 7 Days (Hours Studied)
              </h3>
            </div>
            <span className="text-[13px] font-medium text-slate-400 tabular-nums">
              Peak: {maxVal.toFixed(1)} h
            </span>
          </div>

          {/* Bar Chart Container */}
          <div className="h-56 flex items-end justify-between gap-2 sm:gap-6 pt-6 pb-2">
            {data?.chartPoints.map((point) => {
              const heightPercent =
                maxVal > 0 ? Math.max(10, Math.round((point.hours / maxVal) * 100)) : 10
              const isPeak = point.hours === maxVal && maxVal > 0

              return (
                <div
                  key={point.dateStr}
                  className="flex-1 flex flex-col items-center gap-2 h-full justify-end group"
                >
                  <span
                    className={`text-[11px] font-semibold tabular-nums transition-opacity ${
                      point.isToday || isPeak ? 'opacity-100' : 'opacity-70 group-hover:opacity-100'
                    }`}
                    style={point.isToday ? { color: currentAccentColor } : undefined}
                  >
                    {point.hours > 0 ? `${point.hours}h` : '-'}
                  </span>

                  <div className="w-full max-w-[48px] h-full flex items-end">
                    <div
                      className={`w-full rounded-2xl transition-all duration-500 ease-out ${
                        point.isToday
                          ? 'shadow-md shadow-accent/20'
                          : 'bg-black/10 dark:bg-white/10 hover:bg-black/20 dark:hover:bg-white/20'
                      }`}
                      style={{
                        height: `${heightPercent}%`,
                        backgroundColor: point.isToday ? currentAccentColor : undefined,
                      }}
                    />
                  </div>

                  <span
                    className={`text-xs mt-1 ${
                      point.isToday
                        ? 'font-bold text-slate-900 dark:text-white'
                        : 'font-medium text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {point.label}
                  </span>
                </div>
              )
            })}
          </div>
        </GlassCard>

        {/* 3. TWO COLUMNS: Activity Split & Subject Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Activity Split */}
          <GlassCard className="p-6 sm:p-7">
            <div className="flex items-center justify-between pb-3 mb-5 border-b border-black/5 dark:border-white/10">
              <div className="flex items-center gap-2">
                <PieChart className="size-4" style={{ color: currentAccentColor }} />
                <h3 className="font-semibold text-xs tracking-[0.08em] uppercase text-slate-700 dark:text-slate-300">
                  Activity Distribution (Today)
                </h3>
              </div>
            </div>

            <div className="space-y-4">
              {data?.activitySplit.map((act) => (
                <div key={act.name} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {act.name}
                    </span>
                    <span className="font-medium text-slate-500 tabular-nums">
                      {act.hours.toFixed(1)} h ({act.percent}%)
                    </span>
                  </div>

                  <div className="h-2 rounded-full bg-black/5 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${act.percent}%`,
                        backgroundColor: act.color || currentAccentColor,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </GlassCard>

          {/* Subject Breakdown */}
          <GlassCard className="p-6 sm:p-7">
            <div className="flex items-center justify-between pb-3 mb-5 border-b border-black/5 dark:border-white/10">
              <div className="flex items-center gap-2">
                <BookOpen className="size-4" style={{ color: currentAccentColor }} />
                <h3 className="font-semibold text-xs tracking-[0.08em] uppercase text-slate-700 dark:text-slate-300">
                  Today by Subject
                </h3>
              </div>
            </div>

            {data?.subjectBreakdown && data.subjectBreakdown.length > 0 ? (
              <ShowAllList
                items={data.subjectBreakdown}
                initialLimit={5}
                listClassName="space-y-4"
                keyExtractor={(subj) => subj.name}
                renderItem={(subj) => (
                  <div key={subj.name} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-800 dark:text-slate-200 truncate">
                        {subj.name}
                      </span>
                      <span className="font-semibold text-slate-500 shrink-0">
                        {subj.hours.toFixed(1)} h ({subj.percent}%)
                      </span>
                    </div>

                    <div className="h-2 rounded-full bg-black/5 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${subj.percent}%`,
                          backgroundColor: currentAccentColor,
                        }}
                      />
                    </div>
                  </div>
                )}
              />
            ) : (
              <div className="py-6 text-center space-y-1">
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Nothing here yet
                </p>
                <p className="text-xs text-slate-400">
                  Log study sessions to see your subject breakdown.
                </p>
              </div>
            )}
          </GlassCard>
        </div>
      </div>
    </AppLayout>
  )
}
