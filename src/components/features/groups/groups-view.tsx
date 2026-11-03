'use client'

import React, { useState } from 'react'
import {
  Users,
  Plus,
  KeyRound,
  Copy,
  Check,
  Trophy,
  Activity,
  ArrowLeft,
  LogOut,
  X,
} from 'lucide-react'
import { AppLayout } from '@/components/layout/app-layout'
import { GlassCard, GlassCardInner } from '@/components/ui/glass-card'
import { Input } from '@/components/ui/input'
import { useAppTheme } from '@/context/theme-context'
import {
  useGroupsData,
  useGroupDetail,
  type StudyGroup,
} from '@/hooks/use-groups-data'
import { translateError, type TranslatedError } from '@/lib/errors/translate-error'
import { ErrorMessage, showError } from '@/components/shared/error-message'

export function GroupsView() {
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const {
    groups,
    isLoading,
    isError,
    error,
    refetch,
    createGroup,
    isCreating,
    joinGroup,
    isJoining,
    leaveGroup,
  } = useGroupsData()

  const [selectedGroup, setSelectedGroup] = useState<StudyGroup | null>(null)
  const [range, setRange] = useState<'daily' | 'weekly' | 'monthly'>('daily')
  const [copiedCode, setCopiedCode] = useState<string | null>(null)

  // Modal states
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [newGroupName, setNewGroupName] = useState('')
  const [isJoinOpen, setIsJoinOpen] = useState(false)
  const [inviteCodeInput, setInviteCodeInput] = useState('')
  const [errorMsg, setErrorMsg] = useState<TranslatedError | null>(null)

  // Details data for selected group
  const { liveMembers, leaderboard } = useGroupDetail(
    selectedGroup?.id || null,
    range
  )

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code)
    setCopiedCode(code)
    setTimeout(() => setCopiedCode(null), 2000)
  }

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newGroupName.trim()) {
      setErrorMsg({
        title: 'Missing information',
        message: 'Group name cannot be empty.',
        action: 'Enter a group name.',
      })
      return
    }
    setErrorMsg(null)
    try {
      await createGroup({ name: newGroupName.trim() })
      setNewGroupName('')
      setIsCreateOpen(false)
    } catch (err: unknown) {
      setErrorMsg(translateError(err, 'Create group'))
    }
  }

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!inviteCodeInput.trim()) {
      setErrorMsg({
        title: 'Missing information',
        message: 'Invite code cannot be empty.',
        action: 'Enter an 8-character invite code.',
      })
      return
    }
    setErrorMsg(null)
    try {
      await joinGroup({ code: inviteCodeInput.trim() })
      setInviteCodeInput('')
      setIsJoinOpen(false)
    } catch (err: unknown) {
      setErrorMsg(translateError(err, 'Join group'))
    }
  }

  const handleLeave = async (groupId: string) => {
    if (confirm('Are you sure you want to leave this study group?')) {
      try {
        await leaveGroup({ groupId })
        setSelectedGroup(null)
      } catch (err) {
        showError(err, 'Leave group')
      }
    }
  }

  return (
    <AppLayout>
      <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-300 pb-16">
        {selectedGroup ? (
          <div className="space-y-6 animate-in slide-in-from-right-2 duration-200">
            {/* Detail Top Navigation Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-black/5 dark:border-white/10">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedGroup(null)}
                  className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white bg-black/5 dark:bg-white/5 hover:bg-black/10 transition-colors cursor-pointer"
                  title="Back to all groups"
                >
                  <ArrowLeft className="size-5" />
                </button>
                <div>
                  <div className="flex items-center gap-2">
                    <h1 className="text-[28px] sm:text-[32px] font-bold tracking-[-0.02em] text-slate-900 dark:text-white">
                      {selectedGroup.name}
                    </h1>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-400 uppercase tracking-[0.08em]">
                      {selectedGroup.role}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-500 mt-0.5">
                    <span>
                      Invite code:{' '}
                      <strong className="font-semibold tabular-nums">
                        {selectedGroup.invite_code}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyCode(selectedGroup.invite_code)}
                      className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                      title="Copy code"
                    >
                      {copiedCode === selectedGroup.invite_code ? (
                        <Check className="size-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="size-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleLeave(selectedGroup.id)}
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
                              m.is_studying
                                ? 'bg-emerald-500 shadow-xs'
                                : 'bg-slate-400'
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
        ) : (
          /* MAIN GROUPS LIST VIEW */
          <div className="space-y-[24px]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                  <span className="text-[13px] font-semibold tracking-[0.08em] uppercase text-slate-500 dark:text-slate-400">
                    Peer Accountability &amp; Motivation
                  </span>
                  <span className="size-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
                  <span
                    className="text-[13px] font-medium px-2.5 py-0.5 rounded-full tabular-nums"
                    style={{
                      backgroundColor: `${currentAccentColor}1F`,
                      color: currentAccentColor,
                    }}
                  >
                    {groups.length} Active Groups
                  </span>
                </div>
                <h1 className="text-[28px] sm:text-[32px] font-bold tracking-[-0.02em] text-slate-900 dark:text-white leading-tight">
                  Study Groups
                </h1>
                <p className="text-[16px] font-normal leading-relaxed text-slate-600 dark:text-slate-400 mt-1">
                  Connect with fellow UPSC aspirants, track live focus, and compete on leaderboards
                </p>
              </div>

              <div className="flex items-center gap-2 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setIsJoinOpen(true)}
                  className="h-[40px] px-4 rounded-xl text-[14px] font-semibold inline-flex items-center gap-2 border border-black/10 dark:border-white/10 bg-white/60 dark:bg-white/5 text-slate-800 dark:text-slate-200 hover:bg-white/90 transition-all cursor-pointer"
                >
                  <KeyRound className="size-4" />
                  <span>Join with code</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsCreateOpen(true)}
                  className="h-[40px] px-4 rounded-xl text-[14px] font-semibold inline-flex items-center gap-2 shadow-md hover:opacity-95 active:scale-95 transition-all cursor-pointer"
                  style={{
                    backgroundColor: currentAccentColor,
                    color: currentAccentForeground,
                  }}
                >
                  <Plus className="size-4" />
                  <span>Create group</span>
                </button>
              </div>
            </div>

            {/* Loading Failure */}
            {isError && (
              <ErrorMessage
                title="Couldn't load groups"
                message={translateError(error, 'Groups load').message}
                action={translateError(error, 'Groups load').action}
                onRetry={() => refetch()}
                className="mb-6"
              />
            )}

            {/* Groups Grid */}
            {isLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-pulse">
                <GlassCard className="p-6 h-36" />
                <GlassCard className="p-6 h-36" />
              </div>
            ) : groups.length === 0 ? (
              <GlassCard className="p-12 text-center space-y-3">
                <div className="size-14 rounded-2xl bg-black/5 dark:bg-white/5 flex items-center justify-center text-slate-400 mx-auto">
                  <Users className="size-7" />
                </div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  Nothing here yet
                </h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Create a new circle for your peer study group or enter an invite code to join an existing group.
                </p>
              </GlassCard>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {groups.map((group) => (
                  <GlassCard
                    key={group.id}
                    onClick={() => setSelectedGroup(group)}
                    className="p-6 flex flex-col justify-between hover:border-black/20 dark:hover:border-white/20 transition-all cursor-pointer group"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-400 uppercase">
                          {group.role}
                        </span>
                        <span className="text-xs font-semibold text-slate-400">
                          {group.member_count} {group.member_count === 1 ? 'member' : 'members'}
                        </span>
                      </div>

                      <h3 className="text-lg font-bold text-slate-900 dark:text-white group-hover:underline">
                        {group.name}
                      </h3>
                    </div>

                    <div className="pt-4 mt-3 border-t border-black/5 dark:border-white/10 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1.5 text-slate-500">
                        <span>Code:</span>
                        <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                          {group.invite_code}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            handleCopyCode(group.invite_code)
                          }}
                          className="p-1 hover:text-slate-900 dark:hover:text-white"
                        >
                          {copiedCode === group.invite_code ? (
                            <Check className="size-3 text-emerald-500" />
                          ) : (
                            <Copy className="size-3" />
                          )}
                        </button>
                      </div>

                      <span
                        className="font-bold text-xs"
                        style={{ color: currentAccentColor }}
                      >
                        Open Dashboard &rarr;
                      </span>
                    </div>
                  </GlassCard>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Create Group Modal */}
        {isCreateOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="absolute inset-0" onClick={() => setIsCreateOpen(false)} />
            <div className="relative w-full max-w-md z-10">
              <GlassCard className="p-6 sm:p-8 shadow-2xl border-white/20 dark:border-white/10">
                <div className="flex items-center justify-between pb-4 mb-4 border-b border-black/5 dark:border-white/10">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                    Create Study Group
                  </h3>
                  <button onClick={() => setIsCreateOpen(false)} className="text-slate-400">
                    <X className="size-5" />
                  </button>
                </div>
                <form onSubmit={handleCreateSubmit} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold uppercase text-slate-500">Group Name</label>
                    <Input
                      value={newGroupName}
                      onChange={(e) => setNewGroupName(e.target.value)}
                      placeholder="e.g. GS Paper 2 Daily Answer Writing"
                      autoFocus
                      disabled={isCreating}
                    />
                  </div>
                  {errorMsg && (
                    <ErrorMessage
                      title={errorMsg.title}
                      message={errorMsg.message}
                      action={errorMsg.action}
                    />
                  )}
                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setIsCreateOpen(false)}
                      className="px-4 py-2 text-xs font-semibold text-slate-500"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isCreating || !newGroupName.trim()}
                      className="px-5 py-2 rounded-xl text-xs font-bold shadow-sm"
                      style={{ backgroundColor: currentAccentColor, color: currentAccentForeground }}
                    >
                      {isCreating ? 'Creating...' : 'Create Group'}
                    </button>
                  </div>
                </form>
              </GlassCard>
            </div>
          </div>
        )}

        {/* Join Group Modal */}
        {isJoinOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="absolute inset-0" onClick={() => setIsJoinOpen(false)} />
            <div className="relative w-full max-w-md z-10">
              <GlassCard className="p-6 sm:p-8 shadow-2xl border-white/20 dark:border-white/10">
                <div className="flex items-center justify-between pb-4 mb-4 border-b border-black/5 dark:border-white/10">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                    Join with Invite Code
                  </h3>
                  <button onClick={() => setIsJoinOpen(false)} className="text-slate-400">
                    <X className="size-5" />
                  </button>
                </div>
                <form onSubmit={handleJoinSubmit} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold uppercase text-slate-500">8-Character Invite Code</label>
                    <Input
                      value={inviteCodeInput}
                      onChange={(e) => setInviteCodeInput(e.target.value)}
                      placeholder="e.g. 7f8a9b2c"
                      autoFocus
                      disabled={isJoining}
                    />
                  </div>
                  {errorMsg && (
                    <ErrorMessage
                      title={errorMsg.title}
                      message={errorMsg.message}
                      action={errorMsg.action}
                    />
                  )}
                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setIsJoinOpen(false)}
                      className="px-4 py-2 text-xs font-semibold text-slate-500"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isJoining || !inviteCodeInput.trim()}
                      className="px-5 py-2 rounded-xl text-xs font-bold shadow-sm"
                      style={{ backgroundColor: currentAccentColor, color: currentAccentForeground }}
                    >
                      {isJoining ? 'Joining...' : 'Join Group'}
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
