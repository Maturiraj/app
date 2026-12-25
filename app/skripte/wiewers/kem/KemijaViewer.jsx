'use client'
import StructuredSkriptaViewer from '../shared/StructuredSkriptaViewer'
import { chemistryModules } from '../../data/kem/modules'

// Moduli se uvoze ovdje, a ne u ../../data.js, da se puni sadržaj učita tek kad
// učenik otvori kemiju (isti obrazac kao MatematikaViewer i EngleskiViewer).

// Tanki wrapper — puni prikaz je u ../shared/StructuredSkriptaViewer.jsx
// (izvučeno odavde jer je bilo ~99% generično, samo s "Kemija" hardkodirano).
export default function KemijaViewer({ subject, onBack }) {
  return (
    <StructuredSkriptaViewer
      subject={{ ...subject, modules: chemistryModules }}
      onBack={onBack}
      kicker="Prirodoslovno"
      tagline="Kompletna priprema za državnu maturu iz kemije. Temelji, reakcije, organska kemija i izračuni — od osnova do mature."
    />
  )
}
