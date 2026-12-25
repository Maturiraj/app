'use client'

import FamilyManager from '@/components/obitelj/FamilyManager'
import { PCard } from '@/components/roditelji/ui'
import { useParentContext } from '@/lib/roditelji/parentContext'

export default function PoveziPage() {
  const { refetch } = useParentContext()
  return (
    <div style={{ maxWidth: 520, margin: '0 auto', padding: '24px 16px' }}>
      <h1 style={{ fontSize: 24, fontWeight: 900, color: 'var(--text)', marginBottom: 16 }}>Obiteljski račun</h1>
      <PCard><FamilyManager onChange={refetch} /></PCard>
    </div>
  )
}
