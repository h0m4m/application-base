'use server'

import { createClient } from '@/src/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

export async function deleteAccount() {
  const supabase = await createClient()

  // Get current user
  const { data: { user }, error: userError } = await supabase.auth.getUser()

  if (userError || !user) {
    return { error: 'Not authenticated' }
  }

  try {
    // Delete user's profile
    const { error: profileError } = await supabase
      .from('profiles')
      .delete()
      .eq('id', user.id)

    if (profileError) {
      console.error('Profile deletion error:', profileError)
      // Continue even if profile deletion fails
    }

    // Delete user's memberships
    const { error: membershipError } = await supabase
      .from('memberships')
      .delete()
      .eq('user_id', user.id)

    if (membershipError) {
      console.error('Membership deletion error:', membershipError)
      // Continue even if membership deletion fails
    }

    // Sign out the user (this will trigger auth cleanup)
    const { error: signOutError } = await supabase.auth.signOut()

    if (signOutError) {
      return { error: 'Failed to sign out' }
    }

    return { success: true }
  } catch (error) {
    console.error('Account deletion error:', error)
    return { error: 'Failed to delete account' }
  }
}
