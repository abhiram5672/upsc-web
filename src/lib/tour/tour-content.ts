// Tour text only. Edit wording here. Steps point at elements with data-tour attributes.

export interface TourStep {
  id: string
  title: string
  body: string
  target?: string
}

export interface TourSection {
  id: string
  title: string
  route: string
  steps: TourStep[]
}

export const TOUR_SECTIONS: TourSection[] = [
  {
    id: 'welcome',
    title: 'Welcome',
    route: '/today',
    steps: [
      {
        id: 'welcome-1',
        title: 'Welcome',
        body: 'Welcome to Revizora. This tour shows you each page. You can skip any part at any time.',
      },
    ],
  },
  {
    id: 'today',
    title: 'Today',
    route: '/today',
    steps: [
      {
        id: 'today-1',
        title: 'Today’s Schedule',
        body: 'your study target for the day. It changes when your class hours change.',
        target: 'today-schedule',
      },
      {
        id: 'today-2',
        title: 'Classes today',
        body: 'your classes for today. Use the dropdown to mark a class as Attended, Missed, Pending or Cancelled.',
        target: 'classes-today',
      },
      {
        id: 'today-3',
        title: 'Revisions due',
        body: 'topics, subtopics and exam tests that need to be completed today from the syllabus.',
        target: 'revisions-due',
      },
      {
        id: 'today-4',
        title: 'Add To-do',
        body: 'quickly add a task for today.',
        target: 'add-todo-button',
      },
    ],
  },
  {
    id: 'focus',
    title: 'Focus',
    route: '/focus',
    steps: [
      {
        id: 'focus-1',
        title: 'Start a timer',
        body: 'choose a subject and press Start when you begin studying.',
        target: 'focus-start',
      },
      {
        id: 'focus-2',
        title: 'Stop',
        body: 'saves the session to your log.',
        target: 'focus-stop',
      },
    ],
  },
  {
    id: 'syllabus',
    title: 'Syllabus',
    route: '/syllabus',
    steps: [
      {
        id: 'syllabus-1',
        title: 'Your syllabus',
        body: 'every subject and topic, with progress bars.',
        target: 'syllabus-list',
      },
      {
        id: 'syllabus-2',
        title: 'Syllabus',
        body: 'Tick a topic or subtopic when you finish it. Its revisions are scheduled automatically.',
        target: 'syllabus-tick',
      },
      {
        id: 'syllabus-3',
        title: 'Upload syllabus',
        body: 'upload your own file. Use a template if you want the right format.',
        target: 'upload-syllabus-button',
      },
      {
        id: 'syllabus-4',
        title: 'Load the UPSC template',
        body: 'adds the standard UPSC syllabus in one step. Select your optional subject before loading. You can only load it into an empty syllabus.',
        target: 'load-upsc-template-button',
      },
    ],
  },
  {
    id: 'revise',
    title: 'Revise',
    route: '/revise',
    steps: [
      {
        id: 'revise-1',
        title: 'Overdue, Due today and Next 7 days',
        body: 'what needs review, in order.',
        target: 'revise-buckets',
      },
      {
        id: 'revise-2',
        title: 'Log a revision',
        body: 'press it on the due day. It shows Done once logged, and the next date appears.',
        target: 'log-revision-button',
      },
    ],
  },
  {
    id: 'todo',
    title: 'To-do',
    route: '/todo',
    steps: [
      {
        id: 'todo-1',
        title: 'Today’s list',
        body: 'topics, subtopics and exam revisions and your own tasks due today.',
        target: 'todo-list',
      },
      {
        id: 'todo-2',
        title: 'To-do',
        body: 'Tick an item to mark it done.',
        target: 'todo-tick',
      },
      {
        id: 'todo-3',
        title: 'To-do',
        body: 'Add your own task, for any date.',
        target: 'todo-add-button',
      },
    ],
  },
  {
    id: 'exams',
    title: 'Exams',
    route: '/pts',
    steps: [
      {
        id: 'exams-1',
        title: 'Add an exam',
        body: 'enter the test name, type and date.',
        target: 'add-exam-button',
      },
      {
        id: 'exams-2',
        title: 'Upload schedule',
        body: 'add many tests from a file at once. For example, a PTS document.',
        target: 'upload-schedule-button',
      },
      {
        id: 'exams-3',
        title: 'Exams',
        body: 'Add topics under a test, then tick them as you study them. Their revisions follow.',
        target: 'exam-topics',
      },
      {
        id: 'exams-4',
        title: 'Exams',
        body: 'Mark a test completed when it’s over. Its revisions stop.',
        target: 'exam-completed-toggle',
      },
    ],
  },
  {
    id: 'classes',
    title: 'Classes',
    route: '/classes',
    steps: [
      {
        id: 'classes-1',
        title: 'Add a class',
        body: 'enter the day, time and subject. Its hours are used for your study split.',
        target: 'add-class-button',
      },
      {
        id: 'classes-2',
        title: 'Classes',
        body: 'Mark each class’s status once it has happened.',
        target: 'class-status',
      },
    ],
  },
  {
    id: 'ncert',
    title: 'NCERT',
    route: '/ncert',
    steps: [
      {
        id: 'ncert-1',
        title: 'NCERT',
        body: 'Tick each chapter as you finish it.',
        target: 'ncert-chapters',
      },
    ],
  },
  {
    id: 'groups',
    title: 'Groups',
    route: '/groups',
    steps: [
      {
        id: 'groups-1',
        title: 'Groups',
        body: 'Create a group, or join with a code.',
        target: 'create-group-button',
      },
      {
        id: 'groups-2',
        title: 'Groups',
        body: 'See who is studying now. You see names, avatars, and their total hours studied, not what they’re studying.',
        target: 'group-members',
      },
      {
        id: 'groups-3',
        title: 'Leaderboard',
        body: 'compare study hours with your group, for today, this week or this month.',
        target: 'group-leaderboard',
      },
      {
        id: 'groups-4',
        title: 'Wake-up',
        body: 'send a reminder to a group member who isn’t studying.',
        target: 'wakeup-button',
      },
    ],
  },
  {
    id: 'analytics',
    title: 'Analytics',
    route: '/analytics',
    steps: [
      {
        id: 'analytics-1',
        title: 'Analytics',
        body: 'Your study totals, by day, week and month.',
        target: 'analytics-totals',
      },
    ],
  },
  {
    id: 'notifications',
    title: 'Notifications',
    route: '/notifications',
    steps: [
      {
        id: 'notifications-1',
        title: 'Notifications',
        body: 'Your reminders and alerts appear here. Turn on alerts in Settings to get them on your phone.',
        target: 'notifications-list',
      },
    ],
  },
  {
    id: 'settings',
    title: 'Settings',
    route: '/settings',
    steps: [
      {
        id: 'settings-1',
        title: 'Time rules',
        body: 'set how your study hours are split for each class-hour range.',
        target: 'time-rules',
      },
      {
        id: 'settings-2',
        title: 'Revision gaps',
        body: 'set the days between revisions.',
        target: 'revision-gaps',
      },
      {
        id: 'settings-3',
        title: 'Notifications',
        body: 'turn alerts on or off for this device.',
        target: 'notifications-toggle',
      },
      {
        id: 'settings-4',
        title: 'Replay tour',
        body: 'run this tour again any time.',
        target: 'replay-tour-button',
      },
    ],
  },
  {
    id: 'finish',
    title: 'Finish',
    route: '/today',
    steps: [
      {
        id: 'finish-1',
        title: 'Finish',
        body: 'You’re all set. You can replay this tour from Settings.',
      },
    ],
  },
]
