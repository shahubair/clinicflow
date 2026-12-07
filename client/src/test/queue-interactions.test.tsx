import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { QueueTable } from '../components/queue/QueueTable'
import type { QueueEntryRecord } from '../types'

const waitingEntry: QueueEntryRecord = {
  id: 'queue-id',
  doctorId: 'doctor-id',
  tokenNumber: 12,
  patientName: 'Queue Patient',
  phoneNumber: '1234567890',
  appointmentType: 'Walk-in',
  priority: 'NORMAL',
  waitingMinutes: 5,
  status: 'WAITING',
  queueDate: '2026-12-07',
  source: 'WALK_IN',
  doctorName: 'Dr. Example',
}

describe('queue actions', () => {
  it('offers the correct actions and dispatches status, priority, and transfer callbacks', async () => {
    const handlers = {
      onStartConsultation: vi.fn(),
      onCompleteConsultation: vi.fn(),
      onChangePriority: vi.fn(),
      onTransfer: vi.fn(),
      onCancel: vi.fn(),
      onHistory: vi.fn(),
    }
    const user = userEvent.setup()

    render(<QueueTable entries={[waitingEntry]} canChangePriority canTransfer {...handlers} />)

    await user.click(screen.getAllByRole('button', { name: 'Actions for token 012' })[0])
    await user.click(screen.getAllByRole('menuitem', { name: 'Start Consultation' })[0])
    expect(handlers.onStartConsultation).toHaveBeenCalledWith(waitingEntry)

    await user.click(screen.getAllByRole('button', { name: 'Actions for token 012' })[0])
    await user.click(screen.getAllByRole('menuitem', { name: 'Change Priority' })[0])
    expect(handlers.onChangePriority).toHaveBeenCalledWith(waitingEntry)

    await user.click(screen.getAllByRole('button', { name: 'Actions for token 012' })[0])
    await user.click(screen.getAllByRole('menuitem', { name: 'Transfer Patient' })[0])
    expect(handlers.onTransfer).toHaveBeenCalledWith(waitingEntry)
  })

  it('renders a queue empty state and hides staff-only actions for doctor users', async () => {
    const onTransfer = vi.fn()
    const onChangePriority = vi.fn()
    const user = userEvent.setup()

    const { rerender } = render(
      <QueueTable
        entries={[]}
        canChangePriority={false}
        canTransfer={false}
        onStartConsultation={vi.fn()}
        onCompleteConsultation={vi.fn()}
        onChangePriority={onChangePriority}
        onTransfer={onTransfer}
        onCancel={vi.fn()}
        onHistory={vi.fn()}
      />,
    )
    expect(screen.getByText('Queue is clear')).toBeInTheDocument()

    rerender(
      <QueueTable
        entries={[waitingEntry]}
        canChangePriority={false}
        canTransfer={false}
        onStartConsultation={vi.fn()}
        onCompleteConsultation={vi.fn()}
        onChangePriority={onChangePriority}
        onTransfer={onTransfer}
        onCancel={vi.fn()}
        onHistory={vi.fn()}
      />,
    )
    await user.click(screen.getAllByRole('button', { name: 'Actions for token 012' })[0])
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual(['Start Consultation', 'Cancel Entry'])
    expect(onTransfer).not.toHaveBeenCalled()
    expect(onChangePriority).not.toHaveBeenCalled()
  })
})
