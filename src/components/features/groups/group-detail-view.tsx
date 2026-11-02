'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  Activity,
  Trophy,
  Copy,
  Check,
  LogOut,
} from 'lucide-react'
import { AppLayout } from '@/components/layout/app-layout'
import { GlassCard, GlassCardInner } from '@/components/ui/glass-card'
import { useAppTheme } from '@/context/theme-context'
import { useGroupsData, useGroupDetail } from '@/hooks/use-groups-data'

export function GroupDetailView({ groupId }: { groupId: string }) {
  const router = useRouter()
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const { groups, leaveGroup } = useGroupsData()
  const [range, setRange] = useState<'daily' | 'weekly' | 'monthly'>('daily')
  const [copiedCode, setCopiedCode] = useState<string | null>(null)

  const group = groups.find((g) => g.id === groupId)
  const { liveMembers, leaderboard } = useGroupDetail(groupId, range)

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code)
    setCopiedCode(code)
    setTimeout(() => setCopiedCode(null), 2000)
  }

  const handleLeave = async () => {
    if (confirm('Are you sure you want to leave this study group?')) {
      await leaveGroup({ groupId })
      router.push('/groups')
    }
  }

  return (
    <AppLayout>
      <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-300 pb-16">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-black/5 dark:border-white/10">
          <div className="flex items-center gap-3">
            <Link
              href="/groups"
              className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white bg-black/5 dark:bg-white/5 hover:bg-black/10 transition-colors"
              title="Back to all groups"
            >
              <ArrowLeft className="size-5" />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-[28px] sm:text-[32px] font-bold tracking-[-0.02em] text-slate-900 dark:text-white">
                  {group?.name || 'Study Group'}
                </h1>
                {group?.role && (
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-400 uppercase tracking-[0.08em]">
                    {group.role}
                  </span>
                )}
              </div>
              {group?.invite_code && (
                <div className="flex items-center gap-2 text-xs font-medium text-slate-500 mt-0.5">
                  <span>
                    Invite code:{' '}
                    <strong className="font-semibold tabular-nums">
                      {group.invite_code}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyCode(group.invite_code)}
                    className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    title="Copy code"
                  >
                    {copiedCode === group.invite_code ? (
                      <Check className="size-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="size-3.5" />
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleLeave}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold text-red-600 dark:text-red-400 border border-red-200/50 dark:border-red-900/30 bg-red-50/30 hover:bg-red-100/50 transition-colors self-start sm:self-auto cursor-pointer"
          >
            <LogOut className="size-3.5" />
            <span>Leave Group</span>
          </button>
        </div>

        {/* Live Focus Status Card */}
        <GlassCard className="p-6">
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-black/5 dark:border-white/10">
            <div className="flex items-center gap-2">
              <Activity className="size-4 text-emerald-500" />
              <h3 className="font-semibold text-xs tracking-[0.08em] uppercase text-slate-500 dark:text-slate-400">
                Live Study Radar
              </h3>
            </div>
            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 tabular-nums">
              <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>
                {liveMembers.filter((m) => m.is_studying).length} Members Focused Now
              </span>
            </span>
          </div>

          {liveMembers.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-4">
              No active member activity data available.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {liveMembers.map((m) => (
                <GlassCardInner
                  key={m.user_id}
                  className="p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`size-2 rounded-full ${
                          m.is_studying ? 'bg-emerald-500 shadow-xs' : 'bg-slate-400'
                        }`}
                      />
                      <h4 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {m.display_name}
                      </h4>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {m.is_studying
                        ? `${m.activity?.toUpperCase() || 'Studying'}${
                            m.subject ? ` · ${m.subject}` : ''
                          }`
                        : 'Offline / Resting'}
                    </p>
                  </div>

                  {m.is_studying && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 shrink-0 tracking-[0.08em]">
                      LIVE
                    </span>
                  )}
                </GlassCardInner>
              ))}
            </div>
          )}
        </GlassCard>

        {/* Leaderboard Card */}
        <GlassCard className="p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-4 border-b border-black/5 dark:border-white/10">
            <div className="flex items-center gap-2">
              <Trophy className="size-5" style={{ color: currentAccentColor }} />
              <h3 className="font-semibold text-xs tracking-[0.08em] uppercase text-slate-700 dark:text-slate-300">
                Group Leaderboard
              </h3>
            </div>

            {/* Range Selector */}
            <div className="flex items-center gap-1 p-1 rounded-xl bg-black/5 dark:bg-white/5 border border-black/5 dark:border-white/10 self-start sm:self-auto">
              {(['daily', 'weekly', 'monthly'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRange(r)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                    range === r
                      ? 'shadow-xs'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
                  }`}
                  style={
                    range === r
                      ? {
                          backgroundColor: currentAccentColor,
                          color: currentAccentForeground,
                        }
                      : undefined
                  }
                >
                  {r.charAt(0).toUpperCase() + r.slice(1)}
                </button>
              ))}
            </div>
          </div>

          {leaderboard.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              No sessions logged for this timeframe yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {leaderboard.map((entry, index) => {
                const hours = (entry.total_seconds / 3600).toFixed(1)

                return (
                  <GlassCardInner
                    key={entry.user_id}
                    className={`p-3.5 flex items-center justify-between gap-3 ${
                      entry.is_me ? 'border-2 shadow-xs' : ''
                    }`}
                    style={
                      entry.is_me ? { borderColor: currentAccentColor } : undefined
                    }
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`size-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 tabular-nums ${
                          index === 0
                            ? 'bg-amber-400 text-slate-900 shadow-xs'
                            : index === 1
                            ? 'bg-slate-300 text-slate-800'
                            : index === 2
                            ? 'bg-amber-600 text-white'
                            : 'text-slate-400'
                        }`}
                      >
                        {index + 1}
                      </span>
                      <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {entry.display_name} {entry.is_me && '(You)'}
                      </span>
                    </div>

                    <span
                      className="text-xs font-semibold px-2.5 py-1 rounded-xl tabular-nums"
                      style={{
                        backgroundColor: `${currentAccentColor}1F`,
                        color: currentAccentColor,
                      }}
                    >
                      {hours} h
                    </span>
                  </GlassCardInner>
                )
              })}
            </div>
          )}
        </GlassCard>
      </div>
    </AppLayout>
  )
}
