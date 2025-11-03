"use client"
import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Trash2, ArrowLeft } from "lucide-react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { getSessionId, saveSessionData, getSessionData } from "@/lib/session-storage"

export default function ParticipantsPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [sessionId, setSessionId] = useState(null)
  const [items, setItems] = useState([])
  const [itemInstances, setItemInstances] = useState([])
  const [participants, setParticipants] = useState([])
  const [participantName, setParticipantName] = useState("")
  const [tax, setTax] = useState(0)
  const [serviceCharge, setServiceCharge] = useState(0)
  const [originalTax, setOriginalTax] = useState("")
  const [originalServiceCharge, setOriginalServiceCharge] = useState("")

  // Create item instances from items array with individual pricing
  const createItemInstances = () => {
    const instances = []
    ;(items || []).forEach((item) => {
      // Calculate tax and service charge for this specific item
      let itemTaxAmount = 0
      if (originalTax.includes("%")) {
        itemTaxAmount = (item.price * tax) / 100
      } else {
        itemTaxAmount = tax / items.length // Distribute fixed tax across items
      }

      let itemChargeAmount = 0
      if (originalServiceCharge.includes("%")) {
        itemChargeAmount = (item.price * serviceCharge) / 100
      } else {
        itemChargeAmount = serviceCharge / items.length // Distribute fixed charge across items
      }

      const pricePerInstance = item.price + itemTaxAmount + itemChargeAmount

      for (let i = 0; i < item.quantity; i++) {
        instances.push({
          instanceId: `${item.id}-${i}`,
          itemId: item.id,
          name: item.name,
          price: item.price,
          pricePerInstance: pricePerInstance,
          index: i,
        })
      }
    })
    return instances
  }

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
      setParticipants(sessionData.participants || [])
      setOriginalTax(sessionData.tax || "")
      setOriginalServiceCharge(sessionData.serviceCharge || "")
      setTax(Number.parseFloat(sessionData.tax) || 0)
      setServiceCharge(Number.parseFloat(sessionData.serviceCharge) || 0)
    }
  }, [router])

  useEffect(() => {
    const instances = createItemInstances()
    setItemInstances(instances)
  }, [items, tax, serviceCharge, originalTax, originalServiceCharge])

  // Save participants data to localStorage whenever it changes
  useEffect(() => {
    if (sessionId) {
      const sessionData = getSessionData(sessionId)
      saveSessionData(sessionId, {
        ...sessionData,
        participants,
      })
    }
  }, [participants, sessionId])

  // Add a new participant to the list
  const handleAddParticipant = () => {
    if (participantName.trim()) {
      const newParticipant = {
        id: Date.now().toString(),
        name: participantName,
        assignedInstances: [],
      }
      setParticipants([...participants, newParticipant])
      setParticipantName("")
    }
  }

  // Remove a participant from the list
  const handleDeleteParticipant = (id) => {
    setParticipants(participants.filter((p) => p.id !== id))
  }

  // Assign or unassign an item instance to a participant
  const handleAssignInstance = (participantId, instanceId) => {
    setParticipants(
      participants.map((p) => {
        if (p.id === participantId) {
          const isAssigned = p.assignedInstances.includes(instanceId)
          return {
            ...p,
            assignedInstances: isAssigned
              ? p.assignedInstances.filter((id) => id !== instanceId)
              : [...p.assignedInstances, instanceId],
          }
        }
        return p
      }),
    )
  }

  // Check if an item instance is assigned to any participant
  const isInstanceAssigned = (instanceId) => {
    return participants.some((p) => p.assignedInstances.includes(instanceId))
  }

  // Check if all item instances have been assigned
  const areAllItemsAssigned = () => {
    return itemInstances.length > 0 && itemInstances.every((instance) => isInstanceAssigned(instance.instanceId))
  }

  // Get count of unassigned items
  const getUnassignedCount = () => {
    return itemInstances.filter((instance) => !isInstanceAssigned(instance.instanceId)).length
  }

  // Find which participant an item instance is assigned to
  const getInstanceAssignedTo = (instanceId) => {
    return participants.find((p) => p.assignedInstances.includes(instanceId))
  }

  // Calculate total amount owed by a participant
  const calculateParticipantTotal = (participant) => {
    return participant.assignedInstances.reduce((sum, instanceId) => {
      const instance = itemInstances.find((i) => i.instanceId === instanceId)
      return sum + (instance ? instance.pricePerInstance : 0)
    }, 0)
  }

  // Calculate subtotal and totals for the bill
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0)

  let taxAmount = 0
  if (originalTax.includes("%")) {
    taxAmount = (subtotal * tax) / 100
  } else {
    taxAmount = tax
  }

  let chargeAmount = 0
  if (originalServiceCharge.includes("%")) {
    chargeAmount = (subtotal * serviceCharge) / 100
  } else {
    chargeAmount = serviceCharge
  }

  const totalBill = subtotal + taxAmount + chargeAmount

  // Navigate to billing page with session ID
  const handleContinueToBilling = () => {
    if (!areAllItemsAssigned() || !sessionId) return
    router.push(`/billing?session=${sessionId}`)
  }

  return (
    <main className="min-h-screen bg-background p-4">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <Link href={`/items?session=${sessionId}`}>
            <Button variant="ghost" size="icon">
              <ArrowLeft className="w-5 h-5" />
            </Button>
          </Link>
          <h1 className="text-3xl font-bold text-foreground">Add Participants</h1>
        </div>

        {/* Participant Form */}
        <div className="bg-card border border-border rounded-lg p-6 mb-8 space-y-4">
          <div className="flex gap-4">
            <Input
              type="text"
              placeholder="Enter participant name"
              value={participantName}
              onChange={(e) => setParticipantName(e.target.value)}
              onKeyPress={(e) => e.key === "Enter" && handleAddParticipant()}
              className="flex-1"
            />
            <Button onClick={handleAddParticipant}>Add Participant</Button>
          </div>
        </div>

        {/* Participants and Item Assignment */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Items List */}
          <div className="lg:col-span-1">
            <div className="bg-card border border-border rounded-lg p-6 sticky top-4">
              <h2 className="text-xl font-semibold text-foreground mb-4">Items</h2>
              <div className="space-y-3">
                {items.map((item) => {
                  const basePrice = item.price * item.quantity
                  return (
                    <div key={item.id} className="p-3 bg-background rounded border border-border">
                      <p className="font-medium text-foreground text-sm">{item.name}</p>
                      <p className="text-xs text-muted-foreground mt-1">${basePrice.toFixed(2)}</p>
                      <p className="text-xs text-muted-foreground">
                        (${item.price.toFixed(2)} × {item.quantity})
                      </p>
                    </div>
                  )
                })}
                <div className="border-t border-border pt-3 mt-3">
                  <div className="flex justify-between text-sm text-muted-foreground">
                    <span>Subtotal:</span>
                    <span>${subtotal.toFixed(2)}</span>
                  </div>
                  {taxAmount > 0 && (
                    <div className="flex justify-between text-sm text-muted-foreground">
                      <span>Tax:</span>
                      <span>${taxAmount.toFixed(2)}</span>
                    </div>
                  )}
                  {chargeAmount > 0 && (
                    <div className="flex justify-between text-sm text-muted-foreground">
                      <span>Service Charge:</span>
                      <span>${chargeAmount.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-bold text-foreground mt-2">
                    <span>Total:</span>
                    <span>${totalBill.toFixed(2)}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Participants */}
          <div className="lg:col-span-2 space-y-4">
            {participants.length === 0 ? (
              <div className="bg-card border border-border rounded-lg p-6 text-center text-muted-foreground">
                Add participants to get started
              </div>
            ) : (
              participants.map((participant) => (
                <div key={participant.id} className="bg-card border border-border rounded-lg p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold text-foreground">{participant.name}</h3>
                    <button
                      onClick={() => handleDeleteParticipant(participant.id)}
                      className="text-destructive hover:text-destructive/80 transition-colors"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>

                  {/* Item Assignment */}
                  <div className="space-y-2 mb-4">
                    {itemInstances.map((instance) => {
                      const isAssigned = participant.assignedInstances.includes(instance.instanceId)
                      const assignedTo = getInstanceAssignedTo(instance.instanceId)
                      const isAssignedToOther = assignedTo && assignedTo.id !== participant.id

                      return (
                        <label
                          key={instance.instanceId}
                          className={`flex items-center gap-3 p-3 bg-background rounded border border-border cursor-pointer transition-colors ${
                            isAssignedToOther ? "opacity-50 cursor-not-allowed" : "hover:bg-muted"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isAssigned}
                            onChange={() => handleAssignInstance(participant.id, instance.instanceId)}
                            disabled={isAssignedToOther}
                            className="w-4 h-4 rounded"
                          />
                          <div className="flex-1">
                            <p className="font-medium text-foreground text-sm">
                              {instance.name} {instance.index > 0 && `(#${instance.index + 1})`}
                            </p>
                            <p className="text-xs text-muted-foreground">${instance.pricePerInstance.toFixed(2)}</p>
                          </div>
                        </label>
                      )
                    })}
                  </div>

                  {/* Participant Total */}
                  <div className="border-t border-border pt-3">
                    <div className="flex justify-between font-bold text-foreground">
                      <span>Total:</span>
                      <span>${calculateParticipantTotal(participant).toFixed(2)}</span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Summary */}
        {participants.length > 0 && (
          <div className="mt-8 bg-card border border-border rounded-lg p-6">
            <h2 className="text-xl font-semibold text-foreground mb-4">Summary</h2>
            <div className="space-y-2">
              {participants.map((participant) => (
                <div key={participant.id} className="flex justify-between text-foreground">
                  <span>{participant.name}:</span>
                  <span>${calculateParticipantTotal(participant).toFixed(2)}</span>
                </div>
              ))}
              <div className="border-t border-border pt-3 mt-3 flex justify-between font-bold text-lg text-foreground">
                <span>Total Bill:</span>
                <span>${totalBill.toFixed(2)}</span>
              </div>
            </div>

            {!areAllItemsAssigned() && (
              <div className="mt-4 p-3 bg-destructive/10 border border-destructive/30 rounded text-destructive text-sm">
                Please assign all {getUnassignedCount()} remaining item(s) to participants before proceeding.
              </div>
            )}

            <div className="mt-6">
              <Button onClick={handleContinueToBilling} className="w-full" disabled={!areAllItemsAssigned()}>
                Continue to Billing
              </Button>
            </div>
          </div>
        )}
      </div>
    </main>
  )
}
