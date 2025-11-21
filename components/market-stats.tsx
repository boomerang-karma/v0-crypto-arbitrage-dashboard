"use client"

import { Card, CardContent } from "@/components/ui/card"
import { ArrowUpRight, Activity } from "lucide-react"
import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"

export function MarketStats() {
  const [stats, setStats] = useState({
    totalOpportunities: 0,
    avgSpread: 0,
    topSpread: 0,
    activeExchanges: 0,
  })

  useEffect(() => {
    const fetchStats = async () => {
      const supabase = createClient()

      // Get recent opportunities (last hour)
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString()

      const { data: opportunities } = await supabase
        .from("arbitrage_opportunities")
        .select("spread_percentage")
        .gte("detected_at", oneHourAgo)
        .eq("status", "active")

      const { data: exchanges } = await supabase.from("exchanges").select("id").eq("is_active", true)

      if (opportunities) {
        const spreads = opportunities.map((o) => o.spread_percentage)
        setStats({
          totalOpportunities: opportunities.length,
          avgSpread: spreads.length > 0 ? spreads.reduce((a, b) => a + b, 0) / spreads.length : 0,
          topSpread: spreads.length > 0 ? Math.max(...spreads) : 0,
          activeExchanges: exchanges?.length || 0,
        })
      }
    }

    fetchStats()
    const interval = setInterval(fetchStats, 10000) // Update every 10 seconds

    return () => clearInterval(interval)
  }, [])

  return (
    <div className="grid gap-4 md:grid-cols-4">
      <Card className="bg-card border-border">
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Opportunities (1h)</p>
              <p className="text-2xl font-bold mt-2">{stats.totalOpportunities}</p>
            </div>
            <Activity className="h-8 w-8 text-primary" />
          </div>
        </CardContent>
      </Card>

      <Card className="bg-card border-border">
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Avg Spread</p>
              <p className="text-2xl font-bold mt-2 text-success">{stats.avgSpread.toFixed(2)}%</p>
            </div>
            <ArrowUpRight className="h-8 w-8 text-success" />
          </div>
        </CardContent>
      </Card>

      <Card className="bg-card border-border">
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Top Spread</p>
              <p className="text-2xl font-bold mt-2 text-warning">{stats.topSpread.toFixed(2)}%</p>
            </div>
            <ArrowUpRight className="h-8 w-8 text-warning" />
          </div>
        </CardContent>
      </Card>

      <Card className="bg-card border-border">
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Active Exchanges</p>
              <p className="text-2xl font-bold mt-2">{stats.activeExchanges}</p>
            </div>
            <Activity className="h-8 w-8 text-muted-foreground" />
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
