import { createClient } from '@/src/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')

  if (code) {
    const supabase = await createClient()
    const { error, data } = await supabase.auth.exchangeCodeForSession(code)

    if (!error && data.user) {
      // Check if user has an organization, redirect accordingly
      const { data: memberships } = await supabase
        .from('memberships')
        .select('organization_id')
        .eq('user_id', data.user.id)
        .limit(1)

      const hasOrganization = memberships && memberships.length > 0
      const redirectTo = hasOrganization ? '/dashboard' : '/create-organization'

      return NextResponse.redirect(`${origin}${redirectTo}`)
    }
  }

  // Return the user to an error page with instructions
  return NextResponse.redirect(`${origin}/login?error=auth_callback_error`)
}
