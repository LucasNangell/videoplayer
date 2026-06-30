-- Add folder column to marker_groups
ALTER TABLE marker_groups ADD COLUMN folder TEXT;

-- Update existing groups to be part of Apogee folder
UPDATE marker_groups SET folder = 'Apogee';
