"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { createClient } from "@/lib/supabase/client"
import { useEffect, useState } from "react"
import { ArrowRight, Clock } from "lucide-react"
import { formatDistanceToNow } from "date-fns"

interface Opportunity {
  id: string
  trading_pair: { symbol: string }
  buy_exchange: { display_name: string }
  sell_exchange: { display_name: string }
  buy_price: number
  sell_price: number
  spread_percentage: number
  volume_available: number
  detected_at: string
  status: string
}

export function RecentOpportunities() {
  const [opportunities, setOpportunities] = useState<Opportunity[]>([])

  useEffect(() => {
    const fetchOpportunities = async () => {
      const supabase = createClient()

      const { data } = await supabase
        .from("arbitrage_opportunities")
        .select(`
          *,
          trading_pair:trading_pairs(symbol),
          buy_exchange:exchanges!buy_exchange_id(display_name),
          sell_exchange:exchanges!sell_exchange_id(display_name)
        `)
        .order("detected_at", { ascending: false })
        .limit(50)

      if (data) {
        setOpportunities(data as unknown as Opportunity[])
      }
    }

    fetchOpportunities()
    const interval = setInterval(fetchOpportunities, 5000)

    return () => clearInterval(interval)
  }, [])

  return (
    <Card className="bg-card border-border">
      <CardHeader>
        <CardTitle>Recent Arbitrage Opportunities</CardTitle>
        <p className="text-sm text-muted-foreground">Live feed of detected arbitrage opportunities across exchanges</p>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {opportunities.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              No opportunities detected yet. Start the ingestion engine to collect data.
            </div>
          ) : (
            opportunities.map((opp) => (
              <div
                key={opp.id}
                className="flex items-center justify-between p-4 rounded-lg border border-border bg-background hover:bg-muted/50 transition-colors"
              >
                <div className="flex items-center gap-4 flex-1">
                  <div className="font-mono text-lg font-semibold">{opp.trading_pair.symbol}</div>

                  <div className="flex items-center gap-2 text-sm">
                    <Badge variant="outline" className="font-normal">
                      {opp.buy_exchange.display_name}
                    </Badge>
                    <ArrowRight className="h-4 w-4 text-muted-foreground" />
                    <Badge variant="outline" className="font-normal">
                      {opp.sell_exchange.display_name}
                    </Badge>
                  </div>

                  <div className="flex items-center gap-4 ml-auto text-sm font-mono">
                    <div>
                      <span className="text-muted-foreground">Buy:</span>{" "}
                      <span className="text-destructive">${opp.buy_price.toFixed(2)}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Sell:</span>{" "}
                      <span className="text-success">${opp.sell_price.toFixed(2)}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-4 ml-6">
                  <div className="text-right">
                    <div
                      className={`text-lg font-bold font-mono ${
                        opp.spread_percentage > 1
                          ? "text-success"
                          : opp.spread_percentage > 0.5
                            ? "text-warning"
                            : "text-primary"
                      }`}
                    >
                      +{opp.spread_percentage.toFixed(3)}%
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">Vol: {opp.volume_available.toFixed(4)}</div>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground min-w-[100px]">
                    <Clock className="h-3 w-3" />
                    {formatDistanceToNow(new Date(opp.detected_at), { addSuffix: true })}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  )
}
