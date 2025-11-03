"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { useSearchParams } from "next/navigation"
import { getSessionData } from "@/lib/session-storage"

export default function ScannedBillPage() {
  const searchParams = useSearchParams()
  const [extractedTexts, setExtractedTexts] = useState([])
  const [fileNames, setFileNames] = useState([])

  useEffect(() => {
    const sessionId = searchParams.get("session")
    if (sessionId) {
      const sessionData = getSessionData(sessionId)
      if (sessionData) {
        setExtractedTexts(sessionData.extractedTexts || [])
        setFileNames(sessionData.fileNames || [])
      }
    }
  }, [])

  return (
    <main className="min-h-screen bg-background p-4">
      <div className="w-full max-w-2xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <Link href="/">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="w-5 h-5" />
            </Button>
          </Link>
          <h1 className="text-3xl font-bold text-foreground">Scanned Bill</h1>
        </div>

        {/* Extracted Text Display */}
        {extractedTexts.length > 0 ? (
          <div className="space-y-6">
            {extractedTexts.map((text, index) => (
              <div key={index} className="bg-card border border-border rounded-lg p-6">
                <h2 className="text-lg font-semibold text-foreground mb-2">{fileNames[index]}</h2>
                <div className="bg-background rounded p-4 max-h-96 overflow-y-auto">
                  <p className="text-sm text-foreground whitespace-pre-wrap">{text || "No text detected"}</p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-card border border-border rounded-lg p-6 text-center text-muted-foreground">
            No extracted text available
          </div>
        )}
      </div>
    </main>
  )
}
