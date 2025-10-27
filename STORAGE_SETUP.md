# Supabase Storage Setup

This document explains the unified storage bucket structure for all uploads in the application.

## Storage Architecture

**Single Bucket Design:** All uploads go to one `uploads` bucket with organized folder structure.

### Folder Structure
```
uploads/
  ├── avatars/
  │   ├── users/{user_id}/avatar.{ext}
  │   └── organizations/{org_id}/logo.{ext}
  ├── documents/
  │   └── {org_id}/{file_id}.{ext}
  ├── images/
  │   └── {org_id}/{file_id}.{ext}
  └── videos/
      └── {org_id}/{file_id}.{ext}
```

## Bucket Configuration

**Bucket:** `uploads`
- Public: ✅ Yes
- File size limit: 10MB (can be validated per file type on client)
- Allowed MIME types:
  - Images: `image/jpeg`, `image/png`, `image/webp`, `image/gif`, `image/svg+xml`
  - Documents: `application/pdf`, `application/msword`, `application/vnd.openxmlformats-officedocument.wordprocessingml.document`
  - Spreadsheets: `application/vnd.ms-excel`, `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`
  - Videos: `video/mp4`, `video/webm`

## Storage Policies (RLS)

### 1. Public Read Access
```sql
CREATE POLICY "Public uploads are viewable by everyone"
ON storage.objects FOR SELECT
USING (bucket_id = 'uploads');
```

### 2. User Avatar Policies

**Upload:**
```sql
CREATE POLICY "Users can upload their own avatar"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'uploads'
  AND name LIKE 'avatars/users/' || auth.uid()::text || '/%'
);
```

**Update:**
```sql
CREATE POLICY "Users can update their own avatar"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'uploads'
  AND name LIKE 'avatars/users/' || auth.uid()::text || '/%'
);
```

**Delete:**
```sql
CREATE POLICY "Users can delete their own avatar"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'uploads'
  AND name LIKE 'avatars/users/' || auth.uid()::text || '/%'
);
```

### 3. Organization Avatar Policies

**Upload:**
```sql
CREATE POLICY "Organization admins can upload organization avatar"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'uploads'
  AND name LIKE 'avatars/organizations/%'
  AND EXISTS (
    SELECT 1 FROM public.memberships
    WHERE memberships.user_id = auth.uid()
    AND memberships.organization_id::text = split_part(name, '/', 3)
    AND memberships.role IN ('owner', 'admin')
  )
);
```

**Update:**
```sql
CREATE POLICY "Organization admins can update organization avatar"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'uploads'
  AND name LIKE 'avatars/organizations/%'
  AND EXISTS (
    SELECT 1 FROM public.memberships
    WHERE memberships.user_id = auth.uid()
    AND memberships.organization_id::text = split_part(name, '/', 3)
    AND memberships.role IN ('owner', 'admin')
  )
);
```

**Delete:**
```sql
CREATE POLICY "Organization admins can delete organization avatar"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'uploads'
  AND name LIKE 'avatars/organizations/%'
  AND EXISTS (
    SELECT 1 FROM public.memberships
    WHERE memberships.user_id = auth.uid()
    AND memberships.organization_id::text = split_part(name, '/', 3)
    AND memberships.role IN ('owner', 'admin')
  )
);
```

### 4. Organization Document Policies

**Upload:**
```sql
CREATE POLICY "Organization members can upload files"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'uploads'
  AND name LIKE 'documents/%'
  AND EXISTS (
    SELECT 1 FROM public.memberships
    WHERE memberships.user_id = auth.uid()
    AND memberships.organization_id::text = split_part(name, '/', 2)
  )
);
```

**Update:**
```sql
CREATE POLICY "Organization members can update files"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'uploads'
  AND name LIKE 'documents/%'
  AND EXISTS (
    SELECT 1 FROM public.memberships
    WHERE memberships.user_id = auth.uid()
    AND memberships.organization_id::text = split_part(name, '/', 2)
  )
);
```

**Delete:**
```sql
CREATE POLICY "Organization members can delete files"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'uploads'
  AND name LIKE 'documents/%'
  AND EXISTS (
    SELECT 1 FROM public.memberships
    WHERE memberships.user_id = auth.uid()
    AND memberships.organization_id::text = split_part(name, '/', 2)
  )
);
```

## Usage Examples

### Upload User Avatar
```typescript
import { createClient } from '@/lib/supabase/client';

async function uploadUserAvatar(userId: string, file: File) {
  const supabase = createClient();
  const fileExt = file.name.split('.').pop();
  const filePath = `avatars/users/${userId}/avatar.${fileExt}`;

  const { data, error } = await supabase.storage
    .from('uploads')
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: true
    });

  if (error) throw error;

  const { data: { publicUrl } } = supabase.storage
    .from('uploads')
    .getPublicUrl(filePath);

  return publicUrl;
}
```

### Upload Organization Logo
```typescript
async function uploadOrganizationLogo(organizationId: string, file: File) {
  const supabase = createClient();
  const fileExt = file.name.split('.').pop();
  const filePath = `avatars/organizations/${organizationId}/logo.${fileExt}`;

  const { data, error } = await supabase.storage
    .from('uploads')
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: true
    });

  if (error) throw error;

  const { data: { publicUrl } } = supabase.storage
    .from('uploads')
    .getPublicUrl(filePath);

  return publicUrl;
}
```

### Upload Organization Document
```typescript
async function uploadDocument(organizationId: string, file: File) {
  const supabase = createClient();
  const fileId = crypto.randomUUID();
  const fileExt = file.name.split('.').pop();
  const filePath = `documents/${organizationId}/${fileId}.${fileExt}`;

  const { data, error } = await supabase.storage
    .from('uploads')
    .upload(filePath, file, {
      cacheControl: '3600'
    });

  if (error) throw error;

  const { data: { publicUrl } } = supabase.storage
    .from('uploads')
    .getPublicUrl(filePath);

  return { publicUrl, fileId, fileName: file.name };
}
```

### Update Database Records
```typescript
import { db } from '@/db';
import { profiles, organizations } from '@/db/schema';
import { eq } from 'drizzle-orm';

// Update profile avatar URL
await db
  .update(profiles)
  .set({ avatarUrl: publicUrl })
  .where(eq(profiles.id, userId));

// Update organization avatar URL
await db
  .update(organizations)
  .set({ avatarUrl: publicUrl })
  .where(eq(organizations.id, organizationId));
```

## Client-Side Validation

Implement file size and type validation on the client before upload:

```typescript
function validateAvatarFile(file: File): { valid: boolean; error?: string } {
  const maxSize = 512 * 1024; // 512KB for avatars
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

  if (!allowedTypes.includes(file.type)) {
    return { valid: false, error: 'Invalid file type. Please use JPEG, PNG, WebP, or GIF.' };
  }

  if (file.size > maxSize) {
    return { valid: false, error: 'File too large. Maximum size is 512KB.' };
  }

  return { valid: true };
}

function validateDocumentFile(file: File): { valid: boolean; error?: string } {
  const maxSize = 10 * 1024 * 1024; // 10MB for documents
  const allowedTypes = [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ];

  if (!allowedTypes.includes(file.type)) {
    return { valid: false, error: 'Invalid file type.' };
  }

  if (file.size > maxSize) {
    return { valid: false, error: 'File too large. Maximum size is 10MB.' };
  }

  return { valid: true };
}
```

## Security Notes

1. **File Size Limits**:
   - Avatars: Recommend 512KB-1MB client-side validation
   - Documents: 10MB maximum enforced at bucket level
2. **File Type Validation**: Always validate on both client and server
3. **Folder Structure**: Path-based access control using user/org IDs
4. **RLS Policies**: Comprehensive policies ensure users can only access authorized resources
5. **Public Access**: All files are publicly readable via URL
6. **File Names**: Use predictable names (avatar.ext, logo.ext) or UUIDs for documents

## Testing Checklist

- ✅ Users can upload/update/delete their own avatar
- ✅ Users cannot upload to other users' folders
- ✅ Organization admins can upload/update/delete organization logo
- ✅ Organization members cannot upload organization logo
- ✅ Organization members can upload documents to their organization
- ✅ Organization members cannot upload documents to other organizations
- ✅ All uploads are publicly viewable
- ✅ File size limits are enforced
- ✅ File type restrictions work correctly
