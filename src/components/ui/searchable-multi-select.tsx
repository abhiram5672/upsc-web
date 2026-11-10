'use client'

import React, { useState, useMemo, useRef, useCallback } from 'react'
import { Search, X, Check } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface MultiSelectOption<T = unknown> {
  id: string
  label: string
  subtitle?: string
  group?: string
  data?: T
}

export interface SearchableMultiSelectProps<T = unknown> {
  id?: string
  options: MultiSelectOption<T>[]
  selectedIds: string[]
  onChange: (selectedIds: string[]) => void
  searchPlaceholder?: string
  emptyMessage?: string
  groupSelectAllText?: string
  selectAllText?: string
  clearAllText?: string
  maxListHeightClassName?: string
  className?: string
}

/**
 * Normalizes a search string: lowercases, trims, and collapses consecutive whitespace.
 */
export function normalizeSearchString(str: string): string {
  return str.toLowerCase().trim().replace(/\s+/g, ' ')
}

/**
 * Filters multi-select options case-insensitively and ignoring extra spaces.
 * Matches option label, subtitle, or group name.
 */
export function filterMultiSelectOptions<T>(
  options: MultiSelectOption<T>[],
  query: string
): MultiSelectOption<T>[] {
  const normalized = normalizeSearchString(query)
  if (!normalized) return options

  return options.filter((opt) => {
    const labelNormalized = normalizeSearchString(opt.label)
    if (labelNormalized.includes(normalized)) return true
    if (opt.subtitle && normalizeSearchString(opt.subtitle).includes(normalized)) return true
    if (opt.group && normalizeSearchString(opt.group).includes(normalized)) return true
    return false
  })
}

/**
 * Selects only the currently filtered options, preserving any existing selections.
 */
export function selectAllFiltered(
  currentSelectedIds: string[],
  filteredOptions: MultiSelectOption[]
): string[] {
  const set = new Set(currentSelectedIds)
  filteredOptions.forEach((opt) => set.add(opt.id))
  return Array.from(set)
}

/**
 * Deselects all currently filtered options.
 */
export function deselectAllFiltered(
  currentSelectedIds: string[],
  filteredOptions: MultiSelectOption[]
): string[] {
  const filteredSet = new Set(filteredOptions.map((opt) => opt.id))
  return currentSelectedIds.filter((id) => !filteredSet.has(id))
}

/**
 * Toggles all options within a topic group.
 * If all group options are currently selected, deselects them; otherwise selects all of them.
 */
export function toggleSelectAllInGroup(
  currentSelectedIds: string[],
  groupOptions: MultiSelectOption[]
): string[] {
  const currentSet = new Set(currentSelectedIds)
  const allSelected =
    groupOptions.length > 0 && groupOptions.every((opt) => currentSet.has(opt.id))

  if (allSelected) {
    const groupSet = new Set(groupOptions.map((opt) => opt.id))
    return currentSelectedIds.filter((id) => !groupSet.has(id))
  }

  groupOptions.forEach((opt) => currentSet.add(opt.id))
  return Array.from(currentSet)
}

/**
 * Removes a single item from the selection.
 */
export function removeSelectedItem(
  currentSelectedIds: string[],
  idToRemove: string
): string[] {
  return currentSelectedIds.filter((id) => id !== idToRemove)
}

/**
 * Clears all selections.
 */
export function clearAllSelected(): string[] {
  return []
}

export function SearchableMultiSelect<T = unknown>({
  id = 'searchable-multi-select',
  options,
  selectedIds,
  onChange,
  searchPlaceholder = 'Search options...',
  emptyMessage = 'No matching options found.',
  groupSelectAllText = 'Select all in this topic',
  selectAllText = 'Select all',
  clearAllText = 'Clear all',
  maxListHeightClassName = '',
  className,
}: SearchableMultiSelectProps<T>) {
  const [searchQuery, setSearchQuery] = useState('')
  const searchInputRef = useRef<HTMLInputElement>(null)
  const optionRefs = useRef<Map<number, HTMLDivElement>>(new Map())

  // Fast lookup set for selected IDs
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds])

  // Map of options by ID for chip rendering
  const optionsMap = useMemo(() => {
    const map = new Map<string, MultiSelectOption<T>>()
    options.forEach((opt) => map.set(opt.id, opt))
    return map
  }, [options])

  // Filtered options based on user search
  const filteredOptions = useMemo(
    () => filterMultiSelectOptions(options, searchQuery),
    [options, searchQuery]
  )

  // Group filtered options if grouping is present
  const { isGrouped, groupedEntries } = useMemo(() => {
    const hasGroups = options.some((opt) => typeof opt.group === 'string' && opt.group.trim().length > 0)
    if (!hasGroups) {
      return { isGrouped: false, groupedEntries: [] as Array<[string, MultiSelectOption<T>[]]> }
    }

    const groupsMap = new Map<string, MultiSelectOption<T>[]>()
    filteredOptions.forEach((opt) => {
      const g = opt.group && opt.group.trim() ? opt.group.trim() : 'Other'
      const existing = groupsMap.get(g) || []
      existing.push(opt)
      groupsMap.set(g, existing)
    })

    return { isGrouped: true, groupedEntries: Array.from(groupsMap.entries()) }
  }, [options, filteredOptions])

  // Check if all visible filtered options are selected
  const allFilteredSelected = useMemo(
    () =>
      filteredOptions.length > 0 &&
      filteredOptions.every((opt) => selectedSet.has(opt.id)),
    [filteredOptions, selectedSet]
  )

  // Toggle single option
  const handleToggle = useCallback(
    (optionId: string) => {
      if (selectedSet.has(optionId)) {
        onChange(removeSelectedItem(selectedIds, optionId))
      } else {
        onChange([...selectedIds, optionId])
      }
    },
    [selectedSet, selectedIds, onChange]
  )

  // Toggle "Select all" for all filtered options
  const handleToggleSelectAll = useCallback(() => {
    if (allFilteredSelected) {
      onChange(deselectAllFiltered(selectedIds, filteredOptions))
    } else {
      onChange(selectAllFiltered(selectedIds, filteredOptions))
    }
  }, [allFilteredSelected, selectedIds, filteredOptions, onChange])

  // Toggle "Select all in this topic"
  const handleToggleGroup = useCallback(
    (groupItems: MultiSelectOption<T>[]) => {
      onChange(toggleSelectAllInGroup(selectedIds, groupItems))
    },
    [selectedIds, onChange]
  )

  // Remove a single chip
  const handleRemoveChip = useCallback(
    (idToRemove: string) => {
      onChange(removeSelectedItem(selectedIds, idToRemove))
    },
    [selectedIds, onChange]
  )

  // Keyboard navigation within list
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent, index: number, optionId: string) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault()
        handleToggle(optionId)
      } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        const nextIndex = Math.min(filteredOptions.length - 1, index + 1)
        optionRefs.current.get(nextIndex)?.focus()
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        if (index === 0) {
          searchInputRef.current?.focus()
        } else {
          optionRefs.current.get(index - 1)?.focus()
        }
      } else if (e.key === 'Escape') {
        e.preventDefault()
        searchInputRef.current?.focus()
      }
    },
    [filteredOptions.length, handleToggle]
  )

  // Flattened index tracker for keyboard navigation across groups
  let flatIndex = 0

  return (
    <div className={cn('space-y-2.5 w-full min-w-0 select-none', className)}>
      {/* 1. Search Box */}
      <div className="relative flex items-center">
        <Search className="absolute left-3 size-4 text-slate-400 pointer-events-none" />
        <input
          ref={searchInputRef}
          id={`${id}-search`}
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault()
              setSearchQuery('')
            } else if (e.key === 'ArrowDown' && filteredOptions.length > 0) {
              e.preventDefault()
              optionRefs.current.get(0)?.focus()
            }
          }}
          placeholder={searchPlaceholder}
          aria-label={searchPlaceholder}
          className="w-full h-10 pl-9 pr-9 rounded-xl text-xs sm:text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
        />
        {searchQuery.trim().length > 0 && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery('')
              searchInputRef.current?.focus()
            }}
            className="absolute right-2.5 size-6 rounded-md flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
            aria-label="Clear search text"
          >
            <X className="size-3.5" />
          </button>
        )}
      </div>

      {/* 2. Selected Chips & Clear All */}
      {selectedIds.length > 0 && (
        <div className="space-y-1.5 p-2 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700/60 animate-in fade-in duration-150">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
              {selectedIds.length} {selectedIds.length === 1 ? 'selected' : 'selected'}
            </span>
            <button
              type="button"
              onClick={() => onChange(clearAllSelected())}
              className="font-medium text-red-600 dark:text-red-400 hover:underline cursor-pointer text-[11px]"
              aria-label={clearAllText}
            >
              {clearAllText}
            </button>
          </div>

          <div
            className="flex flex-wrap gap-1.5 max-h-[84px] overflow-y-auto pr-0.5"
            role="region"
            aria-label="Selected items"
          >
            {selectedIds.map((idVal) => {
              const opt = optionsMap.get(idVal)
              const label = opt ? opt.label : idVal

              return (
                <span
                  key={idVal}
                  className="inline-flex items-center gap-1 pl-2 pr-1 py-0.5 rounded-lg text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 shadow-xs max-w-full"
                >
                  <span className="truncate max-w-[190px] sm:max-w-[240px] leading-tight">
                    {label}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveChip(idVal)}
                    className="size-4 rounded flex items-center justify-center text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer shrink-0"
                    aria-label={`Remove ${label}`}
                  >
                    <X className="size-3" />
                  </button>
                </span>
              )
            })}
          </div>
        </div>
      )}

      {/* 3. List Header Controls: Select All button & Visible Count */}
      <div className="flex items-center justify-between px-1 text-xs">
        <span className="text-slate-500 dark:text-slate-400 text-[11px]">
          {filteredOptions.length === options.length
            ? `${options.length} options`
            : `${filteredOptions.length} of ${options.length} visible`}
        </span>
        {filteredOptions.length > 0 && (
          <button
            type="button"
            onClick={handleToggleSelectAll}
            className="font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer text-[11px]"
            aria-label={allFilteredSelected ? 'Deselect all visible options' : selectAllText}
          >
            {allFilteredSelected ? 'Deselect all' : selectAllText}
          </button>
        )}
      </div>

      {/* 4. Options List with Fixed Max Height */}
      <div
        id={id}
        role="listbox"
        aria-multiselectable="true"
        className={cn(
          maxListHeightClassName,
          maxListHeightClassName ? 'overflow-y-auto' : '',
          'pr-1 space-y-2.5 focus:outline-none'
        )}
      >
        {filteredOptions.length === 0 ? (
          <div className="p-4 text-center text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200/60 dark:border-slate-700/60">
            {emptyMessage}
          </div>
        ) : isGrouped ? (
          /* Grouped Rendering (Syllabus mode) */
          groupedEntries.map(([groupName, groupItems]) => {
            const allGroupSelected =
              groupItems.length > 0 && groupItems.every((item) => selectedSet.has(item.id))

            return (
              <div
                key={groupName}
                className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700/70 space-y-1.5"
              >
                {/* Topic Group Header */}
                <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-200/60 dark:border-slate-700/60">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                      {groupName}
                    </span>
                    <span className="text-[10px] text-slate-400 shrink-0">
                      ({groupItems.length})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleGroup(groupItems)}
                    className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline shrink-0 cursor-pointer"
                    aria-label={`${
                      allGroupSelected ? 'Deselect all in topic' : groupSelectAllText
                    } ${groupName}`}
                  >
                    {allGroupSelected ? 'Deselect all' : groupSelectAllText}
                  </button>
                </div>

                {/* Subtopic Option Rows */}
                <div className="space-y-1 pt-0.5">
                  {groupItems.map((opt) => {
                    const currentIndex = flatIndex++
                    const isChecked = selectedSet.has(opt.id)

                    return (
                      <div
                        key={opt.id}
                        ref={(el) => {
                          if (el) optionRefs.current.set(currentIndex, el)
                          else optionRefs.current.delete(currentIndex)
                        }}
                        role="option"
                        aria-selected={isChecked}
                        tabIndex={0}
                        onClick={() => handleToggle(opt.id)}
                        onKeyDown={(e) => handleKeyDown(e, currentIndex, opt.id)}
                        className={cn(
                          'flex items-start gap-2.5 p-2 rounded-lg cursor-pointer transition-colors text-xs border focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500',
                          isChecked
                            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-950 dark:text-emerald-200 font-medium'
                            : 'bg-white dark:bg-slate-900/60 border-slate-200/60 dark:border-slate-700/60 hover:bg-slate-100 dark:hover:bg-slate-800/90 text-slate-700 dark:text-slate-300'
                        )}
                      >
                        <div
                          className={cn(
                            'size-4 mt-0.5 rounded border flex items-center justify-center shrink-0 transition-colors',
                            isChecked
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800'
                          )}
                        >
                          {isChecked && <Check className="size-3 stroke-[3]" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <span className="leading-tight block break-words">{opt.label}</span>
                          {opt.subtitle && (
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5 truncate">
                              {opt.subtitle}
                            </span>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })
        ) : (
          /* Flat Rendering (Exam mode) */
          <div className="space-y-1">
            {filteredOptions.map((opt) => {
              const currentIndex = flatIndex++
              const isChecked = selectedSet.has(opt.id)

              return (
                <div
                  key={opt.id}
                  ref={(el) => {
                    if (el) optionRefs.current.set(currentIndex, el)
                    else optionRefs.current.delete(currentIndex)
                  }}
                  role="option"
                  aria-selected={isChecked}
                  tabIndex={0}
                  onClick={() => handleToggle(opt.id)}
                  onKeyDown={(e) => handleKeyDown(e, currentIndex, opt.id)}
                  className={cn(
                    'flex items-start gap-2.5 p-2 rounded-lg cursor-pointer transition-colors text-xs border focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500',
                    isChecked
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-950 dark:text-emerald-200 font-medium'
                      : 'bg-white dark:bg-slate-900/60 border-slate-200/60 dark:border-slate-700/60 hover:bg-slate-100 dark:hover:bg-slate-800/90 text-slate-700 dark:text-slate-300'
                  )}
                >
                  <div
                    className={cn(
                      'size-4 mt-0.5 rounded border flex items-center justify-center shrink-0 transition-colors',
                      isChecked
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800'
                    )}
                  >
                    {isChecked && <Check className="size-3 stroke-[3]" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <span className="leading-tight block break-words">{opt.label}</span>
                    {opt.subtitle && (
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5 truncate">
                        {opt.subtitle}
                      </span>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
