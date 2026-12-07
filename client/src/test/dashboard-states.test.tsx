import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { ActivityFeed } from '../components/dashboard/ActivityFeed'
import { AppointmentSchedule } from '../components/dashboard/AppointmentSchedule'
import { DoctorAvailability } from '../components/dashboard/DoctorAvailability'
import { WaitingQueue } from '../components/dashboard/WaitingQueue'

describe('dashboard panel states', () => {
  it('renders loading, empty, and error states for schedule and queue', () => {
    const { rerender } = render(
      <AppointmentSchedule appointments={[]} isLoading timeZone="UTC" error="" />,
      { wrapper: MemoryRouter },
    )
    expect(screen.getByRole('status')).toHaveTextContent('Loading')

    rerender(<AppointmentSchedule appointments={[]} isLoading={false} timeZone="UTC" error="" />)
    expect(screen.getByText('No appointments scheduled for today.')).toBeInTheDocument()

    rerender(<AppointmentSchedule appointments={[]} isLoading={false} timeZone="UTC" error="Schedule unavailable." />)
    expect(screen.getByRole('alert')).toHaveTextContent('Schedule unavailable.')

    rerender(<WaitingQueue queue={[]} waitingCount={0} isLoading error="" />)
    expect(screen.getByRole('status')).toHaveTextContent('Loading')

    rerender(<WaitingQueue queue={[]} waitingCount={0} isLoading={false} error="" />)
    expect(screen.getByText('No patients are currently in the queue.')).toBeInTheDocument()

    rerender(<WaitingQueue queue={[]} waitingCount={0} isLoading={false} error="Queue API error" />)
    expect(screen.getByRole('alert')).toHaveTextContent('Queue API error')
  })

  it('renders loading, empty, and error states for doctor and activity panels', () => {
    const { rerender } = render(<DoctorAvailability doctors={[]} isLoading error="" />, {
      wrapper: MemoryRouter,
    })
    expect(screen.getByRole('status')).toHaveTextContent('Loading')

    rerender(<DoctorAvailability doctors={[]} isLoading={false} error="" />)
    expect(screen.getByText('No doctors have been added to this clinic.')).toBeInTheDocument()

    rerender(<DoctorAvailability doctors={[]} isLoading={false} error="Doctor API error" />)
    expect(screen.getByRole('alert')).toHaveTextContent('temporarily unavailable')

    rerender(<ActivityFeed items={[]} isLoading={false} error="" timeZone="UTC" />)
    expect(screen.getByText('No queue activity recorded today.')).toBeInTheDocument()

    rerender(<ActivityFeed items={[]} isLoading={false} error="Activity API error" timeZone="UTC" />)
    expect(screen.getByRole('alert')).toHaveTextContent('Activity API error')
  })
})
