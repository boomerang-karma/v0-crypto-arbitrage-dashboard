-- Seed an admin user (password is 'admin123')
-- Password hash generated with bcrypt, rounds=10
insert into public.users (username, password_hash, role)
values (
  'admin',
  '$2a$10$rKZYvFQFQsYfKlVXHWJoGuO8Kx8bDXBvZJQJqJ0L6qGZqKlQJqJ0e',
  'admin'
)
on conflict (username) do nothing;
