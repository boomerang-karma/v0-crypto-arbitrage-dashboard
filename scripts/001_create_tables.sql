-- Create exchanges table
CREATE TABLE IF NOT EXISTS public.exchanges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  api_key TEXT,
  api_secret TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create trading pairs table
CREATE TABLE IF NOT EXISTS public.trading_pairs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  symbol TEXT NOT NULL UNIQUE,
  base_currency TEXT NOT NULL,
  quote_currency TEXT NOT NULL,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create order book snapshots table
CREATE TABLE IF NOT EXISTS public.order_book_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exchange_id UUID NOT NULL REFERENCES public.exchanges(id) ON DELETE CASCADE,
  trading_pair_id UUID NOT NULL REFERENCES public.trading_pairs(id) ON DELETE CASCADE,
  timestamp TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  bids JSONB NOT NULL,
  asks JSONB NOT NULL,
  best_bid DECIMAL(20, 8),
  best_ask DECIMAL(20, 8),
  spread DECIMAL(20, 8),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create arbitrage opportunities table
CREATE TABLE IF NOT EXISTS public.arbitrage_opportunities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trading_pair_id UUID NOT NULL REFERENCES public.trading_pairs(id) ON DELETE CASCADE,
  buy_exchange_id UUID NOT NULL REFERENCES public.exchanges(id) ON DELETE CASCADE,
  sell_exchange_id UUID NOT NULL REFERENCES public.exchanges(id) ON DELETE CASCADE,
  buy_price DECIMAL(20, 8) NOT NULL,
  sell_price DECIMAL(20, 8) NOT NULL,
  spread_percentage DECIMAL(10, 4) NOT NULL,
  potential_profit DECIMAL(20, 8),
  volume_available DECIMAL(20, 8),
  detected_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  status TEXT DEFAULT 'active',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_order_book_snapshots_exchange ON public.order_book_snapshots(exchange_id);
CREATE INDEX IF NOT EXISTS idx_order_book_snapshots_pair ON public.order_book_snapshots(trading_pair_id);
CREATE INDEX IF NOT EXISTS idx_order_book_snapshots_timestamp ON public.order_book_snapshots(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_arbitrage_opportunities_pair ON public.arbitrage_opportunities(trading_pair_id);
CREATE INDEX IF NOT EXISTS idx_arbitrage_opportunities_detected ON public.arbitrage_opportunities(detected_at DESC);
CREATE INDEX IF NOT EXISTS idx_arbitrage_opportunities_spread ON public.arbitrage_opportunities(spread_percentage DESC);

-- Enable Row Level Security
ALTER TABLE public.exchanges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trading_pairs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_book_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.arbitrage_opportunities ENABLE ROW LEVEL SECURITY;

-- Create policies for public read access
CREATE POLICY "Allow public read access to exchanges" ON public.exchanges FOR SELECT USING (true);
CREATE POLICY "Allow public read access to trading pairs" ON public.trading_pairs FOR SELECT USING (true);
CREATE POLICY "Allow public read access to order book snapshots" ON public.order_book_snapshots FOR SELECT USING (true);
CREATE POLICY "Allow public read access to arbitrage opportunities" ON public.arbitrage_opportunities FOR SELECT USING (true);

-- Create policies for insert (for ingestion engine)
CREATE POLICY "Allow insert to order book snapshots" ON public.order_book_snapshots FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow insert to arbitrage opportunities" ON public.arbitrage_opportunities FOR INSERT WITH CHECK (true);
