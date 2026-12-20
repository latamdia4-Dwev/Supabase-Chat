-- sql/separator_delete.sql
-- Ejecutar UNA vez en Supabase > SQL Editor. Es idempotente.
-- Permite borrar separadores del chat general (filas type = 'separator').
-- Los mensajes normales NO se pueden borrar con esta política: solo separadores.
-- Sin esta política el botón × del separador lo oculta (hidden = true) en lugar de borrarlo.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='messages' AND policyname='messages_delete_separators') THEN
    CREATE POLICY messages_delete_separators ON public.messages
      FOR DELETE TO authenticated
      USING (type = 'separator');
  END IF;
END $$;
