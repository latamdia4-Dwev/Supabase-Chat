-- sql/notes_and_sections.sql
-- Ejecutar UNA vez en Supabase > SQL Editor. Es idempotente (se puede repetir sin error).
-- 1) Separadores de sección en el chat general y en los mensajes privados.
-- 2) Tabla de notas personales con ocultamiento (sin borrado).

-- ── 1. SEPARADORES: columnas type / title ───────────────────────────────
ALTER TABLE public.messages         ADD COLUMN IF NOT EXISTS type  text NOT NULL DEFAULT 'message';
ALTER TABLE public.messages         ADD COLUMN IF NOT EXISTS title text;
ALTER TABLE public.private_messages ADD COLUMN IF NOT EXISTS type  text NOT NULL DEFAULT 'message';
ALTER TABLE public.private_messages ADD COLUMN IF NOT EXISTS title text;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'messages_type_check') THEN
    ALTER TABLE public.messages
      ADD CONSTRAINT messages_type_check CHECK (type IN ('message', 'separator'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'private_messages_type_check') THEN
    ALTER TABLE public.private_messages
      ADD CONSTRAINT private_messages_type_check CHECK (type IN ('message', 'separator'));
  END IF;
END $$;

-- ── 2. NOTAS PERSONALES ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.notes (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title      text NOT NULL DEFAULT '',
  folder     text,
  body       text NOT NULL DEFAULT '',
  is_hidden  boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS notes_user_idx ON public.notes (user_id, is_hidden, updated_at DESC);

ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;

-- Solo el dueño ve y modifica sus notas. NO hay política de DELETE a propósito:
-- las notas nunca se borran, solo se ocultan (is_hidden = true).
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='notes' AND policyname='notes_select_own') THEN
    CREATE POLICY notes_select_own ON public.notes FOR SELECT USING (auth.uid() = user_id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='notes' AND policyname='notes_insert_own') THEN
    CREATE POLICY notes_insert_own ON public.notes FOR INSERT WITH CHECK (auth.uid() = user_id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='notes' AND policyname='notes_update_own') THEN
    CREATE POLICY notes_update_own ON public.notes FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;
