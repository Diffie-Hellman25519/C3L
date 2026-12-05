/** @file router.js
 * @brief HTML form, history page and JSON endpoints mounted by the shared router.
 */
import { Elysia, t } from 'elysia'
import {
  REQUEST_LIMITS,
  validateAttendance,
  validateFilter,
  validateParticipation,
} from './attendance'
import { renderForm, renderHistory } from './pages'
import { renderParticipation } from './participationPage'
import { renderStatistics, renderReport } from './reportPages'
import { attendanceCsv } from './reportExport'
import specification from './openapi.json'

const inputSchema = t.Object({
  courseId: t.String({ maxLength: REQUEST_LIMITS.courseId }),
  studentId: t.String({ maxLength: REQUEST_LIMITS.studentId }),
  date: t.String({ maxLength: REQUEST_LIMITS.date }),
  status: t.String({ maxLength: REQUEST_LIMITS.status }),
  notes: t.Optional(t.String({ maxLength: REQUEST_LIMITS.notes })),
})
const participationSchema = t.Object({
  courseId: t.String({ maxLength: REQUEST_LIMITS.courseId }),
  studentId: t.String({ maxLength: REQUEST_LIMITS.studentId }),
  date: t.String({ maxLength: REQUEST_LIMITS.date }),
  activity: t.String({ maxLength: REQUEST_LIMITS.activity }),
  score: t.Union([t.String({ maxLength: REQUEST_LIMITS.score }), t.Number()]),
  notes: t.Optional(t.String({ maxLength: REQUEST_LIMITS.notes })),
})

function historyFilter(query) {
  return {
    courseId: (query.courseId ?? '').trim(),
    studentId: (query.studentId ?? '').trim(),
    from: (query.from ?? '').trim(),
    to: (query.to ?? '').trim(),
  }
}

/** Parses and validates the four history filters used by every read route. */
function readFilter(query, set) {
  const filter = historyFilter(query)
  const errors = validateFilter(filter)
  const valid = Object.keys(errors).length === 0
  if (!valid) set.status = 422
  return { filter, errors, valid }
}

function normalize(body) {
  return { ...body, notes: body.notes ?? '' }
}

/** Uses injected storage so route tests never write to the demo database. */
export function createAttendanceRouter(store, base) {
  function saveAttendance(input, set) {
    const errors = validateAttendance(input)
    if (Object.keys(errors).length > 0) {
      set.status = 422
      return { errors }
    }
    try {
      return { record: store.save(input) }
    } catch {
      set.status = 503
      return { error: 'Could not save attendance. Please try again.' }
    }
  }

  function saveParticipation(input, set) {
    const errors = validateParticipation(input)
    if (Object.keys(errors).length > 0) {
      set.status = 422
      return { errors }
    }
    try {
      return { record: store.saveParticipation(input) }
    } catch {
      set.status = 503
      return { error: 'Could not save participation. Please try again.' }
    }
  }

  function readSummary({ query, set, load, render, error }) {
    const { filter, errors, valid } = readFilter(query, set)
    if (!valid) return render(base, null, filter, errors)
    try {
      return render(base, load(filter), filter)
    } catch {
      set.status = 503
      return render(base, null, filter, { storage: error })
    }
  }

  function statisticsPage(query, set) {
    return readSummary({
      query,
      set,
      load: (filter) => store.getStatistics(filter),
      render: renderStatistics,
      error: 'Could not load statistics. Please try again.',
    })
  }

  function reportPage(query, set) {
    return readSummary({
      query,
      set,
      load: (filter) => store.getReport(filter),
      render: renderReport,
      error: 'Could not load the report. Please try again.',
    })
  }

  // Paths are relative to the module mount: '/' becomes '/10-attendance' in C3L.
  return new Elysia()
    .onRequest(({ set }) => {
      set.headers['Cache-Control'] = 'no-store'
    })
    .get('/openapi.json', () => specification)
    .get('/', () => renderForm(base))
    .post(
      '/attendance',
      ({ body, set }) => {
        const input = normalize(body)
        const result = saveAttendance(input, set)
        if (result.errors) return renderForm(base, input, result.errors)
        if (result.error) return renderForm(base, input, { storage: result.error })
        // URLSearchParams encodes the saved IDs for a filtered history URL.
        const query = new URLSearchParams({
          courseId: input.courseId.trim(),
          studentId: input.studentId.trim(),
          saved: '1',
        })
        // POST -> 303 redirect -> GET history. Refreshing the destination requests
        // history again instead of submitting the attendance form a second time.
        return new Response(null, {
          status: 303,
          headers: { Location: `${base}/history?${query}` },
        })
      },
      { body: inputSchema },
    )
    .get('/history', ({ query, set }) => {
      const { filter, errors, valid } = readFilter(query, set)
      if (!valid) return renderHistory({ base, records: [], filter, errors })
      try {
        return renderHistory({
          base,
          records: store.list(filter),
          filter,
          saved: query.saved === '1',
        })
      } catch {
        set.status = 503
        return renderHistory({
          base,
          records: [],
          filter,
          errors: { storage: 'Could not load attendance. Please try again.' },
        })
      }
    })
    .get('/api/attendance', ({ query, set }) => {
      const { filter, errors, valid } = readFilter(query, set)
      if (!valid) return { errors }
      try {
        return { records: store.list(filter) }
      } catch {
        set.status = 503
        return { error: 'Could not load attendance.' }
      }
    })
    .post('/api/attendance', ({ body, set }) => saveAttendance(normalize(body), set), {
      body: inputSchema,
    })
    .get('/participation', ({ query, set }) => {
      const { filter, errors, valid } = readFilter(query, set)
      if (!valid) return renderParticipation({ base, records: [], filter, filterErrors: errors })
      try {
        return renderParticipation({
          base,
          records: store.listParticipation(filter),
          filter,
          saved: query.saved === '1',
        })
      } catch {
        set.status = 503
        return renderParticipation({
          base,
          records: [],
          filter,
          errors: { storage: 'Could not load participation. Please try again.' },
        })
      }
    })
    .post(
      '/participation',
      ({ body, set }) => {
        const input = normalize(body)
        const result = saveParticipation(input, set)
        const filter = historyFilter({})
        if (result.errors) {
          return renderParticipation({ base, input, records: [], filter, errors: result.errors })
        }
        if (result.error) {
          return renderParticipation({
            base,
            input,
            records: [],
            filter,
            errors: { storage: result.error },
          })
        }
        const query = new URLSearchParams({
          courseId: input.courseId.trim(),
          studentId: input.studentId.trim(),
          saved: '1',
        })
        return new Response(null, {
          status: 303,
          headers: { Location: `${base}/participation?${query}` },
        })
      },
      { body: participationSchema },
    )
    .get('/api/participation', ({ query, set }) => {
      const { filter, errors, valid } = readFilter(query, set)
      if (!valid) return { errors }
      try {
        return { records: store.listParticipation(filter) }
      } catch {
        set.status = 503
        return { error: 'Could not load participation.' }
      }
    })
    .post('/api/participation', ({ body, set }) => saveParticipation(normalize(body), set), {
      body: participationSchema,
    })
    .get('/statistics', ({ query, set }) => statisticsPage(query, set))
    .get('/reports', ({ query, set }) => reportPage(query, set))
    .get('/api/statistics', ({ query, set }) => {
      const { filter, errors, valid } = readFilter(query, set)
      if (!valid) return { errors }
      try {
        return { statistics: store.getStatistics(filter) }
      } catch {
        set.status = 503
        return { error: 'Could not load statistics.' }
      }
    })
    .get('/api/reports/attendance', ({ query, set }) => {
      const { filter, errors, valid } = readFilter(query, set)
      if (!valid) return { errors }
      try {
        return { rows: store.getReport(filter) }
      } catch {
        set.status = 503
        return { error: 'Could not load the attendance report.' }
      }
    })
    .get('/reports/attendance.csv', ({ query, set }) => {
      const { filter, errors, valid } = readFilter(query, set)
      if (!valid) return { errors }
      try {
        return new Response(attendanceCsv(store.getReport(filter)), {
          headers: {
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition': 'attachment; filename="attendance-report.csv"',
            'Cache-Control': 'no-store',
          },
        })
      } catch {
        set.status = 503
        return { error: 'Could not export the attendance report.' }
      }
    })
}
