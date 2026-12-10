-- Add nullable micro-thumbnail data URL column for instant Print Queue rendering
ALTER TABLE print_jobs ADD COLUMN thumbnail_data TEXT;
