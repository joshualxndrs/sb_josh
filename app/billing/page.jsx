"use client"
import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { ArrowLeft, Share2 } from "lucide-react"
import { useRouter } from "next/navigation"
import { getSessionId, getSessionData } from "@/lib/session-storage"

export default function BillingPage() {
  const router = useRouter()
  const [sessionId, setSessionId] = useState(null)
  const [participants, setParticipants] = useState([])
  const [totalBill, setTotalBill] = useState(0)
  const [items, setItems] = useState([])
  const [tax, setTax] = useState("")
  const [serviceCharge, setServiceCharge] = useState("")

  // Load session data from localStorage on mount
  useEffect(() => {
    const currentSessionId = getSessionId()
    if (!currentSessionId) {
      router.push("/items")
      return
    }

    setSessionId(currentSessionId)
    const sessionData = getSessionData(currentSessionId)

    if (sessionData) {
      setItems(sessionData.items || [])
      setTax(sessionData.tax || "")
      setServiceCharge(sessionData.serviceCharge || "")

      // Calculate participants with their totals
      const participants = sessionData.participants || []
      const itemInstances = []
      ;(sessionData.items || []).forEach((item) => {
        let itemTaxAmount = 0
        if (sessionData.tax && sessionData.tax.includes("%")) {
          itemTaxAmount = (item.price * Number.parseFloat(sessionData.tax)) / 100
        } else {
          itemTaxAmount = Number.parseFloat(sessionData.tax)
            ? Number.parseFloat(sessionData.tax) / (sessionData.items || []).length
            : 0
        }

        let itemChargeAmount = 0
        if (sessionData.serviceCharge && sessionData.serviceCharge.includes("%")) {
          itemChargeAmount = (item.price * Number.parseFloat(sessionData.serviceCharge)) / 100
        } else {
          itemChargeAmount = Number.parseFloat(sessionData.serviceCharge)
            ? Number.parseFloat(sessionData.serviceCharge) / (sessionData.items || []).length
            : 0
        }

        const pricePerInstance = item.price + itemTaxAmount + itemChargeAmount

        for (let i = 0; i < item.quantity; i++) {
          itemInstances.push({
            instanceId: `${item.id}-${i}`,
            itemId: item.id,
            name: item.name,
            price: item.price,
            pricePerInstance: pricePerInstance,
          })
        }
      })

      // Calculate totals for each participant
      const participantsWithTotals = participants.map((p) => ({
        ...p,
        total: p.assignedInstances.reduce((sum, instanceId) => {
          const instance = itemInstances.find((i) => i.instanceId === instanceId)
          return sum + (instance ? instance.pricePerInstance : 0)
        }, 0),
      }))

      setParticipants(participantsWithTotals)

      // Calculate total bill
      const subtotal = (sessionData.items || []).reduce((sum, item) => sum + item.price * item.quantity, 0)
      let taxAmount = 0
      if (sessionData.tax && sessionData.tax.includes("%")) {
        taxAmount = (subtotal * Number.parseFloat(sessionData.tax)) / 100
      } else {
        taxAmount = Number.parseFloat(sessionData.tax) || 0
      }

      let chargeAmount = 0
      if (sessionData.serviceCharge && sessionData.serviceCharge.includes("%")) {
        chargeAmount = (subtotal * Number.parseFloat(sessionData.serviceCharge)) / 100
      } else {
        chargeAmount = Number.parseFloat(sessionData.serviceCharge) || 0
      }

      setTotalBill(subtotal + taxAmount + chargeAmount)
    }
  }, [router])

  // Handle share button (placeholder for future implementation)
  const handleShare = () => {
    console.log("Share clicked")
  }

  // Navigate back to participants page with session ID
  const handleBack = () => {
    router.push(`/participants?session=${sessionId}`)
  }

  // Complete and return to home, clearing session data
  const handleComplete = () => {
    router.push("/")
  }

  return (
    <main className="min-h-screen bg-background p-4">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <button onClick={handleBack}>
            <Button variant="ghost" size="icon">
              <ArrowLeft className="w-5 h-5" />
            </Button>
          </button>
          <h1 className="text-3xl font-bold text-foreground">Billing Summary</h1>
        </div>

        {/* Billing Details */}
        <div className="bg-card border border-border rounded-lg p-6 mb-8 space-y-4">
          <h2 className="text-xl font-semibold text-foreground mb-6">Amount Due Per Person</h2>

          {participants.length === 0 ? (
            <div className="text-center text-muted-foreground py-8">No participants added</div>
          ) : (
            <div className="space-y-3">
              {participants.map((participant) => (
                <div
                  key={participant.id}
                  className="flex items-center justify-between p-4 bg-background rounded border border-border"
                >
                  <div>
                    <p className="font-medium text-foreground">{participant.name}</p>
                  </div>
                  <p className="text-lg font-bold text-foreground">${participant.total.toFixed(2)}</p>
                </div>
              ))}

              {/* Total Bill */}
              <div className="border-t border-border pt-4 mt-4">
                <div className="flex items-center justify-between">
                  <p className="text-lg font-bold text-foreground">Total Bill:</p>
                  <p className="text-2xl font-bold text-foreground">${totalBill.toFixed(2)}</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex gap-4">
          <Button onClick={handleShare} variant="outline" className="flex-1 gap-2 bg-transparent">
            <Share2 className="w-4 h-4" />
            Share
          </Button>
          <Button onClick={handleComplete} className="flex-1">
            Complete
          </Button>
        </div>
      </div>
    </main>
  )
}
