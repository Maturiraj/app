// app/api/agents/diagnostic/route.js
import { createServerClient } from '@supabase/ssr'
import { NextRequest, NextResponse } from 'next/server'
import { runAgent } from '@/lib/agent-core/runAgent'
import { isAgentApiEnabled } from '@/lib/config/featureFlags'

export async function POST(request) {
  if (!isAgentApiEnabled()) {
    return NextResponse.json(
      { error: 'AI agenti su privremeno nedostupni.', code: 'FEATURE_DISABLED' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  try {
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      { cookies: { getAll: () => request.cookies.getAll() } }
    )

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { testResults, progressData, learningPatterns } = await request.json()

    const result = await runAgent('diagnostic', {
      userId: user.id,
      testResults,
      progressData,
      learningPatterns,
      supabase,
    })

    return NextResponse.json(result)
  } catch (error) {
    console.error('Diagnostic error:', error)
    return NextResponse.json({ error: 'Zahtjev nije uspio. Pokušaj ponovno.', code: 'AGENT_ERROR' }, { status: 500 })
  }
}
