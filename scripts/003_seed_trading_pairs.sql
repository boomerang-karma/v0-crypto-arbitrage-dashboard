-- Seed common trading pairs
INSERT INTO public.trading_pairs (symbol, base_currency, quote_currency, is_active) VALUES
  ('BTC/USDT', 'BTC', 'USDT', true),
  ('ETH/USDT', 'ETH', 'USDT', true),
  ('BNB/USDT', 'BNB', 'USDT', true),
  ('SOL/USDT', 'SOL', 'USDT', true),
  ('XRP/USDT', 'XRP', 'USDT', true),
  ('ADA/USDT', 'ADA', 'USDT', true),
  ('DOGE/USDT', 'DOGE', 'USDT', true),
  ('AVAX/USDT', 'AVAX', 'USDT', true)
ON CONFLICT (symbol) DO NOTHING;
