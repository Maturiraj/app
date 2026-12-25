// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import KemijaViewer from '@/app/skripte/wiewers/kem/KemijaViewer'
import { SKRIPTE } from '@/app/skripte/data'
import { chemistryModules } from '@/app/skripte/data/kem/modules'

afterEach(cleanup)

describe('KemijaViewer', () => {
  it('prikazuje izrađene module, a ne samo popis tema iz kataloga', () => {
    const subject = SKRIPTE.find((s) => s.id === 'kem')
    render(<KemijaViewer subject={subject} onBack={() => {}} />)

    expect(chemistryModules[0]._chapters.length).toBeGreaterThan(0)
    for (const { title } of chemistryModules) {
      expect(screen.getAllByText(title).length).toBeGreaterThan(0)
    }
  })
})
