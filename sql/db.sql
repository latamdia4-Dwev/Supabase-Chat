-- WARNING: This schema is for context only and is not meant to be run.
-- Table order and constraints may not be valid for execution.

CREATE TABLE public.messages (
  id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  text text,
  image_url text,
  sender_id text,
  deleted boolean DEFAULT false,
  hidden boolean DEFAULT false,
  username text,
  edited_at timestamp with time zone,
  original_text text,
  type text NOT NULL DEFAULT 'message'::text CHECK (type = ANY (ARRAY['message'::text, 'separator'::text])),
  title text,
  CONSTRAINT messages_pkey PRIMARY KEY (id)
);
CREATE TABLE public.message_reactions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  message_id bigint NOT NULL,
  user_id uuid NOT NULL,
  emoji text NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT message_reactions_pkey PRIMARY KEY (id),
  CONSTRAINT message_reactions_message_id_fkey FOREIGN KEY (message_id) REFERENCES public.messages(id),
  CONSTRAINT message_reactions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id)
);
CREATE TABLE public.profiles (
  id uuid NOT NULL,
  username text NOT NULL UNIQUE,
  created_at timestamp with time zone DEFAULT now(),
  is_admin boolean NOT NULL DEFAULT false,
  CONSTRAINT profiles_pkey PRIMARY KEY (id),
  CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id)
);
CREATE TABLE public.conversations (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_a uuid NOT NULL,
  user_b uuid NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT conversations_pkey PRIMARY KEY (id),
  CONSTRAINT conversations_user_a_fkey FOREIGN KEY (user_a) REFERENCES auth.users(id),
  CONSTRAINT conversations_user_b_fkey FOREIGN KEY (user_b) REFERENCES auth.users(id)
);
CREATE TABLE public.private_messages (
  id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  conversation_id uuid,
  sender_id uuid NOT NULL,
  text text,
  image_url text,
  created_at timestamp with time zone DEFAULT now(),
  hidden boolean NOT NULL DEFAULT false,
  edited_at timestamp with time zone,
  original_text text,
  type text NOT NULL DEFAULT 'message'::text CHECK (type = ANY (ARRAY['message'::text, 'separator'::text])),
  title text,
  CONSTRAINT private_messages_pkey PRIMARY KEY (id),
  CONSTRAINT private_messages_sender_id_fkey FOREIGN KEY (sender_id) REFERENCES auth.users(id),
  CONSTRAINT private_messages_conversation_id_fkey FOREIGN KEY (conversation_id) REFERENCES public.conversations(id)
);
CREATE TABLE public.music_tracks (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  file_name text NOT NULL,
  display_name text NOT NULL,
  is_public boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone DEFAULT now(),
  album text,
  file_hash text,
  deleted_at timestamp with time zone,
  purge_at timestamp with time zone,
  CONSTRAINT music_tracks_pkey PRIMARY KEY (id),
  CONSTRAINT music_tracks_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id)
);
CREATE TABLE public.pending_drafts (
  user_id uuid NOT NULL,
  text text NOT NULL,
  username text,
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT pending_drafts_pkey PRIMARY KEY (user_id),
  CONSTRAINT pending_drafts_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id)
);
CREATE TABLE public.notes (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  title text NOT NULL DEFAULT ''::text,
  folder text,
  body text NOT NULL DEFAULT ''::text,
  is_hidden boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT notes_pkey PRIMARY KEY (id),
  CONSTRAINT notes_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id)
);