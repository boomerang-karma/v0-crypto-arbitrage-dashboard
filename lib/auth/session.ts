import { cookies } from "next/headers"
import { createClient } from "@/lib/supabase/server"

const SESSION_COOKIE_NAME = "auth_session"
const SESSION_DURATION = 7 * 24 * 60 * 60 * 1000 // 7 days

export interface SessionUser {
  id: string
  username: string
  role: "admin" | "user"
}

export async function createSession(userId: string, username: string, role: "admin" | "user"): Promise<string> {
  const supabase = await createClient()
  const token = crypto.randomUUID()
  const expiresAt = new Date(Date.now() + SESSION_DURATION)

  const { error } = await supabase.from("sessions").insert({
    user_id: userId,
    token,
    expires_at: expiresAt.toISOString(),
  })

  if (error) {
    console.error("[v0] Failed to create session:", error)
    throw new Error("Failed to create session")
  }

  const cookieStore = await cookies()
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    expires: expiresAt,
    path: "/",
  })

  return token
}

export async function getSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies()
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value

  if (!token) {
    return null
  }

  const supabase = await createClient()

  const { data: session, error } = await supabase
    .from("sessions")
    .select("user_id, expires_at, users!inner(id, username, role)")
    .eq("token", token)
    .single()

  if (error || !session) {
    console.error("[v0] Session lookup failed:", error)
    return null
  }

  // Check if session is expired
  if (new Date(session.expires_at) < new Date()) {
    console.log("[v0] Session expired, deleting")
    await deleteSession(token)
    return null
  }

  const user = Array.isArray(session.users) ? session.users[0] : session.users

  return {
    id: user.id,
    username: user.username,
    role: user.role as "admin" | "user",
  }
}

export async function deleteSession(token?: string): Promise<void> {
  const supabase = await createClient()
  const cookieStore = await cookies()

  const sessionToken = token || cookieStore.get(SESSION_COOKIE_NAME)?.value

  if (sessionToken) {
    await supabase.from("sessions").delete().eq("token", sessionToken)
  }

  cookieStore.delete(SESSION_COOKIE_NAME)
}
