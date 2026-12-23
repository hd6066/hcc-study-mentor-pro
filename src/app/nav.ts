import {
  BarChart3, BookOpen, Brain, CalendarDays, ClipboardCheck, FileText, FolderOpen, Home,
  NotebookPen, RefreshCw, Settings, Timer, User,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

export interface NavItem {
  id: 'home' | 'syllabus' | 'planner' | 'analytics' | 'tracker' | 'revision' | 'tests' | 'mistakes' | 'mentor' | 'vault' | 'reports' | 'profile' | 'settings'
  path: string
  icon: LucideIcon
  /** Shown in the mobile bottom bar; others live under "More". */
  primary: boolean
}

export const navItems: NavItem[] = [
  { id: 'home', path: '/', icon: Home, primary: true },
  { id: 'syllabus', path: '/syllabus', icon: BookOpen, primary: true },
  { id: 'planner', path: '/planner', icon: CalendarDays, primary: true },
  { id: 'analytics', path: '/analytics', icon: BarChart3, primary: true },
  { id: 'tracker', path: '/tracker', icon: Timer, primary: false },
  { id: 'revision', path: '/revision', icon: RefreshCw, primary: false },
  { id: 'tests', path: '/tests', icon: ClipboardCheck, primary: false },
  { id: 'mistakes', path: '/mistakes', icon: NotebookPen, primary: false },
  { id: 'mentor', path: '/mentor', icon: Brain, primary: false },
  { id: 'vault', path: '/vault', icon: FolderOpen, primary: false },
  { id: 'reports', path: '/reports', icon: FileText, primary: false },
  { id: 'profile', path: '/profile', icon: User, primary: false },
  { id: 'settings', path: '/settings', icon: Settings, primary: false },
]
