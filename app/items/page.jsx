"use client"
import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Trash2, ArrowLeft, Plus, Minus } from "lucide-react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { createNewSession, getSessionId, saveSessionData, getSessionData } from "@/lib/session-storage"

export default function ItemsPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [sessionId, setSessionId] = useState(null)
  const [items, setItems] = useState([])
  const [itemName, setItemName] = useState("")
  const [itemPrice, setItemPrice] = useState("")
  const [itemQuantity, setItemQuantity] = useState("1")
  const [tax, setTax] = useState("")
  const [serviceCharge, setServiceCharge] = useState("")

  // Initialize session on component mount
  useEffect(() => {
    const existingSessionId = getSessionId()

    if (existingSessionId) {
      // Restore data from existing session
      const sessionData = getSessionData(existingSessionId)
      if (sessionData) {
        setItems(sessionData.items || [])
        setTax(sessionData.tax || "")
        setServiceCharge(sessionData.serviceCharge || "")
      }
      setSessionId(existingSessionId)
    } else {
      // Create new session
      const newSessionId = createNewSession()
      setSessionId(newSessionId)
    }
  }, [])

  // Save items data to localStorage whenever it changes
  useEffect(() => {
    if (sessionId) {
      saveSessionData(sessionId, {
        items,
        tax,
        serviceCharge,
      })
    }
  }, [items, tax, serviceCharge, sessionId])

  // Add a new item to the list
  const handleAddItem = () => {
    if (itemName.trim() && itemPrice.trim()) {
      const newItem = {
        id: Date.now().toString(),
        name: itemName,
        price: Number.parseFloat(itemPrice),
        quantity: Math.max(1, Number.parseInt(itemQuantity) || 1),
      }
      setItems([...items, newItem])
      setItemName("")
      setItemPrice("")
      setItemQuantity("1")
    }
  }

  // Remove an item from the list
  const handleDeleteItem = (id) => {
    setItems(items.filter((item) => item.id !== id))
  }

  // Increase quantity of an item
  const handleIncreaseQuantity = (id) => {
    setItems(items.map((item) => (item.id === id ? { ...item, quantity: item.quantity + 1 } : item)))
  }

  // Decrease quantity of an item (minimum 1)
  const handleDecreaseQuantity = (id) => {
    setItems(
      items.map((item) => (item.id === id && item.quantity > 1 ? { ...item, quantity: item.quantity - 1 } : item)),
    )
  }

  // Calculate subtotal from all items
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0)

  // Calculate tax or service charge amount based on whether it's a percentage or absolute value
  const calculateAmount = (input, subtotal) => {
    if (!input) return 0
    const value = Number.parseFloat(input)
    if (isNaN(value)) return 0
    if (input.includes("%")) {
      return (subtotal * value) / 100
    }
    return value
  }

  const taxAmount = calculateAmount(tax, subtotal)
  const serviceChargeAmount = calculateAmount(serviceCharge, subtotal)
  const total = subtotal + taxAmount + serviceChargeAmount

  const getTaxLabel = () => {
    if (!tax) return "Tax"
    return tax.includes("%") ? `Tax (${tax})` : `Tax`
  }

  const getServiceChargeLabel = () => {
    if (!serviceCharge) return "Service Charge"
    return serviceCharge.includes("%") ? `Service Charge (${serviceCharge})` : `Service Charge`
  }

  // Navigate to participants page with session ID
  const handleContinue = () => {
    if (items.length === 0 || !sessionId) return
    router.push(`/participants?session=${sessionId}`)
  }

  return (
    <main className="min-h-screen bg-background p-4">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <Link href="/">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="w-5 h-5" />
            </Button>
          </Link>
          <h1 className="text-3xl font-bold text-foreground">Add Items</h1>
        </div>

        {/* Item Form */}
        <div className="bg-card border border-border rounded-lg p-6 mb-8 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-foreground mb-2">Item Name</label>
              <Input
                type="text"
                placeholder="Enter item name"
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                onKeyPress={(e) => e.key === "Enter" && handleAddItem()}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-2">Price</label>
              <Input
                type="number"
                placeholder="Enter price"
                value={itemPrice}
                onChange={(e) => setItemPrice(e.target.value)}
                onKeyPress={(e) => e.key === "Enter" && handleAddItem()}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-2">Quantity</label>
              <Input
                type="number"
                placeholder="1"
                value={itemQuantity}
                onChange={(e) => setItemQuantity(e.target.value)}
                onKeyPress={(e) => e.key === "Enter" && handleAddItem()}
                min="1"
              />
            </div>
          </div>
          <Button onClick={handleAddItem} className="w-full">
            Add Item
          </Button>
        </div>

        {/* Items List */}
        {items.length > 0 && (
          <div className="bg-card border border-border rounded-lg p-6 mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">Items</h2>
            <div className="space-y-3">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between p-3 bg-background rounded border border-border"
                >
                  <div className="flex-1">
                    <p className="font-medium text-foreground">{item.name}</p>
                    <p className="text-sm text-muted-foreground">
                      ${item.price.toFixed(2)} × {item.quantity} = ${(item.price * item.quantity).toFixed(2)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 mr-4">
                    <button
                      onClick={() => handleDecreaseQuantity(item.id)}
                      className="p-1 hover:bg-muted rounded transition-colors"
                    >
                      <Minus className="w-4 h-4 text-foreground" />
                    </button>
                    <span className="w-8 text-center font-medium text-foreground">{item.quantity}</span>
                    <button
                      onClick={() => handleIncreaseQuantity(item.id)}
                      className="p-1 hover:bg-muted rounded transition-colors"
                    >
                      <Plus className="w-4 h-4 text-foreground" />
                    </button>
                  </div>
                  <button
                    onClick={() => handleDeleteItem(item.id)}
                    className="text-destructive hover:text-destructive/80 transition-colors"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tax and Service Charge */}
        <div className="bg-card border border-border rounded-lg p-6 mb-8 space-y-4">
          <h2 className="text-xl font-semibold text-foreground">Additional Charges</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-foreground mb-2">Tax (% or amount)</label>
              <Input type="text" placeholder="e.g., 10% or 50" value={tax} onChange={(e) => setTax(e.target.value)} />
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-2">Service Charge (% or amount)</label>
              <Input
                type="text"
                placeholder="e.g., 15% or 75"
                value={serviceCharge}
                onChange={(e) => setServiceCharge(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Summary */}
        {items.length > 0 && (
          <div className="bg-card border border-border rounded-lg p-6 space-y-3">
            <div className="flex justify-between text-foreground">
              <span>Subtotal:</span>
              <span>${subtotal.toFixed(2)}</span>
            </div>
            {tax && (
              <div className="flex justify-between text-foreground">
                <span>{getTaxLabel()}:</span>
                <span>${taxAmount.toFixed(2)}</span>
              </div>
            )}
            {serviceCharge && (
              <div className="flex justify-between text-foreground">
                <span>{getServiceChargeLabel()}:</span>
                <span>${serviceChargeAmount.toFixed(2)}</span>
              </div>
            )}
            <div className="border-t border-border pt-3 flex justify-between font-bold text-lg text-foreground">
              <span>Total:</span>
              <span>${total.toFixed(2)}</span>
            </div>
            <Button onClick={handleContinue} className="w-full mt-4">
              Continue to Participants
            </Button>
          </div>
        )}
      </div>
    </main>
  )
}
