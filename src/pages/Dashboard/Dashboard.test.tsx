import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, it, expect } from 'vitest'
import Dashboard from './index'

describe('Dashboard', () => {
  it('shows empty states, not invented numbers, for a new user', () => {
    render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>,
    )
    expect(screen.getAllByText('No data yet')).toHaveLength(4)
    expect(screen.getByText('No study plan for today')).toBeInTheDocument()
  })
})
