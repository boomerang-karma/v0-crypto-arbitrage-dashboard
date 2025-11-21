"""
High-Frequency Crypto Arbitrage Data Ingestion Engine
Fetches order book data from multiple exchanges and stores in Supabase
"""

import os
import asyncio
import ccxt.async_support as ccxt
from datetime import datetime
from supabase import create_client, Client
import json

# Initialize Supabase client
SUPABASE_URL = os.environ.get("SUPABASE_URL")
SUPABASE_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY")

supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

# Exchange configurations
EXCHANGES = {
    'binance': ccxt.binance(),
    'coinbase': ccxt.coinbasepro(),
    'kraken': ccxt.kraken(),
    'bybit': ccxt.bybit(),
}

# Trading pairs to monitor
TRADING_PAIRS = [
    'BTC/USDT',
    'ETH/USDT',
    'SOL/USDT',
    'BNB/USDT',
    'XRP/USDT',
]

# Fetch interval in seconds
FETCH_INTERVAL = 5


async def fetch_order_book(exchange_name: str, exchange: ccxt.Exchange, symbol: str):
    """Fetch order book from a specific exchange"""
    try:
        order_book = await exchange.fetch_order_book(symbol, limit=20)
        return {
            'exchange': exchange_name,
            'symbol': symbol,
            'bids': order_book['bids'],
            'asks': order_book['asks'],
            'timestamp': order_book.get('timestamp', datetime.now().timestamp() * 1000)
        }
    except Exception as e:
        print(f"Error fetching {symbol} from {exchange_name}: {str(e)}")
        return None


async def get_exchange_id(exchange_name: str):
    """Get exchange ID from database"""
    try:
        response = supabase.table('exchanges').select('id').eq('name', exchange_name).single().execute()
        return response.data['id'] if response.data else None
    except Exception as e:
        print(f"Error getting exchange ID for {exchange_name}: {str(e)}")
        return None


async def get_trading_pair_id(symbol: str):
    """Get trading pair ID from database"""
    try:
        response = supabase.table('trading_pairs').select('id').eq('symbol', symbol).single().execute()
        return response.data['id'] if response.data else None
    except Exception as e:
        print(f"Error getting trading pair ID for {symbol}: {str(e)}")
        return None


async def store_order_book(order_book_data: dict, exchange_id: str, trading_pair_id: str):
    """Store order book snapshot in Supabase"""
    try:
        best_bid = order_book_data['bids'][0][0] if order_book_data['bids'] else 0
        best_ask = order_book_data['asks'][0][0] if order_book_data['asks'] else 0
        spread = best_ask - best_bid if best_bid and best_ask else 0
        
        data = {
            'exchange_id': exchange_id,
            'trading_pair_id': trading_pair_id,
            'timestamp': datetime.fromtimestamp(order_book_data['timestamp'] / 1000).isoformat(),
            'bids': json.dumps(order_book_data['bids'][:10]),  # Store top 10
            'asks': json.dumps(order_book_data['asks'][:10]),  # Store top 10
            'best_bid': best_bid,
            'best_ask': best_ask,
            'spread': spread
        }
        
        response = supabase.table('order_book_snapshots').insert(data).execute()
        return response.data
    except Exception as e:
        print(f"Error storing order book: {str(e)}")
        return None


async def detect_arbitrage_opportunities(symbol: str, order_books: list):
    """Detect arbitrage opportunities across exchanges"""
    try:
        trading_pair_id = await get_trading_pair_id(symbol)
        if not trading_pair_id:
            return
        
        opportunities = []
        
        # Compare all exchange pairs
        for i, book1 in enumerate(order_books):
            if not book1:
                continue
            for j, book2 in enumerate(order_books):
                if i >= j or not book2:
                    continue
                
                # Check if we can buy on exchange1 and sell on exchange2
                if book1['bids'] and book2['asks']:
                    buy_price = book2['asks'][0][0]  # Best ask on exchange2
                    sell_price = book1['bids'][0][0]  # Best bid on exchange1
                    
                    if sell_price > buy_price:
                        spread_pct = ((sell_price - buy_price) / buy_price) * 100
                        
                        if spread_pct > 0.1:  # Minimum 0.1% spread
                            buy_exchange_id = await get_exchange_id(book2['exchange'])
                            sell_exchange_id = await get_exchange_id(book1['exchange'])
                            
                            opportunity = {
                                'trading_pair_id': trading_pair_id,
                                'buy_exchange_id': buy_exchange_id,
                                'sell_exchange_id': sell_exchange_id,
                                'buy_price': buy_price,
                                'sell_price': sell_price,
                                'spread_percentage': spread_pct,
                                'volume_available': min(book2['asks'][0][1], book1['bids'][0][1]),
                                'detected_at': datetime.now().isoformat(),
                                'status': 'active'
                            }
                            opportunities.append(opportunity)
        
        # Store opportunities
        if opportunities:
            supabase.table('arbitrage_opportunities').insert(opportunities).execute()
            print(f"Found {len(opportunities)} arbitrage opportunities for {symbol}")
            
    except Exception as e:
        print(f"Error detecting arbitrage: {str(e)}")


async def fetch_cycle():
    """Main fetch cycle"""
    while True:
        try:
            print(f"\n[{datetime.now().strftime('%Y-%m-%d %H:%M:%S')}] Starting fetch cycle...")
            
            for symbol in TRADING_PAIRS:
                # Fetch order books from all exchanges concurrently
                tasks = [
                    fetch_order_book(name, exchange, symbol)
                    for name, exchange in EXCHANGES.items()
                ]
                order_books = await asyncio.gather(*tasks)
                
                # Store order books
                for order_book in order_books:
                    if order_book:
                        exchange_id = await get_exchange_id(order_book['exchange'])
                        trading_pair_id = await get_trading_pair_id(order_book['symbol'])
                        if exchange_id and trading_pair_id:
                            await store_order_book(order_book, exchange_id, trading_pair_id)
                
                # Detect arbitrage opportunities
                await detect_arbitrage_opportunities(symbol, order_books)
                
            print(f"Fetch cycle completed. Waiting {FETCH_INTERVAL} seconds...")
            await asyncio.sleep(FETCH_INTERVAL)
            
        except Exception as e:
            print(f"Error in fetch cycle: {str(e)}")
            await asyncio.sleep(FETCH_INTERVAL)


async def cleanup():
    """Cleanup resources"""
    for exchange in EXCHANGES.values():
        await exchange.close()


async def main():
    """Main entry point"""
    try:
        print("Starting High-Frequency Crypto Arbitrage Ingestion Engine...")
        print(f"Monitoring {len(TRADING_PAIRS)} pairs across {len(EXCHANGES)} exchanges")
        print(f"Fetch interval: {FETCH_INTERVAL} seconds\n")
        
        await fetch_cycle()
    except KeyboardInterrupt:
        print("\nShutting down...")
    finally:
        await cleanup()


if __name__ == "__main__":
    asyncio.run(main())
