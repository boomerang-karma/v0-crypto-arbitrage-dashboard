"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { createClient } from "@/lib/supabase/client"
import { useEffect, useState } from "react"

interface Exchange {
  id: string
  name: string
  display_name: string
}

interface TradingPair {
  id: string
  symbol: string
}

interface PriceData {
  exchange_id: string
  best_bid: number
  best_ask: number
}

interface ArbitrageCell {
  buyExchange: string
  sellExchange: string
  spread: number
}

export function ArbitrageMatrix() {
  const [exchanges, setExchanges] = useState<Exchange[]>([])
  const [pairs, setPairs] = useState<TradingPair[]>([])
  const [selectedPair, setSelectedPair] = useState<string>("")
  const [priceMatrix, setPriceMatrix] = useState<Record<string, PriceData>>({})
  const [arbitrageData, setArbitrageData] = useState<ArbitrageCell[][]>([])

  useEffect(() => {
    const fetchInitialData = async () => {
      const supabase = createClient()

      const { data: exchangesData } = await supabase.from("exchanges").select("*").eq("is_active", true).order("name")

      const { data: pairsData } = await supabase.from("trading_pairs").select("*").eq("is_active", true).order("symbol")

      if (exchangesData) setExchanges(exchangesData)
      if (pairsData) {
        setPairs(pairsData)
        if (pairsData.length > 0) setSelectedPair(pairsData[0].id)
      }
    }

    fetchInitialData()
  }, [])

  useEffect(() => {
    if (!selectedPair || exchanges.length === 0) return

    const fetchPrices = async () => {
      const supabase = createClient()

      // Get latest order book snapshot for each exchange
      const priceData: Record<string, PriceData> = {}

      for (const exchange of exchanges) {
        const { data } = await supabase
          .from("order_book_snapshots")
          .select("best_bid, best_ask")
          .eq("exchange_id", exchange.id)
          .eq("trading_pair_id", selectedPair)
          .order("timestamp", { ascending: false })
          .limit(1)
          .single()

        if (data) {
          priceData[exchange.id] = {
            exchange_id: exchange.id,
            best_bid: data.best_bid || 0,
            best_ask: data.best_ask || 0,
          }
        }
      }

      setPriceMatrix(priceData)

      // Calculate arbitrage opportunities
      const matrix: ArbitrageCell[][] = []
      for (let i = 0; i < exchanges.length; i++) {
        matrix[i] = []
        for (let j = 0; j < exchanges.length; j++) {
          if (i === j) {
            matrix[i][j] = { buyExchange: "", sellExchange: "", spread: 0 }
          } else {
            const buyPrice = priceData[exchanges[j].id]?.best_ask || 0
            const sellPrice = priceData[exchanges[i].id]?.best_bid || 0
            const spread = buyPrice > 0 ? ((sellPrice - buyPrice) / buyPrice) * 100 : 0
            matrix[i][j] = {
              buyExchange: exchanges[j].display_name,
              sellExchange: exchanges[i].display_name,
              spread,
            }
          }
        }
      }

      setArbitrageData(matrix)
    }

    fetchPrices()
    const interval = setInterval(fetchPrices, 5000) // Update every 5 seconds

    return () => clearInterval(interval)
  }, [selectedPair, exchanges])

  const getSpreadColor = (spread: number) => {
    if (spread > 1) return "text-success font-semibold"
    if (spread > 0.5) return "text-warning font-semibold"
    if (spread > 0) return "text-primary"
    return "text-muted-foreground"
  }

  const getSpreadBgColor = (spread: number) => {
    if (spread > 1) return "bg-success/10 border-success/20"
    if (spread > 0.5) return "bg-warning/10 border-warning/20"
    if (spread > 0) return "bg-primary/10 border-primary/20"
    return "bg-card"
  }

  return (
    <Card className="bg-card border-border">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Cross-Exchange Arbitrage Matrix</CardTitle>
          <div className="flex items-center gap-2">
            <select
              className="rounded-md border border-border bg-background px-3 py-1.5 text-sm"
              value={selectedPair}
              onChange={(e) => setSelectedPair(e.target.value)}
            >
              {pairs.map((pair) => (
                <option key={pair.id} value={pair.id}>
                  {pair.symbol}
                </option>
              ))}
            </select>
          </div>
        </div>
        <p className="text-sm text-muted-foreground mt-2">
          Buy on column exchange → Sell on row exchange. Positive values indicate profit opportunity.
        </p>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr>
                <th className="border border-border bg-muted p-3 text-left text-sm font-medium">Sell \ Buy</th>
                {exchanges.map((exchange) => (
                  <th key={exchange.id} className="border border-border bg-muted p-3 text-center text-sm font-medium">
                    {exchange.display_name}
                    <div className="text-xs text-muted-foreground font-normal mt-1">
                      Ask: ${priceMatrix[exchange.id]?.best_ask.toFixed(2) || "—"}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {exchanges.map((sellExchange, i) => (
                <tr key={sellExchange.id}>
                  <td className="border border-border bg-muted p-3 text-sm font-medium">
                    {sellExchange.display_name}
                    <div className="text-xs text-muted-foreground font-normal mt-1">
                      Bid: ${priceMatrix[sellExchange.id]?.best_bid.toFixed(2) || "—"}
                    </div>
                  </td>
                  {exchanges.map((buyExchange, j) => {
                    const cell = arbitrageData[i]?.[j]
                    if (i === j) {
                      return (
                        <td key={buyExchange.id} className="border border-border bg-secondary/30 p-3">
                          <div className="text-center text-xs text-muted-foreground">—</div>
                        </td>
                      )
                    }
                    return (
                      <td
                        key={buyExchange.id}
                        className={`border border-border p-3 transition-colors ${getSpreadBgColor(cell?.spread || 0)}`}
                      >
                        {cell && (
                          <div className="text-center">
                            <div className={`text-sm font-mono ${getSpreadColor(cell.spread)}`}>
                              {cell.spread > 0 ? "+" : ""}
                              {cell.spread.toFixed(3)}%
                            </div>
                            {cell.spread > 0.5 && (
                              <Badge variant="outline" className="mt-1 text-xs border-success/50 text-success">
                                Opportunity
                              </Badge>
                            )}
                          </div>
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-6 flex items-center gap-6 text-sm">
          <div className="flex items-center gap-2">
            <div className="h-3 w-3 rounded bg-success/20 border border-success/30" />
            <span className="text-muted-foreground">High (&gt; 1%)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-3 w-3 rounded bg-warning/20 border border-warning/30" />
            <span className="text-muted-foreground">Medium (0.5-1%)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-3 w-3 rounded bg-primary/20 border border-primary/30" />
            <span className="text-muted-foreground">Low (&gt; 0%)</span>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
