-- Create a separate database for automated integration tests so Jest + Supertest
-- never touches local development data.
SELECT 'CREATE DATABASE event_booking_test'
WHERE NOT EXISTS (
  SELECT FROM pg_database WHERE datname = 'event_booking_test'
)\gexec
