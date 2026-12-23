# kits
The Home Kit: the box of tools a family can order for a child, by courier or for pickup at a partner centre.
- Addresses: /kits (the boxes), /family/kit-orders (order, list, cancel), /admin/kit-orders (our team moves an order on).
- The boxes come from app/content/kits.json; after each change to it: `uv run python -m app.cli load-kits`.
- Only the family's owner orders or cancels; every member sees the orders. No money passes here yet.
- Steps: placed, confirmed, shipped, delivered (`service.NEXT`). The owner can cancel an order while it is placed, our team
  until it is shipped.
- Product rule 2: no order without an answer about material allergies; with an allergy the order is confirmed only after
  our team checked the materials. The answer is stored encrypted.
- An order keeps the price and the items of its day. When the family is deleted it stays for accounting, no longer linked
  to the family or the child. Once it is delivered or cancelled, a nightly job clears its phone, address and allergy
  answer (B187); the admin list then shows an empty phone and allergy "no", because the address knows only yes or no.
