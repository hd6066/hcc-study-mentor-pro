import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, it, expect, vi } from 'vitest'
import Dashboard from './index'

vi.mock('../../features/dashboard/hooks', () => ({
  useDashboard: () => ({
    isLoading: false, error: null, dataUpdatedAt: 1,
    data: { topics: [], sessions: [], tasks: [], revisions: [], attempts: [], studies: [], revisionIntervals: [1, 3, 7, 15, 30], dailyTargetMinutes: null, failed: [] },
  }),
}))

describe('Dashboard for a new user', () => {
  it('shows empty states, not invented numbers', () => {
    render(<MemoryRouter><Dashboard /></MemoryRouter>)
    expect(screen.getByText('No syllabus added yet')).toBeInTheDocument()
    expect(screen.getAllByText('No study sessions recorded yet').length).toBeGreaterThan(0)
    expect(screen.getByText('No test attempts recorded yet')).toBeInTheDocument()
    expect(screen.queryByText(/%$/)).toBeNull()
  })
})
