'use client'

import React, { useState, useEffect, useMemo } from 'react'
import {
  GraduationCap,
  Plus,
  Clock,
  Calendar,
  CalendarCheck,
  User,
  Trash2,
  Pencil,
  X,
  Loader2,
  Sparkles,
  AlertTriangle,
  RefreshCw,
  Upload,
  MapPin,
} from 'lucide-react'
import { AppLayout } from '@/components/layout/app-layout'
import { ShowAllList } from '@/components/shared/show-all-list'
import { GlassCard, GlassCardInner } from '@/components/ui/glass-card'
import { Input } from '@/components/ui/input'
import { useAppTheme } from '@/context/theme-context'
import {
  useClassesData,
  type ClassStatus,
  type ClassItem,
} from '@/hooks/use-classes-data'
import { getKolkataTodayString } from '@/lib/kolkata-date'
import { translateError, type TranslatedError } from '@/lib/errors/translate-error'
import { ErrorMessage, showError } from '@/components/shared/error-message'
import { createClient } from '@/lib/supabase/client'
import {
  getCalendarStatus,
  saveCalendarConnection,
  linkGoogleCalendar,
  syncCalendarEvent,
  syncAllClassesToCalendar,
  type CalendarStatus,
} from '@/lib/rpc/calendar'
import { updateClassCalendarEventId } from '@/lib/rpc/classes'
import { CustomSelect, type SelectOption } from '@/components/ui/custom-select'
import { DatePicker } from '@/components/ui/date-picker'
import { TimePicker } from '@/components/ui/time-picker'
import { UploadTimetableModal } from '@/components/features/classes/upload-timetable-modal'
import { importTimetableSchedule } from '@/lib/classes/import-classes'
import {
  partitionClasses,
  getClassStatusTriggerStyle,
} from '@/lib/classes/sort-classes'

const STATUS_OPTIONS: ClassStatus[] = [
  'Pending',
  'Attended',
  'Missed',
  'Watch again',
  'Cancelled',
]

const STATUS_SELECT_OPTIONS: SelectOption[] = STATUS_OPTIONS.map((opt) => ({
  value: opt,
  label: opt,
}))

export function ClassesView() {
  const supabase = useMemo(() => createClient(), [])
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const {
    classes,
    isLoading,
    isError,
    error,
    refetch,
    setStatus,
    addClass,
    editClass,
    deleteClass,
  } = useClassesData()
  const todayStr = getKolkataTodayString()

  // Google Calendar feature flag
  const isGoogleCalendarEnabled =
    process.env.NEXT_PUBLIC_GOOGLE_CALENDAR_ENABLED === 'true'

  // Google Calendar state
  const [calendarStatus, setCalendarStatus] = useState<CalendarStatus>({
    connected: false,
    status: null,
    google_email: null,
  })
  const [connectingCalendar, setConnectingCalendar] = useState(false)
  const [syncingCalendar, setSyncingCalendar] = useState(false)
  const [calendarNotice, setCalendarNotice] = useState<string | null>(null)
  const [oAuthError, setOAuthError] = useState<string | null>(null)

  const [statusFilter, setStatusFilter] = useState<string>('All')
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false)
  const [venueNotice, setVenueNotice] = useState<string | null>(null)

  // Add class form state
  const [date, setDate] = useState(todayStr)
  const [start, setStart] = useState('09:00')
  const [end, setEnd] = useState('11:00')
  const [subject, setSubject] = useState('')
  const [teacher, setTeacher] = useState('')
  const [venue, setVenue] = useState('')
  const [syncToCalendar, setSyncToCalendar] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<TranslatedError | null>(null)

  // Edit class modal state
  const [editingClass, setEditingClass] = useState<ClassItem | null>(null)
  const [editDate, setEditDate] = useState('')
  const [editStart, setEditStart] = useState('')
  const [editEnd, setEditEnd] = useState('')
  const [editSubject, setEditSubject] = useState('')
  const [editTeacher, setEditTeacher] = useState('')
  const [editVenue, setEditVenue] = useState('')
  const [editStatus, setEditStatus] = useState<ClassStatus>('Pending')
  const [editSyncToCalendar, setEditSyncToCalendar] = useState(false)
  const [editSubmitting, setEditSubmitting] = useState(false)
  const [editFormError, setEditFormError] = useState<TranslatedError | null>(null)

  // On mount / URL redirect: Check session for OAuth return and fetch calendar status
  useEffect(() => {
    let isMounted = true

    async function handleAuthReturnAndStatus() {
      if (typeof window === 'undefined') return

      const hash = window.location.hash.replace(/^#/, '')
      const hashParams = new URLSearchParams(hash)
      const hashRefreshToken = hashParams.get('provider_refresh_token')
      const hashProviderToken = hashParams.get('provider_token')
      const hashError = hashParams.get('error_description') || hashParams.get('error')

      const searchParams = new URLSearchParams(window.location.search)
      const code = searchParams.get('code')
      const searchError = searchParams.get('error_description') || searchParams.get('error')
      const calendarConnected = searchParams.get('calendar_connected')
      const calendarError = searchParams.get('calendar_error')

      if (calendarConnected) {
        setCalendarNotice('Google Calendar connected successfully.')
      }
      if (calendarError) {
        setOAuthError(decodeURIComponent(calendarError))
      }

      const authError = searchError || hashError
      if (authError) {
        setOAuthError(decodeURIComponent(authError))
      }

      const isReturningFromOAuth =
        sessionStorage.getItem('google_calendar_linking') === 'true' ||
        Boolean(code) ||
        Boolean(hashRefreshToken) ||
        Boolean(hashProviderToken) ||
        Boolean(calendarConnected) ||
        window.location.hash.includes('access_token')

      // Fetch existing status
      try {
        const current = await getCalendarStatus(supabase)
        if (isMounted) {
          setCalendarStatus(current)
        }
      } catch {
        // ignore
      }

      // Check active session
      const {
        data: { session },
      } = await supabase.auth.getSession()

      const providerToken =
        session?.provider_token || hashProviderToken
      if (providerToken) {
        localStorage.setItem('google_calendar_access_token', providerToken)
      }

      const refreshToken =
        session?.provider_refresh_token ||
        hashRefreshToken

      const email =
        session?.user?.email ||
        (await supabase.auth.getUser()).data?.user?.email

      if (isReturningFromOAuth) {
        sessionStorage.removeItem('google_calendar_linking')
        sessionStorage.removeItem('pending_provider_refresh_token')

        if (refreshToken && email) {
          try {
            await saveCalendarConnection(supabase, refreshToken, email)
            const updated = await getCalendarStatus(supabase)
            if (isMounted) {
              setCalendarStatus(
                updated.connected
                  ? updated
                  : {
                      connected: true,
                      status: 'connected',
                      google_email: email,
                    }
              )
              setOAuthError(null)
            }
          } catch (err: unknown) {
            showError(err, 'Save calendar connection')
          }
        } else if (providerToken && email) {
          localStorage.setItem('google_calendar_access_token', providerToken)
          try {
            await saveCalendarConnection(supabase, providerToken, email)
            const updated = await getCalendarStatus(supabase)
            if (isMounted) {
              setCalendarStatus(
                updated.connected
                  ? updated
                  : {
                      connected: true,
                      status: 'connected',
                      google_email: email,
                    }
              )
              setOAuthError(null)
            }
          } catch {
            if (isMounted) {
              setCalendarStatus({
                connected: true,
                status: 'connected',
                google_email: email,
              })
              setOAuthError(null)
            }
          }
        } else {
          // Verify if calendar is already connected before setting error
          setTimeout(async () => {
            if (!isMounted) return
            const check = await getCalendarStatus(supabase).catch(() => null)
            if (!check?.connected && !authError) {
              setOAuthError('Google did not return access. Try Connect again.')
            }
          }, 1500)
        }

        // Clean query/hash from the URL after allowing GoTrue background flow to settle
        setTimeout(() => {
          if (typeof window !== 'undefined' && window.history.replaceState) {
            const cleanUrl = window.location.pathname
            window.history.replaceState({}, document.title, cleanUrl)
          }
        }, 1200)
      }
    }

    handleAuthReturnAndStatus()

    // Listen to onAuthStateChange to capture token when GoTrue completes background exchange
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (session?.provider_token) {
        localStorage.setItem('google_calendar_access_token', session.provider_token)
      }

      if (session?.provider_refresh_token && session.user?.email) {
        try {
          await saveCalendarConnection(
            supabase,
            session.provider_refresh_token,
            session.user.email
          )
          const status = await getCalendarStatus(supabase)
          if (isMounted) {
            setCalendarStatus(
              status.connected
                ? status
                : {
                    connected: true,
                    status: 'connected',
                    google_email: session.user.email,
                  }
            )
            setOAuthError(null)
          }
        } catch {
          // ignore
        }
      }
    })

    return () => {
      isMounted = false
      subscription.unsubscribe()
    }
  }, [])

  const handleConnectCalendar = async () => {
    setConnectingCalendar(true)
    setOAuthError(null)
    try {
      const callbackUrl = `${window.location.origin}/api/calendar/callback`
      const result = await linkGoogleCalendar(supabase, callbackUrl)
      if (result.error) {
        // Fallback to signInWithOAuth directly
        const oauthRes = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: {
            scopes: 'https://www.googleapis.com/auth/calendar.events',
            queryParams: {
              access_type: 'offline',
              prompt: 'consent',
            },
            redirectTo: callbackUrl,
          },
        })
        if (oauthRes.error) throw oauthRes.error
        if (oauthRes.data?.url) {
          window.location.href = oauthRes.data.url
        }
      } else if (result.data?.url) {
        window.location.href = result.data.url
      }
    } catch (err: unknown) {
      setConnectingCalendar(false)
      showError(err, 'Connect Google Calendar')
    }
  }

  const handleSyncAllClasses = async () => {
    setSyncingCalendar(true)
    setOAuthError(null)
    setCalendarNotice(null)
    try {
      const res = await syncAllClassesToCalendar(supabase)
      if (res.reconnectRequired) {
        setCalendarStatus((prev) => ({ ...prev, status: 'needs_reconnect' }))
        setOAuthError('Google Calendar connection expired. Please reconnect.')
      } else if (res.notConnected) {
        setCalendarStatus((prev) => ({ ...prev, connected: false }))
        setOAuthError('Google Calendar is not connected. Connect Google Calendar first.')
      } else if (res.error) {
        setOAuthError(res.error)
      } else {
        setCalendarNotice(
          res.message ||
            `${res.syncedCount ?? 0} classes synced. Deleted classes in Revizora were kept on Google Calendar.`
        )
        refetch()
      }
    } catch (err: unknown) {
      showError(err, 'Sync to Google Calendar')
    } finally {
      setSyncingCalendar(false)
    }
  }

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!subject.trim()) {
      setFormError({
        title: 'Missing information',
        message: 'Please enter a subject name.',
        action: 'Fill in the subject field.',
      })
      return
    }

    if (start >= end) {
      setFormError({
        title: 'Invalid time range',
        message: 'End time must be after start time.',
        action: 'Adjust the start and end hours.',
      })
      return
    }

    setSubmitting(true)
    setFormError(null)

    try {
      const newClass = await addClass({
        date,
        start,
        end,
        subject: subject.trim(),
        teacher: teacher.trim(),
        venue: venue.trim() ? venue.trim().slice(0, 60) : undefined,
        sync_to_calendar: syncToCalendar,
      })

      if (newClass.venueDropped) {
        setVenueNotice('Venue could not be saved yet. The class was added without it.')
      }

      // Check calendar connection state
      if (syncToCalendar) {
        const isConnected =
          calendarStatus.connected && calendarStatus.status !== 'needs_reconnect'

        if (!isConnected) {
          // Save class anyway and show notice
          setCalendarNotice('Saved. Connect Google Calendar to sync it.')
        } else {
          // Connected: Call calendar-sync with action 'create'
          const syncRes = await syncCalendarEvent(supabase, newClass.id, 'create')
          if (syncRes.reconnectRequired) {
            // Keep class saved, show Reconnect banner, don't show an error
            setCalendarStatus((prev) => ({
              ...prev,
              status: 'needs_reconnect',
            }))
          } else if (syncRes.eventId) {
            await updateClassCalendarEventId(supabase, newClass.id, syncRes.eventId)
            refetch()
          } else if (syncRes.error) {
            showError(syncRes.error, 'Sync calendar event')
          }
        }
      }

      setSubject('')
      setTeacher('')
      setVenue('')
      setSyncToCalendar(false)
      setIsAddModalOpen(false)
    } catch (err: unknown) {
      setFormError(translateError(err, 'Add class'))
    } finally {
      setSubmitting(false)
    }
  }

  const openEditModal = (c: ClassItem) => {
    setEditingClass(c)
    setEditDate(c.class_date)
    setEditStart(c.start_time)
    setEditEnd(c.end_time)
    setEditSubject(c.subject)
    setEditTeacher(c.teacher || '')
    setEditVenue(c.venue || '')
    setEditStatus(c.status)
    setEditSyncToCalendar(c.sync_to_calendar ?? true)
    setEditFormError(null)
  }

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingClass) return

    if (!editSubject.trim()) {
      setEditFormError({
        title: 'Missing information',
        message: 'Please enter a subject name.',
        action: 'Fill in the subject field.',
      })
      return
    }

    if (editStart >= editEnd) {
      setEditFormError({
        title: 'Invalid time range',
        message: 'End time must be after start time.',
        action: 'Adjust the start and end hours.',
      })
      return
    }

    setEditSubmitting(true)
    setEditFormError(null)

    try {
      await editClass({
        id: editingClass.id,
        date: editDate,
        start: editStart,
        end: editEnd,
        subject: editSubject.trim(),
        teacher: editTeacher.trim(),
        venue: editVenue.trim() ? editVenue.trim().slice(0, 60) : undefined,
        sync_to_calendar: editSyncToCalendar,
        calendar_event_id: editingClass.calendar_event_id,
      })

      // If class has a calendar event, call update
      if (editingClass.calendar_event_id) {
        const syncRes = await syncCalendarEvent(supabase, editingClass.id, 'update')
        if (syncRes.reconnectRequired) {
          // Keep class saved, show Reconnect banner, don't show an error
          setCalendarStatus((prev) => ({
            ...prev,
            status: 'needs_reconnect',
          }))
        } else if (syncRes.error) {
          showError(syncRes.error, 'Update calendar event')
        }
      } else if (
        editSyncToCalendar &&
        calendarStatus.connected &&
        calendarStatus.status !== 'needs_reconnect'
      ) {
        // Sync newly requested
        const syncRes = await syncCalendarEvent(supabase, editingClass.id, 'create')
        if (syncRes.reconnectRequired) {
          setCalendarStatus((prev) => ({
            ...prev,
            status: 'needs_reconnect',
          }))
        } else if (syncRes.eventId) {
          await updateClassCalendarEventId(supabase, editingClass.id, syncRes.eventId)
          refetch()
        }
      }

      setEditingClass(null)
    } catch (err: unknown) {
      setEditFormError(translateError(err, 'Edit class'))
    } finally {
      setEditSubmitting(false)
    }
  }

  const handleSetStatus = async (c: ClassItem, status: ClassStatus) => {
    try {
      await setStatus({ id: c.id, status })
    } catch (err) {
      showError(err, 'Update class status')
    }
  }

  const handleDeleteClass = async (c: ClassItem) => {
    try {
      // If a class was deleted in Revizora, leave its Google event alone and say so in the result
      await deleteClass({ id: c.id })
      setCalendarNotice('Class deleted in Revizora. Its Google Calendar event was left untouched.')
    } catch (err) {
      showError(err, 'Delete class')
    }
  }

  const filteredClasses =
    statusFilter === 'All'
      ? classes
      : classes.filter((c) => c.status === statusFilter)

  const { upcoming: upcomingClasses, past: pastClasses } = useMemo(
    () => partitionClasses(filteredClasses, todayStr),
    [filteredClasses, todayStr]
  )

  return (
    <AppLayout>
      <div className="animate-in fade-in duration-300 pb-16">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-[16px]">
          <div>
            <h1 className="text-[28px] sm:text-[32px] font-bold tracking-[-0.02em] text-slate-900 dark:text-white leading-tight">
              Classes &amp; Lectures
            </h1>
          </div>

          <div id="tour-classes-add" className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
            {isGoogleCalendarEnabled && calendarStatus.connected && calendarStatus.status !== 'needs_reconnect' && (
              <button
                type="button"
                onClick={handleSyncAllClasses}
                disabled={syncingCalendar}
                title="Sync all classes to Google Calendar"
                className="inline-flex items-center gap-2 h-[40px] px-3.5 sm:px-4 rounded-xl text-[14px] font-semibold border border-black/10 dark:border-white/10 bg-white/60 dark:bg-white/5 text-slate-800 dark:text-slate-200 hover:bg-white/95 dark:hover:bg-white/10 transition-all shadow-xs cursor-pointer"
              >
                {syncingCalendar ? (
                  <>
                    <Loader2 className="size-4 animate-spin text-blue-500" />
                    <span>Syncing...</span>
                  </>
                ) : (
                  <>
                    <RefreshCw className="size-4 text-blue-500" />
                    <span className="hidden sm:inline">Sync to Google Calendar</span>
                    <span className="sm:hidden">Sync</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsUploadModalOpen(true)}
              title="Upload timetable from CSV or JSON"
              className="inline-flex items-center gap-2 h-[40px] px-3.5 sm:px-4 rounded-xl text-[14px] font-semibold border border-black/10 dark:border-white/10 bg-white/60 dark:bg-white/5 text-slate-800 dark:text-slate-200 hover:bg-white/95 dark:hover:bg-white/10 transition-all shadow-xs cursor-pointer"
            >
              <Upload className="size-4 text-slate-500 dark:text-slate-400 shrink-0" />
              <span className="hidden sm:inline">Upload timetable</span>
              <span className="sm:hidden">Upload</span>
            </button>

            <button
              type="button"
              onClick={() => setIsAddModalOpen(true)}
              className="inline-flex items-center gap-2 h-[40px] px-4 rounded-xl text-[14px] font-semibold shadow-md transition-all hover:opacity-95 active:scale-95 cursor-pointer"
              style={{
                backgroundColor: currentAccentColor,
                color: currentAccentForeground,
              }}
            >
              <Plus className="size-4" />
              <span>Add class</span>
            </button>
          </div>
        </div>

        {/* Google Calendar Connection Status Card */}
        {isGoogleCalendarEnabled && (
          <div>
            {calendarStatus.status === 'needs_reconnect' ? (
              <div
                role="alert"
                className="rounded-2xl border-[1.2px] border-amber-500/30 border-l-4 border-l-amber-500 bg-amber-50/80 dark:bg-amber-950/20 backdrop-blur-xl p-4 sm:p-5 mb-6 transition-all shadow-sm"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="size-10 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                      <AlertTriangle className="size-5" />
                    </div>
                    <div>
                      <h4 className="font-semibold text-sm text-slate-900 dark:text-white">
                        Google Calendar connection expired
                      </h4>
                      <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                        Your Google Calendar connection expired. Reconnect to keep syncing.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleConnectCalendar}
                    disabled={connectingCalendar}
                    className="inline-flex items-center justify-center gap-2 h-9 px-4 rounded-xl text-[13px] font-semibold bg-amber-500 hover:bg-amber-600 active:scale-95 text-white shadow-xs transition-all cursor-pointer shrink-0 self-start sm:self-auto"
                  >
                    {connectingCalendar ? (
                      <>
                        <Loader2 className="size-3.5 animate-spin" />
                        <span>Reconnecting...</span>
                      </>
                    ) : (
                      <>
                        <RefreshCw className="size-3.5" />
                        <span>Reconnect</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : calendarStatus.connected && calendarStatus.google_email ? (
              <GlassCard className="p-4 sm:p-5 mb-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="size-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                      <CalendarCheck className="size-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="size-2 rounded-full bg-emerald-500 inline-block shrink-0" />
                        <h3 className="text-[14px] font-semibold text-slate-900 dark:text-white">
                          Connected as {calendarStatus.google_email}
                        </h3>
                      </div>
                      <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Classes scheduled with Google Calendar sync will automatically reflect in your calendar.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleSyncAllClasses}
                    disabled={syncingCalendar}
                    className="inline-flex items-center justify-center gap-2 h-9 px-4 rounded-xl text-[13px] font-semibold bg-blue-600 hover:bg-blue-700 active:scale-95 text-white shadow-xs transition-all cursor-pointer shrink-0 self-start sm:self-auto"
                  >
                    {syncingCalendar ? (
                      <>
                        <Loader2 className="size-3.5 animate-spin" />
                        <span>Syncing...</span>
                      </>
                    ) : (
                      <>
                        <RefreshCw className="size-3.5" />
                        <span>Sync to Google Calendar</span>
                      </>
                    )}
                  </button>
                </div>
              </GlassCard>
            ) : (
              <GlassCard className="p-4 sm:p-5 mb-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="size-10 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                      <Calendar className="size-5" />
                    </div>
                    <div>
                      <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white">
                        Google Calendar
                      </h3>
                      <p className="text-[13px] text-slate-600 dark:text-slate-400">
                        Connect your calendar to automatically sync lecture times and study slots
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleConnectCalendar}
                    disabled={connectingCalendar}
                    className="inline-flex items-center justify-center gap-2 h-9 px-4 rounded-xl text-[13px] font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/80 shadow-xs transition-all cursor-pointer shrink-0 self-start sm:self-auto"
                  >
                    {connectingCalendar ? (
                      <>
                        <Loader2 className="size-3.5 animate-spin" />
                        <span>Connecting...</span>
                      </>
                    ) : (
                      <>
                        <Calendar className="size-3.5 text-blue-500" />
                        <span>Connect Google Calendar</span>
                      </>
                    )}
                  </button>
                </div>
              </GlassCard>
            )}

            {/* Notices & Alerts */}
            {calendarNotice && (
              <div
                role="status"
                className="rounded-2xl border-[1.2px] border-blue-500/30 border-l-4 border-l-blue-500 bg-blue-50/80 dark:bg-blue-950/20 backdrop-blur-xl p-4 mb-4 flex items-center justify-between gap-3 animate-in fade-in"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Calendar className="size-4 text-blue-600 dark:text-blue-400 shrink-0" />
                  <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                    {calendarNotice}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setCalendarNotice(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                >
                  <X className="size-4" />
                </button>
              </div>
            )}

            {oAuthError && (
              <ErrorMessage
                title="Calendar Access"
                message={oAuthError}
                action="Try clicking 'Connect Google Calendar' again and grant calendar event permissions."
                onDismiss={() => setOAuthError(null)}
                className="mb-4"
              />
            )}
          </div>
        )}

        {/* Venue Fallback Notice */}
        {venueNotice && (
          <div
            role="status"
            className="rounded-2xl border-[1.2px] border-amber-500/30 border-l-4 border-l-amber-500 bg-amber-50/80 dark:bg-amber-950/20 backdrop-blur-xl p-4 mb-4 flex items-center justify-between gap-3 animate-in fade-in"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <AlertTriangle className="size-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                {venueNotice}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setVenueNotice(null)}
              aria-label="Dismiss notice"
              className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
            >
              <X className="size-4" />
            </button>
          </div>
        )}

        {/* Filter Chips */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 mb-[24px] scrollbar-none">
          {['All', ...STATUS_OPTIONS].map((s) => {
            const isSelected = statusFilter === s
            const count =
              s === 'All'
                ? classes.length
                : classes.filter((c) => c.status === s).length

            return (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={`inline-flex items-center gap-2 h-[38px] px-3.5 rounded-xl text-[14px] font-semibold transition-all shadow-xs shrink-0 cursor-pointer ${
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
                <span>{s}</span>
                <span
                  className={`text-[12px] font-semibold px-2 py-0.5 rounded-full tabular-nums ${
                    isSelected
                      ? 'bg-black/20 text-white'
                      : 'bg-black/5 dark:bg-white/10 text-slate-500'
                  }`}
                >
                  {count}
                </span>
              </button>
            )
          })}
        </div>

        {/* Loading Failure */}
        {isError && (
          <ErrorMessage
            title="Couldn't load classes"
            message={translateError(error, 'Classes load').message}
            action={translateError(error, 'Classes load').action}
            onRetry={() => refetch()}
            className="mb-6"
          />
        )}

        {/* Loading */}
        {isLoading && (
          <div className="space-y-3 animate-pulse">
            <GlassCard className="p-6 h-24" />
            <GlassCard className="p-6 h-24" />
          </div>
        )}

        {/* Classes List */}
        {!isLoading && (
          <GlassCard className="p-[24px] sm:p-8">
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-black/5 dark:border-white/10">
              <div className="flex items-center gap-2">
                <GraduationCap
                  className="size-5"
                  style={{ color: currentAccentColor }}
                />
                <h3 className="font-semibold text-[13px] tracking-[0.08em] uppercase text-slate-700 dark:text-slate-300">
                  {statusFilter === 'All'
                    ? 'All Classes'
                    : `${statusFilter} Classes`}
                </h3>
              </div>
              <span className="text-[13px] font-medium text-slate-500 tabular-nums">
                {filteredClasses.length}{' '}
                {filteredClasses.length === 1 ? 'class' : 'classes'}
              </span>
            </div>

            {filteredClasses.length === 0 ? (
              <div id="tour-classes-upcoming" className="py-12 text-center space-y-2">
                <div className="size-12 rounded-2xl bg-black/5 dark:bg-white/5 flex items-center justify-center text-slate-400 mx-auto">
                  <GraduationCap className="size-6" />
                </div>
                <p className="text-[15px] font-semibold text-slate-600 dark:text-slate-400">
                  Nothing here yet
                </p>
                <p className="text-[14px] text-slate-400 max-w-sm mx-auto">
                  Add your coaching or lecture schedule above to keep your daily
                  target dynamically balanced.
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Upcoming Classes */}
                <div id="tour-classes-upcoming">
                  {upcomingClasses.length > 0 ? (
                    <div>
                      <h4 className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500 dark:text-slate-400 mb-3 flex items-center gap-2">
                        <Clock className="size-3.5 text-blue-500" />
                        <span>Upcoming Classes ({upcomingClasses.length})</span>
                      </h4>
                      <ShowAllList
                        items={upcomingClasses}
                        initialLimit={5}
                        listClassName="space-y-[12px]"
                        keyExtractor={(c) => c.id}
                        renderItem={(c, index) => (
                    <GlassCardInner
                      key={c.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="text-[16px] font-semibold text-slate-900 dark:text-white truncate">
                            {c.subject}
                          </h4>
                          <span className="text-[14px] font-medium text-slate-400 tabular-nums">
                            ({c.hours.toFixed(1)} h)
                          </span>

                          {/* 8. Small calendar icon on classes that have a calendar event */}
                          {Boolean(c.calendar_event_id) && (
                            <span
                              className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20"
                              title="Synced to Google Calendar"
                            >
                              <Calendar className="size-3" />
                              <span>Calendar</span>
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-3 text-[14px] text-slate-500 dark:text-slate-400 flex-wrap">
                          <span className="flex items-center gap-1">
                            <Calendar className="size-3.5" />
                            <span className="tabular-nums">{c.class_date}</span>
                          </span>
                          <span className="flex items-center gap-1">
                            <Clock className="size-3.5" />
                            <span className="tabular-nums">
                              {c.start_time} - {c.end_time}
                            </span>
                          </span>
                          {c.teacher && (
                            <span className="flex items-center gap-1">
                              <User className="size-3.5" />
                              <span>{c.teacher}</span>
                            </span>
                          )}
                          {c.venue && (
                            <span className="flex items-center gap-1">
                              <MapPin className="size-3.5" />
                              <span>{c.venue}</span>
                            </span>
                          )}
                        </div>
                      </div>

                      <div id={index === 0 ? "tour-classes-status" : undefined} className="flex items-center gap-2.5 shrink-0 self-end sm:self-auto">
                      <CustomSelect
                        size="sm"
                        align="right"
                        direction="down"
                        className="w-36 min-w-[135px]"
                        triggerClassName={`min-h-[44px] sm:min-h-[36px] px-2.5 sm:px-3 rounded-xl text-xs sm:text-[13px] font-semibold ${getClassStatusTriggerStyle(
                          c.status
                        )}`}
                        value={c.status}
                        onChange={(val) =>
                          handleSetStatus(c, val as ClassStatus)
                        }
                        options={STATUS_SELECT_OPTIONS}
                      />

                      {/* Edit button */}
                      <button
                        type="button"
                        onClick={() => openEditModal(c)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
                        title="Edit class"
                      >
                        <Pencil className="size-4" />
                      </button>

                      {/* Delete button */}
                      <button
                        type="button"
                        onClick={() => handleDeleteClass(c)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer"
                        title="Delete class"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </GlassCardInner>
                )}
              />
            </div>
          ) : (
            <div className="p-6 text-center text-slate-400 text-sm rounded-2xl border border-black/5 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.02]">
              No upcoming classes scheduled. Past classes are listed below.
            </div>
          )}
        </div>

                {/* Past Classes */}
                {pastClasses.length > 0 && (
                  <div className={upcomingClasses.length > 0 ? "pt-4 border-t border-black/5 dark:border-white/10" : ""}>
                    <h4 className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500 dark:text-slate-400 mb-3 flex items-center gap-2">
                      <Calendar className="size-3.5 text-slate-400" />
                      <span>Past Classes ({pastClasses.length})</span>
                    </h4>
                    <ShowAllList
                      items={pastClasses}
                      initialLimit={10}
                      listClassName="space-y-[12px]"
                      keyExtractor={(c) => c.id}
                      renderItem={(c) => (
                  <GlassCardInner
                    key={c.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-[16px] font-semibold text-slate-900 dark:text-white truncate">
                          {c.subject}
                        </h4>
                        <span className="text-[14px] font-medium text-slate-400 tabular-nums">
                          ({c.hours.toFixed(1)} h)
                        </span>

                        {/* 8. Small calendar icon on classes that have a calendar event */}
                        {Boolean(c.calendar_event_id) && (
                          <span
                            className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20"
                            title="Synced to Google Calendar"
                          >
                            <Calendar className="size-3" />
                            <span>Calendar</span>
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3 text-[14px] text-slate-500 dark:text-slate-400 flex-wrap">
                        <span className="flex items-center gap-1">
                          <Calendar className="size-3.5" />
                          <span className="tabular-nums">{c.class_date}</span>
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="size-3.5" />
                          <span className="tabular-nums">
                            {c.start_time} - {c.end_time}
                          </span>
                        </span>
                        {c.teacher && (
                          <span className="flex items-center gap-1">
                            <User className="size-3.5" />
                            <span>{c.teacher}</span>
                          </span>
                        )}
                        {c.venue && (
                          <span className="flex items-center gap-1">
                            <MapPin className="size-3.5" />
                            <span>{c.venue}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0 self-end sm:self-auto">
                      <CustomSelect
                        size="sm"
                        align="right"
                        direction="down"
                        className="w-36 min-w-[135px]"
                        triggerClassName={`min-h-[44px] sm:min-h-[36px] px-2.5 sm:px-3 rounded-xl text-xs sm:text-[13px] font-semibold ${getClassStatusTriggerStyle(
                          c.status
                        )}`}
                        value={c.status}
                        onChange={(val) =>
                          handleSetStatus(c, val as ClassStatus)
                        }
                        options={STATUS_SELECT_OPTIONS}
                      />

                      {/* Edit button */}
                      <button
                        type="button"
                        onClick={() => openEditModal(c)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
                        title="Edit class"
                      >
                        <Pencil className="size-4" />
                      </button>

                      {/* Delete button */}
                      <button
                        type="button"
                        onClick={() => handleDeleteClass(c)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer"
                        title="Delete class"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </GlassCardInner>
)}
                    />
                  </div>
                )}
              </div>
            )}
          </GlassCard>
        )}

        {/* Add Class Modal */}
        {isAddModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in fade-in duration-200">
            <div
              className="absolute inset-0"
              onClick={() => setIsAddModalOpen(false)}
            />
            <div className="relative w-full max-w-lg z-10">
              <GlassCard className="p-6 sm:p-8 shadow-2xl border-white/20 dark:border-white/10">
                <div className="flex items-center justify-between pb-4 mb-5 border-b border-black/5 dark:border-white/10">
                  <h2 className="text-[20px] sm:text-[22px] font-semibold tracking-[-0.01em] text-slate-900 dark:text-white flex items-center gap-2">
                    <span>Add class</span>
                    <Sparkles
                      className="size-4"
                      style={{ color: currentAccentColor }}
                    />
                  </h2>
                  <button
                    type="button"
                    onClick={() => setIsAddModalOpen(false)}
                    className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    <X className="size-5" />
                  </button>
                </div>

                <form onSubmit={handleAddSubmit} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold tracking-[0.08em] uppercase text-slate-600 dark:text-slate-300">
                      Date
                    </label>
                    <DatePicker
                      value={date}
                      onChange={(val) => setDate(val)}
                      disabled={submitting}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold tracking-[0.08em] uppercase text-slate-600 dark:text-slate-300">
                        Start Time
                      </label>
                      <TimePicker
                        value={start}
                        onChange={(val) => setStart(val)}
                        disabled={submitting}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold tracking-[0.08em] uppercase text-slate-600 dark:text-slate-300">
                        End Time
                      </label>
                      <TimePicker
                        value={end}
                        onChange={(val) => setEnd(val)}
                        disabled={submitting}
                        align="right"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold tracking-[0.08em] uppercase text-slate-600 dark:text-slate-300">
                      Subject
                    </label>
                    <Input
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder="e.g. Indian Polity, Geography, Ethics"
                      disabled={submitting}
                      className="h-10 text-sm font-normal"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold tracking-[0.08em] uppercase text-slate-600 dark:text-slate-300">
                      Teacher (optional)
                    </label>
                    <Input
                      value={teacher}
                      onChange={(e) => setTeacher(e.target.value)}
                      placeholder="e.g. Dr. Sharma, Prof. Rao"
                      disabled={submitting}
                      className="h-10 text-sm"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold tracking-[0.08em] uppercase text-slate-600 dark:text-slate-300">
                      Venue (optional)
                    </label>
                    <Input
                      value={venue}
                      onChange={(e) => setVenue(e.target.value.slice(0, 60))}
                      placeholder="e.g. Annex, Nalanda, Room 4"
                      maxLength={60}
                      disabled={submitting}
                      className="h-10 text-sm"
                    />
                  </div>

                  {/* 4. Add to Google Calendar Toggle (hidden for now) */}
                  <div className="hidden items-center justify-between p-3 rounded-xl bg-black/5 dark:bg-white/5 border border-black/5 dark:border-white/10">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <Calendar className="size-4 text-blue-500" />
                        <span className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                          Add to Google Calendar
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Sync lecture event to your primary Google Calendar
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={syncToCalendar}
                      onClick={() => setSyncToCalendar(!syncToCalendar)}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                        syncToCalendar ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block size-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                          syncToCalendar ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  {formError && (
                    <ErrorMessage
                      title={formError.title}
                      message={formError.message}
                      action={formError.action}
                    />
                  )}

                  <div className="pt-3 flex items-center justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => setIsAddModalOpen(false)}
                      disabled={submitting}
                      className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-black/5 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting || !subject.trim()}
                      className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-xs font-bold shadow-md hover:opacity-90 active:scale-95 disabled:opacity-50 cursor-pointer"
                      style={{
                        backgroundColor: currentAccentColor,
                        color: currentAccentForeground,
                      }}
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="size-4 animate-spin" />
                          <span>Adding...</span>
                        </>
                      ) : (
                        <>
                          <Plus className="size-4" />
                          <span>Add Class</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </GlassCard>
            </div>
          </div>
        )}

        {/* Edit Class Modal */}
        {editingClass && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in fade-in duration-200">
            <div
              className="absolute inset-0"
              onClick={() => setEditingClass(null)}
            />
            <div className="relative w-full max-w-lg z-10">
              <GlassCard className="p-6 sm:p-8 shadow-2xl border-white/20 dark:border-white/10">
                <div className="flex items-center justify-between pb-4 mb-5 border-b border-black/5 dark:border-white/10">
                  <h2 className="text-[20px] sm:text-[22px] font-semibold tracking-[-0.01em] text-slate-900 dark:text-white flex items-center gap-2">
                    <span>Edit class</span>
                    <Pencil
                      className="size-4"
                      style={{ color: currentAccentColor }}
                    />
                  </h2>
                  <button
                    type="button"
                    onClick={() => setEditingClass(null)}
                    className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    <X className="size-5" />
                  </button>
                </div>

                <form onSubmit={handleEditSubmit} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold tracking-[0.08em] uppercase text-slate-600 dark:text-slate-300">
                      Date
                    </label>
                    <DatePicker
                      value={editDate}
                      onChange={(val) => setEditDate(val)}
                      disabled={editSubmitting}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold tracking-[0.08em] uppercase text-slate-600 dark:text-slate-300">
                        Start Time
                      </label>
                      <TimePicker
                        value={editStart}
                        onChange={(val) => setEditStart(val)}
                        disabled={editSubmitting}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold tracking-[0.08em] uppercase text-slate-600 dark:text-slate-300">
                        End Time
                      </label>
                      <TimePicker
                        value={editEnd}
                        onChange={(val) => setEditEnd(val)}
                        disabled={editSubmitting}
                        align="right"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold tracking-[0.08em] uppercase text-slate-600 dark:text-slate-300">
                      Subject
                    </label>
                    <Input
                      value={editSubject}
                      onChange={(e) => setEditSubject(e.target.value)}
                      placeholder="e.g. Indian Polity, Geography, Ethics"
                      disabled={editSubmitting}
                      className="h-10 text-sm font-normal"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold tracking-[0.08em] uppercase text-slate-600 dark:text-slate-300">
                      Teacher (optional)
                    </label>
                    <Input
                      value={editTeacher}
                      onChange={(e) => setEditTeacher(e.target.value)}
                      placeholder="e.g. Dr. Sharma, Prof. Rao"
                      disabled={editSubmitting}
                      className="h-10 text-sm"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold tracking-[0.08em] uppercase text-slate-600 dark:text-slate-300">
                      Venue (optional)
                    </label>
                    <Input
                      value={editVenue}
                      onChange={(e) => setEditVenue(e.target.value.slice(0, 60))}
                      placeholder="e.g. Annex, Nalanda, Room 4"
                      maxLength={60}
                      disabled={editSubmitting}
                      className="h-10 text-sm"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold tracking-[0.08em] uppercase text-slate-600 dark:text-slate-300">
                      Status
                    </label>
                    <CustomSelect
                      value={editStatus}
                      onChange={(val) => setEditStatus(val as ClassStatus)}
                      disabled={editSubmitting}
                      options={STATUS_SELECT_OPTIONS}
                      placeholder="Select status"
                      triggerClassName={`h-10 px-3.5 rounded-xl text-sm font-semibold ${getClassStatusTriggerStyle(
                        editStatus
                      )}`}
                    />
                  </div>

                  {/* Sync to Calendar Toggle (hidden for now) */}
                  <div className="hidden items-center justify-between p-3 rounded-xl bg-black/5 dark:bg-white/5 border border-black/5 dark:border-white/10">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <Calendar className="size-4 text-blue-500" />
                        <span className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                          Add to Google Calendar
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Keep updated in your Google Calendar
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={editSyncToCalendar}
                      onClick={() => setEditSyncToCalendar(!editSyncToCalendar)}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                        editSyncToCalendar ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block size-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                          editSyncToCalendar ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  {editFormError && (
                    <ErrorMessage
                      title={editFormError.title}
                      message={editFormError.message}
                      action={editFormError.action}
                    />
                  )}

                  <div className="pt-3 flex items-center justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => setEditingClass(null)}
                      disabled={editSubmitting}
                      className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-black/5 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={editSubmitting || !editSubject.trim()}
                      className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-xs font-bold shadow-md hover:opacity-90 active:scale-95 disabled:opacity-50 cursor-pointer"
                      style={{
                        backgroundColor: currentAccentColor,
                        color: currentAccentForeground,
                      }}
                    >
                      {editSubmitting ? (
                        <>
                          <Loader2 className="size-4 animate-spin" />
                          <span>Saving...</span>
                        </>
                      ) : (
                        <span>Save Changes</span>
                      )}
                    </button>
                  </div>
                </form>
              </GlassCard>
            </div>
          </div>
        )}

        {/* Upload Timetable Modal */}
        <UploadTimetableModal
          isOpen={isUploadModalOpen}
          onClose={() => setIsUploadModalOpen(false)}
          onImport={async (items) => {
            const res = await importTimetableSchedule(items, supabase)
            refetch()
            if (res.venueDropped) {
              setVenueNotice('Venue could not be saved yet. The class was added without it.')
            }
            return res
          }}
          onSuccess={() => {
            refetch()
          }}
        />
      </div>
    </AppLayout>
  )
}
