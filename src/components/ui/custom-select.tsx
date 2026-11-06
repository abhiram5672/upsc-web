'use client'

import React, { useState, useRef, useEffect, useMemo } from 'react'
import { ChevronDown, Check, Search, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAppTheme } from '@/context/theme-context'

export interface SelectOption {
  value: string
  label: string
  badge?: string
  description?: string
}

export interface CustomSelectProps {
  id?: string
  value: string
  onChange: (value: string) => void
  options: SelectOption[]
  placeholder?: string
  disabled?: boolean
  searchable?: boolean
  searchPlaceholder?: string
  emptyMessage?: string
  icon?: React.ReactNode
  className?: string
  dropdownClassName?: string
  triggerClassName?: string
  size?: 'sm' | 'md'
  align?: 'left' | 'right'
  direction?: 'auto' | 'down' | 'up'
}

export function CustomSelect({
  id,
  value,
  onChange,
  options,
  placeholder = '-- Select an option --',
  disabled = false,
  searchable,
  searchPlaceholder = 'Search...',
  emptyMessage = 'No options found',
  icon,
  className,
  dropdownClassName,
  triggerClassName,
  size = 'md',
  align = 'left',
  direction = 'auto',
}: CustomSelectProps) {
  const { currentAccentColor } = useAppTheme()
  const [isOpen, setIsOpen] = useState(false)
  const [openUpwards, setOpenUpwards] = useState(false)
  const [search, setSearch] = useState('')
  const containerRef = useRef<HTMLDivElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)

  // Find currently selected option
  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value),
    [options, value]
  )

  // Auto-enable search if more than 6 options unless explicitly set
  const isSearchable = searchable ?? options.length > 6

  // Filter options based on search query
  const filteredOptions = useMemo(() => {
    if (!isSearchable || !search.trim()) return options
    const q = search.toLowerCase().trim()
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.badge && opt.badge.toLowerCase().includes(q)) ||
        (opt.description && opt.description.toLowerCase().includes(q))
    )
  }, [options, search, isSearchable])

  // Check positioning (open upwards if tight space below in auto mode)
  useEffect(() => {
    if (direction !== 'auto' || !isOpen || !containerRef.current) return

    const rect = containerRef.current.getBoundingClientRect()
    const spaceBelow = window.innerHeight - rect.bottom
    const approxMenuHeight = 260
    if (spaceBelow < approxMenuHeight && rect.top > approxMenuHeight) {
      setOpenUpwards(true)
    } else {
      setOpenUpwards(false)
    }
  }, [isOpen, direction])

  // Close on outside click
  useEffect(() => {
    if (!isOpen) return

    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false)
        setSearch('')
      }
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false)
        setSearch('')
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  // Focus search input when dropdown opens
  useEffect(() => {
    if (isOpen && isSearchable) {
      setTimeout(() => {
        searchInputRef.current?.focus()
      }, 50)
    }
  }, [isOpen, isSearchable])

  const handleSelect = (val: string) => {
    onChange(val)
    setIsOpen(false)
    setSearch('')
  }

  return (
    <div ref={containerRef} className={cn('relative w-full', isOpen && 'z-30', className)}>
      {/* Trigger Button */}
      <button
        id={id}
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen((prev) => !prev)}
        title={selectedOption ? selectedOption.label : undefined}
        className={cn(
          'w-full text-left font-medium transition-all duration-150',
          size === 'sm'
            ? 'min-h-[36px] px-3 py-1.5 rounded-xl text-xs sm:text-[13px]'
            : 'min-h-[42px] px-3.5 py-2.5 rounded-xl text-sm',
          'flex items-center justify-between gap-2.5',
          triggerClassName
            ? triggerClassName
            : 'bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 hover:border-slate-300 dark:hover:border-slate-600',
          'focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-offset-white dark:focus:ring-offset-slate-900',
          disabled
            ? 'opacity-50 cursor-not-allowed bg-slate-100/60 dark:bg-slate-800/40'
            : 'cursor-pointer active:scale-[0.99]',
          isOpen && 'border-slate-400 dark:border-slate-500 shadow-sm'
        )}
        style={
          isOpen
            ? {
                borderColor: currentAccentColor,
                boxShadow: `0 0 0 1px ${currentAccentColor}40`,
              }
            : undefined
        }
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {icon && (
            <span className="text-slate-400 shrink-0 select-none">{icon}</span>
          )}
          {selectedOption ? (
            <div className="flex items-center gap-2 min-w-0 flex-1">
              {selectedOption.badge && (
                <span
                  className="text-[10px] font-bold px-1.5 py-0.5 rounded-md shrink-0"
                  style={{
                    backgroundColor: `${currentAccentColor}1A`,
                    color: currentAccentColor,
                  }}
                >
                  {selectedOption.badge}
                </span>
              )}
              <span className={cn('truncate', triggerClassName ? 'text-inherit font-semibold' : 'text-slate-900 dark:text-white')}>
                {selectedOption.label}
              </span>
            </div>
          ) : (
            <span className="text-slate-400 dark:text-slate-500 select-none truncate">
              {placeholder}
            </span>
          )}
        </div>

        <ChevronDown
          className={cn(
            'size-4 text-slate-400 shrink-0 transition-transform duration-200',
            isOpen && 'rotate-180 text-slate-700 dark:text-slate-200'
          )}
        />
      </button>

      {/* Dropdown Menu Container */}
      {isOpen && (
        <div
          className={cn(
            'absolute z-50',
            align === 'right' ? 'right-0' : 'left-0',
            (direction === 'down' ? false : direction === 'up' ? true : openUpwards) ? 'bottom-full mb-1.5' : 'top-full mt-1.5',
            'min-w-full w-max max-w-[min(calc(100vw-2rem),440px)] rounded-2xl overflow-hidden',
            'bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200/90 dark:border-slate-700/90',
            'shadow-[0_16px_40px_rgba(0,0,0,0.16)] dark:shadow-[0_20px_48px_rgba(0,0,0,0.7)]',
            'animate-in fade-in zoom-in-95 duration-150',
            dropdownClassName
          )}
        >
          {/* Search bar inside dropdown if list is long */}
          {isSearchable && (
            <div className="p-2 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
              <div className="relative">
                <Search className="size-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="w-full pl-8 pr-7 py-1.5 text-xs rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1"
                  style={{
                    outlineColor: currentAccentColor,
                  }}
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    <X className="size-3" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Options List */}
          <div className="max-h-60 overflow-y-auto p-1.5 space-y-1 scrollbar-thin">
            {filteredOptions.length === 0 ? (
              <div className="py-6 px-4 text-center text-xs text-slate-400 select-none">
                {emptyMessage}
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = opt.value === value

                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleSelect(opt.value)}
                    className={cn(
                      'w-full text-left p-2.5 rounded-xl transition-all cursor-pointer',
                      'flex items-start justify-between gap-3',
                      isSelected
                        ? 'font-semibold shadow-2xs'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80 font-normal'
                    )}
                    style={
                      isSelected
                        ? {
                            backgroundColor: `${currentAccentColor}14`,
                            color: currentAccentColor,
                          }
                        : undefined
                    }
                  >
                    <div className="flex-1 min-w-0 pr-1 space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        {opt.badge && (
                          <span
                            className="text-[10px] font-bold px-1.5 py-0.5 rounded-md shrink-0"
                            style={{
                              backgroundColor: `${currentAccentColor}1A`,
                              color: currentAccentColor,
                            }}
                          >
                            {opt.badge}
                          </span>
                        )}
                        <span className="text-xs sm:text-sm leading-snug break-words whitespace-normal">
                          {opt.label}
                        </span>
                      </div>
                      {opt.description && (
                        <p className="text-[11px] text-slate-400 font-normal leading-normal break-words whitespace-normal">
                          {opt.description}
                        </p>
                      )}
                    </div>

                    {isSelected && (
                      <Check
                        className="size-4 shrink-0 mt-0.5"
                        style={{ color: currentAccentColor }}
                      />
                    )}
                  </button>
                )
              })
            )}
          </div>
        </div>
      )}
    </div>
  )
}
