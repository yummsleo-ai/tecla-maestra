// src/lib/scoresApi.js
//
// Funciones de acceso a la tabla `scores` en Supabase. Mantiene toda la
// lógica de red en un solo lugar para que los componentes React no
// hablen directamente con el cliente de Supabase.

import { supabase, isSupabaseConfigured } from './supabaseClient';

/**
 * Guarda un resultado de partida en el ranking global.
 * Equivalente a lo que en Godot era solo un highscore en memoria —
 * ahora es persistente y compartido entre todos los jugadores.
 *
 * @param {{nombre: string, puntos: number, nivel: number, palabrasDestruidas: number}} entry
 * @returns {Promise<{ok: boolean, error?: string}>}
 */
export async function submitScore({ nombre, puntos, nivel, palabrasDestruidas }) {
  if (!isSupabaseConfigured) {
    return { ok: false, error: 'Supabase no configurado' };
  }

  const { error } = await supabase.from('scores').insert({
    nombre: nombre.trim().slice(0, 24) || 'Anónimo',
    puntos,
    nivel,
    palabras_destruidas: palabrasDestruidas,
  });

  if (error) {
    console.error('TeclaMaestra: error guardando score', error);
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

/**
 * Obtiene el top N de puntajes globales, ordenados de mayor a menor.
 *
 * @param {number} limit
 * @returns {Promise<{ok: boolean, data: Array, error?: string}>}
 */
export async function fetchTopScores(limit = 10) {
  if (!isSupabaseConfigured) {
    return { ok: false, data: [], error: 'Supabase no configurado' };
  }

  const { data, error } = await supabase
    .from('scores')
    .select('nombre, puntos, nivel, palabras_destruidas, created_at')
    .order('puntos', { ascending: false })
    .limit(limit);

  if (error) {
    console.error('TeclaMaestra: error obteniendo ranking', error);
    return { ok: false, data: [], error: error.message };
  }
  return { ok: true, data };
}
