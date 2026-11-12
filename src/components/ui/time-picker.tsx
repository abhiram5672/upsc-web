'use client'

import React, { useState, useRef, useEffect, useMemo, useCallback, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { Clock, ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAppTheme } from '@/context/theme-context'

export interface TimePickerProps {
  id?: string
  value: string // 'HH:mm' 24-hour format
  onChange: (value: string) => void
  placeholder?: string
  disabled?: boolean
  className?: string
  required?: boolean
  align?: 'left' | 'right' | 'auto'
  'data-testid'?: string
}

// Convert 24-hour "HH:mm" to 12-hour display "hh:mm AM/PM"
function formatTo12Hour(time24: string): string {
  if (!time24) return ''
  const [hStr, mStr] = time24.split(':')
  let hours = parseInt(hStr, 10)
  const minutes = mStr || '00'
  if (isNaN(hours)) return time24

  const period = hours >= 12 ? 'PM' : 'AM'
  hours = hours % 12 || 12
  const formattedHours = String(hours).padStart(2, '0')
  return `${formattedHours}:${minutes} ${period}`
}

// Convert 12-hour parts (1-12, 0-59, AM/PM) to 24-hour "HH:mm"
function convertTo24Hour(hour12: number, minute: number, period: 'AM' | 'PM'): string {
  let h = hour12 % 12
  if (period === 'PM') h += 12
  return `${String(h).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}

const PRESET_TIMES = [
  { label: '9:00 AM', value: '09:00' },
  { label: '11:30 AM', value: '11:30' },
  { label: '2:00 PM', value: '14:00' },
  { label: '5:00 PM', value: '17:00' },
  { label: '8:00 PM', value: '20:00' },
]

const HOURS_LIST = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
const MINUTES_LIST = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]

interface TimePickerCoords {
  top: number
  left: number
  width: number
  openUpwards: boolean
  openLeftwards: boolean
}

export function TimePicker({
  id,
  value,
  onChange,
  placeholder = 'Select time',
  disabled = false,
  className,
  align = 'auto',
  'data-testid': dataTestId,
}: TimePickerProps) {
  const { currentAccentColor, currentAccentForeground } = useAppTheme()
  const isMounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  )
  const [isOpen, setIsOpen] = useState(false)
  const [coords, setCoords] = useState<TimePickerCoords | null>(null)

  const containerRef = useRef<HTMLDivElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)

  // Current selected 12h pieces
  const { selectedHour, selectedMinute, selectedPeriod } = useMemo(() => {
    if (!value) {
      return { selectedHour: 9, selectedMinute: 0, selectedPeriod: 'AM' as const }
    }
    const [hStr, mStr] = value.split(':')
    const h = parseInt(hStr, 10) || 0
    const m = parseInt(mStr, 10) || 0
    const period: 'AM' | 'PM' = h >= 12 ? 'PM' : 'AM'
    const h12 = h % 12 || 12
    return { selectedHour: h12, selectedMinute: m, selectedPeriod: period }
  }, [value])

  const calculateCoords = useCallback((): TimePickerCoords | null => {
    if (!containerRef.current || typeof window === 'undefined') return null
    const rect = containerRef.current.getBoundingClientRect()
    const popoverWidth = 290
    const approxHeight = 320

    let boundaryBottom = window.innerHeight
    let boundaryTop = 0

    let el = containerRef.current.parentElement
    while (el && el !== document.body) {
      const style = window.getComputedStyle(el)
      const overflowY = style.overflowY
      if (overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'hidden') {
        const bRect = el.getBoundingClientRect()
        if (bRect.bottom < boundaryBottom && bRect.bottom > rect.bottom + 120) {
          boundaryBottom = bRect.bottom
        }
        if (bRect.top > boundaryTop && bRect.top < rect.top - 120) {
          boundaryTop = bRect.top
        }
      }
      el = el.parentElement
    }

    const spaceBelow = boundaryBottom - rect.bottom
    const spaceAbove = rect.top - boundaryTop

    // Only open upwards if bottom space is restricted AND top space is genuinely sufficient
    const openUp = spaceBelow < approxHeight && spaceAbove > spaceBelow

    let openLeft = false
    if (align === 'right') {
      openLeft = true
    } else if (align === 'auto') {
      const spaceRight = window.innerWidth - rect.left
      const spaceLeft = rect.right
      openLeft = spaceRight < popoverWidth && spaceLeft >= popoverWidth
    }

    const width = Math.min(290, window.innerWidth - 32)
    let left = openLeft ? rect.right - width : rect.left
    if (left + width > window.innerWidth - 16) {
      left = window.innerWidth - width - 16
    }
    if (left < 16) {
      left = 16
    }

    let top = 0
    if (openUp) {
      top = Math.max(16, rect.top - approxHeight - 6)
    } else {
      top = Math.min(rect.bottom + 6, window.innerHeight - approxHeight - 16)
    }

    return { top, left, width, openUpwards: openUp, openLeftwards: openLeft }
  }, [align])

  // Handle outside click, escape, and reposition on scroll/resize
  useEffect(() => {
    if (!isOpen) return

    function handleClickOutside(event: MouseEvent | TouchEvent) {
      const target = event.target as Node
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        popoverRef.current &&
        !popoverRef.current.contains(target)
      ) {
        setIsOpen(false)
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsOpen(false)
      }
    }

    function updatePosition() {
      const nextCoords = calculateCoords()
      if (nextCoords) {
        setCoords(nextCoords)
      }
    }

    updatePosition()
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('touchstart', handleClickOutside, { passive: true })
    document.addEventListener('keydown', handleKeyDown)
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('touchstart', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
    }
  }, [isOpen, calculateCoords])

  const handleToggle = () => {
    if (disabled) return
    if (!isOpen) {
      const nextCoords = calculateCoords()
      if (nextCoords) setCoords(nextCoords)
    }
    setIsOpen((prev) => !prev)
  }

  const handleHourSelect = (h: number) => {
    const time24 = convertTo24Hour(h, selectedMinute, selectedPeriod)
    onChange(time24)
  }

  const handleMinuteSelect = (m: number) => {
    const time24 = convertTo24Hour(selectedHour, m, selectedPeriod)
    onChange(time24)
  }

  const handlePeriodToggle = (period: 'AM' | 'PM') => {
    const time24 = convertTo24Hour(selectedHour, selectedMinute, period)
    onChange(time24)
  }

  const handleSetNow = () => {
    const now = new Date()
    const hh = String(now.getHours()).padStart(2, '0')
    const mm = String(now.getMinutes()).padStart(2, '0')
    onChange(`${hh}:${mm}`)
    setIsOpen(false)
  }

  return (
    <div ref={containerRef} className={cn('relative w-full', className)}>
      {/* Trigger Button */}
      <button
        id={id}
        data-testid={dataTestId}
        type="button"
        disabled={disabled}
        onClick={handleToggle}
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
          <Clock
            className="size-4 shrink-0 transition-colors"
            style={{ color: value ? currentAccentColor : 'currentColor' }}
          />
          <span
            className={cn(
              'truncate text-sm',
              value
                ? 'font-medium text-slate-900 dark:text-white tabular-nums'
                : 'text-slate-400 dark:text-slate-500'
            )}
          >
            {value ? formatTo12Hour(value) : placeholder}
          </span>
        </div>

        <ChevronDown className="size-4 text-slate-400 shrink-0" />
      </button>

      {/* Popover Panel Portalled to document.body */}
      {isMounted && isOpen && coords && createPortal(
        <div
          ref={popoverRef}
          style={{
            position: 'fixed',
            top: `${coords.top}px`,
            left: `${coords.left}px`,
            width: `${coords.width}px`,
            zIndex: 9999,
          }}
          className={cn(
            'p-3 rounded-2xl shadow-xl border border-slate-200/80 dark:border-slate-800/80',
            'w-[290px] max-w-[min(290px,calc(100vw-32px))]',
            'bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl',
            'animate-in fade-in-0 zoom-in-95 duration-150',
            align === 'right' || (align === 'auto' && coords?.openLeftwards)
              ? 'right-0 left-auto'
              : 'left-0 right-auto'
          )}
        >
          {/* Header & Now Button */}
          <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-slate-100 dark:border-slate-800">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
              Select Time
            </span>
            <button
              type="button"
              onClick={handleSetNow}
              className="px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              Current Time
            </button>
          </div>

          {/* Quick Preset Chips */}
          <div className="flex flex-wrap gap-1 mb-3">
            {PRESET_TIMES.map((preset) => (
              <button
                key={preset.value}
                type="button"
                onClick={() => {
                  onChange(preset.value)
                  setIsOpen(false)
                }}
                className={cn(
                  'text-[10px] font-semibold px-2 py-1 rounded-lg border transition-colors cursor-pointer',
                  value === preset.value
                    ? 'border-transparent'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                )}
                style={
                  value === preset.value
                    ? {
                        backgroundColor: currentAccentColor,
                        color: currentAccentForeground,
                      }
                    : undefined
                }
              >
                {preset.label}
              </button>
            ))}
          </div>

          {/* AM / PM Segmented Control */}
          <div className="flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 mb-3">
            {(['AM', 'PM'] as const).map((period) => (
              <button
                key={period}
                type="button"
                onClick={() => handlePeriodToggle(period)}
                className={cn(
                  'flex-1 py-1 rounded-lg text-xs font-bold transition-all text-center cursor-pointer'
                )}
                style={
                  selectedPeriod === period
                    ? {
                        backgroundColor: currentAccentColor,
                        color: currentAccentForeground,
                      }
                    : { color: 'inherit' }
                }
              >
                {period}
              </button>
            ))}
          </div>

          {/* Dual Columns: Hours & Minutes */}
          <div className="grid grid-cols-2 gap-3 text-center">
            {/* Hours */}
            <div>
              <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block mb-1">
                Hour
              </span>
              <div className="grid grid-cols-3 gap-1 max-h-[140px] overflow-y-auto p-1 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                {HOURS_LIST.map((h) => {
                  const isSelected = selectedHour === h
                  return (
                    <button
                      key={h}
                      type="button"
                      onClick={() => handleHourSelect(h)}
                      className={cn(
                        'size-7 rounded-lg text-xs font-semibold flex items-center justify-center transition-all cursor-pointer'
                      )}
                      style={
                        isSelected
                          ? {
                              backgroundColor: currentAccentColor,
                              color: currentAccentForeground,
                            }
                          : undefined
                      }
                    >
                      {h}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Minutes */}
            <div>
              <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block mb-1">
                Minute
              </span>
              <div className="grid grid-cols-3 gap-1 max-h-[140px] overflow-y-auto p-1 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                {MINUTES_LIST.map((m) => {
                  const isSelected = selectedMinute === m
                  const label = String(m).padStart(2, '0')
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => handleMinuteSelect(m)}
                      className={cn(
                        'size-7 rounded-lg text-xs font-semibold flex items-center justify-center transition-all cursor-pointer'
                      )}
                      style={
                        isSelected
                          ? {
                              backgroundColor: currentAccentColor,
                              color: currentAccentForeground,
                            }
                          : undefined
                      }
                    >
                      {label}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  )
}
