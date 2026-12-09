import express from 'express'
import cors from 'cors'
import { errorHandler } from './http.ts'
import { seedIfEmpty } from './seed.ts'
import { migrate } from './migrate.ts'
import { peopleRouter } from './routes/people.ts'
import { seasonsRouter } from './routes/seasons.ts'
import { eventsRouter } from './routes/events.ts'
import { schedulesRouter } from './routes/schedules.ts'
import { eventLiveRouter } from './routes/eventLive.ts'

const PORT = Number(process.env.PORT ?? 3001)

seedIfEmpty()
migrate()

const app = express()
app.use(cors({ origin: process.env.CORS_ORIGIN ?? 'http://localhost:5173' }))
app.use(express.json({ limit: '1mb' }))

app.get('/api/health', (_req, res) => res.json({ ok: true }))
app.use('/api/people', peopleRouter)
app.use('/api/seasons', seasonsRouter)
app.use('/api/events', eventsRouter)
app.use('/api/schedules', schedulesRouter)
app.use('/api/event-live', eventLiveRouter)

app.use((_req, res) => res.status(404).json({ error: 'Not found' }))
app.use(errorHandler)

app.listen(PORT, () => console.log(`API listening on http://localhost:${PORT}`))
