# Contexto del Proyecto: Sistema de Citas Omnicanal

## Stack Tecnológico
- Framework: Next.js (App Router) + TypeScript
- Estilos: Tailwind CSS (enfoque en accesibilidad, alto contraste y botones grandes para todas las edades)
- Base de Datos: PostgreSQL en Supabase (con Realtime habilitado)
- Canales: Web App (PWA), Panel de Recepción (`walk_in`) y Chatbot de WhatsApp Cloud API

## Reglas Críticas de Arquitectura
1. **Una sola fuente de la verdad:** Los 3 canales (`web`, `whatsapp`, `walk_in`) deben crear y consultar citas usando la misma tabla `appointments` y los mismos endpoints/servicios.
2. **Candado anti-duplicados:** Nunca confiar solo en el frontend para evitar cruces. Capturar el error de PostgreSQL `23P01` (constraint `no_overlapping_appointments`) y devolver HTTP `409 Conflict` con un mensaje claro.
3. **Teléfono como clave:** Normalizar siempre los números de teléfono en formato E.164 (ej. `+573001234567`) antes de guardar o buscar en `customers`.
4. **UX Inclusiva:** Usar tamaños de texto de al menos `16px`, áreas táctiles mínimas de `48px` de alto y pasos cortos (una decisión por pantalla).
