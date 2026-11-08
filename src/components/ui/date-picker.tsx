'use client'

import React, { useState, useRef, useEffect, useMemo } from 'react'
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAppTheme } from '@/context/theme-context'

export interface DatePickerProps {
  id?: string
  value: string // 'YYYY-MM-DD'
  onChange: (value: string) => void
  placeholder?: string
  disabled?: boolean
  className?: string
  min?: string
  max?: string
  required?: boolean
  label?: string
  align?: 'left' | 'right' | 'auto'
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

const DAYS_OF_WEEK = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']

function parseDateString(dateStr: string): Date | null {
  if (!dateStr) return null
  const [y, m, d] = dateStr.split('-').map(Number)
  if (!y || !m || !d) return null
  return new Date(y, m - 1, d)
}

function formatDateString(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function formatDisplayDate(dateStr: string): string {
  if (!dateStr) return ''
  const parsed = parseDateString(dateStr)
  if (!parsed) return dateStr

  const todayStr = formatDateString(new Date())
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  const tomorrowStr = formatDateString(tomorrow)

  const formatted = parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })

  if (dateStr === todayStr) {
    return `Today (${formatted})`
  }
  if (dateStr === tomorrowStr) {
    return `Tomorrow (${formatted})`
  }
  return formatted
}

export function DatePicker({
  id,
  value,
  onChange,
  placeholder = 'Select date',
  disabled = false,
  className,
  min,
  max,
  required,
  align = 'auto',
}: DatePickerProps) {
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const [isOpen, setIsOpen] = useState(false)
  const [openUpwards, setOpenUpwards] = useState(false)
  const [openLeftwards, setOpenLeftwards] = useState(false)

  // Current view month and year
  const initialDate = useMemo(() => parseDateString(value) || new Date(), [value])
  const [viewYear, setViewYear] = useState(initialDate.getFullYear())
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth())

  const containerRef = useRef<HTMLDivElement>(null)

  // Sync view when value changes from outside
  useEffect(() => {
    if (value) {
      const parsed = parseDateString(value)
      if (parsed) {
        setViewYear(parsed.getFullYear())
        setViewMonth(parsed.getMonth())
      }
    }
  }, [value])

  // Handle outside click, auto-flip vertical & collision-aware horizontal position
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }

    function updatePosition() {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect()
        const spaceBelow = window.innerHeight - rect.bottom
        setOpenUpwards(spaceBelow < 340 && rect.top > 340)

        if (align === 'auto') {
          const spaceRight = window.innerWidth - rect.left
          const spaceLeft = rect.right
          const popoverWidth = 300
          setOpenLeftwards(spaceRight < popoverWidth && spaceLeft >= popoverWidth)
        }
      }
    }

    if (isOpen) {
      updatePosition()
      document.addEventListener('mousedown', handleClickOutside)
      window.addEventListener('resize', updatePosition)
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      window.removeEventListener('resize', updatePosition)
    }
  }, [isOpen, align])

  // Calendar calculations
  const calendarDays = useMemo(() => {
    const firstDayIndex = new Date(viewYear, viewMonth, 1).getDay()
    const daysInCurrentMonth = new Date(viewYear, viewMonth + 1, 0).getDate()
    const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate()

    const days: Array<{
      day: number
      isCurrentMonth: boolean
      dateStr: string
      isDisabled: boolean
      isToday: boolean
      isSelected: boolean
    }> = []

    const todayStr = formatDateString(new Date())

    // Prev month days
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const day = daysInPrevMonth - i
      const prevDate = new Date(viewYear, viewMonth - 1, day)
      const dateStr = formatDateString(prevDate)
      days.push({
        day,
        isCurrentMonth: false,
        dateStr,
        isDisabled: (min && dateStr < min) || (max && dateStr > max) || false,
        isToday: dateStr === todayStr,
        isSelected: dateStr === value,
      })
    }

    // Current month days
    for (let day = 1; day <= daysInCurrentMonth; day++) {
      const currDate = new Date(viewYear, viewMonth, day)
      const dateStr = formatDateString(currDate)
      days.push({
        day,
        isCurrentMonth: true,
        dateStr,
        isDisabled: (min && dateStr < min) || (max && dateStr > max) || false,
        isToday: dateStr === todayStr,
        isSelected: dateStr === value,
      })
    }

    // Next month days to fill 42 cells grid
    const remaining = 42 - days.length
    for (let day = 1; day <= remaining; day++) {
      const nextDate = new Date(viewYear, viewMonth + 1, day)
      const dateStr = formatDateString(nextDate)
      days.push({
        day,
        isCurrentMonth: false,
        dateStr,
        isDisabled: (min && dateStr < min) || (max && dateStr > max) || false,
        isToday: dateStr === todayStr,
        isSelected: dateStr === value,
      })
    }

    return days
  }, [viewYear, viewMonth, value, min, max])

  const handlePrevMonth = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (viewMonth === 0) {
      setViewMonth(11)
      setViewYear((y) => y - 1)
    } else {
      setViewMonth((m) => m - 1)
    }
  }

  const handleNextMonth = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (viewMonth === 11) {
      setViewMonth(0)
      setViewYear((y) => y + 1)
    } else {
      setViewMonth((m) => m + 1)
    }
  }

  const handleSelectDate = (dateStr: string) => {
    onChange(dateStr)
    setIsOpen(false)
  }

  const handleQuickSelect = (type: 'today' | 'tomorrow' | 'clear') => {
    if (type === 'today') {
      const d = formatDateString(new Date())
      onChange(d)
      setIsOpen(false)
    } else if (type === 'tomorrow') {
      const t = new Date()
      t.setDate(t.getDate() + 1)
      const d = formatDateString(t)
      onChange(d)
      setIsOpen(false)
    } else {
      onChange('')
      setIsOpen(false)
    }
  }

  return (
    <div ref={containerRef} className={cn('relative w-full', className)}>
      {/* Trigger Button */}
      <button
        id={id}
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen((prev) => !prev)}
        className={cn(
          'w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-normal text-left transition-all duration-150',
          'border border-slate-200 dark:border-slate-800',
          'bg-white/80 dark:bg-slate-900/80 backdrop-blur-md',
          'hover:border-slate-300 dark:hover:border-slate-700',
          'focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-slate-400 dark:focus:ring-slate-600',
          disabled && 'opacity-50 cursor-not-allowed pointer-events-none'
        )}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <CalendarIcon
            className="size-4 shrink-0 transition-colors"
            style={{ color: value ? currentAccentColor : 'currentColor' }}
          />
          <span
            className={cn(
              'truncate text-sm',
              value
                ? 'font-medium text-slate-900 dark:text-white'
                : 'text-slate-400 dark:text-slate-500'
            )}
          >
            {value ? formatDisplayDate(value) : placeholder}
          </span>
        </div>

        {value && !disabled && (
          <span
            onClick={(e) => {
              e.stopPropagation()
              onChange('')
            }}
            className="p-0.5 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="Clear date"
          >
            <X className="size-3.5" />
          </span>
        )}
      </button>

      {/* Popover Calendar */}
      {isOpen && (
        <div
          className={cn(
            'absolute z-50 p-3 rounded-2xl shadow-xl border border-slate-200/80 dark:border-slate-800/80',
            'w-[300px] max-w-[min(300px,calc(100vw-32px))]',
            'bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl',
            'animate-in fade-in-0 zoom-in-95 duration-150',
            openUpwards ? 'bottom-full mb-2' : 'top-full mt-2',
            (align === 'right' || (align === 'auto' && openLeftwards))
              ? 'right-0 left-auto'
              : 'left-0 sm:left-auto sm:right-0 md:left-0'
          )}
        >
          {/* Header Month / Year & Nav */}
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100 dark:border-slate-800">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
              {MONTH_NAMES[viewMonth]} {viewYear}
            </span>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handlePrevMonth}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                aria-label="Previous month"
              >
                <ChevronLeft className="size-4" />
              </button>
              <button
                type="button"
                onClick={handleNextMonth}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                aria-label="Next month"
              >
                <ChevronRight className="size-4" />
              </button>
            </div>
          </div>

          {/* Quick Shortcuts */}
          <div className="flex items-center gap-1.5 mb-2.5">
            <button
              type="button"
              onClick={() => handleQuickSelect('today')}
              className="flex-1 py-1 px-2 text-[11px] font-semibold rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => handleQuickSelect('tomorrow')}
              className="flex-1 py-1 px-2 text-[11px] font-semibold rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              Tomorrow
            </button>
          </div>

          {/* Day Names Grid */}
          <div className="grid grid-cols-7 gap-1 text-center mb-1">
            {DAYS_OF_WEEK.map((d) => (
              <span
                key={d}
                className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider py-1"
              >
                {d}
              </span>
            ))}
          </div>

          {/* Days Grid */}
          <div className="grid grid-cols-7 gap-1 text-center">
            {calendarDays.map((c, i) => {
              const isSelected = c.isSelected
              return (
                <button
                  key={`${c.dateStr}-${i}`}
                  type="button"
                  disabled={c.isDisabled}
                  onClick={() => handleSelectDate(c.dateStr)}
                  className={cn(
                    'size-8 rounded-xl text-xs font-medium flex items-center justify-center transition-all cursor-pointer',
                    !c.isCurrentMonth && 'text-slate-300 dark:text-slate-600',
                    c.isCurrentMonth && !isSelected && 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800',
                    c.isToday && !isSelected && 'font-bold underline decoration-2 underline-offset-2',
                    c.isDisabled && 'opacity-25 cursor-not-allowed hover:bg-transparent'
                  )}
                  style={
                    isSelected
                      ? {
                          backgroundColor: currentAccentColor,
                          color: currentAccentForeground,
                          fontWeight: 700,
                        }
                      : undefined
                  }
                >
                  {c.day}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
