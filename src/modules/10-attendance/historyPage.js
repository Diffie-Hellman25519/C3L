/** @file historyPage.js
 * @brief Attendance history view. Assigned UI area: Jaspreet.
 */
import { escapeHtml } from '../../core/pages'
import { statusLabels } from './attendance'
import { page, filterForm } from './pageLayout'
/** Renders records already fetched by the router; it does not query or filter storage. */
export function renderHistory({ base, records, filter, errors = {}, saved = false }) {
  return page(
    base,
    'Attendance history',
    `
    ${saved ? '<section class="success" role="status">Attendance saved. An existing mark for the same student, course and date is updated.</section>' : ''}
    ${filterForm(`${base}/history`, filter, errors)}
    <section><h2>Recorded attendance</h2>${
      Object.keys(errors).length
        ? '<p>Resolve the error above to load records.</p>'
        : records.length
          ? `
      <div class="table-wrap"><table><caption>${records.length} record${records.length === 1 ? '' : 's'}, newest date first</caption>
      <thead><tr><th scope="col">Date</th><th scope="col">Course</th><th scope="col">Student</th><th scope="col">Status</th><th scope="col">Notes</th></tr></thead>
      <tbody>${records.map((record) => `<tr><td>${escapeHtml(record.date)}</td><td>${escapeHtml(record.courseId)}</td><td>${escapeHtml(record.studentId)}</td><td class="status">${escapeHtml(statusLabels[record.status] ?? record.status)}</td><td>${escapeHtml(record.notes) || '-'}</td></tr>`).join('')}</tbody></table></div>`
          : '<p>No attendance records match these filters. Record attendance or change the filters.</p>'
    }
      <p><a href="${base}">Record or correct attendance</a></p></section>`,
  )
}
