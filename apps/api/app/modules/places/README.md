# places
"Find help": places for children with special needs, the free times of clinics, and bookings.
- Addresses: /places (search, report, free times), /admin/places, /clinic/places (a clinic's own places, with their times
  and bookings), /clinic/bookings (confirm, cancel), /children/{id}/bookings.
- service.py: the places. clinic.py: a clinic's places and times. bookings.py: book, confirm, cancel.
- reminders.py: a job of the worker, every 5 minutes. Today it only marks the reminders; no SMS is sent (`BY_SMS`).
- Used by: the worker (`reminders.send_due`) and kits (`Place`: the centre where a family picks up its box).
- Search order: free state centres first, then by distance from the parent's position. Without a position or without the
  place's coordinates: the district and then the region from the search, or else the parent's own.
- The database itself refuses a second booking of the same time, so two families can never both get it.
- A time that the clinic takes back keeps its row with `removed_at` (B192): a cancelled visit stays in the family's list.
  Nobody sees or books such a time any more, and the same hour can be published again.
- Every change locks first (`repository.lock_slot`, `lock_booking`; the time before the booking), so what the clinic and the
  family do at the same moment counts one after the other.
- The family pays the clinic directly; no money passes here. A clinic sees the child's name and birth date, and the phone of
  the person who booked (empty if the account has only an email or is deleted), only for bookings at its own places.
- Product rule 6, also for clinics: another clinic's place does not exist (404, `clinic.my_place`).
