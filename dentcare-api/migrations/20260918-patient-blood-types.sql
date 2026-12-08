-- PostgreSQL additive migration: retains all existing values and rows.
ALTER TYPE public.enum_patients_blood_type ADD VALUE IF NOT EXISTS 'A+';
ALTER TYPE public.enum_patients_blood_type ADD VALUE IF NOT EXISTS 'A-';
ALTER TYPE public.enum_patients_blood_type ADD VALUE IF NOT EXISTS 'B+';
ALTER TYPE public.enum_patients_blood_type ADD VALUE IF NOT EXISTS 'B-';
ALTER TYPE public.enum_patients_blood_type ADD VALUE IF NOT EXISTS 'AB+';
ALTER TYPE public.enum_patients_blood_type ADD VALUE IF NOT EXISTS 'AB-';
ALTER TYPE public.enum_patients_blood_type ADD VALUE IF NOT EXISTS 'O+';
ALTER TYPE public.enum_patients_blood_type ADD VALUE IF NOT EXISTS 'O-';
