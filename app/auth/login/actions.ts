"use server"

import { createClient } from "@/lib/supabase/server"
import { verifyPassword } from "@/lib/auth/password"
import { createSession } from "@/lib/auth/session"
import { redirect } from "next/navigation"

export async function loginAction(formData: FormData) {
  const username = formData.get("username") as string
  const password = formData.get("password") as string

  if (!username || !password) {
    return { error: "Username and password are required" }
  }

  const supabase = await createClient()

  // Fetch user by username
  const { data: user, error } = await supabase
    .from("users")
    .select("id, username, password_hash, role, is_active")
    .eq("username", username)
    .single()

  if (error || !user) {
    console.error("[v0] User lookup failed:", error)
    return { error: "Invalid username or password" }
  }

  if (!user.is_active) {
    return { error: "Account is inactive" }
  }

  // Verify password
  const isValid = await verifyPassword(password, user.password_hash)
  if (!isValid) {
    return { error: "Invalid username or password" }
  }

  // Create session
  try {
    await createSession(user.id, user.username, user.role)
  } catch (err) {
    console.error("[v0] Session creation failed:", err)
    return { error: "Failed to create session" }
  }

  redirect("/")
}

export async function logoutAction() {
  const { deleteSession } = await import("@/lib/auth/session")
  await deleteSession()
  redirect("/auth/login")
}
