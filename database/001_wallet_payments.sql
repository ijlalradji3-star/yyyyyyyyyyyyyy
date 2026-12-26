-- EscortHub: migration portefeuille et paiements crypto.
-- À exécuter dans Supabase SQL Editor APRÈS le schéma principal de l'application.
-- Vérifier d'abord que profiles existe et que les comptes utilisent profiles.id = auth.users.id.

create extension if not exists pgcrypto;

alter table public.profiles
  add column if not exists balance numeric(14,2) not null default 0,
  add column if not exists total_credited numeric(14,2) not null default 0,
  add column if not exists total_spent numeric(14,2) not null default 0,
  add column if not exists updated_at timestamptz not null default now();

create table if not exists public.settings (
  key text primary key,
  value text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid null,
  ad_id uuid null,
  target text not null default 'recharge',
  amount numeric(14,2) not null check (amount > 0),
  method text not null,
  status text not null default 'pending',
  validation text not null default 'pending',
  transaction_reference text,
  proof_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.payments add column if not exists user_id uuid references auth.users(id) on delete cascade;
alter table public.payments add column if not exists created_at timestamptz not null default now();
alter table public.payments add column if not exists product_id uuid;
alter table public.payments add column if not exists ad_id uuid;
alter table public.payments add column if not exists target text not null default 'recharge';
alter table public.payments add column if not exists amount numeric(14,2);
alter table public.payments add column if not exists method text;
alter table public.payments add column if not exists status text not null default 'pending';
alter table public.payments add column if not exists validation text not null default 'pending';
alter table public.payments add column if not exists transaction_reference text;
alter table public.payments add column if not exists proof_url text;
alter table public.payments add column if not exists updated_at timestamptz not null default now();

create index if not exists payments_user_created_idx on public.payments(user_id, created_at desc);
create index if not exists payments_status_idx on public.payments(status);

alter table public.payments enable row level security;
drop policy if exists "Users read own payments" on public.payments;
create policy "Users read own payments" on public.payments for select to authenticated
  using (auth.uid() = user_id or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'));

-- Crédit uniquement une recharge crypto acceptée, et une seule fois lors du passage pending -> accepted.
create or replace function public.credit_crypto_recharge()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if new.target = 'recharge'
     and new.method = 'crypto'
     and new.status = 'accepted'
     and old.status is distinct from 'accepted' then
    update public.profiles
      set balance = coalesce(balance, 0) + new.amount,
          total_credited = coalesce(total_credited, 0) + new.amount,
          updated_at = now()
      where id = new.user_id;
  end if;
  return new;
end;
$$;

drop trigger if exists on_payment_accepted_credit on public.payments;
create trigger on_payment_accepted_credit
  after update of status on public.payments
  for each row execute function public.credit_crypto_recharge();

-- Débit atomique: pas de solde négatif, et le débit + son journal sont dans la même transaction.
create or replace function public.debit_user_wallet(p_user_id uuid, p_amount numeric, p_product_id uuid default null)
returns jsonb language plpgsql security definer set search_path = public
as $$
declare
  new_balance numeric(14,2);
  payment_row public.payments;
begin
  if p_amount is null or p_amount <= 0 then
    raise exception 'Montant invalide';
  end if;
  if auth.uid() is not null and auth.uid() <> p_user_id then
    raise exception 'Opération non autorisée';
  end if;

  update public.profiles
    set balance = balance - p_amount,
        total_spent = coalesce(total_spent, 0) + p_amount,
        updated_at = now()
    where id = p_user_id and balance >= p_amount
    returning balance into new_balance;

  if new_balance is null then
    raise exception 'Solde insuffisant';
  end if;

  insert into public.payments(user_id, product_id, target, amount, method, status, validation, proof_url)
    values(p_user_id, p_product_id, 'product', p_amount, 'balance', 'accepted', 'valid', 'wallet debit')
    returning * into payment_row;

  return jsonb_build_object('balance', new_balance, 'payment', to_jsonb(payment_row));
end;
$$;

revoke all on function public.debit_user_wallet(uuid, numeric, uuid) from public, anon, authenticated;
grant execute on function public.debit_user_wallet(uuid, numeric, uuid) to service_role;

-- Les clés d'adresses crypto sont des paramètres publics du site, jamais des clés privées.
-- Ajouter dans public.settings les clés suivantes avec vos adresses de réception:
-- crypto_usdt_trc20_address, crypto_usdt_erc20_address, crypto_btc_address


-- Publication payante: débit + création de l'annonce + journal dans une seule transaction.
create or replace function public.create_paid_ad(
  p_user_id uuid,
  p_amount numeric,
  p_title text,
  p_text text,
  p_media_type text,
  p_media_url text,
  p_categorie text,
  p_lieu text,
  p_contact text
)
returns jsonb language plpgsql security definer set search_path = public
as $$
declare
  new_balance numeric(14,2);
  ad_row public.ads;
  payment_row public.payments;
begin
  if p_amount is null or p_amount <= 0 then raise exception 'Tarif de publication invalide'; end if;
  if auth.uid() is not null and auth.uid() <> p_user_id then raise exception 'Opération non autorisée'; end if;
  if coalesce(trim(p_title), '') = '' or coalesce(trim(p_lieu), '') = '' then raise exception 'Titre et localisation obligatoires'; end if;

  update public.profiles
    set balance = balance - p_amount,
        total_spent = coalesce(total_spent, 0) + p_amount,
        updated_at = now()
    where id = p_user_id and balance >= p_amount
    returning balance into new_balance;
  if new_balance is null then raise exception 'Solde insuffisant pour publier cette annonce'; end if;

  insert into public.ads(user_id, title, text, media_type, media_url, categorie, lieu, contact, status)
    values(p_user_id, trim(p_title), coalesce(p_text, ''), coalesce(p_media_type, 'text'), nullif(p_media_url, ''), p_categorie, trim(p_lieu), p_contact, 'pending')
    returning * into ad_row;

  insert into public.payments(user_id, ad_id, target, amount, method, status, validation, proof_url)
    values(p_user_id, ad_row.id, 'ad', p_amount, 'balance', 'accepted', 'valid', 'wallet ad publication debit')
    returning * into payment_row;

  return jsonb_build_object('ad', to_jsonb(ad_row), 'balance', new_balance, 'payment', to_jsonb(payment_row));
end;
$$;

revoke all on function public.create_paid_ad(uuid, numeric, text, text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.create_paid_ad(uuid, numeric, text, text, text, text, text, text, text) to service_role;
