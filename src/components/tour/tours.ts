export type CorePageKey =
  | 'today'
  | 'revise'
  | 'focus'
  | 'syllabus'
  | 'classes'
  | 'settings'
  | 'groups'

export interface TourStep {
  id: string
  title: string
  text: string
  targetId: string
  side?: 'top' | 'bottom' | 'left' | 'right'
}

export const TOUR_STORAGE_PREFIX = 'revizora_tour_v3_'

export function getTourStorageKey(page: CorePageKey): string {
  return `${TOUR_STORAGE_PREFIX}${page}`
}

export const TOURS_CONFIG: Record<CorePageKey, TourStep[]> = {
  today: [
    {
      id: 'targets',
      targetId: 'tour-targets',
      side: 'bottom',
      title: 'Your study time',
      text: "These rings show the hours you've logged today against your plan. Your plan changes with the class hours you attend.",
    },
    {
      id: 'summary',
      targetId: 'tour-summary',
      side: 'bottom',
      title: 'Revisions due',
      text: 'Tap this card to see what needs revising today, overdue and in the next 7 days.',
    },
    {
      id: 'todos',
      targetId: 'tour-todos',
      side: 'top',
      title: "Today's to-dos",
      text: "Your list has your own tasks and the syllabus items due today. Tick each one when it's done.",
    },
  ],

  revise: [
    {
      id: 'queues',
      targetId: 'tour-revise-queues',
      side: 'bottom',
      title: 'Three queues',
      text: 'Overdue is red and needs attention first. Due Today is what to study now. Next 7 Days is your upcoming horizon.',
    },
    {
      id: 'log',
      targetId: 'tour-revise-log',
      side: 'top',
      title: 'Log a revision',
      text: "Tap Log Revision after you've reviewed a topic. It moves to the next stage automatically. Made a mistake? Use Undo.",
    },
    {
      id: 'gaps',
      targetId: 'tour-revise-gaps',
      side: 'top',
      title: 'Set your gaps',
      text: 'The default gaps are 1, 7 and 30 days. Change them in Settings if your method works better with other intervals.',
    },
  ],

  focus: [
    {
      id: 'activity',
      targetId: 'tour-focus-activity',
      side: 'bottom',
      title: 'Pick an activity',
      text: 'Choose Current Affairs, Answer Writing or Revision. Custom names from Settings show here too.',
    },
    {
      id: 'timer',
      targetId: 'tour-focus-timer',
      side: 'bottom',
      title: 'Start and stop',
      text: 'Start the timer when you begin. It keeps running if you leave the page or refresh. Stop it to save the session.',
    },
    {
      id: 'sessions',
      targetId: 'tour-focus-sessions',
      side: 'top',
      title: 'Your sessions',
      text: 'Every saved session appears here. Delete any that were recorded by mistake.',
    },
  ],

  syllabus: [
    {
      id: 'papers',
      targetId: 'tour-syllabus-papers',
      side: 'bottom',
      title: 'Your papers',
      text: 'Switch between GS 1, GS 2, GS 3, GS 4 and your Optional subject.',
    },
    {
      id: 'subject',
      targetId: 'tour-syllabus-subject',
      side: 'bottom',
      title: 'Subjects and topics',
      text: 'Tap a subject to open its topics. Use Expand all or Collapse all to move quickly.',
    },
    {
      id: 'subtopics',
      targetId: 'tour-syllabus-subtopics',
      side: 'top',
      title: 'Tick as you go',
      text: 'Tick a subtopic when you finish it. Its first revision date is set automatically.',
    },
  ],

  classes: [
    {
      id: 'upcoming',
      targetId: 'tour-classes-upcoming',
      side: 'bottom',
      title: 'Upcoming classes',
      text: 'Your next classes, earliest first. Past classes are listed below, newest first.',
    },
    {
      id: 'status',
      targetId: 'tour-classes-status',
      side: 'bottom',
      title: 'Mark attendance',
      text: 'Set a class to Attended, Missed, Watch again or Cancelled. Attended classes update your study targets on the Today page.',
    },
    {
      id: 'add',
      targetId: 'tour-classes-add',
      side: 'top',
      title: 'Add your timetable',
      text: 'Add a class one at a time, or upload your whole timetable as a CSV or JSON file.',
    },
  ],

  settings: [
    {
      id: 'rules',
      targetId: 'tour-settings-rules',
      side: 'bottom',
      title: 'Time allocation',
      text: 'Set how many hours you plan to study on your own for each class-hour tier. These feed your Today targets.',
    },
    {
      id: 'gaps',
      targetId: 'tour-settings-gaps',
      side: 'bottom',
      title: 'Revision gaps',
      text: 'Enter the days between reviews, for example 1, 7, 30 for syllabus topics and 1, 2, 4, 7 for mock tests.',
    },
    {
      id: 'labels',
      targetId: 'tour-settings-labels',
      side: 'top',
      title: 'Your labels',
      text: 'Rename CA, AW and Rev to match your own study routine. Your labels appear across the app.',
    },
  ],

  groups: [
    {
      id: 'code',
      targetId: 'tour-groups-code',
      side: 'bottom',
      title: 'Study with friends',
      text: "Share your group code or join a friend's group to study together.",
    },
    {
      id: 'studying',
      targetId: 'tour-groups-studying',
      side: 'bottom',
      title: "Who's studying",
      text: "See which members are studying right now and what subject they're on.",
    },
    {
      id: 'leaderboard',
      targetId: 'tour-groups-leaderboard',
      side: 'top',
      title: 'Leaderboard',
      text: 'Compare your study hours with the group for today, this week or this month.',
    },
  ],
}
