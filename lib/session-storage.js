export const generateSessionId = () => {
  return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
}

export const getSessionId = () => {
  if (typeof window === "undefined") return null
  const params = new URLSearchParams(window.location.search)
  return params.get("session")
}

export const createNewSession = () => {
  return generateSessionId()
}

// Save session data to localStorage
export const saveSessionData = (sessionId, data) => {
  if (typeof window === "undefined") return
  try {
    const sessionData = {
      ...data,
      updatedAt: new Date().toISOString(),
    }
    localStorage.setItem(`bill_split_${sessionId}`, JSON.stringify(sessionData))
  } catch (e) {
    console.error("Failed to save session data:", e)
  }
}

// Retrieve session data from localStorage
export const getSessionData = (sessionId) => {
  if (typeof window === "undefined") return null
  try {
    const data = localStorage.getItem(`bill_split_${sessionId}`)
    return data ? JSON.parse(data) : null
  } catch (e) {
    console.error("Failed to retrieve session data:", e)
    return null
  }
}

// Clear session data from localStorage
export const clearSessionData = (sessionId) => {
  if (typeof window === "undefined") return
  try {
    localStorage.removeItem(`bill_split_${sessionId}`)
  } catch (e) {
    console.error("Failed to clear session data:", e)
  }
}
