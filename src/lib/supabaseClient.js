// src/lib/supabaseClient.js
//
// Punto único de configuración de Supabase. Lee las credenciales desde
// variables de entorno (.env) en vez de hardcodearlas en el código —
// esto es importante porque el .env NO se sube a git (está en .gitignore
// por defecto en proyectos Vite) y cada quien usa sus propias credenciales
// sin pisar las de sus compañeros de equipo.
//
// Variables esperadas en .env (raíz del proyecto):
//   VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
//   VITE_SUPABASE_ANON_KEY=eyJ...
//
// IMPORTANTE: en Vite, las variables de entorno expuestas al cliente
// DEBEN empezar con el prefijo VITE_ o no estarán disponibles en import.meta.env

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    'TeclaMaestra: faltan credenciales de Supabase. ' +
    'Crea un archivo .env con VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY. ' +
    'El ranking global no funcionará sin esto, pero el juego sigue siendo jugable.'
  );
}

export const supabase = createClient(
  supabaseUrl || '',
  supabaseAnonKey || ''
);

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);
