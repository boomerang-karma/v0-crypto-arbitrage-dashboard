"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { createClient } from "@/lib/supabase/client"
import { useEffect, useState } from "react"
import { Settings, Database, PlayCircle, PauseCircle, Trash2 } from "lucide-react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { UserManagement } from "@/components/user-management"

interface Exchange {
  id: string
  name: string
  display_name: string
  is_active: boolean
  created_at: string
  updated_at: string
}

interface TradingPair {
  id: string
  symbol: string
  base_currency: string
  quote_currency: string
  is_active: boolean
  created_at: string
}

interface DatabaseStats {
  snapshots: number
  opportunities: number
  exchanges: number
  pairs: number
}

interface User {
  id: string
  username: string
  role: string
  is_active: boolean
  created_at: string
}

export function AdminPortal() {
  const [exchanges, setExchanges] = useState<Exchange[]>([])
  const [pairs, setPairs] = useState<TradingPair[]>([])
  const [stats, setStats] = useState<DatabaseStats>({
    snapshots: 0,
    opportunities: 0,
    exchanges: 0,
    pairs: 0,
  })
  const [newPair, setNewPair] = useState({ symbol: "", base: "", quote: "" })
  const [users, setUsers] = useState<User[]>([])
  const [currentUserId, setCurrentUserId] = useState<string>("")

  useEffect(() => {
    fetchData()
    fetchCurrentUser()
  }, [])

  const fetchCurrentUser = async () => {
    const supabase = createClient()

    // Get session token from cookie
    const sessionToken = document.cookie
      .split("; ")
      .find((row) => row.startsWith("auth_session="))
      ?.split("=")[1]

    if (!sessionToken) return

    // Fetch session and user data
    const { data: session } = await supabase.from("sessions").select("user_id").eq("token", sessionToken).single()

    if (session) {
      setCurrentUserId(session.user_id)
    }
  }

  const fetchData = async () => {
    const supabase = createClient()

    // Fetch exchanges
    const { data: exchangesData } = await supabase.from("exchanges").select("*").order("name")

    // Fetch trading pairs
    const { data: pairsData } = await supabase.from("trading_pairs").select("*").order("symbol")

    // Fetch database stats
    const { count: snapshotsCount } = await supabase
      .from("order_book_snapshots")
      .select("*", { count: "exact", head: true })

    const { count: opportunitiesCount } = await supabase
      .from("arbitrage_opportunities")
      .select("*", { count: "exact", head: true })

    const { data: usersData } = await supabase
      .from("users")
      .select("id, username, role, is_active, created_at")
      .order("created_at", { ascending: false })

    if (exchangesData) setExchanges(exchangesData)
    if (pairsData) setPairs(pairsData)
    if (usersData) setUsers(usersData)

    setStats({
      snapshots: snapshotsCount || 0,
      opportunities: opportunitiesCount || 0,
      exchanges: exchangesData?.length || 0,
      pairs: pairsData?.length || 0,
    })
  }

  const toggleExchange = async (id: string, currentStatus: boolean) => {
    const supabase = createClient()
    await supabase
      .from("exchanges")
      .update({ is_active: !currentStatus, updated_at: new Date().toISOString() })
      .eq("id", id)

    fetchData()
  }

  const togglePair = async (id: string, currentStatus: boolean) => {
    const supabase = createClient()
    await supabase.from("trading_pairs").update({ is_active: !currentStatus }).eq("id", id)

    fetchData()
  }

  const addTradingPair = async () => {
    if (!newPair.symbol || !newPair.base || !newPair.quote) return

    const supabase = createClient()
    await supabase.from("trading_pairs").insert({
      symbol: newPair.symbol.toUpperCase(),
      base_currency: newPair.base.toUpperCase(),
      quote_currency: newPair.quote.toUpperCase(),
      is_active: true,
    })

    setNewPair({ symbol: "", base: "", quote: "" })
    fetchData()
  }

  const clearOldData = async (hours: number) => {
    const supabase = createClient()
    const cutoffTime = new Date(Date.now() - hours * 60 * 60 * 1000).toISOString()

    await supabase.from("order_book_snapshots").delete().lt("timestamp", cutoffTime)

    await supabase.from("arbitrage_opportunities").delete().lt("detected_at", cutoffTime)

    fetchData()
  }

  return (
    <Tabs defaultValue="system" className="space-y-6">
      <TabsList className="bg-card border border-border">
        <TabsTrigger value="system">System Settings</TabsTrigger>
        <TabsTrigger value="users">User Management</TabsTrigger>
      </TabsList>

      <TabsContent value="system" className="space-y-6">
        {/* Database Stats */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card className="bg-card border-border">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Snapshots</p>
                  <p className="text-2xl font-bold mt-2">{stats.snapshots.toLocaleString()}</p>
                </div>
                <Database className="h-8 w-8 text-primary" />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card border-border">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Opportunities</p>
                  <p className="text-2xl font-bold mt-2">{stats.opportunities.toLocaleString()}</p>
                </div>
                <Database className="h-8 w-8 text-success" />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card border-border">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Exchanges</p>
                  <p className="text-2xl font-bold mt-2">{stats.exchanges}</p>
                </div>
                <Settings className="h-8 w-8 text-warning" />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card border-border">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Trading Pairs</p>
                  <p className="text-2xl font-bold mt-2">{stats.pairs}</p>
                </div>
                <Settings className="h-8 w-8 text-muted-foreground" />
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {/* Exchange Management */}
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle>Exchange Management</CardTitle>
              <p className="text-sm text-muted-foreground">Enable or disable exchanges for data collection</p>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {exchanges.map((exchange) => (
                  <div
                    key={exchange.id}
                    className="flex items-center justify-between p-4 rounded-lg border border-border bg-background"
                  >
                    <div className="flex items-center gap-3">
                      {exchange.is_active ? (
                        <PlayCircle className="h-5 w-5 text-success" />
                      ) : (
                        <PauseCircle className="h-5 w-5 text-muted-foreground" />
                      )}
                      <div>
                        <p className="font-medium">{exchange.display_name}</p>
                        <p className="text-sm text-muted-foreground">{exchange.name}</p>
                      </div>
                    </div>
                    <Switch
                      checked={exchange.is_active}
                      onCheckedChange={() => toggleExchange(exchange.id, exchange.is_active)}
                    />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Trading Pair Management */}
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle>Trading Pair Management</CardTitle>
              <p className="text-sm text-muted-foreground">Manage monitored trading pairs</p>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {/* Add New Pair */}
                <div className="p-4 rounded-lg border border-border bg-background space-y-3">
                  <p className="text-sm font-medium">Add New Trading Pair</p>
                  <div className="grid grid-cols-3 gap-2">
                    <Input
                      placeholder="BTC/USDT"
                      value={newPair.symbol}
                      onChange={(e) => setNewPair({ ...newPair, symbol: e.target.value })}
                      className="bg-card border-border"
                    />
                    <Input
                      placeholder="Base (BTC)"
                      value={newPair.base}
                      onChange={(e) => setNewPair({ ...newPair, base: e.target.value })}
                      className="bg-card border-border"
                    />
                    <Input
                      placeholder="Quote (USDT)"
                      value={newPair.quote}
                      onChange={(e) => setNewPair({ ...newPair, quote: e.target.value })}
                      className="bg-card border-border"
                    />
                  </div>
                  <Button onClick={addTradingPair} size="sm" className="w-full">
                    Add Pair
                  </Button>
                </div>

                {/* Existing Pairs */}
                <div className="space-y-2 max-h-[400px] overflow-y-auto">
                  {pairs.map((pair) => (
                    <div
                      key={pair.id}
                      className="flex items-center justify-between p-3 rounded-lg border border-border bg-background"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-medium">{pair.symbol}</span>
                        <Badge variant="outline" className="text-xs">
                          {pair.base_currency}/{pair.quote_currency}
                        </Badge>
                        {pair.is_active && (
                          <Badge variant="outline" className="text-xs border-success/50 text-success">
                            Active
                          </Badge>
                        )}
                      </div>
                      <Switch checked={pair.is_active} onCheckedChange={() => togglePair(pair.id, pair.is_active)} />
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Data Management */}
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle>Data Management</CardTitle>
            <p className="text-sm text-muted-foreground">Clean up old data to maintain database performance</p>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4">
              <Button variant="destructive" onClick={() => clearOldData(24)} className="gap-2">
                <Trash2 className="h-4 w-4" />
                Clear Data &gt; 24h
              </Button>
              <Button variant="destructive" onClick={() => clearOldData(168)} className="gap-2">
                <Trash2 className="h-4 w-4" />
                Clear Data &gt; 7 days
              </Button>
              <Button variant="outline" onClick={fetchData} className="gap-2 ml-auto bg-transparent">
                Refresh Stats
              </Button>
            </div>
            <p className="text-sm text-muted-foreground mt-4">
              Note: Clearing old data will permanently delete order book snapshots and arbitrage opportunities from the
              database.
            </p>
          </CardContent>
        </Card>

        {/* Ingestion Engine Status */}
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle>Ingestion Engine</CardTitle>
            <p className="text-sm text-muted-foreground">Start the data ingestion engine to collect order book data</p>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="p-4 rounded-lg border border-border bg-background">
                <p className="text-sm font-medium mb-2">Python Engine</p>
                <code className="text-xs text-muted-foreground block mb-2">python scripts/ingestion_engine.py</code>
                <p className="text-xs text-muted-foreground">Requires: ccxt, supabase-py packages</p>
              </div>
              <div className="p-4 rounded-lg border border-border bg-background">
                <p className="text-sm font-medium mb-2">Node.js Engine</p>
                <code className="text-xs text-muted-foreground block mb-2">node scripts/ingestion_engine.ts</code>
                <p className="text-xs text-muted-foreground">Requires: ccxt, @supabase/supabase-js packages</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="users" className="space-y-6">
        <UserManagement initialUsers={users} currentUserId={currentUserId} />
      </TabsContent>
    </Tabs>
  )
}
