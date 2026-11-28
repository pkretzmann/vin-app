-- Stil (fx Tawny, LBV, Vintage Port, Brut), aldersangivelse (10/20/30/40 år) og aftapningsår
ALTER TABLE wine ADD COLUMN style TEXT;
ALTER TABLE wine ADD COLUMN age_years INTEGER;
ALTER TABLE wine ADD COLUMN bottled_year INTEGER;
