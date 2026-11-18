# Security Specification & Test Plan

## 1. Data Invariants
- A content item cannot exist without being nested in its authenticated owner's `/users/{userId}/contentItems/{contentId}` path.
- Only the authenticated owner matching `{userId}` and `ownerId == request.auth.uid` can read, create, update, or delete content items.
- The `ownerId` must equal `request.auth.uid` and cannot be mutated on update.
- Content document status must be one of `['draft', 'scheduled', 'live']`.
- Checklist array items cannot exceed 50 tasks, protecting against resource exhaustion.
- Document paths and IDs must strictly pass `isValidId` check (<= 128 alphanumeric, dash, underscore).

## 2. The Dirty Dozen Payloads
1. Unauthenticated read on `/users/{userId}/contentItems/{contentId}` -> REJECT
2. Unauthenticated create on `/users/{userId}/contentItems/{contentId}` -> REJECT
3. Cross-user read (User B reads User A's content document) -> REJECT
4. Cross-user list query on `/users/{userId}/contentItems` -> REJECT
5. Spoofed ownerId on create (`ownerId: "userB"` inside `/users/userA/contentItems/item1`) -> REJECT
6. Mutating ownerId on update (`ownerId` changed from userA to userB) -> REJECT
7. Status injection with invalid enum (`status: "archived_hacked"`) -> REJECT
8. Title missing or empty on create -> REJECT
9. Gigantic title payload (> 300 chars or 500KB string) -> REJECT
10. Unbounded checklist payload (> 50 items) -> REJECT
11. Cross-user profile overwrite (`/users/userB` written by userA) -> REJECT
12. Random root document creation (`/admin/{id}` or `/{document=**}`) -> REJECT
