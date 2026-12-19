-- KamaiSetu Seed Data: Delivery Platforms (Prompt 2)

INSERT INTO public.platforms (slug, name, is_active, sort_order)
VALUES
  ('zomato', 'Zomato', TRUE, 1),
  ('swiggy', 'Swiggy', TRUE, 2),
  ('blinkit', 'Blinkit', TRUE, 3),
  ('zepto', 'Zepto', TRUE, 4),
  ('rapido', 'Rapido', TRUE, 5),
  ('independent', 'Independent', TRUE, 6)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  is_active = EXCLUDED.is_active,
  sort_order = EXCLUDED.sort_order;
