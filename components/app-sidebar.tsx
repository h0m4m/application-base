"use client"

import * as React from "react"
import {
  KeySquare,
  UsersRound,
  ReceiptText,
  Wrench,
  CalendarDays,
} from "lucide-react"

import { NavMain } from "@/components/nav-main"
import { TeamSwitcher } from "@/components/team-switcher"
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarRail,
} from "@/components/ui/sidebar"
import { useOrganization } from "@/src/contexts/organization-context"
import { Skeleton } from "@/components/ui/skeleton"
import { ProfileProvider } from "@/src/contexts/profile-context"

const navMain = [
  {
    title: "Fleet",
    url: "#",
    icon: KeySquare,
    isActive: true,
  },
  {
    title: "Customers",
    url: "#",
    icon: UsersRound,
  },
  {
    title: "Bookings",
    url: "#",
    icon: ReceiptText,
  },
  {
    title: "Maintenance",
    url: "#",
    icon: Wrench,
  },
  {
    title: "Calendar",
    url: "#",
    icon: CalendarDays,
  },
]

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { user, organization, loading } = useOrganization()

  return (
    <ProfileProvider user={user}>
      <Sidebar collapsible="icon" {...props}>
        <SidebarHeader>
          {loading ? (
            <div className="flex items-center gap-2 px-2 py-1.5">
              <Skeleton className="size-8 rounded-lg" />
              <div className="flex flex-col gap-1.5 flex-1">
                <Skeleton className="h-4 w-24" />
              </div>
            </div>
          ) : (
            <TeamSwitcher
              organization={organization}
              user={user}
            />
          )}
        </SidebarHeader>
        <SidebarContent>
          <NavMain items={navMain} />
        </SidebarContent>
        <SidebarRail />
      </Sidebar>
    </ProfileProvider>
  )
}
