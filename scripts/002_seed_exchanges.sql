-- Seed exchanges
INSERT INTO public.exchanges (name, display_name, is_active) VALUES
  ('binance', 'Binance', true),
  ('coinbase', 'Coinbase Pro', true),
  ('kraken', 'Kraken', true),
  ('bitfinex', 'Bitfinex', true),
  ('bybit', 'Bybit', true)
ON CONFLICT (name) DO NOTHING;
