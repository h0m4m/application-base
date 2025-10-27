'use server'

import { createClient } from '@/src/lib/supabase/server'
import { createAdminClient } from '@/src/lib/supabase/admin'

export async function inviteMembers(emails: string[], role: 'admin' | 'member', organizationId: string) {
  const supabase = await createClient()

  // Get current user to verify they have access
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return { error: 'Unauthorized' }
  }

  // Verify user is owner or admin of the organization
  const { data: membership } = await supabase
    .from('memberships')
    .select('role')
    .eq('user_id', user.id)
    .eq('organization_id', organizationId)
    .single()

  if (!membership || (membership.role !== 'owner' && membership.role !== 'admin')) {
    return { error: 'Only owners and admins can invite members' }
  }

  // Use admin client for operations
  const adminClient = createAdminClient()

  let successful = 0
  let failed = 0
  let alreadyInOrg = 0
  const errors: string[] = []

  for (const email of emails) {
    try {
      // Check if user exists by trying to get user by email
      const { data: existingUsers, error: listError } = await adminClient.auth.admin.listUsers()

      if (listError) {
        console.error('Error listing users:', listError)
        errors.push(`${email}: Failed to check existing users`)
        failed++
        continue
      }

      const existingUser = existingUsers.users.find(u => u.email === email)

      if (existingUser) {
        // User exists - check if already in this organization
        const { data: existingMembership } = await supabase
          .from('memberships')
          .select('id')
          .eq('user_id', existingUser.id)
          .eq('organization_id', organizationId)
          .single()

        if (existingMembership) {
          alreadyInOrg++
          continue
        }

        // Add existing user to organization
        const { error: membershipError } = await supabase
          .from('memberships')
          .insert({
            user_id: existingUser.id,
            organization_id: organizationId,
            role: role,
          })

        if (membershipError) {
          console.error('Error adding membership:', membershipError)
          errors.push(`${email}: Failed to add to organization`)
          failed++
        } else {
          successful++
        }
      } else {
        // User doesn't exist - send invite
        const { error: inviteError } = await adminClient.auth.admin.inviteUserByEmail(email, {
          data: {
            organization_id: organizationId,
            role: role,
          },
          redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/accept-invite`,
        })

        if (inviteError) {
          console.error('Invite error for', email, ':', inviteError)
          errors.push(`${email}: ${inviteError.message}`)
          failed++
        } else {
          successful++
        }
      }
    } catch (error) {
      console.error('Error processing', email, ':', error)
      errors.push(`${email}: ${error instanceof Error ? error.message : 'Unknown error'}`)
      failed++
    }
  }

  let message = ''
  if (successful > 0) {
    message += `Successfully invited ${successful} member${successful > 1 ? 's' : ''}`
  }
  if (alreadyInOrg > 0) {
    message += `${message ? '. ' : ''}${alreadyInOrg} already in organization`
  }
  if (failed > 0) {
    message += `${message ? '. ' : ''}Failed to invite ${failed}`
  }

  return {
    successful,
    failed,
    alreadyInOrg,
    message: message || 'No invitations sent',
    error: failed > 0 && successful === 0 ? errors[0] : undefined
  }
}

export async function getMemberEmails(userIds: string[]) {
  const supabase = await createClient()

  // Get current user to verify they have access
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return { error: 'Unauthorized' }
  }

  // Verify user belongs to an organization
  const { data: membership } = await supabase
    .from('memberships')
    .select('organization_id')
    .eq('user_id', user.id)
    .single()

  if (!membership) {
    return { error: 'Not a member of any organization' }
  }

  // Get all memberships for the same organization to get user IDs
  const { data: orgMembers } = await supabase
    .from('memberships')
    .select('user_id')
    .eq('organization_id', membership.organization_id)

  const validUserIds = orgMembers?.map(m => m.user_id) || []

  // Only return emails for users in the same organization
  const filteredUserIds = userIds.filter(id => validUserIds.includes(id))

  // We can't directly query auth.users, so we need a database function
  // For now, return empty emails and we'll need to create a Postgres function
  const emails: Record<string, string | null> = {}

  for (const userId of filteredUserIds) {
    // This would require a Postgres function to fetch from auth.users
    emails[userId] = null
  }

  return { emails }
}
