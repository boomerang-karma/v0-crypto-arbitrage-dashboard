"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { createClient } from "@/lib/supabase/client"
import { useEffect, useState } from "react"
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"

interface OrderBookSnapshot {
  id: string
  exchange: { display_name: string; name: string }
  bids: [number, number][]
  asks: [number, number][]
  timestamp: string
}

interface DepthPoint {
  price: number
  bidVolume: number
  askVolume: number
}

export function MarketDepthChart({ tradingPairId }: { tradingPairId: string }) {
  const [selectedExchange, setSelectedExchange] = useState<string>("")
  const [exchanges, setExchanges] = useState<{ id: string; name: string; display_name: string }[]>([])
  const [depthData, setDepthData] = useState<DepthPoint[]>([])

  useEffect(() => {
    const fetchExchanges = async () => {
      const supabase = createClient()
      const { data } = await supabase.from("exchanges").select("*").eq("is_active", true).order("name")

      if (data && data.length > 0) {
        setExchanges(data)
        setSelectedExchange(data[0].id)
      }
    }

    fetchExchanges()
  }, [])

  useEffect(() => {
    if (!selectedExchange || !tradingPairId) return

    const fetchDepth = async () => {
      const supabase = createClient()

      const { data } = await supabase
        .from("order_book_snapshots")
        .select(`
          id,
          bids,
          asks,
          timestamp,
          exchange:exchanges(display_name, name)
        `)
        .eq("exchange_id", selectedExchange)
        .eq("trading_pair_id", tradingPairId)
        .order("timestamp", { ascending: false })
        .limit(1)
        .single()

      if (data) {
        const snapshot = data as unknown as OrderBookSnapshot
        const bids: [number, number][] = JSON.parse(snapshot.bids as unknown as string)
        const asks: [number, number][] = JSON.parse(snapshot.asks as unknown as string)

        // Calculate cumulative volumes
        let bidCumulative = 0
        const bidDepth = bids
          .map(([price, volume]) => {
            bidCumulative += volume
            return { price, volume: bidCumulative }
          })
          .reverse()

        let askCumulative = 0
        const askDepth = asks.map(([price, volume]) => {
          askCumulative += volume
          return { price, volume: askCumulative }
        })

        // Combine into chart data
        const combined: DepthPoint[] = [
          ...bidDepth.map((d) => ({ price: d.price, bidVolume: d.volume, askVolume: 0 })),
          ...askDepth.map((d) => ({ price: d.price, bidVolume: 0, askVolume: d.volume })),
        ].sort((a, b) => a.price - b.price)

        setDepthData(combined)
      }
    }

    fetchDepth()
    const interval = setInterval(fetchDepth, 5000)

    return () => clearInterval(interval)
  }, [selectedExchange, tradingPairId])

  return (
    <Card className="bg-card border-border">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Order Book Depth</CardTitle>
          <select
            className="rounded-md border border-border bg-background px-3 py-1.5 text-sm"
            value={selectedExchange}
            onChange={(e) => setSelectedExchange(e.target.value)}
          >
            {exchanges.map((exchange) => (
              <option key={exchange.id} value={exchange.id}>
                {exchange.display_name}
              </option>
            ))}
          </select>
        </div>
        <p className="text-sm text-muted-foreground">Cumulative order book depth visualization</p>
      </CardHeader>
      <CardContent>
        {depthData.length > 0 ? (
          <ResponsiveContainer width="100%" height={400}>
            <AreaChart data={depthData}>
              <defs>
                <linearGradient id="colorBid" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="rgb(34, 197, 94)" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="rgb(34, 197, 94)" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="colorAsk" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="rgb(239, 68, 68)" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="rgb(239, 68, 68)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgb(39, 39, 42)" />
              <XAxis dataKey="price" stroke="rgb(161, 161, 170)" tickFormatter={(value) => `$${value.toFixed(2)}`} />
              <YAxis stroke="rgb(161, 161, 170)" tickFormatter={(value) => value.toFixed(2)} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "rgb(15, 15, 17)",
                  border: "1px solid rgb(39, 39, 42)",
                  borderRadius: "8px",
                  color: "rgb(250, 250, 250)",
                }}
                labelFormatter={(value) => `Price: $${value}`}
                formatter={(value: number) => [value.toFixed(4), ""]}
              />
              <Area
                type="stepAfter"
                dataKey="bidVolume"
                stroke="rgb(34, 197, 94)"
                fill="url(#colorBid)"
                strokeWidth={2}
                name="Bids"
              />
              <Area
                type="stepBefore"
                dataKey="askVolume"
                stroke="rgb(239, 68, 68)"
                fill="url(#colorAsk)"
                strokeWidth={2}
                name="Asks"
              />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-[400px] flex items-center justify-center text-muted-foreground">
            No order book data available
          </div>
        )}
      </CardContent>
    </Card>
  )
}
