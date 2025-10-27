"use client"

import * as React from "react"
import {
  Bell,
  CircleArrowUp,
  Loader,
  Settings,
  Settings2,
  Users,
  UserPlus,
  X,
  Plus,
  Mail,
} from "lucide-react"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogHeader,
  DialogFooter,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarSeparator,
} from "@/components/ui/sidebar"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { useOrganization } from "@/src/contexts/organization-context"
import { createClient } from "@/src/lib/supabase/client"
import { toast } from "sonner"
import { deleteAccount } from "@/src/app/actions/account"
import { inviteMembers } from "@/src/app/actions/members"
import {
  ImageCrop,
  ImageCropContent,
  ImageCropApply,
  ImageCropReset,
} from "@/components/ui/image-crop"
import { useProfile } from "@/src/contexts/profile-context"
import { MultiEmailInput } from "@/components/ui/multi-email-input"
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription, EmptyContent } from "@/components/ui/empty"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

const settingsSections = {
  account: (userName: string) => [
    { name: userName, id: "profile", iconType: "avatar" as const },
    { name: "Preferences", icon: Settings2, id: "preferences" },
    { name: "Notifications", icon: Bell, id: "notifications" },
  ],
  organization: [
    { name: "General", icon: Settings, id: "general" },
    { name: "Members", icon: Users, id: "members" },
  ],
  billing: [
    { name: "Upgrade Plan", icon: CircleArrowUp, id: "upgrade" },
  ],
}

export function SettingsDialog({
  open,
  onOpenChange,
  initialSection = "profile",
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialSection?: string
}) {
  const [activeSection, setActiveSection] = React.useState(initialSection)

  // Update active section when initialSection changes
  React.useEffect(() => {
    if (open) {
      setActiveSection(initialSection)
    }
  }, [open, initialSection])
  const { profile, setProfile, fullName, setFullName, language, setLanguage } = useProfile()
  const nameDebounceRef = React.useRef<NodeJS.Timeout | null>(null)
  const [isLoggingOut, setIsLoggingOut] = React.useState(false)
  const [emailDialogOpen, setEmailDialogOpen] = React.useState(false)
  const [newEmail, setNewEmail] = React.useState("")
  const [isChangingEmail, setIsChangingEmail] = React.useState(false)
  const [passwordDialogOpen, setPasswordDialogOpen] = React.useState(false)
  const [isResettingPassword, setIsResettingPassword] = React.useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false)
  const [deleteConfirmation, setDeleteConfirmation] = React.useState("")
  const [isDeleting, setIsDeleting] = React.useState(false)
  const [avatarFile, setAvatarFile] = React.useState<File | null>(null)
  const [avatarDialogOpen, setAvatarDialogOpen] = React.useState(false)
  const [isRemovingAvatar, setIsRemovingAvatar] = React.useState(false)
  const [isCroppingAvatar, setIsCroppingAvatar] = React.useState(false)
  const fileInputRef = React.useRef<HTMLInputElement>(null)

  // Organization states
  const [orgLogoFile, setOrgLogoFile] = React.useState<File | null>(null)
  const [orgLogoDialogOpen, setOrgLogoDialogOpen] = React.useState(false)
  const [isRemovingOrgLogo, setIsRemovingOrgLogo] = React.useState(false)
  const [isCroppingOrgLogo, setIsCroppingOrgLogo] = React.useState(false)
  const [orgName, setOrgName] = React.useState("")
  const orgLogoInputRef = React.useRef<HTMLInputElement>(null)
  const orgNameDebounceRef = React.useRef<NodeJS.Timeout | null>(null)

  // People section states
  const [inviteDialogOpen, setInviteDialogOpen] = React.useState(false)
  const [inviteEmails, setInviteEmails] = React.useState<string[]>([])
  const [inviteEmailInput, setInviteEmailInput] = React.useState('')
  const [showEmailSuggestion, setShowEmailSuggestion] = React.useState(false)
  const [inviteRole, setInviteRole] = React.useState<'admin' | 'member'>('member')
  const [isSendingInvites, setIsSendingInvites] = React.useState(false)
  const [members, setMembers] = React.useState<Array<{
    id: string
    user_id: string
    role: 'owner' | 'admin' | 'member'
    profile: {
      full_name: string | null
      avatar_url: string | null
    } | null
    user: {
      email: string | null
    } | null
  }>>([])
  const [loadingMembers, setLoadingMembers] = React.useState(false)

  const { user, organization, isOwner, isAdmin, updateOrganization } = useOrganization()

  const userAvatar = profile?.avatar_url || undefined
  const userName = fullName || user?.email?.split('@')[0] || 'User'
  const orgLogo = organization?.avatar_url || undefined
  const organizationName = organization?.name || 'Organization'

  // Initialize org name from organization
  React.useEffect(() => {
    if (organization?.name) {
      setOrgName(organization.name)
    }
  }, [organization?.name])

  // Load members when members section is active (only once)
  const hasLoadedMembers = React.useRef(false)

  React.useEffect(() => {
    if (activeSection === 'members' && organization && !hasLoadedMembers.current) {
      loadMembers()
      hasLoadedMembers.current = true
    }
  }, [activeSection, organization])

  const loadMembers = async () => {
    if (!organization) return

    try {
      setLoadingMembers(true)
      const supabase = createClient()

      // Fetch memberships
      const { data: membershipsData, error: membershipsError } = await supabase
        .from('memberships')
        .select('id, user_id, role, created_at')
        .eq('organization_id', organization.id)
        .order('created_at', { ascending: true })

      if (membershipsError) throw membershipsError

      if (!membershipsData || membershipsData.length === 0) {
        setMembers([])
        return
      }

      // Fetch profiles for all members
      const userIds = membershipsData.map(m => m.user_id)
      const { data: profilesData } = await supabase
        .from('profiles')
        .select('id, full_name, avatar_url')
        .in('id', userIds)

      // Fetch user emails using the database function
      const { data: emailsData, error: emailsError } = await supabase
        .rpc('get_user_emails', { user_ids: userIds })

      if (emailsError) {
        console.error('Error fetching emails:', emailsError)
      }

      // Combine the data
      const membersWithProfiles = membershipsData.map((member) => {
        const profile = profilesData?.find(p => p.id === member.user_id) || null
        const emailData = emailsData?.find((e: any) => e.id === member.user_id)

        return {
          ...member,
          profile,
          user: {
            email: emailData?.email || null
          }
        }
      })

      setMembers(membersWithProfiles)
    } catch (error) {
      console.error('Error loading members:', error)
      toast.error('Failed to load members')
    } finally {
      setLoadingMembers(false)
    }
  }

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      setAvatarFile(file)
      setAvatarDialogOpen(true)
    }
  }

  const handleAvatarCrop = async (croppedImage: string) => {
    if (!user) return

    try {
      setIsCroppingAvatar(true)
      const supabase = createClient()

      // Convert base64 to blob
      const response = await fetch(croppedImage)
      const blob = await response.blob()

      // Delete old avatar if exists
      if (profile?.avatar_url) {
        try {
          const oldPath = profile.avatar_url.split('/uploads/')[1]?.split('?')[0]
          if (oldPath) {
            await supabase.storage.from('uploads').remove([oldPath])
          }
        } catch (e) {
          console.log('Could not delete old avatar:', e)
        }
      }

      // Upload to Supabase Storage with unique filename
      const timestamp = Date.now()
      const filePath = `avatars/users/${user.id}/${timestamp}.png`
      const { error: uploadError } = await supabase.storage
        .from('uploads')
        .upload(filePath, blob, {
          cacheControl: '3600',
          upsert: false
        })

      if (uploadError) throw uploadError

      // Get public URL
      const { data: { publicUrl } } = supabase.storage
        .from('uploads')
        .getPublicUrl(filePath)

      // Update profile
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ avatar_url: publicUrl })
        .eq('id', user.id)

      if (updateError) throw updateError

      // Update local state
      setProfile(prev => prev ? { ...prev, avatar_url: publicUrl } : null)
      setAvatarDialogOpen(false)
      setAvatarFile(null)
      toast.success('Avatar updated successfully')
    } catch (error) {
      console.error('Avatar update error:', error)
      toast.error('Failed to update avatar')
    } finally {
      setIsCroppingAvatar(false)
    }
  }

  const handleRemoveAvatar = async () => {
    if (!user) return

    try {
      setIsRemovingAvatar(true)
      const supabase = createClient()

      // Update profile to remove avatar
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ avatar_url: null })
        .eq('id', user.id)

      if (updateError) throw updateError

      setProfile(prev => prev ? { ...prev, avatar_url: null } : null)
      toast.success('Avatar removed successfully')
    } catch (error) {
      console.error('Avatar removal error:', error)
      toast.error('Failed to remove avatar')
    } finally {
      setIsRemovingAvatar(false)
    }
  }

  const handleNameChange = async (newName: string) => {
    setFullName(newName)

    // Clear existing timeout
    if (nameDebounceRef.current) {
      clearTimeout(nameDebounceRef.current)
    }

    // Set new timeout for auto-save
    nameDebounceRef.current = setTimeout(async () => {
      if (!user) return

      try {
        const supabase = createClient()

        const { error } = await supabase
          .from('profiles')
          .update({ full_name: newName })
          .eq('id', user.id)

        if (error) throw error

        setProfile(prev => prev ? { ...prev, full_name: newName } : null)
      } catch (error) {
        console.error('Name update error:', error)
        toast.error('Failed to update name')
      }
    }, 1000) // 1 second debounce
  }

  const handleLanguageChange = async (newLanguage: string) => {
    if (!user) return

    try {
      const supabase = createClient()

      const { error } = await supabase
        .from('profiles')
        .update({ language: newLanguage })
        .eq('id', user.id)

      if (error) throw error

      setLanguage(newLanguage)
      setProfile(prev => prev ? { ...prev, language: newLanguage } : null)

      // Update html attributes
      document.documentElement.lang = newLanguage
      document.documentElement.dir = newLanguage === 'ar' ? 'rtl' : 'ltr'

      toast.success('Language updated successfully')
    } catch (error) {
      console.error('Language update error:', error)
      toast.error('Failed to update language')
    }
  }

  const handleChangeEmail = async () => {
    if (!newEmail || !newEmail.includes('@')) {
      toast.error('Please enter a valid email address')
      return
    }

    try {
      setIsChangingEmail(true)
      const supabase = createClient()
      const { error } = await supabase.auth.updateUser({
        email: newEmail,
      })

      if (error) throw error

      toast.success('Check your email to confirm the change')
      setEmailDialogOpen(false)
      setNewEmail("")
    } catch (error) {
      console.error('Email change error:', error)
      toast.error('Failed to initiate email change')
    } finally {
      setIsChangingEmail(false)
    }
  }

  const handleResetPassword = async () => {
    if (!user?.email) return

    try {
      setIsResettingPassword(true)
      const supabase = createClient()
      const { error } = await supabase.auth.resetPasswordForEmail(user.email, {
        redirectTo: `${window.location.origin}/reset-password`,
      })

      if (error) throw error

      toast.success('Password reset email sent')
      setPasswordDialogOpen(false)
    } catch (error) {
      console.error('Password reset error:', error)
      toast.error('Failed to send password reset email')
    } finally {
      setIsResettingPassword(false)
    }
  }

  const handleLogout = async () => {
    try {
      setIsLoggingOut(true)
      const supabase = createClient()
      const { error } = await supabase.auth.signOut()

      if (error) throw error

      window.location.href = '/login'
    } catch (error) {
      console.error('Logout error:', error)
      toast.error('Failed to sign out')
      setIsLoggingOut(false)
    }
  }

  const handleDeleteAccount = async () => {
    if (deleteConfirmation !== 'I want to delete my account') {
      toast.error('Please type the confirmation text correctly')
      return
    }

    if (!user) return

    try {
      setIsDeleting(true)

      const result = await deleteAccount()

      if (result.error) {
        toast.error(result.error)
        setIsDeleting(false)
        return
      }

      toast.success('Account deleted successfully')
      window.location.href = '/login'
    } catch (error) {
      console.error('Delete account error:', error)
      toast.error('Failed to delete account')
      setIsDeleting(false)
    }
  }

  // Organization handlers
  const handleOrgLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      setOrgLogoFile(file)
      setOrgLogoDialogOpen(true)
    }
  }

  const handleOrgLogoCrop = async (croppedImage: string) => {
    if (!organization) return

    try {
      setIsCroppingOrgLogo(true)
      const supabase = createClient()

      // Convert base64 to blob
      const response = await fetch(croppedImage)
      const blob = await response.blob()

      // Delete old logo if exists
      if (organization.avatar_url) {
        try {
          const oldPath = organization.avatar_url.split('/uploads/')[1]?.split('?')[0]
          if (oldPath) {
            await supabase.storage.from('uploads').remove([oldPath])
          }
        } catch (e) {
          console.log('Could not delete old logo:', e)
        }
      }

      // Upload to Supabase Storage with unique filename
      const timestamp = Date.now()
      const filePath = `avatars/organizations/${organization.id}/${timestamp}.png`
      const { error: uploadError } = await supabase.storage
        .from('uploads')
        .upload(filePath, blob, {
          cacheControl: '3600',
          upsert: false
        })

      if (uploadError) throw uploadError

      // Get public URL
      const { data: { publicUrl } } = supabase.storage
        .from('uploads')
        .getPublicUrl(filePath)

      // Update organization
      const { error: updateError } = await supabase
        .from('organizations')
        .update({ avatar_url: publicUrl })
        .eq('id', organization.id)

      if (updateError) throw updateError

      // Update local state immediately
      updateOrganization({ avatar_url: publicUrl })
      setOrgLogoDialogOpen(false)
      setOrgLogoFile(null)
    } catch (error) {
      console.error('Logo update error:', error)
      toast.error('Failed to update logo')
    } finally {
      setIsCroppingOrgLogo(false)
    }
  }

  const handleRemoveOrgLogo = async () => {
    if (!organization) return

    try {
      setIsRemovingOrgLogo(true)
      const supabase = createClient()

      // Update organization to remove logo
      const { error: updateError } = await supabase
        .from('organizations')
        .update({ avatar_url: null })
        .eq('id', organization.id)

      if (updateError) throw updateError

      // Update local state immediately
      updateOrganization({ avatar_url: null })
    } catch (error) {
      console.error('Logo removal error:', error)
      toast.error('Failed to remove logo')
    } finally {
      setIsRemovingOrgLogo(false)
    }
  }

  const handleOrgNameChange = async (newName: string) => {
    setOrgName(newName)

    // Clear existing timeout
    if (orgNameDebounceRef.current) {
      clearTimeout(orgNameDebounceRef.current)
    }

    // Set new timeout for auto-save
    orgNameDebounceRef.current = setTimeout(async () => {
      if (!organization) return

      try {
        const supabase = createClient()

        const { error } = await supabase
          .from('organizations')
          .update({ name: newName })
          .eq('id', organization.id)

        if (error) throw error

        // Update local state immediately
        updateOrganization({ name: newName })
      } catch (error) {
        console.error('Name update error:', error)
        toast.error('Failed to update organization name')
      }
    }, 1000) // 1 second debounce
  }

  const isValidEmail = (email: string) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    return emailRegex.test(email)
  }

  const handleSendInvites = async () => {
    if (!organization || inviteEmails.length === 0) return

    try {
      setIsSendingInvites(true)

      const result = await inviteMembers(inviteEmails, inviteRole, organization.id)

      if (result.error) {
        console.error('Invite error:', result.error)
        toast.error(result.error)
        return
      }

      if (result.successful && result.successful > 0) {
        toast.success(result.message)
        setInviteDialogOpen(false)
        setInviteEmails([])
        setInviteEmailInput('')
        setInviteRole('member')
        loadMembers()
      } else if (result.failed && result.failed > 0) {
        toast.error(result.message || 'Failed to send invitations')
      }
    } catch (error) {
      console.error('Error sending invites:', error)
      toast.error(error instanceof Error ? error.message : 'Failed to send invitations')
    } finally {
      setIsSendingInvites(false)
    }
  }

  const handleRoleChange = async (memberUserId: string, newRole: 'admin' | 'member') => {
    if (!organization) return

    try {
      const supabase = createClient()

      const { error } = await supabase
        .from('memberships')
        .update({ role: newRole })
        .eq('organization_id', organization.id)
        .eq('user_id', memberUserId)

      if (error) throw error

      // Update local state
      setMembers((prev) =>
        prev.map((m) =>
          m.user_id === memberUserId ? { ...m, role: newRole } : m
        )
      )

      toast.success('Role updated successfully')
    } catch (error) {
      console.error('Error updating role:', error)
      toast.error('Failed to update role')
    }
  }

  const renderMembersSection = () => (
    <div className="space-y-12">
      <div className="space-y-6">
        <div className="flex items-center justify-between pt-4">
          <h2 className="text-base font-medium">Members</h2>
          {(isOwner || isAdmin) && (
            <Button size="sm" onClick={() => setInviteDialogOpen(true)}>
              <Plus className="size-4" />
              Add member
            </Button>
          )}
        </div>

        {loadingMembers ? (
          <div className="flex items-center justify-center py-12">
            <Loader className="size-8 animate-spin text-muted-foreground" />
          </div>
        ) : members.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Users className="size-6" />
              </EmptyMedia>
              <EmptyTitle>No members found</EmptyTitle>
              <EmptyDescription>
                Get started by inviting team members to your organization.
              </EmptyDescription>
            </EmptyHeader>
            {(isOwner || isAdmin) && (
              <EmptyContent>
                <Button onClick={() => setInviteDialogOpen(true)}>
                  <Plus className="size-4" />
                  Add member
                </Button>
              </EmptyContent>
            )}
          </Empty>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>User</TableHead>
                <TableHead className="w-[200px]">Role</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {members.map((member) => {
                const memberName = member.profile?.full_name || member.user?.email?.split('@')[0] || 'User'
                const memberEmail = member.user?.email || 'No email'

                return (
                  <TableRow key={member.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="size-8 rounded-full">
                          <AvatarImage
                            src={member.profile?.avatar_url || undefined}
                            alt={memberName}
                          />
                          <AvatarFallback className="rounded-full text-xs">
                            {memberName.charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{memberName}</p>
                          <p className="text-sm text-muted-foreground truncate">
                            {memberEmail}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Select
                        value={member.role}
                        onValueChange={(value: 'admin' | 'member') =>
                          handleRoleChange(member.user_id, value)
                        }
                        disabled={member.role === 'owner' || (!isOwner && !isAdmin)}
                      >
                        <SelectTrigger className="w-[180px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="owner" disabled>
                            Owner
                          </SelectItem>
                          <SelectItem value="admin">Admin</SelectItem>
                          <SelectItem value="member">Member</SelectItem>
                        </SelectContent>
                      </Select>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  )

  const renderPreferencesSection = () => (
    <div className="space-y-12">
      {/* Language & Time Section */}
      <div className="space-y-4">
        <div>
          <h2 className="text-xl font-semibold">Language & Time</h2>
        </div>
        <Separator />

        {/* Language */}
        <div className="flex items-center justify-between py-3">
          <div className="space-y-1">
            <Label className="text-sm font-medium">Language</Label>
            <p className="text-sm text-muted-foreground">
              Choose your preferred display language
            </p>
          </div>
          <Select value={language} onValueChange={handleLanguageChange}>
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="Select language" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="en">English (US)</SelectItem>
              <SelectItem value="ar">العربية (Arabic)</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  )

  const renderGeneralSection = () => (
    <div className="space-y-12">
      {/* Organization Settings Section */}
      <div className="space-y-4">
        <div>
          <h2 className="text-xl font-semibold">Organization Settings</h2>
        </div>
        <Separator />

        {/* Logo and Name */}
        <div className="flex items-center gap-4 py-3">
          <div className="relative group">
            <Avatar
              className="size-16 rounded-lg cursor-pointer"
              onClick={() => (isOwner || isAdmin) && orgLogoInputRef.current?.click()}
            >
              <AvatarImage src={orgLogo} alt={organizationName} />
              <AvatarFallback className="rounded-lg text-xl">
                {organizationName.charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            {orgLogo && (isOwner || isAdmin) && (
              <Button
                variant="secondary"
                size="icon"
                className="absolute -top-1 -right-1 size-6 rounded-full p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                onClick={(e) => {
                  e.stopPropagation()
                  handleRemoveOrgLogo()
                }}
                disabled={isRemovingOrgLogo}
              >
                {isRemovingOrgLogo ? (
                  <Loader className="size-3 animate-spin" />
                ) : (
                  <X className="size-3" />
                )}
              </Button>
            )}
          </div>
          <div className="space-y-1 flex-1">
            <Label className="text-sm text-muted-foreground">Organization name</Label>
            <Input
              value={orgName}
              onChange={(e) => handleOrgNameChange(e.target.value)}
              className="max-w-[350px]"
              placeholder="Enter organization name"
              disabled={!isOwner && !isAdmin}
            />
          </div>
          <input
            ref={orgLogoInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleOrgLogoChange}
          />
        </div>
      </div>
    </div>
  )

  const renderProfileSection = () => (
    <div className="space-y-12">
      {/* Profile Section */}
      <div className="space-y-4">
        <div>
          <h2 className="text-xl font-semibold">Profile</h2>
        </div>
        <Separator />

        {/* Avatar and Name */}
        <div className="flex items-center gap-4 py-3">
          <div className="relative group">
            <Avatar
              className="size-16 rounded-full cursor-pointer"
              onClick={() => fileInputRef.current?.click()}
            >
              <AvatarImage src={userAvatar} alt={userName} />
              <AvatarFallback className="rounded-full text-xl">
                {userName.charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            {userAvatar && (
              <Button
                variant="secondary"
                size="icon"
                className="absolute -top-1 -right-1 size-6 rounded-full p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                onClick={(e) => {
                  e.stopPropagation()
                  handleRemoveAvatar()
                }}
                disabled={isRemovingAvatar}
              >
                {isRemovingAvatar ? (
                  <Loader className="size-3 animate-spin" />
                ) : (
                  <X className="size-3" />
                )}
              </Button>
            )}
          </div>
          <div className="space-y-1 flex-1">
            <Label className="text-sm text-muted-foreground">Full name</Label>
            <Input
              value={fullName}
              onChange={(e) => handleNameChange(e.target.value)}
              className="max-w-[350px]"
              placeholder="Enter your name"
            />
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleAvatarChange}
          />
        </div>
      </div>

      {/* Account Section */}
      <div className="space-y-4">
        <div>
          <h2 className="text-xl font-semibold">Account</h2>
        </div>
        <Separator />

        {/* Email */}
        <div className="flex items-center justify-between py-3">
          <div className="space-y-1">
            <Label className="text-sm font-medium">Email</Label>
            <p className="text-sm text-muted-foreground">{user?.email}</p>
          </div>
          <Button
            variant="outline"
            onClick={() => setEmailDialogOpen(true)}
          >
            Change email
          </Button>
        </div>

        {/* Password */}
        <div className="flex items-center justify-between py-3">
          <div className="space-y-1">
            <Label className="text-sm font-medium">Password</Label>
            <p className="text-sm text-muted-foreground">
              Reset your password.
            </p>
          </div>
          <Button
            variant="outline"
            onClick={() => setPasswordDialogOpen(true)}
          >
            Reset password
          </Button>
        </div>

        {/* Logout */}
        <div className="flex items-center justify-between py-3">
          <div className="space-y-1">
            <Label className="text-sm font-medium">Sign out</Label>
            <p className="text-sm text-muted-foreground">
              Sign out of your account on this device.
            </p>
          </div>
          <Button
            variant="outline"
            onClick={handleLogout}
            disabled={isLoggingOut}
          >
            {isLoggingOut ? (
              <Loader className="size-4 animate-spin" />
            ) : (
              'Logout'
            )}
          </Button>
        </div>

        {/* Delete Account */}
        <div
          className="flex items-center justify-between py-3 cursor-pointer hover:bg-muted/50 -mx-3 px-3 rounded-md transition-colors"
          onClick={() => setDeleteDialogOpen(true)}
        >
          <div className="space-y-1 flex-1">
            <Label className="text-sm font-medium text-destructive cursor-pointer">Delete my account</Label>
            <p className="text-sm text-muted-foreground">
              Permanently delete the account.
            </p>
          </div>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="text-muted-foreground"
          >
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </div>
      </div>
    </div>
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="overflow-hidden p-0 max-w-[90vw] max-h-[85vh] md:max-w-[1200px] md:max-h-[800px]">
        <DialogTitle className="sr-only">Settings</DialogTitle>
        <DialogDescription className="sr-only">
          Customize your settings here.
        </DialogDescription>
        <SidebarProvider className="items-start">
          <Sidebar collapsible="none" className="hidden md:flex border-r">
            <SidebarContent className="p-4">
              <SidebarGroup>
                <SidebarGroupLabel>Account</SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu>
                    {settingsSections.account(userName).map((item) => (
                      <SidebarMenuItem key={item.id}>
                        <SidebarMenuButton
                          onClick={() => setActiveSection(item.id)}
                          isActive={activeSection === item.id}
                        >
                          {item.iconType === "avatar" ? (
                            <Avatar className="size-6 rounded-full shrink-0">
                              <AvatarImage src={userAvatar} alt={userName} />
                              <AvatarFallback className="rounded-lg text-xs">
                                {userName.charAt(0).toUpperCase()}
                              </AvatarFallback>
                            </Avatar>
                          ) : (
                            <item.icon className="size-6" />
                          )}
                          <span>{item.name}</span>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    ))}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>

              <SidebarGroup>
                <SidebarGroupLabel>Organization</SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu>
                    {settingsSections.organization.map((item) => (
                      <SidebarMenuItem key={item.id}>
                        <SidebarMenuButton
                          onClick={() => setActiveSection(item.id)}
                          isActive={activeSection === item.id}
                        >
                          <item.icon className="size-6" />
                          <span>{item.name}</span>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    ))}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>

              <SidebarSeparator />

              <SidebarGroup>
                <SidebarGroupContent>
                  <SidebarMenu>
                    {settingsSections.billing.map((item) => (
                      <SidebarMenuItem key={item.id}>
                        {item.id === "upgrade" ? (
                          <SidebarMenuButton
                            onClick={() => setActiveSection(item.id)}
                            isActive={activeSection === item.id}
                            className="font-medium !text-[#7c3aed] hover:!text-[#7c3aed] hover:bg-sidebar-accent data-[active=true]:bg-sidebar-accent data-[active=true]:!text-[#7c3aed]"
                          >
                            <item.icon className="size-6 !text-[#7c3aed]" />
                            <span className="!text-[#7c3aed]">{item.name}</span>
                          </SidebarMenuButton>
                        ) : (
                          <SidebarMenuButton
                            onClick={() => setActiveSection(item.id)}
                            isActive={activeSection === item.id}
                          >
                            <item.icon className="size-6" />
                            <span>{item.name}</span>
                          </SidebarMenuButton>
                        )}
                      </SidebarMenuItem>
                    ))}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            </SidebarContent>
          </Sidebar>
          <main className="flex h-full flex-1 flex-col overflow-hidden">
            <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-12 py-8">
              {activeSection === 'profile' && renderProfileSection()}
              {activeSection === 'preferences' && renderPreferencesSection()}
              {activeSection === 'general' && renderGeneralSection()}
              {activeSection === 'members' && renderMembersSection()}
              {activeSection !== 'profile' && activeSection !== 'preferences' && activeSection !== 'general' && activeSection !== 'members' && (
                <div className="text-sm text-muted-foreground">
                  {activeSection} coming soon
                </div>
              )}
            </div>
          </main>
        </SidebarProvider>
      </DialogContent>

      {/* Avatar Crop Dialog */}
      {avatarFile && (
        <Dialog open={avatarDialogOpen} onOpenChange={setAvatarDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Crop Avatar</DialogTitle>
              <DialogDescription>
                Adjust your avatar image
              </DialogDescription>
            </DialogHeader>
            <ImageCrop file={avatarFile} onCrop={handleAvatarCrop} aspect={1}>
              <ImageCropContent />
              <DialogFooter className="mt-4">
                <div className="flex gap-2 w-full justify-between">
                  <ImageCropReset />
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      onClick={() => {
                        setAvatarDialogOpen(false)
                        setAvatarFile(null)
                      }}
                      disabled={isCroppingAvatar}
                    >
                      Cancel
                    </Button>
                    <ImageCropApply asChild>
                      <Button disabled={isCroppingAvatar}>
                        {isCroppingAvatar ? (
                          <Loader className="size-4 animate-spin " />
                        ) : null}
                        Apply
                      </Button>
                    </ImageCropApply>
                  </div>
                </div>
              </DialogFooter>
            </ImageCrop>
          </DialogContent>
        </Dialog>
      )}

      {/* Change Email Dialog */}
      <AlertDialog open={emailDialogOpen} onOpenChange={setEmailDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Change Email</AlertDialogTitle>
            <AlertDialogDescription>
              Enter your new email address. We&apos;ll send a confirmation link to both your current and new email addresses.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-2">
            <Label htmlFor="newEmail">New email address</Label>
            <Input
              id="newEmail"
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="Enter new email"
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setNewEmail("")}>Cancel</AlertDialogCancel>
            <Button
              onClick={handleChangeEmail}
              disabled={isChangingEmail || !newEmail}
            >
              {isChangingEmail ? (
                <Loader className="size-4 animate-spin " />
              ) : null}
              Send Confirmation
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Reset Password Dialog */}
      <AlertDialog open={passwordDialogOpen} onOpenChange={setPasswordDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reset Password</AlertDialogTitle>
            <AlertDialogDescription>
              We&apos;ll send a password reset link to {user?.email}. Click the link in the email to reset your password.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <Button onClick={handleResetPassword} disabled={isResettingPassword}>
              {isResettingPassword ? (
                <Loader className="size-4 animate-spin " />
              ) : null}
              Send Email
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Account Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Account</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete your account and remove your data from our servers.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-2">
            <Label htmlFor="deleteConfirmation">
              Type &quot;I want to delete my account&quot; to confirm
            </Label>
            <Input
              id="deleteConfirmation"
              value={deleteConfirmation}
              onChange={(e) => setDeleteConfirmation(e.target.value)}
              placeholder="I want to delete my account"
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setDeleteConfirmation('')}>
              Cancel
            </AlertDialogCancel>
            <Button
              variant="destructive"
              onClick={handleDeleteAccount}
              disabled={isDeleting || deleteConfirmation !== 'I want to delete my account'}
            >
              {isDeleting ? (
                <Loader className="size-4 animate-spin " />
              ) : null}
              Delete Account
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Organization Logo Crop Dialog */}
      {orgLogoFile && (
        <Dialog open={orgLogoDialogOpen} onOpenChange={setOrgLogoDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Crop Organization Logo</DialogTitle>
              <DialogDescription>
                Adjust your organization logo image
              </DialogDescription>
            </DialogHeader>
            <ImageCrop file={orgLogoFile} onCrop={handleOrgLogoCrop} aspect={1}>
              <ImageCropContent />
              <DialogFooter className="mt-4">
                <div className="flex gap-2 w-full justify-between">
                  <ImageCropReset />
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      onClick={() => {
                        setOrgLogoDialogOpen(false)
                        setOrgLogoFile(null)
                      }}
                      disabled={isCroppingOrgLogo}
                    >
                      Cancel
                    </Button>
                    <ImageCropApply asChild>
                      <Button disabled={isCroppingOrgLogo}>
                        {isCroppingOrgLogo ? (
                          <Loader className="size-4 animate-spin " />
                        ) : null}
                        Apply
                      </Button>
                    </ImageCropApply>
                  </div>
                </div>
              </DialogFooter>
            </ImageCrop>
          </DialogContent>
        </Dialog>
      )}

      {/* Invite Members Dialog */}
      <Dialog open={inviteDialogOpen} onOpenChange={setInviteDialogOpen}>
        <DialogContent className="gap-6">
          <DialogHeader>
            <DialogTitle>Invite Members</DialogTitle>
            <DialogDescription>
              Type or paste in emails below, separated by commas
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-6">
            <div className="space-y-3">
              <div className="relative">
                <div className="flex flex-wrap gap-2 p-2 border rounded-md min-h-[42px] items-center">
                  {inviteEmails.map((email, index) => (
                    <div
                      key={index}
                      className="flex items-center gap-1 px-2 py-1 bg-muted rounded-md text-sm"
                    >
                      <span>{email}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setInviteEmails(inviteEmails.filter((_, i) => i !== index))
                        }}
                        className="hover:text-destructive"
                      >
                        <X className="size-3" />
                      </button>
                    </div>
                  ))}
                  <input
                    type="text"
                    value={inviteEmailInput}
                    onChange={(e) => {
                      setInviteEmailInput(e.target.value)
                      setShowEmailSuggestion(e.target.value.trim().length > 0)
                    }}
                    onPaste={(e) => {
                      e.preventDefault()
                      const pastedText = e.clipboardData.getData('text')
                      const emails = pastedText
                        .split(',')
                        .map(email => email.trim())
                        .filter(email => isValidEmail(email) && !inviteEmails.includes(email))

                      if (emails.length > 0) {
                        setInviteEmails([...inviteEmails, ...emails])
                        setInviteEmailInput('')
                        setShowEmailSuggestion(false)
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ',') {
                        e.preventDefault()
                        const email = inviteEmailInput.trim()
                        if (email && isValidEmail(email) && !inviteEmails.includes(email)) {
                          setInviteEmails([...inviteEmails, email])
                          setInviteEmailInput('')
                          setShowEmailSuggestion(false)
                        }
                      } else if (e.key === 'Backspace' && !inviteEmailInput && inviteEmails.length > 0) {
                        setInviteEmails(inviteEmails.slice(0, -1))
                      } else if (e.key === 'Escape') {
                        setShowEmailSuggestion(false)
                      }
                    }}
                    onFocus={() => {
                      if (inviteEmailInput.trim().length > 0) {
                        setShowEmailSuggestion(true)
                      }
                    }}
                    onBlur={() => {
                      // Delay to allow click on suggestion
                      setTimeout(() => {
                        setShowEmailSuggestion(false)
                      }, 200)
                    }}
                    className="flex-1 outline-none bg-transparent min-w-[120px] text-sm"
                  />
                </div>
                {showEmailSuggestion && inviteEmailInput.trim() && (
                  <div className="absolute z-10 w-full mt-1 bg-popover border rounded-md shadow-md p-1">
                    <button
                      type="button"
                      onClick={() => {
                        const email = inviteEmailInput.trim()
                        if (email && isValidEmail(email) && !inviteEmails.includes(email)) {
                          setInviteEmails([...inviteEmails, email])
                          setInviteEmailInput('')
                          setShowEmailSuggestion(false)
                        }
                      }}
                      disabled={!isValidEmail(inviteEmailInput.trim())}
                      className="w-full px-3 py-2 text-left text-sm hover:bg-accent rounded-md transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                    >
                      <Mail className="size-4 text-muted-foreground" />
                      {inviteEmailInput.trim()}
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-3">
              <Label>Role</Label>
              <Select
                value={inviteRole}
                onValueChange={(value: 'admin' | 'member') => setInviteRole(value)}
              >
                <SelectTrigger className="w-full h-11">
                  <SelectValue>
                    <span>{inviteRole === 'admin' ? 'Admin' : 'Member'}</span>
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="admin">
                    <div className="flex flex-col items-start gap-1">
                      <div className="font-medium">Admin</div>
                      <div className="text-xs text-muted-foreground">Can manage members and settings</div>
                    </div>
                  </SelectItem>
                  <SelectItem value="member">
                    <div className="flex flex-col items-start gap-1">
                      <div className="font-medium">Member</div>
                      <div className="text-xs text-muted-foreground">Can view and edit content</div>
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setInviteDialogOpen(false)
                setInviteEmails([])
                setInviteEmailInput('')
                setInviteRole('member')
              }}
              disabled={isSendingInvites}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSendInvites}
              disabled={isSendingInvites || inviteEmails.length === 0}
            >
              {isSendingInvites ? (
                <Loader className="size-4 animate-spin " />
              ) : null}
              Send {inviteEmails.length > 0 && `(${inviteEmails.length})`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Dialog>
  )
}
