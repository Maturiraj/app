import { callFamilyRpc, familyJson } from '@/lib/family/api'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

// POST /api/family/invites — novi poziv; token se vraća samo u ovom odgovoru.
export async function POST() {
  return callFamilyRpc('create_family_invite')
}

// DELETE /api/family/invites?id=
export async function DELETE(request) {
  const id = new URL(request.url).searchParams.get('id') || ''
  if (!UUID.test(id)) return familyJson({ error: 'Neispravan poziv.' }, 400)
  return callFamilyRpc('cancel_family_invite', { p_invite_id: id })
}
