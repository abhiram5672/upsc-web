'use client'

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  Users,
  Trophy,
  Copy,
  Check,
  LogOut,
  Crown,
  AlertTriangle,
  Loader2,
  Trash2,
  X,
  Bell,
  Pencil,
} from 'lucide-react'
import { AppLayout } from '@/components/layout/app-layout'
import { GlassCard, GlassCardInner } from '@/components/ui/glass-card'
import { Input } from '@/components/ui/input'
import { useAppTheme } from '@/context/theme-context'
import { useUserProfile } from '@/hooks/use-user-profile'
import { useGroupsData, useGroupDetail, type LiveMemberStatus } from '@/hooks/use-groups-data'
import { translateError } from '@/lib/errors/translate-error'
import { ErrorMessage } from '@/components/shared/error-message'
import { MemberAvatar } from './member-avatar'
import { DeleteGroupModal } from './delete-group-modal'
import { canEditGroup, validateGroupName } from '@/lib/groups/validation'
import { createClient } from '@/lib/supabase/client'
import { sendWakeUpPoke } from '@/app/actions/notificationActions'
import { cn } from '@/lib/utils'
import { ShowAllList } from '@/components/shared/show-all-list'

function formatXhYm(totalSeconds: number): string {
  if (totalSeconds <= 0) return '0m'
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  if (hours > 0) {
    return `${hours}h ${minutes}m`
  }
  return `0h ${minutes}m`
}

function formatTotalStudiedTime(totalSeconds: number, isStudying: boolean): string {
  if (totalSeconds <= 0) {
    return isStudying ? '0h 00m 00s' : '0m'
  }
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60

  if (isStudying) {
    if (hours > 0) {
      return `${hours}h ${minutes}m ${seconds < 10 ? '0' : ''}${seconds}s`
    }
    return `0h ${minutes}m ${seconds < 10 ? '0' : ''}${seconds}s`
  }

  if (hours > 0) {
    return `${hours}h ${minutes}m`
  }
  return `0h ${minutes}m`
}

function getLiveSeconds(startedAt: string | null | undefined, now: number): number {
  if (!startedAt) return 0
  const start = new Date(startedAt).getTime()
  if (isNaN(start)) return 0
  return Math.max(0, Math.floor((now - start) / 1000))
}

interface MemberStudiedBadgeProps {
  completedSec: number
  isStudying: boolean
  startedAt: string | null | undefined
  isUserOnline: boolean
  isPaused: boolean
}

function MemberStudiedBadge({
  completedSec,
  isStudying,
  startedAt,
  isUserOnline,
  isPaused,
}: MemberStudiedBadgeProps) {
  const [nowMs, setNowMs] = useState(() => Date.now())

  useEffect(() => {
    if (!isStudying) return

    const timer = setInterval(() => setNowMs(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [isStudying, startedAt])

  const liveSec = isStudying ? getLiveSeconds(startedAt, nowMs) : 0
  const memberTotalSec = completedSec + liveSec

  return (
    <span
      className={cn(
        'text-[12px] sm:text-[13px] tabular-nums shrink-0 text-right',
        isStudying
          ? 'text-emerald-600 dark:text-emerald-400 font-bold'
          : isUserOnline
          ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
          : isPaused
          ? 'text-amber-600 dark:text-amber-400 font-semibold'
          : 'text-slate-700 dark:text-slate-300 font-semibold'
      )}
    >
      {formatTotalStudiedTime(memberTotalSec, isStudying)}
    </span>
  )
}

export function GroupDetailView({ groupId }: { groupId: string }) {
  const router = useRouter()
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const {
    groups,
    leaveGroup,
    deleteGroup,
    isDeleting: isDeletingGroup,
    updateGroupName,
    isUpdatingName,
  } = useGroupsData()
  const [range, setRange] = useState<'daily' | 'weekly' | 'monthly'>('daily')
  const [copiedCode, setCopiedCode] = useState<string | null>(null)
  const [isLeaveModalOpen, setIsLeaveModalOpen] = useState(false)
  const [isLeaving, setIsLeaving] = useState(false)
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [memberFilter, setMemberFilter] = useState<'all' | 'online' | 'offline'>('all')
  const [onlineUserIds, setOnlineUserIds] = useState<Set<string>>(new Set())

  // Edit group name state
  const [isEditingName, setIsEditingName] = useState(false)
  const [editNameValue, setEditNameValue] = useState('')
  const [nameError, setNameError] = useState<string | null>(null)
  const [nowMs, setNowMs] = useState(() => Date.now())

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 15000)
    return () => clearInterval(timer)
  }, [])

  const topRowRef = useRef<HTMLDivElement | null>(null)

  const group = groups.find((g) => g.id === groupId)
  const {
    liveMembers,
    leaderboard,
    dailySecondsMap,
    isLoading,
    isError,
    error,
    refetch,
  } = useGroupDetail(groupId, range)

  // Identify current user id from leaderboard is_me
  const currentUserId = useMemo(() => {
    return leaderboard.find((e) => e.is_me)?.user_id || null
  }, [leaderboard])

  const isAdmin = useMemo(() => {
    return canEditGroup(group, currentUserId)
  }, [group, currentUserId])

  const handleSaveGroupName = async () => {
    const validation = validateGroupName(editNameValue)
    if (!validation.valid) {
      setNameError(validation.error || 'Group name is invalid.')
      return
    }

    setNameError(null)
    try {
      await updateGroupName({ groupId, name: validation.trimmed })
      setIsEditingName(false)
    } catch (err: unknown) {
      setNameError(translateError(err, 'Update group').message || 'Failed to update group name.')
    }
  }

  const { profile } = useUserProfile()
  const currentUserDisplayName = useMemo(() => {
    return (
      profile?.displayName ||
      leaderboard.find((e) => e.is_me)?.display_name ||
      'A squad member'
    )
  }, [profile?.displayName, leaderboard])

  // Poke button pending state and toast notifications
  const [pendingPokeUserIds, setPendingPokeUserIds] = useState<Set<string>>(new Set())
  const [pokeToast, setPokeToast] = useState<{
    type: 'success' | 'error'
    message: string
  } | null>(null)
  const pokeToastTimerRef = useRef<NodeJS.Timeout | null>(null)

  const showPokeToast = (type: 'success' | 'error', message: string) => {
    if (pokeToastTimerRef.current) {
      clearTimeout(pokeToastTimerRef.current)
    }
    setPokeToast({ type, message })
    pokeToastTimerRef.current = setTimeout(() => {
      setPokeToast(null)
    }, 4000)
  }

  useEffect(() => {
    return () => {
      if (pokeToastTimerRef.current) {
        clearTimeout(pokeToastTimerRef.current)
      }
    }
  }, [])

  const handlePokeMember = async (targetUserId: string, targetName: string) => {
    if (pendingPokeUserIds.has(targetUserId)) return

    setPendingPokeUserIds((prev) => new Set([...prev, targetUserId]))
    try {
      const res = await sendWakeUpPoke(targetUserId, currentUserDisplayName)
      if (res.success) {
        showPokeToast('success', `Wake-up poke sent to ${targetName}!`)
      } else {
        showPokeToast('error', res.error || 'Failed to send wake-up poke.')
      }
    } catch (err: unknown) {
      const error = err as Error
      showPokeToast('error', error.message || 'Failed to send wake-up poke.')
    } finally {
      setPendingPokeUserIds((prev) => {
        const next = new Set(prev)
        next.delete(targetUserId)
        return next
      })
    }
  }

  // Realtime Presence tracking for the group
  useEffect(() => {
    if (!groupId || groupId.startsWith('grp-')) return
    const supabase = createClient()
    let active = true
    let channel: ReturnType<typeof supabase.channel> | null = null

    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!active || !user) return

      channel = supabase
        .channel(`group-presence-${groupId}`, {
          config: {
            presence: { key: user.id },
          },
        })
        .on('presence', { event: 'sync' }, () => {
          if (!channel) return
          const state = channel.presenceState()
          setOnlineUserIds(new Set(Object.keys(state)))
        })
        .on('presence', { event: 'join' }, ({ key }) => {
          setOnlineUserIds((prev) => new Set([...prev, key]))
        })
        .on('presence', { event: 'leave' }, ({ key }) => {
          setOnlineUserIds((prev) => {
            const next = new Set(prev)
            next.delete(key)
            return next
          })
        })
        .subscribe(async (status) => {
          if (status === 'SUBSCRIBED' && channel && user) {
            await channel.track({ online_at: new Date().toISOString() })
          }
        })
    })

    return () => {
      active = false
      if (channel) {
        supabase.removeChannel(channel)
      }
    }
  }, [groupId])

  // Sort members: Studying now first, then Online in app, then Paused, then Offline
  // Within each group, sort by today's total (completed + live elapsed), highest first
  const sortedMembers = useMemo(() => {
    return [...liveMembers].sort((a, b) => {
      const getGroupWeight = (m: LiveMemberStatus) => {
        if (m.is_studying && !m.is_paused) return 1 // Studying now
        if (onlineUserIds.has(m.user_id) || m.user_id === currentUserId) return 2 // Online
        if (m.is_paused) return 3 // Paused
        return 4 // Offline
      }
      const gA = getGroupWeight(a)
      const gB = getGroupWeight(b)
      if (gA !== gB) return gA - gB

      const now = nowMs
      const totalA =
        (dailySecondsMap[a.user_id] || 0) +
        (gA === 1 ? getLiveSeconds(a.started_at, now) : 0)
      const totalB =
        (dailySecondsMap[b.user_id] || 0) +
        (gB === 1 ? getLiveSeconds(b.started_at, now) : 0)
      if (totalA !== totalB) return totalB - totalA

      return a.display_name.localeCompare(b.display_name)
    })
  }, [liveMembers, dailySecondsMap, onlineUserIds, currentUserId, nowMs])

  // Count online/studying members
  const onlineCount = useMemo(() => {
    return liveMembers.filter(
      (m) =>
        (m.is_studying && !m.is_paused) ||
        onlineUserIds.has(m.user_id) ||
        m.user_id === currentUserId
    ).length
  }, [liveMembers, onlineUserIds, currentUserId])

  const offlineCount = Math.max(0, sortedMembers.length - onlineCount)

  // Filter members based on selected tab: all, online, offline
  const filteredMembers = useMemo(() => {
    if (memberFilter === 'online') {
      return sortedMembers.filter(
        (m) =>
          (m.is_studying && !m.is_paused) ||
          onlineUserIds.has(m.user_id) ||
          m.user_id === currentUserId
      )
    }
    if (memberFilter === 'offline') {
      return sortedMembers.filter(
        (m) =>
          !m.is_studying &&
          !onlineUserIds.has(m.user_id) &&
          m.user_id !== currentUserId
      )
    }
    return sortedMembers
  }, [sortedMembers, memberFilter, onlineUserIds, currentUserId])

  // Display member count: from group metadata or live members length
  const memberCount = group?.member_count ?? liveMembers.length

  // Total studied today across the group (daily completed + live elapsed for online members)
  const groupTotalSeconds = useMemo(() => {
    const now = nowMs
    return liveMembers.reduce((sum, m) => {
      const completed = dailySecondsMap[m.user_id] || 0
      const live = m.is_studying && !m.is_paused ? getLiveSeconds(m.started_at, now) : 0
      return sum + completed + live
    }, 0)
  }, [liveMembers, dailySecondsMap, nowMs])

  // Check if any study time was logged in current leaderboard period
  const hasLoggedTime = useMemo(() => {
    return leaderboard.some((entry) => entry.total_seconds > 0)
  }, [leaderboard])

  const celebratedKeysRef = useRef<Set<string>>(new Set())

  // Clear legacy localStorage lockout keys on mount so previous lockouts don't block celebration
  useEffect(() => {
    try {
      if (typeof window !== 'undefined') {
        const toRemove: string[] = []
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i)
          if (key && key.startsWith('topper-celebration-')) {
            toRemove.push(key)
          }
        }
        toRemove.forEach((k) => localStorage.removeItem(k))
      }
    } catch {
      // Storage unavailable or blocked
    }
  }, [])

  const fireCelebration = useCallback(async (targetEl?: HTMLElement | null) => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (prefersReducedMotion) return

    const confetti = (await import('canvas-confetti')).default

    let origin = { x: 0.5, y: 0.35 }
    const el = targetEl || topRowRef.current
    if (el) {
      const rect = el.getBoundingClientRect()
      if (rect.width > 0 && rect.height > 0) {
        origin = {
          x: Math.max(0.1, Math.min(0.9, (rect.left + rect.width / 2) / window.innerWidth)),
          y: Math.max(0.1, Math.min(0.9, (rect.top + rect.height / 2) / window.innerHeight)),
        }
      }
    }

    // High zIndex ensures confetti renders cleanly above all glass cards, headers & overlays
    confetti({
      origin,
      particleCount: 65,
      spread: 80,
      ticks: 250,
      gravity: 1.1,
      scalar: 1,
      zIndex: 99999,
      colors: ['#f59e0b', '#ec4899', '#3b82f6', '#10b981', '#8b5cf6'],
    })

    setTimeout(() => {
      confetti({
        origin: {
          x: Math.max(0.1, Math.min(0.9, origin.x + (Math.random() - 0.5) * 0.15)),
          y: Math.max(0.1, Math.min(0.9, origin.y)),
        },
        particleCount: 40,
        spread: 95,
        ticks: 200,
        gravity: 1.2,
        scalar: 0.9,
        zIndex: 99999,
        colors: ['#f59e0b', '#ec4899', '#3b82f6', '#10b981', '#8b5cf6'],
      })
    }, 180)
  }, [])

  // Topper Celebration with canvas-confetti on page load or tab switch
  useEffect(() => {
    if (isLoading || leaderboard.length === 0) return

    const topMember = leaderboard[0]
    if (!topMember || topMember.total_seconds <= 0) return

    const celebrationKey = `${groupId}-${range}`
    if (celebratedKeysRef.current.has(celebrationKey)) return
    celebratedKeysRef.current.add(celebrationKey)

    const timeout = setTimeout(() => {
      fireCelebration(topRowRef.current)
    }, 300)

    return () => clearTimeout(timeout)
  }, [groupId, range, leaderboard, isLoading, fireCelebration])

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code)
    setCopiedCode(code)
    setTimeout(() => setCopiedCode(null), 2000)
  }

  const handleConfirmLeave = async () => {
    setIsLeaving(true)
    try {
      await leaveGroup({ groupId })
      router.push('/groups')
    } finally {
      setIsLeaving(false)
      setIsLeaveModalOpen(false)
    }
  }

  const handleConfirmDelete = async () => {
    try {
      await deleteGroup({ groupId })
      router.push('/groups')
    } finally {
      setIsDeleteModalOpen(false)
    }
  }

  return (
    <AppLayout>
      <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-300 pb-16">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-black/5 dark:border-white/10">
          <div className="flex items-start gap-3 min-w-0">
            <Link
              href="/groups"
              className="p-2 mt-1 rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white bg-black/5 dark:bg-white/5 hover:bg-black/10 transition-colors shrink-0"
              title="Back to all groups"
            >
              <ArrowLeft className="size-5" />
            </Link>

            <div className="min-w-0 flex-1">
              {isEditingName ? (
                <div className="w-full max-w-md space-y-1.5 py-1">
                  <div className="flex items-center gap-2">
                    <Input
                      value={editNameValue}
                      onChange={(e) => {
                        setEditNameValue(e.target.value)
                        if (nameError) setNameError(null)
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          handleSaveGroupName()
                        } else if (e.key === 'Escape') {
                          setIsEditingName(false)
                          setNameError(null)
                        }
                      }}
                      placeholder="Enter group name"
                      maxLength={100}
                      disabled={isUpdatingName}
                      autoFocus
                      className="h-9 text-sm font-semibold"
                      data-testid="edit-group-name-input"
                    />
                    <button
                      type="button"
                      onClick={handleSaveGroupName}
                      disabled={isUpdatingName}
                      className="px-3 h-9 rounded-xl text-xs font-bold inline-flex items-center gap-1 shadow-sm transition-all cursor-pointer shrink-0 disabled:opacity-50"
                      style={{ backgroundColor: currentAccentColor, color: currentAccentForeground }}
                      data-testid="save-group-name-button"
                    >
                      {isUpdatingName ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <Check className="size-3.5" />
                      )}
                      <span>Save</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditingName(false)
                        setNameError(null)
                      }}
                      disabled={isUpdatingName}
                      className="px-3 h-9 rounded-xl text-xs font-semibold border border-black/10 dark:border-white/10 hover:bg-black/5 dark:hover:bg-white/5 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer shrink-0"
                      data-testid="cancel-group-name-button"
                    >
                      Cancel
                    </button>
                  </div>
                  {nameError && (
                    <p
                      className="text-xs text-red-500 font-medium"
                      role="alert"
                      data-testid="group-name-error"
                    >
                      {nameError}
                    </p>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-[24px] sm:text-[30px] font-bold tracking-[-0.02em] text-slate-900 dark:text-white truncate">
                    {group?.name || 'Study Group'}
                  </h1>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditNameValue(group?.name || '')
                        setNameError(null)
                        setIsEditingName(true)
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
                      title="Edit group name"
                      aria-label="Edit group name"
                      data-testid="edit-group-name-button"
                    >
                      <Pencil className="size-4" />
                    </button>
                  )}
                  {group?.role && (
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-400 uppercase tracking-[0.08em] shrink-0">
                      {group.role}
                    </span>
                  )}
                </div>
              )}

              <div className="flex items-center gap-2 sm:gap-3 text-xs font-medium text-slate-500 dark:text-slate-400 mt-1 flex-wrap">
                <span className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300">
                  <Users className="size-3.5" />
                  <span>
                    {memberCount} {memberCount === 1 ? 'member' : 'members'}
                  </span>
                </span>

                {group?.invite_code && (
                  <>
                    <span className="text-slate-300 dark:text-slate-700">&middot;</span>
                    <div id="tour-groups-code" className="flex items-center gap-1.5">
                      <span>Invite code:</span>
                      <strong className="font-semibold text-slate-900 dark:text-white tabular-nums tracking-wider bg-black/5 dark:bg-white/10 px-2 py-0.5 rounded-md">
                        {group.invite_code}
                      </strong>
                      <button
                        type="button"
                        onClick={() => handleCopyCode(group.invite_code)}
                        className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
                        title="Copy invite code"
                        aria-label="Copy invite code"
                      >
                        {copiedCode === group.invite_code ? (
                          <Check className="size-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="size-3.5" />
                        )}
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            {group?.role === 'admin' && (
              <button
                type="button"
                onClick={() => setIsDeleteModalOpen(true)}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold text-red-600 dark:text-red-400 border border-red-200/50 dark:border-red-900/30 bg-red-50/40 hover:bg-red-100/60 transition-colors cursor-pointer"
              >
                <Trash2 className="size-3.5" />
                <span>Delete Group</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsLeaveModalOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 border border-black/10 dark:border-white/10 bg-white/40 dark:bg-white/5 hover:bg-black/5 transition-colors cursor-pointer"
            >
              <LogOut className="size-3.5" />
              <span>Leave Group</span>
            </button>
          </div>
        </div>

        {/* Error Notification */}
        {isError && (
          <ErrorMessage
            title="Couldn't load group details"
            message={translateError(error, 'Group load').message}
            action={translateError(error, 'Group load').action}
            onRetry={() => refetch()}
          />
        )}

        {/* 2-Column Responsive Layout (Members Panel left, Leaderboard right; stacked on mobile) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* 1. MEMBERS PANEL (Left on desktop, Top on phones) */}
          <div className="lg:col-span-5 w-full">
            <GlassCard id="tour-groups-studying" className="p-5 sm:p-6 overflow-hidden">
              {/* Header: Members (count) on left, X online now on right */}
              <div className="flex items-center justify-between pb-3 mb-2 border-b border-black/5 dark:border-white/10">
                <div className="flex items-center gap-2">
                  <Users className="size-4" style={{ color: currentAccentColor }} />
                  <h2 className="font-bold text-xs tracking-[0.08em] uppercase text-slate-700 dark:text-slate-300">
                    Members ({sortedMembers.length})
                  </h2>
                </div>

                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 tabular-nums">
                  <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse motion-reduce:animate-none" />
                  <span>{onlineCount} online now</span>
                </span>
              </div>

              {/* Summary line under the header */}
              <p className="text-[12px] sm:text-[13px] font-medium text-slate-600 dark:text-slate-400 tabular-nums mb-3.5">
                Total studied today across the group:{' '}
                <strong className="font-semibold text-slate-900 dark:text-white">
                  {formatXhYm(groupTotalSeconds)}
                </strong>
              </p>

              {/* Member Filter Tabs: All, Online, Offline */}
              <div className="flex items-center gap-1.5 p-1 rounded-xl bg-black/5 dark:bg-white/5 border border-black/5 dark:border-white/10 mb-3.5">
                <button
                  type="button"
                  onClick={() => setMemberFilter('all')}
                  className={cn(
                    'px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer',
                    memberFilter === 'all'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  )}
                >
                  All ({sortedMembers.length})
                </button>
                <button
                  type="button"
                  onClick={() => setMemberFilter('online')}
                  className={cn(
                    'px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5',
                    memberFilter === 'online'
                      ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  )}
                >
                  <span className="size-1.5 rounded-full bg-emerald-500" />
                  Online ({onlineCount})
                </button>
                <button
                  type="button"
                  onClick={() => setMemberFilter('offline')}
                  className={cn(
                    'px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5',
                    memberFilter === 'offline'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  )}
                >
                  <span className="size-1.5 rounded-full bg-slate-400" />
                  Offline ({offlineCount})
                </button>
              </div>

              {/* Loading Skeleton */}
              {isLoading && (
                <div className="space-y-3 animate-pulse">
                  {[1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="p-3.5 rounded-2xl bg-black/[0.02] dark:bg-white/[0.02] border border-black/5 dark:border-white/10 flex items-center gap-3.5"
                    >
                      <div className="size-10 rounded-full bg-black/10 dark:bg-white/10 shrink-0" />
                      <div className="space-y-2 flex-1 min-w-0">
                        <div className="h-4 bg-black/10 dark:bg-white/10 rounded-md w-28" />
                        <div className="h-3 bg-black/5 dark:bg-white/5 rounded-md w-40" />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Members List - never empty if group has members */}
              {!isLoading && filteredMembers.length > 0 && (
                <ShowAllList
                  items={filteredMembers}
                  initialLimit={5}
                  listClassName="space-y-2.5"
                  keyExtractor={(m) => m.user_id}
                  renderItem={(m) => {
                    const isMe =
                      m.user_id === currentUserId ||
                      (leaderboard.some((e) => e.user_id === m.user_id && e.is_me))

                    const isStudying = m.is_studying && !m.is_paused
                    const isUserOnline =
                      isStudying ||
                      onlineUserIds.has(m.user_id) ||
                      m.user_id === currentUserId
                    const isPaused = Boolean(m.is_paused)

                    const completedSec = dailySecondsMap[m.user_id] || 0

                    return (
                      <GlassCardInner
                        key={m.user_id}
                        className={`p-3 sm:p-3.5 flex items-center justify-between gap-3 transition-all ${
                          isStudying
                            ? 'border-l-4 border-l-emerald-500 border-emerald-500/35 bg-emerald-500/[0.04] shadow-[0_0_20px_-3px_rgba(16,185,129,0.22)] opacity-100'
                            : isUserOnline
                            ? 'border-l-4 border-l-emerald-500/50 border-emerald-500/20 bg-emerald-500/[0.02] opacity-95'
                            : isPaused
                            ? 'opacity-90'
                            : 'opacity-65 hover:opacity-90 transition-opacity'
                        } ${isMe ? 'ring-1 ring-black/10 dark:ring-white/10' : ''}`}
                      >
                        {/* Left: Avatar (40 px) + Name & Status */}
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <MemberAvatar
                            avatarId={m.avatar_id}
                            name={m.display_name}
                            size={40}
                          />

                          <div className="space-y-0.5 min-w-0 flex-1">
                            {/* Name + "You" badge */}
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                                {m.display_name}
                              </h3>
                              {isMe && (
                                <span
                                  className="text-[10px] font-bold px-1.5 py-0.5 rounded-md tracking-wider uppercase tabular-nums shrink-0"
                                  style={{
                                    backgroundColor: `${currentAccentColor}1F`,
                                    color: currentAccentColor,
                                  }}
                                >
                                  You
                                </span>
                              )}
                            </div>

                            {/* Member Status */}
                            <div className="flex items-center gap-2 flex-wrap text-xs">
                              {isStudying ? (
                                <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
                                  <span className="size-2 rounded-full bg-emerald-500 shadow-xs animate-pulse motion-reduce:animate-none shrink-0" />
                                  <span>Studying now</span>
                                </div>
                              ) : isUserOnline ? (
                                <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
                                  <span className="size-2 rounded-full bg-emerald-500 shadow-xs shrink-0" />
                                  <span>Online</span>
                                </div>
                              ) : isPaused ? (
                                <div className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400 font-medium">
                                  <span className="size-2 rounded-full bg-amber-500 shadow-xs shrink-0" />
                                  <span>Paused</span>
                                </div>
                              ) : (
                                <div className="flex items-center gap-1.5 text-slate-400 dark:text-slate-500 font-medium">
                                  <span className="size-2 rounded-full bg-slate-300 dark:bg-slate-600 shrink-0" />
                                  <span>Offline</span>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Right: Wake Up Button + Single Total Studied Timeframe */}
                        <div className="flex items-center gap-2.5 shrink-0">
                          {!isMe && !isStudying && (
                            <button
                              type="button"
                              onClick={() => handlePokeMember(m.user_id, m.display_name)}
                              disabled={pendingPokeUserIds.has(m.user_id)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-amber-500/15 hover:bg-amber-500/25 active:bg-amber-500/30 text-amber-700 dark:text-amber-300 border border-amber-500/30 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-2xs"
                              title={`Send wake-up nudge to ${m.display_name}`}
                            >
                              {pendingPokeUserIds.has(m.user_id) ? (
                                <>
                                  <Loader2 className="size-3.5 animate-spin shrink-0" />
                                  <span>Waking up...</span>
                                </>
                              ) : (
                                <>
                                  <Bell className="size-3.5 shrink-0" />
                                  <span>Wake Up</span>
                                </>
                              )}
                            </button>
                          )}

                          <MemberStudiedBadge
                            completedSec={completedSec}
                            isStudying={isStudying}
                            startedAt={m.started_at}
                            isUserOnline={isUserOnline}
                            isPaused={isPaused}
                          />
                        </div>
                      </GlassCardInner>
                    )
}}
                />
              )}

              {/* Empty state for filter */}
              {!isLoading && filteredMembers.length === 0 && (
                <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  {memberFilter === 'online'
                    ? 'No members are currently online.'
                    : memberFilter === 'offline'
                    ? 'All members are currently online!'
                    : 'No members in this group.'}
                </div>
              )}
            </GlassCard>
          </div>

          {/* 2. LEADERBOARD (Right on desktop, Below on phones) */}
          <div className="lg:col-span-7 w-full">
            <GlassCard id="tour-groups-leaderboard" className="p-5 sm:p-6 overflow-hidden">
              {/* Leaderboard Header with Tabs */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 mb-4 border-b border-black/5 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => fireCelebration(topRowRef.current)}
                  title="Celebrate topper!"
                  className="flex items-center gap-2 hover:opacity-80 transition-opacity cursor-pointer text-left"
                >
                  <Trophy className="size-4" style={{ color: currentAccentColor }} />
                  <h2 className="font-bold text-xs tracking-[0.08em] uppercase text-slate-700 dark:text-slate-300">
                    Leaderboard
                  </h2>
                </button>

                {/* Range Selector: Daily, Weekly, Monthly */}
                <div className="flex items-center gap-1 p-1 rounded-xl bg-black/5 dark:bg-white/5 border border-black/5 dark:border-white/10 self-start sm:self-auto">
                  {(['daily', 'weekly', 'monthly'] as const).map((r) => {
                    const isSelected = range === r
                    return (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRange(r)}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                          isSelected
                            ? 'shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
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
                        {r.charAt(0).toUpperCase() + r.slice(1)}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Loading Skeleton */}
              {isLoading && (
                <div className="space-y-3 animate-pulse">
                  {[1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="p-3.5 rounded-2xl bg-black/[0.02] dark:bg-white/[0.02] border border-black/5 dark:border-white/10 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3">
                        <div className="size-7 rounded-full bg-black/10 dark:bg-white/10 shrink-0" />
                        <div className="size-10 rounded-full bg-black/10 dark:bg-white/10 shrink-0" />
                        <div className="h-4 bg-black/10 dark:bg-white/10 rounded-md w-28" />
                      </div>
                      <div className="h-6 bg-black/10 dark:bg-white/10 rounded-lg w-16" />
                    </div>
                  ))}
                </div>
              )}

              {/* Empty state: No study time logged this period yet */}
              {!isLoading && (!hasLoggedTime || leaderboard.length === 0) && (
                <div className="py-12 text-center space-y-2">
                  <div className="size-10 rounded-2xl bg-black/5 dark:bg-white/5 flex items-center justify-center text-slate-400 mx-auto">
                    <Trophy className="size-5" />
                  </div>
                  <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                    No study time logged this period yet.
                  </p>
                  <p className="text-xs text-slate-400 dark:text-slate-500 max-w-xs mx-auto">
                    Start a study session to take the top spot on the leaderboard!
                  </p>
                </div>
              )}

              {/* Ranked Rows */}
              {!isLoading && hasLoggedTime && leaderboard.length > 0 && (
                <ShowAllList
                  items={leaderboard}
                  initialLimit={5}
                  listClassName="space-y-2.5"
                  keyExtractor={(entry) => entry.user_id}
                  renderItem={(entry, index) => {
                    const rank = index + 1
                    const isRank1 = rank === 1
                    const isTopThree = rank <= 3
                    const ring =
                      rank === 1
                        ? 'gold'
                        : rank === 2
                        ? 'silver'
                        : rank === 3
                        ? 'bronze'
                        : 'none'

                    return (
                      <div
                        key={entry.user_id}
                        ref={isRank1 ? topRowRef : undefined}
                        onClick={isRank1 ? () => fireCelebration(topRowRef.current) : undefined}
                        className={isRank1 ? 'cursor-pointer' : undefined}
                        title={isRank1 ? 'Click to celebrate topper!' : undefined}
                      >
                        <GlassCardInner
                          className={`p-3 sm:p-3.5 flex items-center justify-between gap-3 transition-all ${
                            isRank1
                              ? 'border-2 shadow-sm'
                              : entry.is_me
                              ? 'border shadow-xs'
                              : ''
                          }`}
                          style={
                            isRank1
                              ? {
                                  borderColor: currentAccentColor,
                                  backgroundColor: `${currentAccentColor}0C`,
                                }
                              : entry.is_me
                              ? {
                                  borderColor: `${currentAccentColor}60`,
                                }
                              : undefined
                          }
                        >
                          {/* Rank + Avatar + Name */}
                          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                            {/* Rank Indicator */}
                            <div className="flex items-center justify-center shrink-0 w-7">
                              {isRank1 ? (
                                <div className="flex items-center gap-1">
                                  <Crown className="size-4 text-amber-500 fill-amber-400 shrink-0" />
                                  <span className="text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                                    1
                                  </span>
                                </div>
                              ) : (
                                <span
                                  className={`size-6 rounded-full flex items-center justify-center text-xs font-bold tabular-nums ${
                                    rank === 2
                                      ? 'bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200'
                                      : rank === 3
                                      ? 'bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300'
                                      : 'text-slate-400 dark:text-slate-500'
                                  }`}
                                >
                                  {rank}
                                </span>
                              )}
                            </div>

                            {/* 40px Avatar with ring for top 3 */}
                            <MemberAvatar
                              avatarId={entry.avatar_id}
                              name={entry.display_name}
                              size={40}
                              ring={isTopThree ? ring : 'none'}
                            />

                            {/* Name + You badge */}
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span
                                  className={`text-sm font-semibold truncate ${
                                    isRank1
                                      ? 'text-slate-900 dark:text-white font-bold'
                                      : 'text-slate-800 dark:text-slate-200'
                                  }`}
                                >
                                  {entry.display_name}
                                </span>
                                {entry.is_me && (
                                  <span
                                    className="text-[10px] font-bold px-1.5 py-0.5 rounded-md tracking-wider uppercase tabular-nums"
                                    style={{
                                      backgroundColor: `${currentAccentColor}1F`,
                                      color: currentAccentColor,
                                    }}
                                  >
                                    You
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Total Time as "Xh Ym" */}
                          <span
                            className="text-xs font-bold px-2.5 py-1 rounded-xl tabular-nums shrink-0"
                            style={
                              isRank1
                                ? {
                                    backgroundColor: currentAccentColor,
                                    color: currentAccentForeground,
                                  }
                                : {
                                    backgroundColor: `${currentAccentColor}14`,
                                    color: currentAccentColor,
                                  }
                            }
                          >
                            {formatXhYm(entry.total_seconds)}
                          </span>
                        </GlassCardInner>
                      </div>
                    )
}}
                />
              )}

              {/* Footnote */}
              <p className="text-[11px] sm:text-xs text-slate-400 dark:text-slate-500 text-center pt-3.5 mt-4 border-t border-black/5 dark:border-white/10">
                Live sessions are added when they stop.
              </p>
            </GlassCard>
          </div>
        </div>

        {/* Leave Group Confirmation Modal */}
        {isLeaveModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
            <div
              className="absolute inset-0"
              onClick={isLeaving ? undefined : () => setIsLeaveModalOpen(false)}
            />
            <div className="relative w-full max-w-md z-10 animate-in zoom-in-95 duration-200">
              <GlassCard className="p-6 sm:p-7 shadow-2xl border-white/20 dark:border-white/10">
                <div className="flex items-start gap-3.5">
                  <div className="p-3 rounded-2xl bg-red-500/15 text-red-600 dark:text-red-400 shrink-0">
                    <AlertTriangle className="size-6" />
                  </div>
                  <div className="space-y-1 flex-1 min-w-0">
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white leading-snug">
                      Leave Study Group?
                    </h3>
                    <p className="text-xs text-red-600 dark:text-red-400 font-semibold uppercase tracking-wider">
                      Confirm Action
                    </p>
                  </div>
                </div>

                <p className="mt-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Are you sure you want to leave{' '}
                  <strong className="text-slate-900 dark:text-white font-semibold">
                    &ldquo;{group?.name || 'this group'}&rdquo;
                  </strong>
                  ? You will need an invite code to rejoin later.
                </p>

                <div className="flex items-center justify-end gap-3 mt-6 pt-4 border-t border-black/5 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => setIsLeaveModalOpen(false)}
                    disabled={isLeaving}
                    className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border border-black/10 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmLeave}
                    disabled={isLeaving}
                    className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-red-600 hover:bg-red-700 active:bg-red-800 text-white shadow-sm inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {isLeaving ? (
                      <>
                        <Loader2 className="size-4 animate-spin" />
                        <span>Leaving…</span>
                      </>
                    ) : (
                      <>
                        <LogOut className="size-4" />
                        <span>Leave Group</span>
                      </>
                    )}
                  </button>
                </div>
              </GlassCard>
            </div>
          </div>
        )}
        {/* Delete Group Confirmation Modal */}
        <DeleteGroupModal
          isOpen={isDeleteModalOpen}
          onClose={() => setIsDeleteModalOpen(false)}
          groupName={group?.name || 'this group'}
          onConfirm={handleConfirmDelete}
          isDeleting={isDeletingGroup}
        />

        {/* Floating Toast for Poke Notification */}
        {pokeToast && (
          <div
            role="status"
            className={cn(
              'fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-xl backdrop-blur-xl border text-xs sm:text-sm font-semibold transition-all animate-in fade-in slide-in-from-bottom-3 duration-200 pointer-events-auto max-w-sm',
              pokeToast.type === 'success'
                ? 'bg-emerald-50/95 dark:bg-emerald-950/90 text-emerald-800 dark:text-emerald-200 border-emerald-300 dark:border-emerald-800 shadow-emerald-500/10'
                : 'bg-red-50/95 dark:bg-red-950/90 text-red-800 dark:text-red-200 border-red-300 dark:border-red-800 shadow-red-500/10'
            )}
          >
            {pokeToast.type === 'success' ? (
              <Check className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <AlertTriangle className="size-4 shrink-0 text-red-600 dark:text-red-400" />
            )}
            <span className="flex-1 min-w-0">{pokeToast.message}</span>
            <button
              type="button"
              onClick={() => setPokeToast(null)}
              className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
              aria-label="Close notification"
            >
              <X className="size-3.5" />
            </button>
          </div>
        )}
      </div>
    </AppLayout>
  )
}
