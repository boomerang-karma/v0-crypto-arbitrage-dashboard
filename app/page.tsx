import { ArbitrageMatrix } from "@/components/arbitrage-matrix"
import { RecentOpportunities } from "@/components/recent-opportunities"
import { MarketStats } from "@/components/market-stats"
import { MarketDepthChart } from "@/components/market-depth-chart"
import { SpreadHistoryChart } from "@/components/spread-history-chart"
import { AdminPortal } from "@/components/admin-portal"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { UserMenu } from "@/components/user-menu"
import { getSession } from "@/lib/auth/session"
import { redirect } from "next/navigation"

export default async function Home() {
  const session = await getSession()

  if (!session) {
    redirect("/auth/login")
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="container mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded bg-primary">
                <svg className="h-5 w-5 text-primary-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"
                  />
                </svg>
              </div>
              <h1 className="text-xl font-semibold">Crypto Arbitrage Dashboard</h1>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 text-sm">
                <div className="h-2 w-2 rounded-full bg-success animate-pulse" />
                <span className="text-muted-foreground">Live</span>
              </div>
              <UserMenu />
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-6 py-6">
        <Tabs defaultValue="matrix" className="space-y-6">
          <TabsList className="bg-card border border-border">
            <TabsTrigger value="matrix">Arbitrage Matrix</TabsTrigger>
            <TabsTrigger value="opportunities">Opportunities</TabsTrigger>
            <TabsTrigger value="depth">Market Depth</TabsTrigger>
            {session.role === "admin" && <TabsTrigger value="admin">Admin</TabsTrigger>}
          </TabsList>

          <TabsContent value="matrix" className="space-y-6">
            <MarketStats />
            <ArbitrageMatrix />
          </TabsContent>

          <TabsContent value="opportunities" className="space-y-6">
            <RecentOpportunities />
          </TabsContent>

          <TabsContent value="depth" className="space-y-6">
            <MarketDepthChart tradingPairId="btc-usdt-default" />
            <SpreadHistoryChart tradingPairId="btc-usdt-default" />
          </TabsContent>

          {session.role === "admin" && (
            <TabsContent value="admin" className="space-y-6">
              <AdminPortal />
            </TabsContent>
          )}
        </Tabs>
      </main>
    </div>
  )
}

function DepthVisualization() {
  return (
    <div className="space-y-6">
      <MarketDepthChart tradingPairId="btc-usdt-default" />
      <SpreadHistoryChart tradingPairId="btc-usdt-default" />
    </div>
  )
}
