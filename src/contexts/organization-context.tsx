'use client'

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { createClient } from '@/src/lib/supabase/client'
import type { User } from '@supabase/supabase-js'

export interface Organization {
  id: string
  name: string
  avatar_url: string | null
  created_at: string
}

export interface Membership {
  id: string
  organization_id: string
  user_id: string
  role: 'owner' | 'admin' | 'member'
  created_at: string
  organization: Organization
}

interface OrganizationContextType {
  user: User | null
  membership: Membership | null
  organization: Organization | null
  loading: boolean
  hasOrganization: boolean
  isOwner: boolean
  isAdmin: boolean
  updateOrganization: (updates: Partial<Organization>) => void
}

const OrganizationContext = createContext<OrganizationContextType | undefined>(undefined)

export function OrganizationProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [membership, setMembership] = useState<Membership | null>(null)
  const [organization, setOrganization] = useState<Organization | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const supabase = createClient()

    async function loadUserAndOrg() {
      try {
        // Get current user
        const { data: { user }, error: userError } = await supabase.auth.getUser()
        if (userError) throw userError

        setUser(user)

        if (user) {
          // Get user's organization membership
          const { data: memberships, error: membershipError } = await supabase
            .from('memberships')
            .select(`
              *,
              organization:organizations(*)
            `)
            .eq('user_id', user.id)
            .limit(1)
            .single()

          if (membershipError && membershipError.code !== 'PGRST116') {
            // PGRST116 is "no rows returned" - not an error for our use case
            console.error('Error loading membership:', membershipError)
          }

          if (memberships) {
            setMembership(memberships)
            setOrganization(memberships.organization as Organization)
          }
        }
      } catch (error) {
        console.error('Error loading user/org:', error)
      } finally {
        setLoading(false)
      }
    }

    loadUserAndOrg()

    // Subscribe to auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        loadUserAndOrg()
      } else {
        setUser(null)
        setMembership(null)
        setOrganization(null)
      }
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [])

  const updateOrganization = (updates: Partial<Organization>) => {
    setOrganization(prev => prev ? { ...prev, ...updates } : null)
  }

  return (
    <OrganizationContext.Provider
      value={{
        user,
        membership,
        organization,
        loading,
        hasOrganization: !!organization,
        isOwner: membership?.role === 'owner',
        isAdmin: membership?.role === 'admin' || membership?.role === 'owner',
        updateOrganization,
      }}
    >
      {children}
    </OrganizationContext.Provider>
  )
}

export function useOrganization() {
  const context = useContext(OrganizationContext)
  if (context === undefined) {
    throw new Error('useOrganization must be used within an OrganizationProvider')
  }
  return context
}
