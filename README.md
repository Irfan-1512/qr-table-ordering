# QR Table Ordering and Split Bill (prototype)

> **Prototype.** Built for the Silicon Valley Buildathon. It is not ready for
> a real restaurant yet. I plan to make it open source after the hackathon.

Customers scan a QR code on their table, browse the menu, share one live cart
with everyone at the table, and send the order. The counter approves it, the
kitchen cooks it, and the bill is split per person.

## Live demo

- App: https://qr-table-ordering.netlify.app/
- Video: https://youtu.be/VPcIyIuOuOY

## How it works

1. **Menu** (`/t/<table-token>`): scan, enter your name, add dishes.
2. **Cart** (`/t/<table-token>/cart`): shared cart, simple suggestions, send order.
3. **Counter** (`/counter`): checks the order is genuine, then sends it to the kitchen.
4. **Kitchen** (`/kitchen`): live tickets with a sound alert; preparing, then served.
5. **Bill** (`/t/<table-token>/bill`): split bill, pay by UPI, tap "I've paid".
6. **Counter** confirms each payment. The kitchen never handles money.

## Built with

React (Vite), Supabase (database, row-level security, auth for staff),
TheMealDB (dish photos), UPI payment links. Code and UI were built with help
from Claude and Gemini.

## Known limits (prototype)

- Payment is confirmed manually by the counter. There is no payment gateway,
  so the app cannot verify a payment by itself.
- Each table's secret link is in its QR code. Anyone with the link can order,
  which is why the counter approves orders first.
- Suggestions are simple rules, not AI.
- One restaurant only; the menu is edited in Supabase.

## Run it locally

1. `npm install`
2. Create a Supabase project and run the SQL files in `supabase/`.
3. Copy `.env.example` to `.env.local` and fill in your values.
4. `npm run dev`

## Roadmap

Admin page, automatic QR sheets, payment gateway, themes, multi-restaurant
support, and an open-source release.
