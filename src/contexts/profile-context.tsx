'use client'

import * as React from 'react'
import { createClient } from '@/src/lib/supabase/client'
import type { User } from '@supabase/supabase-js'

interface Profile {
  full_name: string | null
  avatar_url: string | null
  language: string | null
}

interface ProfileContextValue {
  profile: Profile | null
  setProfile: React.Dispatch<React.SetStateAction<Profile | null>>
  fullName: string
  setFullName: React.Dispatch<React.SetStateAction<string>>
  language: string
  setLanguage: React.Dispatch<React.SetStateAction<string>>
}

const ProfileContext = React.createContext<ProfileContextValue | undefined>(undefined)

export function ProfileProvider({
  children,
  user
}: {
  children: React.ReactNode
  user: User | null
}) {
  const [profile, setProfile] = React.useState<Profile | null>(null)
  const [fullName, setFullName] = React.useState("")
  const [language, setLanguage] = React.useState("en")

  React.useEffect(() => {
    if (!user) return

    const supabase = createClient()

    async function loadProfile() {
      const { data } = await supabase
        .from('profiles')
        .select('full_name, avatar_url, language')
        .eq('id', user!.id)
        .single()

      if (data) {
        setProfile(data)
        setFullName(data.full_name || '')
        const lang = data.language || 'en'
        setLanguage(lang)
        // Update html attributes
        document.documentElement.lang = lang
        document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
      }
    }

    loadProfile()
  }, [user])

  return (
    <ProfileContext.Provider value={{ profile, setProfile, fullName, setFullName, language, setLanguage }}>
      {children}
    </ProfileContext.Provider>
  )
}

export function useProfile() {
  const context = React.useContext(ProfileContext)
  if (context === undefined) {
    throw new Error('useProfile must be used within a ProfileProvider')
  }
  return context
}
