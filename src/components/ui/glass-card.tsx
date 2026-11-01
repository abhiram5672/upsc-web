import * as React from 'react'
import { cn } from '@/lib/utils'

export interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children?: React.ReactNode
}

/**
 * Glass Card component built according to specifications:
 * - Backdrop blur
 * - Gradient fill (white 70% in light mode, white 10% in dark mode)
 * - 1.2 px light border
 * - Soft shadow
 *
 * NOTE: Never nest blurred cards inside other blurred cards.
 * Use <GlassCardInner> for sections or tiles placed inside this card.
 */
export const GlassCard = React.forwardRef<HTMLDivElement, GlassCardProps>(
  ({ className, style, children, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          'rounded-3xl',
          'border-[1.2px] border-white/65 dark:border-white/14',
          'bg-gradient-to-br from-white/78 via-white/70 to-white/62 dark:from-white/[0.13] dark:via-white/[0.10] dark:to-white/[0.07]',
          'backdrop-blur-xl',
          'shadow-[0_8px_32px_0_rgba(11,18,32,0.06)] dark:shadow-[0_8px_32px_0_rgba(0,0,0,0.38)]',
          'transition-all duration-200',
          className
        )}
        style={{
          borderWidth: '1.2px',
          ...style,
        }}
        {...props}
      >
        {children}
      </div>
    )
  }
)
GlassCard.displayName = 'GlassCard'

export interface GlassCardInnerProps
  extends React.HTMLAttributes<HTMLDivElement> {
  children?: React.ReactNode
}

/**
 * Inner card component intended for use inside <GlassCard>.
 * Uses semi-transparent solid background without backdrop blur
 * to strictly adhere to the "no nested blurred cards" requirement.
 */
export const GlassCardInner = React.forwardRef<
  HTMLDivElement,
  GlassCardInnerProps
>(({ className, style, children, ...props }, ref) => {
  return (
    <div
      ref={ref}
      className={cn(
        'rounded-2xl',
        'border-[1.2px] border-black/5 dark:border-white/10',
        'bg-white/45 dark:bg-white/[0.04]',
        'transition-colors',
        className
      )}
      style={{
        borderWidth: '1.2px',
        ...style,
      }}
      {...props}
    >
      {children}
    </div>
  )
})
GlassCardInner.displayName = 'GlassCardInner'
