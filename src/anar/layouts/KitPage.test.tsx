import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import KitPage from './KitPage'

let scrollTo: ReturnType<typeof vi.spyOn>
beforeEach(() => {
  scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
})
afterEach(() => scrollTo.mockRestore())

function Buttons() {
  const navigate = useNavigate()
  return (
    <>
      <button onClick={() => navigate('/bestallning/plats/1')}>klar</button>
      <button onClick={() => navigate('/catering?skickad=1')}>samma sida, ny sökning</button>
      <button onClick={() => navigate('#t=1')}>samma sida, ny hash</button>
      <button onClick={() => navigate('/bestall', { replace: true })}>ersätt</button>
      <button onClick={() => navigate(-1)}>tillbaka</button>
    </>
  )
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={['/start', path]} initialIndex={1}>
      <Routes>
        <Route element={<KitPage />}>
          <Route path="catering" element={<Buttons />} />
          <Route path="bestall" element={<Buttons />} />
          <Route path="bestallning/:plats/:id" element={<Buttons />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}

describe('KitPage', () => {
  it('starts a new page from the top when the guest moves on, for example to "Tack! Beställningen är mottagen" after paying', async () => {
    renderAt('/catering')
    expect(scrollTo).not.toHaveBeenCalled() // första sidan: webbläsaren avgör
    await userEvent.click(screen.getByText('klar'))
    expect(scrollTo).toHaveBeenCalledTimes(1)
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'instant' })
  })

  it('also starts from the top when the page is replaced instead of pushed', async () => {
    renderAt('/catering')
    await userEvent.click(screen.getByText('ersätt'))
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'instant' })
  })

  it('leaves the scroll alone when only the search or the hash changes: it is the same page', async () => {
    renderAt('/catering')
    await userEvent.click(screen.getByText('samma sida, ny sökning'))
    await userEvent.click(screen.getByText('samma sida, ny hash'))
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('leaves the scroll to the browser on back, which remembers where the guest stood', async () => {
    renderAt('/catering')
    await userEvent.click(screen.getByText('klar'))
    scrollTo.mockClear()
    await act(async () => {
      await userEvent.click(screen.getByText('tillbaka'))
    })
    expect(screen.getByText('klar')).toBeInTheDocument()
    expect(scrollTo).not.toHaveBeenCalled()
  })
})
