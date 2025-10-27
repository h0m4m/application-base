"use client"

import * as React from "react"
import { ChevronDown, Settings, LogOut, Building2, Loader } from "lucide-react"
import type { User } from "@supabase/supabase-js"
import { toast } from "sonner"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar"
import type { Organization } from "@/src/contexts/organization-context"
import { createClient } from "@/src/lib/supabase/client"
import { SettingsDialog } from "./settings-dialog"
import { useProfile } from "@/src/contexts/profile-context"

export function TeamSwitcher({
  organization,
  user,
}: {
  organization: Organization | null
  user: User | null
}) {
  const { profile, fullName } = useProfile()
  const [isLoggingOut, setIsLoggingOut] = React.useState(false)
  const [settingsOpen, setSettingsOpen] = React.useState(false)
  const [settingsSection, setSettingsSection] = React.useState("profile")

  if (!organization || !user) {
    return null
  }

  const userName = fullName || user.email?.split('@')[0] || 'User'
  const userAvatar = profile?.avatar_url || undefined
  const orgAvatar = organization.avatar_url || undefined

  return (
    <>
      <SidebarMenu>
        <SidebarMenuItem>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <SidebarMenuButton
                size="lg"
                className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
              >
                <Avatar className="size-6 rounded-lg">
                  <AvatarImage src={orgAvatar} alt={organization.name} />
                  <AvatarFallback className="rounded-lg">
                    <Building2 className="size-4" />
                  </AvatarFallback>
                </Avatar>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold">{organization.name}</span>
                </div>
                <ChevronDown className="ml-auto" />
              </SidebarMenuButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              className="w-64 rounded-lg"
              align="start"
              side="bottom"
              sideOffset={4}
            >
              {/* Organization Icon and Name */}
              <div className="flex flex-col items-center gap-2 p-4">
                <Avatar className="size-12 rounded-lg">
                  <AvatarImage src={orgAvatar} alt={organization.name} />
                  <AvatarFallback className="rounded-lg">
                    <Building2 className="size-6" />
                  </AvatarFallback>
                </Avatar>
                <span className="font-semibold text-sm">{organization.name}</span>
              </div>

              <DropdownMenuSeparator />

              {/* User Info */}
              <DropdownMenuItem
                className="gap-2 p-2"
                onSelect={(e) => {
                  e.preventDefault()
                  setSettingsSection("profile")
                  setSettingsOpen(true)
                }}
              >
                <Avatar className="size-4 rounded-lg">
                  <AvatarImage src={userAvatar} alt={userName} />
                  <AvatarFallback className="rounded-lg text-[10px]">
                    {userName.charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <span className="text-sm">{userName}</span>
              </DropdownMenuItem>

              {/* Settings */}
              <DropdownMenuItem
                className="gap-2 p-2"
                onSelect={(e) => {
                  e.preventDefault()
                  setSettingsSection("preferences")
                  setSettingsOpen(true)
                }}
              >
                <Settings className="size-4" />
                <span className="text-sm">Settings</span>
              </DropdownMenuItem>

              {/* Sign out */}
              <DropdownMenuItem
                className="gap-2 p-2"
                disabled={isLoggingOut}
                onSelect={async (e) => {
                  e.preventDefault()
                  try {
                    setIsLoggingOut(true)
                    const supabase = createClient()
                    const { error } = await supabase.auth.signOut()

                    if (error) {
                      throw error
                    }

                    window.location.href = '/login'
                  } catch (error) {
                    console.error('Logout error:', error)
                    toast.error('Failed to sign out. Please try again.')
                    setIsLoggingOut(false)
                  }
                }}
              >
                {isLoggingOut ? (
                  <Loader className="size-4 animate-spin" />
                ) : (
                  <LogOut className="size-4" />
                )}
                <span className="text-sm">Sign out</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarMenuItem>
      </SidebarMenu>

      <SettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        initialSection={settingsSection}
      />
    </>
  )
}
