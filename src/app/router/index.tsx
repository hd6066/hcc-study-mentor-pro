import { createHashRouter } from 'react-router-dom'
import { navItems } from '../nav'
import { AppShell } from '../../components/layout/AppShell'
import Dashboard from '../../pages/Dashboard'
import More from '../../pages/More'
import ModulePage from '../../pages/ModulePage'
import NotFound from '../../pages/NotFound'
import Profile from '../../pages/Profile'
import Settings from '../../pages/Settings'
import Syllabus from '../../pages/Syllabus'
import Tracker from '../../pages/Tracker'
import Planner from '../../pages/Planner'
import Mentor from '../../pages/Mentor'
import Practice from '../../pages/Practice'
import Revision from '../../pages/Revision'

const custom = ['/', '/settings', '/profile', '/syllabus', '/tracker', '/planner', '/revision', '/tests', '/mentor']

// Hash routing keeps deep links working inside the Capacitor Android WebView.
export const router = createHashRouter([
  {
    path: '/',
    element: <AppShell />,
    children: [
      { index: true, element: <Dashboard /> },
      { path: 'more', element: <More /> },
      { path: 'settings', element: <Settings /> },
      { path: 'profile', element: <Profile /> },
      { path: 'syllabus', element: <Syllabus /> },
      { path: 'tracker', element: <Tracker /> },
      { path: 'planner', element: <Planner /> },
      { path: 'revision', element: <Revision /> },
      { path: 'tests', element: <Practice /> },
      { path: 'mentor', element: <Mentor /> },
      ...navItems
        .filter((i) => !custom.includes(i.path))
        .map((item) => ({ path: item.path.slice(1), element: <ModulePage item={item} /> })),
      { path: '*', element: <NotFound /> },
    ],
  },
])
