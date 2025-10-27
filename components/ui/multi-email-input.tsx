"use client"

import * as React from "react"
import { X } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

interface MultiEmailInputProps {
  value: string[]
  onChange: (emails: string[]) => void
  placeholder?: string
  className?: string
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function MultiEmailInput({
  value,
  onChange,
  placeholder = "Enter email addresses",
  className,
}: MultiEmailInputProps) {
  const [inputValue, setInputValue] = React.useState("")
  const [showSuggestion, setShowSuggestion] = React.useState(false)
  const inputRef = React.useRef<HTMLInputElement>(null)

  const isValidEmail = (email: string) => EMAIL_REGEX.test(email.trim())

  const addEmail = (email: string) => {
    const trimmedEmail = email.trim()
    if (trimmedEmail && isValidEmail(trimmedEmail) && !value.includes(trimmedEmail)) {
      onChange([...value, trimmedEmail])
      setInputValue("")
      setShowSuggestion(false)
    }
  }

  const removeEmail = (emailToRemove: string) => {
    onChange(value.filter((email) => email !== emailToRemove))
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value
    setInputValue(newValue)

    // Check if the input ends with a comma
    if (newValue.endsWith(",")) {
      const email = newValue.slice(0, -1).trim()
      if (email && isValidEmail(email)) {
        addEmail(email)
        return
      }
    }

    // Handle pasted comma-separated emails
    if (newValue.includes(",")) {
      const emails = newValue
        .split(",")
        .map((email) => email.trim())
        .filter((email) => email && isValidEmail(email))

      if (emails.length > 0) {
        const newEmails = emails.filter((email) => !value.includes(email))
        onChange([...value, ...newEmails])
        setInputValue("")
        setShowSuggestion(false)
        return
      }
    }

    // Show suggestion if valid email format
    setShowSuggestion(isValidEmail(newValue.trim()))
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && inputValue.trim()) {
      e.preventDefault()
      addEmail(inputValue)
    } else if (e.key === "Backspace" && !inputValue && value.length > 0) {
      removeEmail(value[value.length - 1])
    }
  }

  const handleSuggestionClick = () => {
    addEmail(inputValue)
  }

  return (
    <div className="relative">
      <div
        className={cn(
          "flex min-h-[80px] w-full flex-wrap gap-2 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2",
          className
        )}
        onClick={() => inputRef.current?.focus()}
      >
        {value.map((email) => (
          <Badge
            key={email}
            variant="secondary"
            className="h-6 gap-1 px-2 pr-1.5"
          >
            {email}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                removeEmail(email)
              }}
              className="ml-1 rounded-sm hover:bg-accent hover:text-accent-foreground"
            >
              <X className="size-3" />
            </button>
          </Badge>
        ))}
        <input
          ref={inputRef}
          type="text"
          value={inputValue}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          placeholder={value.length === 0 ? placeholder : ""}
          className="flex-1 min-w-[120px] bg-transparent outline-none placeholder:text-muted-foreground"
        />
      </div>

      {showSuggestion && inputValue.trim() && (
        <div className="absolute z-10 mt-1 w-full rounded-md border border-input bg-popover shadow-md">
          <button
            type="button"
            onClick={handleSuggestionClick}
            className="w-full px-3 py-2 text-left text-sm hover:bg-accent hover:text-accent-foreground rounded-md"
          >
            {inputValue.trim()}
          </button>
        </div>
      )}
    </div>
  )
}
