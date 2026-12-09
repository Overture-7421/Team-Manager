import { Router } from 'express'
import { seasonSchema } from '@overture/shared'
import { seasons } from '../stores.ts'
import { HttpError, authorize, notFound, parse, requireActor } from '../http.ts'

export const seasonsRouter = Router()

seasonsRouter.get('/', (req, res) => {
  requireActor(req)
  res.json(seasons.all())
})

seasonsRouter.put('/:id', (req, res) => {
  const actor = requireActor(req)
  authorize(actor, 'season.manage')
  const next = parse(seasonSchema, { ...(req.body as object), id: req.params.id })
  const existed = Boolean(seasons.get(next.id))
  res.status(existed ? 200 : 201).json(seasons.put(next))
})

seasonsRouter.delete('/:id', (req, res) => {
  const actor = requireActor(req)
  authorize(actor, 'season.manage')
  if (!seasons.get(req.params.id)) throw notFound('Season')
  if (seasons.all().length === 1) throw new HttpError(400, 'Keep at least one season')
  // Events and schedules under it cascade via foreign keys.
  seasons.remove(req.params.id)
  res.status(204).end()
})
