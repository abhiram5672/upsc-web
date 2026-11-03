'use client'

import React from 'react'
import Image from 'next/image'

interface MemberAvatarProps {
  avatarId?: number | null
  name: string
  size?: number
  ring?: 'gold' | 'silver' | 'bronze' | 'none'
  className?: string
}

const BG_COLORS = [
  'bg-blue-600',
  'bg-emerald-600',
  'bg-violet-600',
  'bg-amber-600',
  'bg-rose-600',
  'bg-indigo-600',
  'bg-teal-600',
  'bg-cyan-600',
]

function getInitialColor(name: string): string {
  let hash = 0
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash)
  }
  const index = Math.abs(hash) % BG_COLORS.length
  return BG_COLORS[index]
}

export function MemberAvatar({
  avatarId,
  name,
  size = 48,
  ring = 'none',
  className = '',
}: MemberAvatarProps) {
  const hasValidAvatar = avatarId != null && avatarId >= 1 && avatarId <= 6
  const initial = name.trim().charAt(0).toUpperCase() || 'A'
  const bgColor = getInitialColor(name)

  const ringClass =
    ring === 'gold'
      ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-white dark:ring-offset-slate-900'
      : ring === 'silver'
      ? 'ring-2 ring-slate-300 dark:ring-slate-400 ring-offset-2 ring-offset-white dark:ring-offset-slate-900'
      : ring === 'bronze'
      ? 'ring-2 ring-amber-700 dark:ring-amber-600 ring-offset-2 ring-offset-white dark:ring-offset-slate-900'
      : ''

  const style = { width: size, height: size }

  if (hasValidAvatar) {
    return (
      <Image
        src={`/avatars/avatar-${avatarId}.png`}
        alt={name}
        width={size}
        height={size}
        className={`rounded-full object-cover shrink-0 select-none ${ringClass} ${className}`}
      />
    )
  }

  return (
    <div
      style={style}
      className={`rounded-full flex items-center justify-center font-bold text-white shrink-0 select-none ${bgColor} ${ringClass} ${className}`}
    >
      <span style={{ fontSize: Math.max(12, Math.floor(size * 0.42)) }}>
        {initial}
      </span>
    </div>
  )
}
