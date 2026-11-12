'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import {
  Users,
  Plus,
  KeyRound,
  Copy,
  Check,
  Trophy,
  X,
  Trash2,
} from 'lucide-react'
import { AppLayout } from '@/components/layout/app-layout'
import { GlassCard } from '@/components/ui/glass-card'
import { Input } from '@/components/ui/input'
import { useAppTheme } from '@/context/theme-context'
import {
  useGroupsData,
  type StudyGroup,
} from '@/hooks/use-groups-data'
import { translateError, type TranslatedError } from '@/lib/errors/translate-error'
import { ErrorMessage, showError } from '@/components/shared/error-message'
import { useIsTourRunning } from '@/components/tour/tours'
import { DeleteGroupModal } from './delete-group-modal'
import { GroupDetailView } from './group-detail-view'

export function GroupsView() {
  const isTourRunning = useIsTourRunning()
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
    deleteGroup,
    isDeleting,
  } = useGroupsData()

  const [selectedGroup, setSelectedGroup] = useState<StudyGroup | null>(null)
  const [copiedCode, setCopiedCode] = useState<string | null>(null)
  const [groupToDelete, setGroupToDelete] = useState<StudyGroup | null>(null)

  // Modal states
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [newGroupName, setNewGroupName] = useState('')
  const [isJoinOpen, setIsJoinOpen] = useState(false)
  const [inviteCodeInput, setInviteCodeInput] = useState('')
  const [errorMsg, setErrorMsg] = useState<TranslatedError | null>(null)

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

  const handleConfirmDelete = async () => {
    if (!groupToDelete) return
    try {
      await deleteGroup({ groupId: groupToDelete.id })
      if (selectedGroup?.id === groupToDelete.id) {
        setSelectedGroup(null)
      }
      setGroupToDelete(null)
    } catch (err) {
      showError(err, 'Delete group')
    }
  }

  if (selectedGroup) {
    return <GroupDetailView groupId={selectedGroup.id} />
  }

  return (
    <AppLayout>
      <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-300 pb-16">
        {/* MAIN GROUPS LIST VIEW */}
        <div className="space-y-[24px]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-[28px] sm:text-[32px] font-bold tracking-[-0.02em] text-slate-900 dark:text-white leading-tight">
                  Study Groups
                </h1>
              </div>

              <div id="tour-groups-join" className="flex items-center gap-2 self-start sm:self-auto">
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
                  <Link
                    key={group.id}
                    href={`/groups/${group.id}`}
                    prefetch={true}
                    className="block group focus:outline-none"
                  >
                    <GlassCard className="p-6 flex flex-col justify-between hover:border-black/20 dark:hover:border-white/20 transition-all cursor-pointer h-full">
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-400 uppercase">
                            {group.role}
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-slate-400">
                              {group.member_count} {group.member_count === 1 ? 'member' : 'members'}
                            </span>
                            {group.role === 'admin' && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.preventDefault()
                                  e.stopPropagation()
                                  setGroupToDelete(group)
                                }}
                                className="p-1 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-500/10 transition-colors"
                                title="Delete group"
                                aria-label={`Delete ${group.name}`}
                              >
                                <Trash2 className="size-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        <h3 className="text-lg font-bold text-slate-900 dark:text-white">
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
                              e.preventDefault()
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
                      </div>
                    </GlassCard>
                  </Link>
                ))}
              </div>
            )}

            {/* Real-time Group Activity & Leaderboard (rendered during tour only) */}
            {isTourRunning && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start pt-2">
                {/* Who's studying now */}
                <div className="lg:col-span-5 w-full">
                  <GlassCard id="tour-groups-studying" className="p-5 sm:p-6 overflow-hidden">
                    <div className="flex items-center justify-between pb-3 mb-2 border-b border-black/5 dark:border-white/10">
                      <div className="flex items-center gap-2">
                        <Users className="size-4" style={{ color: currentAccentColor }} />
                        <h2 className="font-bold text-xs tracking-[0.08em] uppercase text-slate-700 dark:text-slate-300">
                          Who&apos;s studying now
                        </h2>
                      </div>
                      <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 tabular-nums">
                        <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse motion-reduce:animate-none" />
                        <span>Active members</span>
                      </span>
                    </div>
                    <p className="text-[13px] text-slate-600 dark:text-slate-400 mb-3">
                      {groups.length > 0
                        ? `Live study activity across ${groups[0].name}. Click into the group to study together and send wake-up pokes.`
                        : 'See which members are studying right now. Join or create a group to start studying together.'}
                    </p>
                    <div className="p-3 rounded-xl bg-black/[0.02] dark:bg-white/[0.02] border border-black/5 dark:border-white/10 flex items-center justify-between text-xs">
                      <span className="text-slate-500">Study presence</span>
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        {groups.length > 0 ? `${groups[0].member_count} members connected` : '0 members'}
                      </span>
                    </div>
                  </GlassCard>
                </div>

                {/* Leaderboard */}
                <div className="lg:col-span-7 w-full">
                  <GlassCard id="tour-groups-leaderboard" className="p-5 sm:p-6 overflow-hidden">
                    <div className="flex items-center justify-between pb-3 mb-2 border-b border-black/5 dark:border-white/10">
                      <div className="flex items-center gap-2">
                        <Trophy className="size-4" style={{ color: currentAccentColor }} />
                        <h2 className="font-bold text-xs tracking-[0.08em] uppercase text-slate-700 dark:text-slate-300">
                          Leaderboard
                        </h2>
                      </div>
                      <div className="flex items-center gap-1 p-0.5 rounded-lg bg-black/5 dark:bg-white/5 border border-black/5 dark:border-white/10 text-[11px] font-semibold">
                        <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs">
                          Today
                        </span>
                        <span className="px-2 py-0.5 text-slate-500">Week</span>
                        <span className="px-2 py-0.5 text-slate-500">Month</span>
                      </div>
                    </div>
                    <p className="text-[13px] text-slate-600 dark:text-slate-400 mb-3">
                      Compare study hours with your group for today, this week or this month.
                    </p>
                    <div className="p-3 rounded-xl bg-black/[0.02] dark:bg-white/[0.02] border border-black/5 dark:border-white/10 flex items-center justify-between text-xs">
                      <span className="text-slate-500">Rankings</span>
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        {groups.length > 0 ? `Ranks update daily in ${groups[0].name}` : 'Join a group to compete'}
                      </span>
                    </div>
                  </GlassCard>
                </div>
              </div>
            )}
          </div>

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
        {/* Delete Group Modal */}
        <DeleteGroupModal
          isOpen={Boolean(groupToDelete)}
          onClose={() => setGroupToDelete(null)}
          groupName={groupToDelete?.name || ''}
          onConfirm={handleConfirmDelete}
          isDeleting={isDeleting}
        />
      </div>
    </AppLayout>
  )
}
