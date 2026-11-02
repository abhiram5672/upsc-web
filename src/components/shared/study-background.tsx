import React from 'react'
import {
  BookOpen,
  Pencil,
  Globe,
  Clock,
  GraduationCap,
  Scale,
  Highlighter,
  BarChart3,
  type LucideIcon,
} from 'lucide-react'

interface StudyIconConfig {
  Icon: LucideIcon
  size: number
  top?: string
  bottom?: string
  left?: string
  right?: string
  opacity: number
  animationName: string
  duration: string
  delay: string
}

const ICONS: StudyIconConfig[] = [
  {
    Icon: BookOpen,
    size: 52,
    top: '10%',
    left: '8%',
    opacity: 0.08,
    animationName: 'study-float-1',
    duration: '18s',
    delay: '-2s',
  },
  {
    Icon: Pencil,
    size: 44,
    top: '14%',
    right: '10%',
    opacity: 0.09,
    animationName: 'study-float-2',
    duration: '22s',
    delay: '-6s',
  },
  {
    Icon: Globe,
    size: 56,
    bottom: '12%',
    left: '7%',
    opacity: 0.07,
    animationName: 'study-float-3',
    duration: '15s',
    delay: '-11s',
  },
  {
    Icon: Clock,
    size: 48,
    top: '22%',
    left: '26%',
    opacity: 0.1,
    animationName: 'study-float-4',
    duration: '20s',
    delay: '-4s',
  },
  {
    Icon: GraduationCap,
    size: 54,
    top: '16%',
    right: '24%',
    opacity: 0.08,
    animationName: 'study-float-1',
    duration: '24s',
    delay: '-15s',
  },
  {
    Icon: Scale,
    size: 50,
    bottom: '15%',
    right: '8%',
    opacity: 0.11,
    animationName: 'study-float-2',
    duration: '16s',
    delay: '-8s',
  },
  {
    Icon: Highlighter,
    size: 46,
    bottom: '26%',
    right: '25%',
    opacity: 0.09,
    animationName: 'study-float-3',
    duration: '21s',
    delay: '-13s',
  },
  {
    Icon: BarChart3,
    size: 52,
    bottom: '22%',
    left: '24%',
    opacity: 0.08,
    animationName: 'study-float-4',
    duration: '17s',
    delay: '-3s',
  },
  {
    Icon: GraduationCap,
    size: 42,
    top: '55%',
    left: '5%',
    opacity: 0.07,
    animationName: 'study-float-2',
    duration: '19s',
    delay: '-10s',
  },
  {
    Icon: Globe,
    size: 46,
    top: '50%',
    right: '6%',
    opacity: 0.1,
    animationName: 'study-float-1',
    duration: '23s',
    delay: '-7s',
  },
]

export function StudyBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none z-0"
    >
      {ICONS.map((item, index) => {
        const {
          Icon,
          size,
          top,
          bottom,
          left,
          right,
          opacity,
          animationName,
          duration,
          delay,
        } = item

        return (
          <div
            key={index}
            className="study-bg-icon absolute motion-reduce:animate-none"
            style={{
              top,
              bottom,
              left,
              right,
              opacity,
              color: 'var(--app-accent, var(--accent))',
              animation: `${animationName} ${duration} ease-in-out ${delay} infinite`,
            }}
          >
            <Icon size={size} strokeWidth={1.75} />
          </div>
        )
      })}
    </div>
  )
}
