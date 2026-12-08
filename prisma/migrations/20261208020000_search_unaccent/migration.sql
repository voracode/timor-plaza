-- Accent-insensitive search: "wartsila" must find "Wärtsilä", "comercio" must
-- find "Comércio". Visitors in Dili routinely type Tetun / Portuguese words
-- without accents. `unaccent` is a trusted extension, so the database owner may create it.
CREATE EXTENSION IF NOT EXISTS unaccent;
