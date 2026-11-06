'use client'

import React, { useState } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface ShowAllListProps<T> {
  items: T[]
  initialLimit?: number
  renderItem: (item: T, index: number) => React.ReactNode
  keyExtractor?: (item: T, index: number) => string | number
  className?: string
  listClassName?: string
  buttonClassName?: string
}

export function ShowAllList<T>({
  items,
  initialLimit = 5,
  renderItem,
  keyExtractor = (_item: T, index: number) => {
    if (typeof _item === 'object' && _item !== null && 'id' in _item) {
      return String((_item as { id: string | number }).id)
    }
    return index
  },
  className,
  listClassName = 'space-y-3',
  buttonClassName,
}: ShowAllListProps<T>) {
  const [isExpanded, setIsExpanded] = useState(false)

  if (!items || items.length === 0) {
    return null
  }

  const hasMore = items.length > initialLimit
  const visibleItems = isExpanded ? items : items.slice(0, initialLimit)

  return (
    <div className={cn('w-full', className)}>
      <div className={listClassName}>
        {visibleItems.map((item, index) => (
          <React.Fragment key={keyExtractor(item, index)}>
            {renderItem(item, index)}
          </React.Fragment>
        ))}
      </div>

      {hasMore && (
        <div className="pt-3 flex justify-center">
          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            className={cn(
              'w-full min-h-[44px] sm:min-h-[38px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold',
              'inline-flex items-center justify-center gap-1.5 transition-all shadow-xs cursor-pointer',
              'bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10',
              'text-slate-700 dark:text-slate-300 border border-black/5 dark:border-white/10',
              'active:scale-[0.99] focus:outline-none focus:ring-2 focus:ring-blue-500/30',
              buttonClassName
            )}
          >
            <span>{isExpanded ? 'Show less' : `Show all (${items.length})`}</span>
            {isExpanded ? (
              <ChevronUp className="size-4 shrink-0 text-slate-500" />
            ) : (
              <ChevronDown className="size-4 shrink-0 text-slate-500" />
            )}
          </button>
        </div>
      )}
    </div>
  )
}
