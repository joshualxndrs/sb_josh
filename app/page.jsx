"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Upload, Trash2, Loader2 } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import Image from "next/image"
import { createNewSession, saveSessionData } from "@/lib/session-storage"

export default function Home() {
  const [selectedFiles, setSelectedFiles] = useState([])
  const [isExtracting, setIsExtracting] = useState(false)
  const router = useRouter()

  const preprocessImageToCanvas = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = (e) => {
        const img = new Image()
        img.crossOrigin = "anonymous"
        img.onload = () => {
          try {
            // Create canvas and get context
            const canvas = document.createElement("canvas")
            canvas.width = img.width
            canvas.height = img.height
            const ctx = canvas.getContext("2d")

            // Draw original image
            ctx.drawImage(img, 0, 0)

            // Get image data
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
            const data = imageData.data

            // Convert to grayscale and apply contrast enhancement (like CamScanner)
            for (let i = 0; i < data.length; i += 4) {
              const r = data[i]
              const g = data[i + 1]
              const b = data[i + 2]

              // Convert to grayscale using standard formula
              const gray = 0.299 * r + 0.587 * g + 0.114 * b

              // Apply contrast enhancement (increase whites, darken blacks)
              const contrast = 1.5
              const enhanced = (gray - 128) * contrast + 128

              // Apply threshold-like effect for sharper text
              const brightened = Math.min(255, enhanced + 20)

              data[i] = brightened
              data[i + 1] = brightened
              data[i + 2] = brightened
            }

            // Put modified image data back
            ctx.putImageData(imageData, 0, 0)

            // Convert canvas to blob for Tesseract
            canvas.toBlob(
              (blob) => {
                resolve(blob)
              },
              "image/png",
              0.95,
            )
          } catch (error) {
            reject(error)
          }
        }
        img.onerror = () => reject(new Error("Failed to load image"))
        img.src = e.target.result
      }
      reader.onerror = () => reject(new Error("Failed to read file"))
      reader.readAsDataURL(file)
    })
  }

  const extractTextFromImage = async (file) => {
    try {
      const { createWorker } = await import("tesseract.js")

      const worker = await createWorker()

      const preprocessedBlob = await preprocessImageToCanvas(file)
      const result = await worker.recognize(preprocessedBlob)

      await worker.terminate()

      return result.data.text
    } catch (error) {
      console.error("[v0] Text extraction error:", error)
      return ""
    }
  }

  const handleFileChange = (e) => {
    if (e.target.files) {
      const newFiles = Array.from(e.target.files).map((file) => ({
        file,
        preview: URL.createObjectURL(file),
      }))
      setSelectedFiles((prev) => [...prev, ...newFiles])
    }
  }

  const handleDelete = (index) => {
    setSelectedFiles((prev) => {
      const updated = [...prev]
      URL.revokeObjectURL(updated[index].preview)
      updated.splice(index, 1)
      return updated
    })
  }

  const handleScan = async () => {
    if (selectedFiles.length === 0) return

    setIsExtracting(true)
    try {
      // Extract text from all selected images
      const extractedTexts = await Promise.all(selectedFiles.map((item) => extractTextFromImage(item.file)))

      // Create a new session and save extracted text
      const sessionId = createNewSession()
      saveSessionData(sessionId, {
        extractedTexts,
        fileNames: selectedFiles.map((item) => item.file.name),
      })

      // Navigate to scanned-bill page with session ID
      router.push(`/scanned-bill?session=${sessionId}`)
    } catch (error) {
      console.error("[v0] Scan error:", error)
    } finally {
      setIsExtracting(false)
    }
  }

  return (
    <main className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md flex flex-col items-center justify-center gap-8">
        {/* Title and Subtitle */}
        <div className="text-center space-y-2">
          <h1 className="text-5xl font-bold text-foreground">Testing Title</h1>
          <p className="text-lg text-muted-foreground">testing subtitle</p>
        </div>

        {/* Scan Bill Panel */}
        <div className="w-full border border-border rounded-lg p-6 bg-card">
          <div className="space-y-3 mb-4">
            <h2 className="text-xl font-semibold text-foreground">Scan Bill</h2>
            <p className="text-sm text-muted-foreground">scan bill to detect items automatically</p>
          </div>

          {selectedFiles.length > 0 ? (
            <div className="space-y-4">
              {selectedFiles.map((item, index) => (
                <div key={index} className="space-y-3">
                  <div className="w-full border-2 border-dashed border-border rounded-lg p-4 flex flex-col items-center justify-center bg-muted/30 overflow-hidden">
                    <div className="relative w-full h-40">
                      <Image
                        src={item.preview || "/placeholder.svg"}
                        alt={`Preview ${index + 1}`}
                        fill
                        className="object-contain"
                      />
                    </div>
                    <p className="text-xs text-muted-foreground text-center mt-2 truncate w-full px-2">
                      {item.file.name}
                    </p>
                  </div>

                  <div className="flex gap-3">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1 bg-transparent"
                      onClick={() => handleDelete(index)}
                      disabled={isExtracting}
                    >
                      <Trash2 className="w-4 h-4 mr-2" />
                      Delete
                    </Button>
                  </div>
                </div>
              ))}

              <label htmlFor="file-upload" className="cursor-pointer block">
                <Button asChild size="sm" variant="outline" className="w-full bg-transparent">
                  <span className="flex items-center justify-center gap-2">
                    <Upload className="w-4 h-4" />
                    Add More Photos
                  </span>
                </Button>
              </label>
              <input
                id="file-upload"
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
                multiple
                disabled={isExtracting}
              />

              <Button onClick={handleScan} className="w-full" disabled={isExtracting || selectedFiles.length === 0}>
                {isExtracting ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Extracting Text...
                  </>
                ) : (
                  "Scan All Photos"
                )}
              </Button>
            </div>
          ) : (
            <div className="w-full">
              <label htmlFor="file-upload" className="cursor-pointer">
                <Button asChild size="lg" className="w-full">
                  <span className="flex items-center justify-center gap-2">
                    <Upload className="w-5 h-5" />
                    Upload Photo
                  </span>
                </Button>
              </label>
              <input
                id="file-upload"
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
                multiple
              />
            </div>
          )}
        </div>

        {/* Divider */}
        <div className="flex items-center gap-4 w-full">
          <div className="flex-1 h-px bg-border" />
          <span className="text-muted-foreground font-medium">or</span>
          <div className="flex-1 h-px bg-border" />
        </div>

        {/* Manually Insert Section */}
        <div className="w-full space-y-3">
          <h2 className="text-xl font-semibold text-foreground">manually insert</h2>
          <Link href="/items" className="block">
            <Button variant="outline" size="sm" className="w-full bg-transparent">
              add items
            </Button>
          </Link>
        </div>
      </div>
    </main>
  )
}
