# মোরশেদ পরানপুর GAMES

এটি একটি responsive web starter: Signup/Login, গেম ক্যাটালগ, Coin balance, Nagad manual payment request, Admin payment review UI।

## 1) Supabase config
`index.html` খুলে নিচের দুইটি value বসান:
- `SUPABASE_URL`: আপনার Project URL
- `SUPABASE_ANON_KEY`: Project API settings-এর `anon` / publishable public key

কখনোই `service_role` বা secret key HTML/JavaScript-এ দেবেন না।

## 2) Supabase database
এই প্যাকেজটি ধরে নেয় যে আপনার আগের SQL setup-এ এগুলো আছে:
- `profiles(id, coin_balance)`
- `games(id, title, slug, price_coins, is_active)`
- `nagad_payments(id, user_id, amount_bdt, coins_requested, sender_number, trx_id, status, admin_note, created_at)`
- RPC: `purchase_game(p_game_id uuid)` এবং `admin_review_nagad_payment(...)`
- `public.is_game_admin()` এবং `public.admin_emails`

Admin email অবশ্যই `admin_emails`-এ সঠিক email দিয়ে যুক্ত থাকতে হবে।

## 3) গুরুত্বপূর্ণ profile trigger
Signup-এর পরে `profiles` row তৈরি না হলে Coin balance দেখা/credit হবে না। Supabase SQL Editor-এ প্রয়োজন হলে চালান:

```sql
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into public.profiles (id, coin_balance)
  values (new.id, 0)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();
```

আপনার `profiles` টেবিলে `id` যদি auth.users-এর UUID primary key না হয়, trigger চালানোর আগে schema মিলিয়ে নিন।

## 4) Run locally
এই ফোল্ডারের `index.html` Chrome-এ খুলুন অথবা GitHub Pages / Netlify / Render Static Site-এ deploy করুন। Supabase URL/key বসানোর আগে auth/payment কাজ করবে না।

## 5) Nagad verification
এটি manual verification। Admin অবশ্যই Nagad transaction history-তে amount, sender number এবং TrxID যাচাই করে তারপর Approve করবেন। ওয়েবসাইট নিজে Nagad payment confirm করে না। Coin withdrawal নেই।

## 6) Games
এই version-এ 100-entry fallback catalog/UI আছে; actual playable 100 game builds আলাদা করে তৈরি/যোগ করতে হবে। Supabase `games` table-এ game rows থাকলে সেগুলোই দেখাবে।
