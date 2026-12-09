import type { NextFunction, Request, Response } from 'express'
import { ZodError, type ZodType } from 'zod'
import { can, type Action, type ActionTarget, type Person } from '@overture/shared'
import { people } from './stores.ts'

/** Error with an HTTP status; thrown from handlers, rendered by `errorHandler`. */
export class HttpError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export const notFound = (what = 'Resource') => new HttpError(404, `${what} not found`)
export const forbidden = (why = 'Not allowed') => new HttpError(403, why)

/**
 * Identity, pre-auth version.
 *
 * Until real authentication lands, the client sends the id of the roster
 * member it is acting as in the `x-user-id` header. The server still enforces
 * every permission against that person, so swapping this for a verified
 * session later is a one-function change.
 */
export function actorFrom(req: Request): Person | undefined {
  const id = req.header('x-user-id')
  return id ? people.get(id) : undefined
}

export function requireActor(req: Request): Person {
  const actor = actorFrom(req)
  if (!actor) throw new HttpError(401, 'Sign in first')
  if (!actor.active) throw new HttpError(403, 'This account is inactive')
  return actor
}

export function authorize(actor: Person, action: Action, target?: ActionTarget) {
  if (!can(actor, action, target)) throw forbidden(`Your role cannot ${action}`)
}

export function parse<T>(schema: ZodType<T>, body: unknown): T {
  return schema.parse(body)
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ZodError) {
    res.status(400).json({ error: 'Validation failed', issues: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })) })
    return
  }
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message })
    return
  }
  console.error(err)
  res.status(500).json({ error: 'Internal server error' })
}
