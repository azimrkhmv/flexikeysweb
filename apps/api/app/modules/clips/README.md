# clips
Short films of the child: how it moves (up to 3) and feedback on one exercise (up to 30). A therapist can answer them.
- Addresses: /children/{id}/clips, /children/{id}/clips/upload-link, /therapist/children/{id}/clips, .../replies.
- The browser sends the file straight to the file storage with a link from `upload-link`; the database keeps only its key.
- One file is one clip (B191): the same request sent again gives the first clip back, and the same file for another kind or
  exercise is refused.
- Adding needs the consent "movement_videos". Without it a therapist does not see the clips at all (404); the family still
  sees its clips and can delete them.
- A feedback clip also needs Pro, unless the setting `free_therapist_sharing` is on; a movement clip never does.
- Every time a therapist opens the clips it goes into the audit log.
- Deleting a clip deletes its file at once; if the storage does not answer, the nightly cleanup does it (module privacy).
- Product rule 6: the family through `get_visible_child`, the therapist through `get_shared_child`.
