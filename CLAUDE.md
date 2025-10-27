# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a Next.js 16 application with multitenancy support built on Supabase for authentication and Drizzle ORM for database management. The app implements an organization-based access control system where users must belong to an organization to access protected features.

## Development Commands

### Running the Application
```bash
npm run dev          # Start development server on http://localhost:3000
npm run build        # Build for production
npm start            # Start production server
npm run lint         # Run ESLint
```

### Database Operations
```bash
npm run db:makemigrations    # Generate migration files from schema changes
npm run db:migrate           # Apply migrations to database
npm run db:push              # Push schema changes directly (no migration files)
npm run db:check             # Check for schema drift
npm run db:studio            # Open Drizzle Studio for database management
```

**Important**: Always run `db:makemigrations` after modifying schemas in `src/db/schema/`. Use `db:push` only for development rapid prototyping.

## Architecture

### Authentication & Multitenancy Flow

The application implements a three-tier access system enforced by middleware ([src/middleware.ts:1](src/middleware.ts#L1)):

1. **Not Logged In** → Only access to `/`, `/login`, `/signup`
2. **Logged In, No Organization** → Redirected to `/create-organization`
3. **Logged In, Has Organization** → Full access to app features, redirected away from auth/org-creation pages

Key components:
- **Middleware**: Route protection and automatic redirects based on auth + org membership status
- **Supabase Clients**: Separate client/server implementations in `src/lib/supabase/`
  - Server client ([src/lib/supabase/server.ts:1](src/lib/supabase/server.ts#L1)): For Server Components and API routes
  - Browser client ([src/lib/supabase/client.ts:1](src/lib/supabase/client.ts#L1)): For Client Components
- **useOrganization Hook** ([src/hooks/use-organization.ts:1](src/hooks/use-organization.ts#L1)): Client-side hook providing user, membership, and organization data with role helpers (`isOwner`, `isAdmin`)

### Database Schema Structure

Schemas follow a Django-style modular pattern in `src/db/schema/`:
- Each feature area has its own subdirectory (e.g., `auth/`)
- Individual schema files define tables for that domain
- `src/db/schema/index.ts` aggregates all schemas (like Django's `INSTALLED_APPS`)

Current schemas ([src/db/schema/auth/schema.ts:1](src/db/schema/auth/schema.ts#L1)):
- `organizations`: Tenant/workspace entities with name and avatar
- `memberships`: Junction table linking Supabase auth.users to organizations with roles (owner/admin/member)
- `profiles`: User profile data (full_name, avatar_url) keyed by Supabase user ID

**Adding new schemas**: Create a new directory under `src/db/schema/`, add schema files, then export from `src/db/schema/index.ts`.

### Configuration

- **Drizzle**: Schema path points to `src/db/schema/index.ts`, migrations output to `./drizzle/`
- **Database**: Uses `postgres` library with Transaction pool mode (`prepare: false` in [src/db/index.ts:7](src/db/index.ts#L7))
- **Environment Variables**: Requires `DATABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`

### UI Components

- Built with Radix UI primitives and Tailwind CSS v4
- Shared components in `src/components/ui/`
- Form components use controlled inputs with Supabase client-side mutations
- Avatar upload/cropping functionality using `react-image-crop`

### Theming & Colors

**IMPORTANT**: Never hardcode colors (e.g., `bg-gray-50`, `text-red-500`, `border-gray-300`). The app uses a comprehensive theming system in [src/app/globals.css:1](src/app/globals.css#L1) with automatic light/dark mode support.

**Use semantic color tokens instead**:
- Backgrounds: `bg-background`, `bg-card`, `bg-popover`, `bg-muted`
- Text: `text-foreground`, `text-muted-foreground`, `text-primary-foreground`
- Borders: `border-border`, `border-input`
- Interactive: `bg-primary`, `bg-secondary`, `bg-accent`, `bg-destructive`
- Sidebar: `bg-sidebar`, `text-sidebar-foreground`, `bg-sidebar-accent`

All color tokens automatically adapt to light/dark mode via CSS custom properties defined in globals.css using OKLCH color space.

### User Notifications

**IMPORTANT**: Use Sonner toast notifications for all alerts, errors, and success messages. Never create custom error/alert components or inline error messages.

**Usage**:
```tsx
import { toast } from 'sonner'

// Error notifications
toast.error('Error message here')

// Success notifications
toast.success('Operation successful')

// Info and warning
toast.info('Information message')
toast.warning('Warning message')
```

The Toaster component is already configured in [src/app/layout.tsx:4](src/app/layout.tsx#L4) with custom error styling using semantic color tokens ([components/ui/sonner.tsx:1](components/ui/sonner.tsx#L1)).

### Loading States

**IMPORTANT**: Always use standardized loading patterns. Never create custom loading spinners or skeleton components.

**For loading spinners**:
```tsx
import { Loader } from 'lucide-react'

// Inline spinner
<Loader className="size-4 animate-spin" />

// Centered full-page loader
<div className="flex items-center justify-center min-h-screen">
  <Loader className="size-8 animate-spin text-muted-foreground" />
</div>
```

**For skeleton loaders** ([components/ui/skeleton.tsx:1](components/ui/skeleton.tsx#L1)):
```tsx
import { Skeleton } from '@/components/ui/skeleton'

// Single skeleton
<Skeleton className="h-4 w-full" />

// Skeleton list
{Array.from({ length: 3 }).map((_, i) => (
  <Skeleton key={i} className="h-12 w-full" />
))}
```

Choose based on context:
- **Loader icon**: Button loading states, inline operations, full-page loading
- **Skeleton**: Content placeholders, list items, card layouts

### Empty States

**IMPORTANT**: Always use the Empty component ([components/ui/empty.tsx:1](components/ui/empty.tsx#L1)) for empty states. Maintain consistent, helpful messaging across the app.

**Usage**:
```tsx
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription, EmptyContent } from '@/components/ui/empty'
import { FileX } from 'lucide-react'
import { Button } from '@/components/ui/button'

<Empty>
  <EmptyHeader>
    <EmptyMedia variant="icon">
      <FileX className="size-6" />
    </EmptyMedia>
    <EmptyTitle>No items found</EmptyTitle>
    <EmptyDescription>
      Get started by creating your first item.
    </EmptyDescription>
  </EmptyHeader>
  <EmptyContent>
    <Button>Create Item</Button>
  </EmptyContent>
</Empty>
```

**Empty state guidelines**:
- Use appropriate Lucide icons that match the context
- Provide clear, actionable descriptions
- Include a primary action button when applicable
- Use `variant="icon"` for the EmptyMedia to get consistent icon styling

### Media Uploads & Image Cropping

**IMPORTANT**: The app uses Supabase Storage for all media uploads with a folder-based organization system.

**Storage Configuration**:
- **Bucket**: `uploads` (single bucket for all media)
- **Folder Structure**:
  - `avatars/users/{user_id}/{timestamp}.png` - User profile pictures
  - `avatars/organizations/{org_id}/logo.png` - Organization logos

**Image Cropping**:
- Use the ImageCrop component ([components/ui/image-crop.tsx:1](components/ui/image-crop.tsx#L1)) for all image uploads
- Always set `aspect={1}` for avatars/logos to maintain square crops
- The cropper handles natural image dimensions and proper scaling automatically

**Upload Pattern**:
```tsx
import { ImageCrop, ImageCropContent, ImageCropApply, ImageCropReset } from '@/components/ui/image-crop'

const handleCrop = async (croppedImage: string) => {
  const supabase = createClient()

  // Convert base64 to blob
  const response = await fetch(croppedImage)
  const blob = await response.blob()

  // Delete old file if exists (cleanup)
  if (existingAvatarUrl) {
    const oldPath = existingAvatarUrl.split('/uploads/')[1]?.split('?')[0]
    if (oldPath) {
      await supabase.storage.from('uploads').remove([oldPath])
    }
  }

  // Upload with unique filename to prevent caching issues
  const timestamp = Date.now()
  const filePath = `avatars/users/${userId}/${timestamp}.png`

  const { error } = await supabase.storage
    .from('uploads')
    .upload(filePath, blob, {
      cacheControl: '3600',
      upsert: false
    })

  // Get public URL
  const { data: { publicUrl } } = supabase.storage
    .from('uploads')
    .getPublicUrl(filePath)

  // Save URL to database
  await supabase.from('profiles').update({ avatar_url: publicUrl })
}

<ImageCrop file={file} onCrop={handleCrop} aspect={1}>
  <ImageCropContent />
  <DialogFooter>
    <ImageCropReset />
    <ImageCropApply asChild>
      <Button>Apply</Button>
    </ImageCropApply>
  </DialogFooter>
</ImageCrop>
```

**Upload Best Practices**:
- **Always use unique filenames** (timestamp-based) to prevent browser caching issues
- **Delete old files** before uploading new ones to avoid storage bloat
- **Use `upsert: false`** with unique filenames instead of `upsert: true` with static names
- **Store URLs without cache-busting params** in the database (they're already unique)
- **Handle null avatar URLs** by using `undefined` instead of empty strings for `src` attributes

**Next.js Image Configuration**:
The app has image optimization disabled in [next.config.ts:1](next.config.ts#L1) to avoid Sharp/libgobject dependency issues:
```typescript
images: {
  remotePatterns: [{ protocol: 'https', hostname: '**.supabase.co' }],
  unoptimized: true
}
```

## Key Patterns

### Supabase Client Usage
- **Server Components/Actions**: Always use `createClient()` from `src/lib/supabase/server.ts`
- **Client Components**: Always use `createClient()` from `src/lib/supabase/client.ts`
- Never import the wrong client for the context (mixing server/client will cause hydration errors)

### Organization Context
- Use `useOrganization()` hook in client components to access current user's org membership
- Check `hasOrganization` before rendering org-dependent features
- Use `isOwner`/`isAdmin` for role-based UI rendering

### Middleware Pattern
Routes are automatically protected. When adding new protected routes, they will inherit the org-membership requirement unless explicitly added to `publicRoutes` or `authRoutes` arrays in middleware.

### Database Queries
- Import `db` from `src/db/index.ts` for server-side queries
- Use Drizzle ORM query builder for type-safe database operations
- Prefer schema imports from `src/db/schema/index.ts` for table references
