## Table `messages`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `int8` | Primary Identity |
| `created_at` | `timestamptz` |  |
| `text` | `text` |  Nullable |
| `image_url` | `text` |  Nullable |
| `sender_id` | `text` |  Nullable |
| `deleted` | `bool` |  Nullable |
| `hidden` | `bool` |  Nullable |
| `username` | `text` |  Nullable |
| `edited_at` | `timestamptz` |  Nullable |
| `original_text` | `text` |  Nullable |
| `type` | `text` |  |
| `title` | `text` |  Nullable |

## Table `message_reactions`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `message_id` | `int8` |  |
| `user_id` | `uuid` |  |
| `emoji` | `text` |  |
| `created_at` | `timestamptz` |  Nullable |

## Table `profiles`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `username` | `text` |  Unique |
| `created_at` | `timestamptz` |  Nullable |
| `is_admin` | `bool` |  |

## Table `conversations`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `user_a` | `uuid` |  |
| `user_b` | `uuid` |  |
| `created_at` | `timestamptz` |  Nullable |

## Table `private_messages`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `int8` | Primary Identity |
| `conversation_id` | `uuid` |  Nullable |
| `sender_id` | `uuid` |  |
| `text` | `text` |  Nullable |
| `image_url` | `text` |  Nullable |
| `created_at` | `timestamptz` |  Nullable |
| `hidden` | `bool` |  |
| `edited_at` | `timestamptz` |  Nullable |
| `original_text` | `text` |  Nullable |
| `type` | `text` |  |
| `title` | `text` |  Nullable |

## Table `music_tracks`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `user_id` | `uuid` |  |
| `file_name` | `text` |  |
| `display_name` | `text` |  |
| `is_public` | `bool` |  |
| `created_at` | `timestamptz` |  Nullable |
| `album` | `text` |  Nullable |
| `file_hash` | `text` |  Nullable |
| `deleted_at` | `timestamptz` |  Nullable |
| `purge_at` | `timestamptz` |  Nullable |

## Table `pending_drafts`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `user_id` | `uuid` | Primary |
| `text` | `text` |  |
| `username` | `text` |  Nullable |
| `updated_at` | `timestamptz` |  |

## Table `notes`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `user_id` | `uuid` |  |
| `title` | `text` |  |
| `folder` | `text` |  Nullable |
| `body` | `text` |  |
| `is_hidden` | `bool` |  |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## RLS Policies

### `notes`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `notes_insert_own` | INSERT | public | PERMISSIVE | — | `(auth.uid() = user_id)` |
| `notes_select_own` | SELECT | public | PERMISSIVE | `(auth.uid() = user_id)` | — |
| `notes_update_own` | UPDATE | public | PERMISSIVE | `(auth.uid() = user_id)` | `(auth.uid() = user_id)` |

### `conversations`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `crear conversacion` | INSERT | public | PERMISSIVE | — | `((auth.uid() = user_a) OR (auth.uid() = user_b))` |
| `ver conversaciones (participante o admin)` | SELECT | public | PERMISSIVE | `((auth.uid() = user_a) OR (auth.uid() = user_b) OR (EXISTS ( SELECT 1    FROM profiles   WHERE ((profiles.id = auth.uid()) AND (profiles.is_admin = true)))))` | — |

### `profiles`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `crear propio perfil` | INSERT | public | PERMISSIVE | — | `(auth.uid() = id)` |
| `profiles visibles` | SELECT | public | PERMISSIVE | `true` | — |

### `music_tracks`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `actualizar propias` | UPDATE | public | PERMISSIVE | `(auth.uid() = user_id)` | — |
| `borrar propias` | DELETE | public | PERMISSIVE | `(auth.uid() = user_id)` | — |
| `insertar propias` | INSERT | public | PERMISSIVE | — | `(auth.uid() = user_id)` |
| `ver propias y publicas` | SELECT | public | PERMISSIVE | `((auth.uid() = user_id) OR (is_public = true))` | — |

### `message_reactions`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `reactions_delete_own` | DELETE | authenticated | PERMISSIVE | `(user_id = auth.uid())` | — |
| `reactions_insert_own` | INSERT | authenticated | PERMISSIVE | — | `(user_id = auth.uid())` |
| `reactions_select_all` | SELECT | authenticated | PERMISSIVE | `true` | — |

### `messages`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `insert_authenticated_only` | INSERT | authenticated | PERMISSIVE | — | `true` |
| `messages_delete_separators` | DELETE | authenticated | PERMISSIVE | `(type = 'separator'::text)` | — |
| `select_authenticated_only` | SELECT | authenticated | PERMISSIVE | `true` | — |
| `update_authenticated_only` | UPDATE | authenticated | PERMISSIVE | `true` | `true` |

### `private_messages`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `admin edita mensajes privados` | UPDATE | public | PERMISSIVE | `(EXISTS ( SELECT 1    FROM profiles   WHERE ((profiles.id = auth.uid()) AND (profiles.is_admin = true))))` | — |
| `enviar mensaje privado` | INSERT | public | PERMISSIVE | — | `((sender_id = auth.uid()) AND (EXISTS ( SELECT 1    FROM conversations c   WHERE ((c.id = private_messages.conversation_id) AND ((c.user_a = auth.uid()) OR (c.user_b = auth.uid()))))))` |
| `ver mensajes privados` | SELECT | public | PERMISSIVE | `(EXISTS ( SELECT 1    FROM conversations c   WHERE ((c.id = private_messages.conversation_id) AND ((c.user_a = auth.uid()) OR (c.user_b = auth.uid())))))` | — |
| `ver mensajes privados (participante o admin)` | SELECT | public | PERMISSIVE | `((auth.uid() = sender_id) OR (auth.uid() IN ( SELECT conversations.user_a    FROM conversations   WHERE (conversations.id = private_messages.conversation_id) UNION  SELECT conversations.user_b    FROM conversations   WHERE (conversations.id = private_messages.conversation_id))) OR (EXISTS ( SELECT 1    FROM profiles   WHERE ((profiles.id = auth.uid()) AND (profiles.is_admin = true)))))` | — |

### `pending_drafts`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `pending_drafts_delete_own` | DELETE | authenticated | PERMISSIVE | `(auth.uid() = user_id)` | — |
| `pending_drafts_insert_own` | INSERT | authenticated | PERMISSIVE | — | `(auth.uid() = user_id)` |
| `pending_drafts_select_own` | SELECT | authenticated | PERMISSIVE | `(auth.uid() = user_id)` | — |
| `pending_drafts_update_own` | UPDATE | authenticated | PERMISSIVE | `(auth.uid() = user_id)` | `(auth.uid() = user_id)` |

