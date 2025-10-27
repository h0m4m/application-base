import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { pathname } = request.nextUrl

  // Define route categories
  const authRoutes = ['/login', '/signup']
  const publicRoutes = ['/', ...authRoutes]
  const orgCreationRoute = '/create-organization'
  const protectedRoutes = ['/dashboard']

  // NOT LOGGED IN -> Auth pages only
  if (!user) {
    // Allow access to public routes
    if (publicRoutes.some(route => pathname.startsWith(route))) {
      return supabaseResponse
    }
    // Redirect to login for any other route
    return NextResponse.redirect(new URL('/login', request.url))
  }

  // LOGGED IN -> Check organization membership
  const { data: memberships } = await supabase
    .from('memberships')
    .select('organization_id')
    .eq('user_id', user.id)
    .limit(1)

  const hasOrganization = memberships && memberships.length > 0

  // LOGGED IN WITH ORG -> Can access everything
  if (hasOrganization) {
    // Redirect from auth pages and org creation to dashboard
    if (authRoutes.some(route => pathname === route) || pathname === orgCreationRoute) {
      return NextResponse.redirect(new URL('/dashboard', request.url))
    }
    return supabaseResponse
  }

  // LOGGED IN NO ORG -> Org creation and auth pages only
  if (!hasOrganization) {
    // Allow org creation page and auth pages
    if (pathname === orgCreationRoute || authRoutes.some(route => pathname === route)) {
      return supabaseResponse
    }
    // Redirect to org creation for any other route
    return NextResponse.redirect(new URL('/create-organization', request.url))
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
