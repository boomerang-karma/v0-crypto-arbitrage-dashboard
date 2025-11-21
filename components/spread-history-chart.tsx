"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { createClient } from "@/lib/supabase/client"
import { useEffect, useState } from "react"
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { format } from "date-fns"

interface SpreadData {
  timestamp: string
  spread: number
  exchange: string
}

export function SpreadHistoryChart({ tradingPairId }: { tradingPairId: string }) {
  const [spreadData, setSpreadData] = useState<SpreadData[]>([])
  const [timeRange, setTimeRange] = useState<"1h" | "6h" | "24h">("1h")

  useEffect(() => {
    if (!tradingPairId) return

    const fetchSpreadHistory = async () => {
      const supabase = createClient()

      const now = new Date()
      const hoursAgo = timeRange === "1h" ? 1 : timeRange === "6h" ? 6 : 24
      const startTime = new Date(now.getTime() - hoursAgo * 60 * 60 * 1000).toISOString()

      const { data } = await supabase
        .from("order_book_snapshots")
        .select(`
          timestamp,
          spread,
          exchange:exchanges(display_name)
        `)
        .eq("trading_pair_id", tradingPairId)
        .gte("timestamp", startTime)
        .order("timestamp", { ascending: true })
        .limit(200)

      if (data) {
        const formatted = data.map((d) => ({
          timestamp: d.timestamp,
          spread: d.spread || 0,
          exchange: (d.exchange as unknown as { display_name: string }).display_name,
        }))
        setSpreadData(formatted)
      }
    }

    fetchSpreadHistory()
    const interval = setInterval(fetchSpreadHistory, 10000)

    return () => clearInterval(interval)
  }, [tradingPairId, timeRange])

  // Group by exchange for multiple lines
  const exchangeGroups = spreadData.reduce(
    (acc, item) => {
      if (!acc[item.exchange]) acc[item.exchange] = []
      acc[item.exchange].push(item)
      return acc
    },
    {} as Record<string, SpreadData[]>,
  )

  // Prepare data for chart
  const chartData = spreadData.map((d) => ({
    timestamp: new Date(d.timestamp).getTime(),
    [d.exchange]: d.spread,
  }))

  // Merge by timestamp
  const mergedData = Object.values(
    chartData.reduce(
      (acc, item) => {
        const key = item.timestamp
        if (!acc[key]) acc[key] = { timestamp: key }
        Object.assign(acc[key], item)
        return acc
      },
      {} as Record<number, any>,
    ),
  ).sort((a, b) => a.timestamp - b.timestamp)

  const colors = ["rgb(59, 130, 246)", "rgb(34, 197, 94)", "rgb(234, 179, 8)", "rgb(239, 68, 68)", "rgb(168, 85, 247)"]

  return (
    <Card className="bg-card border-border">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Spread History</CardTitle>
          <div className="flex gap-2">
            {(["1h", "6h", "24h"] as const).map((range) => (
              <button
                key={range}
                onClick={() => setTimeRange(range)}
                className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
                  timeRange === range
                    ? "bg-primary text-primary-foreground"
                    : "bg-background border border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                {range}
              </button>
            ))}
          </div>
        </div>
        <p className="text-sm text-muted-foreground">Order book spread over time across exchanges</p>
      </CardHeader>
      <CardContent>
        {mergedData.length > 0 ? (
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={mergedData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgb(39, 39, 42)" />
              <XAxis
                dataKey="timestamp"
                stroke="rgb(161, 161, 170)"
                tickFormatter={(value) => format(new Date(value), "HH:mm")}
              />
              <YAxis stroke="rgb(161, 161, 170)" tickFormatter={(value) => `$${value.toFixed(2)}`} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "rgb(15, 15, 17)",
                  border: "1px solid rgb(39, 39, 42)",
                  borderRadius: "8px",
                  color: "rgb(250, 250, 250)",
                }}
                labelFormatter={(value) => format(new Date(value), "MMM dd, HH:mm:ss")}
                formatter={(value: number) => [`$${value.toFixed(4)}`, ""]}
              />
              {Object.keys(exchangeGroups).map((exchange, i) => (
                <Line
                  key={exchange}
                  type="monotone"
                  dataKey={exchange}
                  stroke={colors[i % colors.length]}
                  strokeWidth={2}
                  dot={false}
                  name={exchange}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-[300px] flex items-center justify-center text-muted-foreground">
            No spread history data available
          </div>
        )}
      </CardContent>
    </Card>
  )
}
