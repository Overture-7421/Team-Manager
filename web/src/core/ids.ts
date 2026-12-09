/** Client-generated UUIDs: the API uses PUT /resource/:id as create-or-replace. */
export function newId(): string {
  return crypto.randomUUID()
}
