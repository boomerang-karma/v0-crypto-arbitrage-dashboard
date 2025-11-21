/**
 * TypeScript/Node.js version of the ingestion engine
 * Alternative to Python for environments that prefer Node.js
 */

import ccxt from "ccxt"
import { createClient } from "@supabase/supabase-js"

const SUPABASE_URL = process.env.SUPABASE_URL!
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY)

// Exchange configurations
const EXCHANGES = {
  binance: new ccxt.binance(),
  coinbase: new ccxt.coinbasepro(),
  kraken: new ccxt.kraken(),
  bybit: new ccxt.bybit(),
}

const TRADING_PAIRS = ["BTC/USDT", "ETH/USDT", "SOL/USDT", "BNB/USDT", "XRP/USDT"]

const FETCH_INTERVAL = 5000 // 5 seconds

interface OrderBookData {
  exchange: string
  symbol: string
  bids: [number, number][]
  asks: [number, number][]
  timestamp: number
}

async function fetchOrderBook(
  exchangeName: string,
  exchange: ccxt.Exchange,
  symbol: string,
): Promise<OrderBookData | null> {
  try {
    const orderBook = await exchange.fetchOrderBook(symbol, 20)
    return {
      exchange: exchangeName,
      symbol,
      bids: orderBook.bids,
      asks: orderBook.asks,
      timestamp: orderBook.timestamp || Date.now(),
    }
  } catch (error) {
    console.error(`Error fetching ${symbol} from ${exchangeName}:`, error)
    return null
  }
}

async function getExchangeId(exchangeName: string): Promise<string | null> {
  try {
    const { data, error } = await supabase.from("exchanges").select("id").eq("name", exchangeName).single()

    if (error) throw error
    return data?.id || null
  } catch (error) {
    console.error(`Error getting exchange ID for ${exchangeName}:`, error)
    return null
  }
}

async function getTradingPairId(symbol: string): Promise<string | null> {
  try {
    const { data, error } = await supabase.from("trading_pairs").select("id").eq("symbol", symbol).single()

    if (error) throw error
    return data?.id || null
  } catch (error) {
    console.error(`Error getting trading pair ID for ${symbol}:`, error)
    return null
  }
}

async function storeOrderBook(orderBookData: OrderBookData, exchangeId: string, tradingPairId: string) {
  try {
    const bestBid = orderBookData.bids[0]?.[0] || 0
    const bestAsk = orderBookData.asks[0]?.[0] || 0
    const spread = bestAsk - bestBid

    const data = {
      exchange_id: exchangeId,
      trading_pair_id: tradingPairId,
      timestamp: new Date(orderBookData.timestamp).toISOString(),
      bids: JSON.stringify(orderBookData.bids.slice(0, 10)),
      asks: JSON.stringify(orderBookData.asks.slice(0, 10)),
      best_bid: bestBid,
      best_ask: bestAsk,
      spread,
    }

    await supabase.from("order_book_snapshots").insert(data)
  } catch (error) {
    console.error("Error storing order book:", error)
  }
}

async function detectArbitrageOpportunities(symbol: string, orderBooks: (OrderBookData | null)[]) {
  try {
    const tradingPairId = await getTradingPairId(symbol)
    if (!tradingPairId) return

    const opportunities = []

    // Compare all exchange pairs
    for (let i = 0; i < orderBooks.length; i++) {
      const book1 = orderBooks[i]
      if (!book1) continue

      for (let j = i + 1; j < orderBooks.length; j++) {
        const book2 = orderBooks[j]
        if (!book2) continue

        // Check if we can buy on exchange2 and sell on exchange1
        if (book1.bids.length > 0 && book2.asks.length > 0) {
          const buyPrice = book2.asks[0][0]
          const sellPrice = book1.bids[0][0]

          if (sellPrice > buyPrice) {
            const spreadPct = ((sellPrice - buyPrice) / buyPrice) * 100

            if (spreadPct > 0.1) {
              // Minimum 0.1% spread
              const buyExchangeId = await getExchangeId(book2.exchange)
              const sellExchangeId = await getExchangeId(book1.exchange)

              if (buyExchangeId && sellExchangeId) {
                opportunities.push({
                  trading_pair_id: tradingPairId,
                  buy_exchange_id: buyExchangeId,
                  sell_exchange_id: sellExchangeId,
                  buy_price: buyPrice,
                  sell_price: sellPrice,
                  spread_percentage: spreadPct,
                  volume_available: Math.min(book2.asks[0][1], book1.bids[0][1]),
                  detected_at: new Date().toISOString(),
                  status: "active",
                })
              }
            }
          }
        }
      }
    }

    if (opportunities.length > 0) {
      await supabase.from("arbitrage_opportunities").insert(opportunities)
      console.log(`Found ${opportunities.length} arbitrage opportunities for ${symbol}`)
    }
  } catch (error) {
    console.error("Error detecting arbitrage:", error)
  }
}

async function fetchCycle() {
  console.log(`\n[${new Date().toISOString()}] Starting fetch cycle...`)

  for (const symbol of TRADING_PAIRS) {
    const orderBooks = await Promise.all(
      Object.entries(EXCHANGES).map(([name, exchange]) => fetchOrderBook(name, exchange, symbol)),
    )

    // Store order books
    for (const orderBook of orderBooks) {
      if (orderBook) {
        const exchangeId = await getExchangeId(orderBook.exchange)
        const tradingPairId = await getTradingPairId(orderBook.symbol)
        if (exchangeId && tradingPairId) {
          await storeOrderBook(orderBook, exchangeId, tradingPairId)
        }
      }
    }

    // Detect arbitrage opportunities
    await detectArbitrageOpportunities(symbol, orderBooks)
  }

  console.log(`Fetch cycle completed. Waiting ${FETCH_INTERVAL / 1000} seconds...`)
}

async function main() {
  console.log("Starting High-Frequency Crypto Arbitrage Ingestion Engine...")
  console.log(`Monitoring ${TRADING_PAIRS.length} pairs across ${Object.keys(EXCHANGES).length} exchanges`)
  console.log(`Fetch interval: ${FETCH_INTERVAL / 1000} seconds\n`)

  // Run initial fetch
  await fetchCycle()

  // Schedule recurring fetches
  setInterval(fetchCycle, FETCH_INTERVAL)
}

// Handle graceful shutdown
process.on("SIGINT", () => {
  console.log("\nShutting down...")
  process.exit(0)
})

main().catch(console.error)
