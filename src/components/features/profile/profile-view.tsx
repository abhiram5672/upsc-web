'use client'

import React, { useState, useEffect } from 'react'
import {
  User,
  Save,
  CheckCircle2,
  Loader2,
  Sparkles,
  Lock,
  Eye,
  EyeOff,
} from 'lucide-react'
import { z } from 'zod'
import { AppLayout } from '@/components/layout/app-layout'
import { GlassCard } from '@/components/ui/glass-card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { useAppTheme } from '@/context/theme-context'
import { createClient } from '@/lib/supabase/client'
import { fetchUserProfile, updateUserProfile } from '@/lib/rpc/profile'
import { useUserProfile } from '@/hooks/use-user-profile'
import { translateError, type TranslatedError } from '@/lib/errors/translate-error'
import { ErrorMessage } from '@/components/shared/error-message'

const AVATAR_OPTIONS = [1, 2, 3, 4, 5, 6]

const changePasswordSchema = z
  .object({
    password: z
      .string()
      .min(6, 'Password must be at least 6 characters.'),
    confirmPassword: z
      .string()
      .min(1, 'Please confirm your password.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  })

export function ProfileView() {
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const { profile, updateProfile, isUpdating } = useUserProfile()
  const isSaving = isUpdating

  const [displayName, setDisplayName] = useState(profile.displayName || '')
  const [selectedAvatar, setSelectedAvatar] = useState(profile.avatarId || 1)
  const [userEmail, setUserEmail] = useState<string | null>(profile.email || null)
  const [isDirty, setIsDirty] = useState(false)
  const [error, setError] = useState<TranslatedError | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  // Fetch authenticated user email immediately on mount
  useEffect(() => {
    const supabase = createClient()

    // 1. Check getSession immediately (fast local cache)
    supabase.auth.getSession().then(({ data: { session } }) => {
      const email = session?.user?.email || (session?.user?.user_metadata?.email as string)
      if (email) {
        setUserEmail(email)
      }
    })

    // 2. Also check getUser (server verified)
    supabase.auth.getUser().then(({ data: { user } }) => {
      const email = user?.email || (user?.user_metadata?.email as string)
      if (email) {
        setUserEmail(email)
      }
    })

    // 3. Listen to auth state changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const email = session?.user?.email || (session?.user?.user_metadata?.email as string)
      if (email) {
        setUserEmail(email)
      }
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [])

  // Keep state synced when profile is refreshed from cache/network
  useEffect(() => {
    if (!isDirty) {
      if (profile.displayName) {
        setDisplayName(profile.displayName)
      }
      if (profile.avatarId) {
        setSelectedAvatar(profile.avatarId)
      }
    }
    if (profile.email) {
      setUserEmail(profile.email)
    }
  }, [profile.displayName, profile.avatarId, profile.email, isDirty])

  // Change password states
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [obscureNewPassword, setObscureNewPassword] = useState(true)
  const [obscureConfirmPassword, setObscureConfirmPassword] = useState(true)
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false)
  const [passwordError, setPasswordError] = useState<TranslatedError | null>(null)
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null)

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()

    const trimmed = displayName.trim()
    if (!trimmed) {
      setError({
        title: 'Missing information',
        message: 'Display name cannot be empty.',
        action: 'Enter a valid name and try again.',
      })
      return
    }

    setError(null)
    setSuccess(null)

    try {
      await updateProfile({
        displayName: trimmed,
        avatarId: selectedAvatar,
      })

      setIsDirty(false)
      setSuccess('Profile updated successfully.')
      setTimeout(() => setSuccess(null), 3000)
    } catch (err) {
      setError(translateError(err, 'Profile update'))
    }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()

    const parsed = changePasswordSchema.safeParse({
      password: newPassword,
      confirmPassword,
    })

    if (!parsed.success) {
      setPasswordError(translateError(parsed.error, 'Change Password'))
      return
    }

    setIsUpdatingPassword(true)
    setPasswordError(null)
    setPasswordSuccess(null)

    try {
      const supabase = createClient()
      const { error: updateErr } = await supabase.auth.updateUser({
        password: parsed.data.password,
      })

      if (updateErr) {
        setPasswordError(translateError(updateErr, 'Change Password'))
        return
      }

      setPasswordSuccess('Password changed successfully.')
      setNewPassword('')
      setConfirmPassword('')
      setTimeout(() => setPasswordSuccess(null), 4000)
    } catch (err) {
      setPasswordError(translateError(err, 'Change Password'))
    } finally {
      setIsUpdatingPassword(false)
    }
  }

  return (
    <AppLayout>
      <div className="space-y-[24px] animate-in fade-in duration-300 pb-16 max-w-4xl">
        {/* Header */}
        <div>
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <span className="text-[13px] font-semibold tracking-[0.08em] uppercase text-slate-500 dark:text-slate-400">
              Account &amp; Identity
            </span>
            <span className="size-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
            <span
              className="text-[13px] font-medium px-2.5 py-0.5 rounded-full tabular-nums"
              style={{
                backgroundColor: `${currentAccentColor}1F`,
                color: currentAccentColor,
              }}
            >
              Profile
            </span>
          </div>
          <h1 className="text-[28px] sm:text-[32px] font-bold tracking-[-0.02em] text-slate-900 dark:text-white leading-tight">
            User Profile
          </h1>
          <p className="text-[16px] font-normal leading-relaxed text-slate-600 dark:text-slate-400 mt-1">
            Customize your display name and choose your study avatar
          </p>
        </div>

        {/* Profile Card */}
        <GlassCard className="p-[24px] sm:p-8">
          <form onSubmit={handleSave} className="space-y-8">
              {/* Current Avatar Display (96px) */}
              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 pb-6 border-b border-black/5 dark:border-white/10">
                <div
                  className="rounded-full p-1 transition-all"
                  style={{
                    outline: `3px solid ${currentAccentColor}`,
                    outlineOffset: '2px',
                  }}
                >
                  <img
                    src={`/avatars/avatar-${selectedAvatar}.webp`}
                    alt={`Selected avatar ${selectedAvatar}`}
                    width={96}
                    height={96}
                    loading="lazy"
                    className="size-[96px] rounded-full object-cover shadow-md"
                  />
                </div>

                <div className="text-center sm:text-left space-y-1">
                  <div className="flex items-center justify-center sm:justify-start gap-2">
                    <User className="size-4 text-slate-400" />
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                      {displayName || 'Aspirant'}
                    </h3>
                  </div>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    {userEmail || profile.email || profile.phone || 'Civil Services Aspirant'}
                  </p>
                  <p className="text-xs text-slate-400 pt-1">
                    Avatar #{selectedAvatar} selected
                  </p>
                </div>
              </div>

              {/* Avatar Selector Grid: 3 cols on phones, 6 cols on desktop */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Sparkles
                    className="size-4"
                    style={{ color: currentAccentColor }}
                  />
                  <label className="text-xs font-semibold tracking-[0.08em] uppercase text-slate-700 dark:text-slate-300">
                    Choose avatar
                  </label>
                </div>

                <div className="grid grid-cols-3 md:grid-cols-6 gap-4 sm:gap-6 pt-1">
                  {AVATAR_OPTIONS.map((id) => {
                    const isSelected = selectedAvatar === id
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          setSelectedAvatar(id)
                          setIsDirty(true)
                        }}
                        className="group flex flex-col items-center justify-center p-2 rounded-2xl transition-all cursor-pointer hover:bg-black/5 dark:hover:bg-white/5"
                        style={
                          isSelected
                            ? {
                                outline: `3px solid ${currentAccentColor}`,
                                outlineOffset: '3px',
                                borderRadius: '9999px',
                              }
                            : undefined
                        }
                        aria-label={`Select avatar ${id}`}
                      >
                        <img
                          src={`/avatars/avatar-${id}.webp`}
                          alt={`Avatar ${id}`}
                          width={64}
                          height={64}
                          loading="lazy"
                          className="size-16 rounded-full object-cover transition-transform group-hover:scale-105"
                        />
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-2">
                          Avatar {id}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Display Name Field */}
              <div className="space-y-1.5 max-w-md pt-2">
                <label
                  htmlFor="displayName"
                  className="text-xs font-semibold tracking-[0.08em] uppercase text-slate-700 dark:text-slate-300"
                >
                  Display name
                </label>
                <Input
                  id="displayName"
                  name="displayName"
                  type="text"
                  value={displayName}
                  onChange={(e) => {
                    setDisplayName(e.target.value)
                    setIsDirty(true)
                    if (error) setError(null)
                  }}
                  placeholder="Your display name"
                  disabled={isSaving}
                  className="h-10 text-sm font-normal"
                />
              </div>

              {/* Error Message */}
              {error && (
                <ErrorMessage
                  title={error.title}
                  message={error.message}
                  action={error.action}
                />
              )}

              {/* Success Message */}
              {success && (
                <div className="flex items-center gap-2 p-3.5 rounded-xl bg-green-500/10 border border-green-500/20 text-sm text-green-700 dark:text-green-400 font-medium leading-relaxed">
                  <CheckCircle2 className="size-4 shrink-0" />
                  <span>{success}</span>
                </div>
              )}

              {/* Save Button */}
              <div className="pt-2">
                <Button
                  type="submit"
                  disabled={isSaving}
                  className="h-10 px-6 font-semibold inline-flex items-center gap-2 cursor-pointer shadow-sm"
                  style={{
                    backgroundColor: currentAccentColor,
                    color: currentAccentForeground,
                  }}
                >
                  {isSaving ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Save className="size-4" />
                  )}
                  <span>{isSaving ? 'Saving…' : 'Save Profile'}</span>
                </Button>
              </div>
            </form>
        </GlassCard>

        {/* Change Password Card */}
        <GlassCard className="p-[24px] sm:p-8">
          <div className="mb-6 pb-4 border-b border-black/5 dark:border-white/10">
            <div className="flex items-center gap-2">
              <Lock className="size-4" style={{ color: currentAccentColor }} />
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Change password
              </h2>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Ensure your account is using a secure password of at least 6 characters.
            </p>
          </div>

          <form onSubmit={handleChangePassword} className="space-y-4 max-w-md">
            {/* New Password */}
            <div className="space-y-1.5">
              <label
                htmlFor="newPassword"
                className="text-xs font-semibold tracking-[0.08em] uppercase text-slate-700 dark:text-slate-300"
              >
                New password
              </label>
              <div className="relative">
                <Input
                  id="newPassword"
                  name="newPassword"
                  type={obscureNewPassword ? 'password' : 'text'}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value)
                    if (passwordError) setPasswordError(null)
                  }}
                  placeholder="At least 6 characters"
                  disabled={isUpdatingPassword}
                  className="pr-10 text-sm font-normal"
                />
                <button
                  type="button"
                  onClick={() => setObscureNewPassword(!obscureNewPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 focus:outline-none cursor-pointer"
                  tabIndex={-1}
                  aria-label="Toggle new password visibility"
                >
                  {obscureNewPassword ? (
                    <Eye className="size-4" />
                  ) : (
                    <EyeOff className="size-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Confirm Password */}
            <div className="space-y-1.5">
              <label
                htmlFor="confirmPassword"
                className="text-xs font-semibold tracking-[0.08em] uppercase text-slate-700 dark:text-slate-300"
              >
                Confirm new password
              </label>
              <div className="relative">
                <Input
                  id="confirmPassword"
                  name="confirmPassword"
                  type={obscureConfirmPassword ? 'password' : 'text'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value)
                    if (passwordError) setPasswordError(null)
                  }}
                  placeholder="Repeat your new password"
                  disabled={isUpdatingPassword}
                  className="pr-10 text-sm font-normal"
                />
                <button
                  type="button"
                  onClick={() =>
                    setObscureConfirmPassword(!obscureConfirmPassword)
                  }
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 focus:outline-none cursor-pointer"
                  tabIndex={-1}
                  aria-label="Toggle confirm password visibility"
                >
                  {obscureConfirmPassword ? (
                    <Eye className="size-4" />
                  ) : (
                    <EyeOff className="size-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Password Error Message */}
            {passwordError && (
              <ErrorMessage
                title={passwordError.title}
                message={passwordError.message}
                action={passwordError.action}
              />
            )}

            {/* Password Success Message */}
            {passwordSuccess && (
              <div className="flex items-center gap-2 p-3.5 rounded-xl bg-green-500/10 border border-green-500/20 text-sm text-green-700 dark:text-green-400 font-medium leading-relaxed">
                <CheckCircle2 className="size-4 shrink-0" />
                <span>{passwordSuccess}</span>
              </div>
            )}

            {/* Submit Button */}
            <div className="pt-2">
              <Button
                type="submit"
                disabled={isUpdatingPassword}
                className="h-10 px-6 font-semibold inline-flex items-center gap-2 cursor-pointer shadow-sm"
                style={{
                  backgroundColor: currentAccentColor,
                  color: currentAccentForeground,
                }}
              >
                {isUpdatingPassword ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Lock className="size-4" />
                )}
                <span>
                  {isUpdatingPassword ? 'Updating…' : 'Update password'}
                </span>
              </Button>
            </div>
          </form>
        </GlassCard>
      </div>
    </AppLayout>
  )
}
