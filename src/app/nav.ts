import {
  BarChart3, BookOpen, Brain, CalendarDays, ClipboardCheck, FileText, FolderOpen, Home,
  NotebookPen, RefreshCw, Settings, Timer, User,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

export interface NavItem {
  path: string
  label: string
  icon: LucideIcon
  description: string
  /** Shown in the mobile bottom bar; others live under "More". */
  primary: boolean
}

export const navItems: NavItem[] = [
  { path: '/', label: 'Home', icon: Home, description: "Today's study, progress and pending work.", primary: true },
  { path: '/syllabus', label: 'Syllabus', icon: BookOpen, description: 'Exam, paper, unit, topic and subtopic progress.', primary: true },
  { path: '/planner', label: 'Planner', icon: CalendarDays, description: 'Daily and weekly study plan with reasons.', primary: true },
  { path: '/analytics', label: 'Analytics', icon: BarChart3, description: 'Study hours, accuracy and topic mastery.', primary: true },
  { path: '/tracker', label: 'Study tracker', icon: Timer, description: 'Timed study sessions and focus history.', primary: false },
  { path: '/revision', label: 'Revision', icon: RefreshCw, description: 'Revision queue and revision history per topic.', primary: false },
  { path: '/tests', label: 'Practice tests', icon: ClipboardCheck, description: 'PYQ, topic tests and mock test records.', primary: false },
  { path: '/mistakes', label: 'Mistake notebook', icon: NotebookPen, description: 'Questions you got wrong and why.', primary: false },
  { path: '/mentor', label: 'AI mentor', icon: Brain, description: 'Recommendations based on your own records.', primary: false },
  { path: '/vault', label: 'Study vault', icon: FolderOpen, description: 'PDFs, notes, links and videos by topic.', primary: false },
  { path: '/reports', label: 'Reports', icon: FileText, description: 'Daily and weekly preparation reports.', primary: false },
  { path: '/profile', label: 'Profile', icon: User, description: 'Your account and exam profiles.', primary: false },
  { path: '/settings', label: 'Settings', icon: Settings, description: 'Theme, study hours and data options.', primary: false },
]
