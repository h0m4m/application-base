'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/src/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ImageCrop, ImageCropContent, ImageCropApply } from '@/components/ui/image-crop'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Building2, Upload, Loader } from 'lucide-react'
import { toast } from 'sonner'

export function CreateOrganizationForm() {
  const [formData, setFormData] = useState({
    name: '',
  })
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [croppedLogo, setCroppedLogo] = useState<string | null>(null)
  const [showCropModal, setShowCropModal] = useState(false)
  const [loading, setLoading] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      // Get current user and ensure session is active
      const { data: { user }, error: userError } = await supabase.auth.getUser()
      if (userError || !user) throw new Error('You must be logged in to create an organization')

      const { data: { session } } = await supabase.auth.getSession()
      if (!session) throw new Error('No active session found')

      // Create organization
      const newOrgId = crypto.randomUUID()
      let avatarUrl = null

      // Upload logo if provided
      if (croppedLogo) {
        // Convert base64 to blob
        const response = await fetch(croppedLogo)
        const blob = await response.blob()
        const file = new File([blob], 'logo.png', { type: 'image/png' })

        const filePath = `avatars/organizations/${newOrgId}/logo.png`

        const { error: uploadError } = await supabase.storage
          .from('uploads')
          .upload(filePath, file, {
            cacheControl: '3600',
            upsert: true
          })

        if (uploadError) {
          console.error('Logo upload error:', uploadError)
          throw new Error('Failed to upload organization logo')
        }

        const { data: { publicUrl } } = supabase.storage
          .from('uploads')
          .getPublicUrl(filePath)

        avatarUrl = publicUrl
      }

      // Insert organization using raw SQL through Supabase
      const { data: orgData, error: orgError } = await supabase
        .from('organizations')
        .insert({
          id: newOrgId,
          name: formData.name,
          avatar_url: avatarUrl,
        })
        .select()
        .single()

      if (orgError) throw orgError

      // Create membership with owner role
      const { error: membershipError } = await supabase
        .from('memberships')
        .insert({
          organization_id: newOrgId,
          user_id: user.id,
          role: 'owner',
        })

      if (membershipError) throw membershipError

      // Redirect to dashboard
      router.push('/dashboard')
      router.refresh()
    } catch (err: any) {
      toast.error(err.message || 'An error occurred while creating the organization')
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Create Your Organization</h1>
        <p className="text-sm text-muted-foreground">
          Set up your workspace to get started
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
          {/* Logo Upload */}
          <div className="flex justify-center">
            <div
              onClick={() => document.getElementById('logo-input')?.click()}
              className="relative w-24 h-24 rounded-full border-2 border-dashed border-input hover:border-border cursor-pointer overflow-hidden bg-muted flex items-center justify-center group transition-all"
            >
              {croppedLogo ? (
                <>
                  <img
                    src={croppedLogo}
                    alt="Logo preview"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-background/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <Upload className="w-6 h-6 text-foreground" />
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center gap-1 text-muted-foreground group-hover:text-foreground">
                  <Building2 className="w-8 h-8" />
                </div>
              )}
            </div>
            <input
              id="logo-input"
              type="file"
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) {
                  setLogoFile(file)
                  setShowCropModal(true)
                }
              }}
              className="hidden"
            />
          </div>

          {/* Crop Dialog */}
          <Dialog open={showCropModal} onOpenChange={setShowCropModal}>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Crop Your Logo</DialogTitle>
              </DialogHeader>

              {logoFile && (
                <ImageCrop
                  file={logoFile}
                  aspect={1}
                  circularCrop
                  onCrop={(croppedImage) => {
                    setCroppedLogo(croppedImage)
                    setShowCropModal(false)
                  }}
                >
                  <div className="mb-4 flex justify-center">
                    <ImageCropContent />
                  </div>
                  <div className="flex gap-2 justify-end">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setShowCropModal(false)
                        setLogoFile(null)
                      }}
                    >
                      Cancel
                    </Button>
                    <ImageCropApply asChild>
                      <Button type="button">Save</Button>
                    </ImageCropApply>
                  </div>
                </ImageCrop>
              )}
            </DialogContent>
          </Dialog>

          <div className="space-y-2">
            <Label htmlFor="name">Organization Name</Label>
            <Input
              id="name"
              name="name"
              type="text"
              placeholder="Acme Inc."
              value={formData.name}
              onChange={handleChange}
              required
              disabled={loading}
            />
          </div>

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? (
              <Loader className="size-4 animate-spin " />
            ) : null}
            Create organization
          </Button>
        </form>
    </div>
  )
}
