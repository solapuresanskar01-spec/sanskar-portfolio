import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Code2 } from 'lucide-react'
import { gfgBadges } from '../data/profile.js'
import '../styles/gfg.css'

const PROFILE_URL = 'https://www.geeksforgeeks.org/profile/solapuresanskar'
const STORAGE_KEY = 'gfg-profile'
const DAY_MS = 86_400_000
const DIFFICULTIES = [
  { key: 'school', label: 'School', color: '#B2F7F9' },
  { key: 'basic', label: 'Basic', color: '#CEEA98' },
  { key: 'easy', label: 'Easy', color: '#AED581' },
  { key: 'medium', label: 'Medium', color: '#FFB74D' },
  { key: 'hard', label: 'Hard', color: '#FF7043' },
]
const ERROR_CODES = new Set([
  'upstream_blocked',
  'upstream_timeout',
  'upstream_unavailable',
  'upstream_invalid_response',
])

function isNonNegativeInteger(value) {
  return Number.isSafeInteger(value) && value >= 0
}

function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

function isSolved(value) {
  return (
    value &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    ['total', ...DIFFICULTIES.map(({ key }) => key)].every((key) =>
      isNonNegativeInteger(value[key]),
    ) &&
    ['school', 'basic'].every((key) =>
      value[key] === undefined || isNonNegativeInteger(value[key]),
    ) &&
    isNonNegativeInteger((value.school ?? 0) + (value.basic ?? 0))
  )
}

function isCalendar(value) {
  return (
    Array.isArray(value) &&
    value.every((day) => isValidDate(day?.date) && isNonNegativeInteger(day.count))
  )
}

function isGfgPayload(value) {
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    typeof value.fetchedAt !== 'string' ||
    Number.isNaN(new Date(value.fetchedAt).getTime())
  ) return false

  if (value.solved !== undefined && value.solved !== null && !isSolved(value.solved)) return false
  if (value.submissions !== undefined && value.submissions !== null && !isCalendar(value.submissions)) return false
  if (
    (value.submissionsPastYear !== undefined && value.submissionsPastYear !== null &&
      !isNonNegativeInteger(value.submissionsPastYear)) ||
    (value.totalActiveDays !== undefined && value.totalActiveDays !== null &&
      !isNonNegativeInteger(value.totalActiveDays))
  ) return false

  if (value.errors !== undefined && (
    !value.errors ||
    typeof value.errors !== 'object' ||
    Array.isArray(value.errors) ||
    ['solved', 'calendar'].some((key) =>
      value.errors[key] !== undefined &&
      value.errors[key] !== null &&
      !ERROR_CODES.has(value.errors[key]),
    )
  )) return false

  return true
}

function readSavedProfile() {
  if (typeof window === 'undefined') return null

  try {
    const savedValue = window.localStorage.getItem(STORAGE_KEY)
    if (!savedValue) return null
    const parsedValue = JSON.parse(savedValue)
    return isGfgPayload(parsedValue) ? parsedValue : null
  } catch {
    return null
  }
}

function saveProfile(data) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch {
    // Keep the live response available when browser storage is unavailable.
  }
}

function formatSavedDate(value) {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'an earlier date'
    : date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

function displayCount(value) {
  return isNonNegativeInteger(value) ? value.toLocaleString() : '—'
}

function getActivityLevel(count) {
  if (count < 1) return 0
  if (count === 1) return 1
  if (count <= 3) return 2
  if (count <= 6) return 3
  return 4
}

function buildCalendar(submissions) {
  const today = new Date()
  const endTime = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate())
  const startTime = endTime - 364 * DAY_MS
  const firstGridTime = startTime - new Date(startTime).getUTCDay() * DAY_MS
  const countByDate = new Map(submissions.map(({ date, count }) => [date, count]))
  const gridDays = []
  const gridDayCount = Math.floor((endTime - firstGridTime) / DAY_MS) + 1
  const weekCount = Math.ceil(gridDayCount / 7)
  const monthLabels = []
  let latestDate = null
  let previousMonth = -1

  for (let index = 0; index < weekCount * 7; index += 1) {
    const timestamp = firstGridTime + index * DAY_MS
    const date = new Date(timestamp)
    const dateText = date.toISOString().slice(0, 10)
    const isInRange = timestamp >= startTime && timestamp <= endTime
    const day = {
      date: dateText,
      count: isInRange ? countByDate.get(dateText) ?? 0 : 0,
      weekday: date.getUTCDay(),
      weekIndex: Math.floor(index / 7),
      isInRange,
    }

    gridDays.push(day)
    if (isInRange) latestDate = dateText
    if (isInRange && date.getUTCDate() === 1 && date.getUTCMonth() !== previousMonth) {
      monthLabels.push({
        label: date.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' }),
        week: day.weekIndex + 1,
      })
      previousMonth = date.getUTCMonth()
    }
  }

  return { gridDays, monthLabels, weekCount, latestDate }
}

function getCalendarErrorMessage(code) {
  if (code === 'upstream_timeout') return 'GeeksforGeeks submissions are taking too long to respond.'
  if (code === 'upstream_blocked') return 'GeeksforGeeks submissions are temporarily blocked.'
  return 'GeeksforGeeks submissions are temporarily unavailable.'
}

function getSolvedErrorMessage(code) {
  if (code === 'upstream_timeout') return 'GeeksforGeeks solved counts are taking too long to respond.'
  if (code === 'upstream_blocked') return 'GeeksforGeeks solved counts are temporarily blocked.'
  return 'GeeksforGeeks solved counts are temporarily unavailable.'
}

function PanelSkeleton({ calendar = false, solved = false }) {
  return (
    <div aria-hidden="true" className={`gfg-skeleton${calendar ? ' gfg-skeleton--calendar' : ''}${solved ? ' gfg-skeleton--solved' : ''}`}>
      <span />
      {solved ? (
        <div className="gfg-skeleton__solved-layout">
          <span className="gfg-skeleton__donut" />
          <div className="gfg-skeleton__tiles">
            {Array.from({ length: 5 }, (_, index) => (
              <span key={index} />
            ))}
          </div>
        </div>
      ) : (
        <>
          <span />
          <span />
        </>
      )}
    </div>
  )
}

function SolvedPanel({ errorCode, isLoading, onRetry, solved }) {
  if (!solved) {
    return (
      <section aria-labelledby="gfg-solved-title" className="gfg-panel gfg-panel--solved">
        <h3 className="gfg-panel__title" id="gfg-solved-title">Problems Solved</h3>
        {isLoading ? (
          <PanelSkeleton solved />
        ) : (
          <div className="gfg-panel__unavailable" role="alert">
            <p>{getSolvedErrorMessage(errorCode)}</p>
            <button className="gfg-retry" onClick={onRetry} type="button">Retry</button>
          </div>
        )}
      </section>
    )
  }

  const visibleSegmentCount = DIFFICULTIES.filter(({ key }) => solved[key] > 0).length
  const gap = visibleSegmentCount > 1 ? (2 / 360) * 100 : 0
  const arcLengthTotal = 100 - (gap * visibleSegmentCount)
  const segments = DIFFICULTIES.reduce((result, difficulty) => {
    const count = solved[difficulty.key]
    const length = count > 0 && solved.total > 0
      ? (count / solved.total) * arcLengthTotal
      : 0
    const offset = result.offset
    return {
      offset: count > 0
        ? offset + length + (result.visibleCount < visibleSegmentCount - 1 ? gap : 0)
        : offset,
      visibleCount: result.visibleCount + (count > 0 ? 1 : 0),
      values: [...result.values, { ...difficulty, count, length, offset }],
    }
  }, { offset: gap / 2, visibleCount: 0, values: [] }).values

  return (
    <section aria-labelledby="gfg-solved-title" className="gfg-panel gfg-panel--solved">
      <h3 className="gfg-panel__title" id="gfg-solved-title">Problems Solved</h3>
      <div className="gfg-solved">
        <div className="gfg-solved__summary">
          <div
            aria-label={`${displayCount(solved.total)} problems solved across five levels`}
            className="gfg-donut"
            role="img"
          >
            <svg aria-hidden="true" className="gfg-donut__svg" viewBox="0 0 100 100">
              {visibleSegmentCount === 0 ? (
                <circle className="gfg-donut__empty" cx="50" cy="50" r="40" />
              ) : (
                segments.filter((segment) => segment.count > 0).map((segment) => (
                  <g key={segment.key}>
                    <circle
                      className="gfg-donut__track"
                      cx="50"
                      cy="50"
                      pathLength="100"
                      r="40"
                      stroke={segment.color}
                      strokeDasharray={`${segment.length} ${100 - segment.length}`}
                      strokeDashoffset={-segment.offset}
                    />
                    <circle
                      className="gfg-donut__segment"
                      cx="50"
                      cy="50"
                      pathLength="100"
                      r="40"
                      stroke={segment.color}
                      strokeDasharray={`${segment.length} ${100 - segment.length}`}
                      strokeDashoffset={-segment.offset}
                    />
                  </g>
                ))
              )}
            </svg>
            <span className="gfg-donut__center">
              <strong>{displayCount(solved.total)}</strong>
              <span>Problems Solved</span>
            </span>
          </div>
        </div>
        <ul aria-label="Solved problems by level" className="gfg-solved__tiles">
          {segments.map((segment) => (
            <li className="gfg-solved__tile" key={segment.key}>
              <span className={`gfg-solved__label gfg-solved__label--${segment.key}`}>
                {segment.label}
              </span>
              <strong>{displayCount(segment.count)}</strong>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

function BadgesPanel({ badges }) {
  const mostRecentBadge = badges[badges.length - 1]

  return (
    <section aria-labelledby="gfg-badges-title" className="gfg-panel gfg-panel--badges">
      <h3 className="visually-hidden" id="gfg-badges-title">Badges</h3>
      <dl className="gfg-badges">
        <div className="gfg-badges__count-item">
          <dt>Badges</dt>
          <dd className="gfg-badges__count">{badges.length}</dd>
        </div>
        <div className="gfg-badges__recent">
          <dt>Most Recent Badge</dt>
          <dd>{mostRecentBadge.name}</dd>
        </div>
      </dl>
    </section>
  )
}

function SubmissionsCalendar({ errorCode, isLoading, onRetry, submissions }) {
  const scrollRef = useRef(null)
  const cellRefs = useRef(new Map())
  const [rovingDate, setRovingDate] = useState(null)
  const [focusedDate, setFocusedDate] = useState(null)
  const [hoveredDate, setHoveredDate] = useState(null)
  const hasCalendar = Array.isArray(submissions)
  const calendar = buildCalendar(hasCalendar ? submissions : [])
  const activeTabDate = calendar.gridDays.some((day) => day.isInRange && day.date === rovingDate)
    ? rovingDate
    : calendar.latestDate
  const visibleDay = hoveredDate ?? focusedDate

  useLayoutEffect(() => {
    if (hasCalendar && scrollRef.current) scrollRef.current.scrollLeft = scrollRef.current.scrollWidth
  }, [submissions, hasCalendar])

  if (!Array.isArray(submissions)) {
    if (isLoading) return <PanelSkeleton calendar />
    return (
      <div className="gfg-panel__unavailable" role="alert">
        <p>{getCalendarErrorMessage(errorCode)}</p>
        <button className="gfg-retry" onClick={onRetry} type="button">Retry</button>
      </div>
    )
  }

  const moveFocus = (event, currentDay) => {
    const directions = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    }
    const direction = directions[event.key]
    if (!direction) return

    event.preventDefault()
    let weekIndex = currentDay.weekIndex + direction[0]
    let weekday = currentDay.weekday + direction[1]
    let targetDay = null

    while (
      weekIndex >= 0 &&
      weekIndex < calendar.weekCount &&
      weekday >= 0 &&
      weekday <= 6
    ) {
      targetDay = calendar.gridDays.find((day) =>
        day.isInRange && day.weekIndex === weekIndex && day.weekday === weekday,
      )
      if (targetDay) break
      weekIndex += direction[0]
      weekday += direction[1]
    }

    if (!targetDay) return
    setRovingDate(targetDay.date)
    setFocusedDate(targetDay)
    const cell = cellRefs.current.get(targetDay.date)
    cell?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    cell?.focus()
  }

  return (
    <figure className="gfg-calendar">
      <div className="gfg-calendar__scroll" ref={scrollRef}>
        <div className="gfg-calendar__content">
          <div
            aria-hidden="true"
            className="gfg-calendar__months"
            style={{ '--week-count': calendar.weekCount }}
          >
            {calendar.monthLabels.map((month) => (
              <span key={`${month.week}-${month.label}`} style={{ gridColumn: month.week }}>
                {month.label}
              </span>
            ))}
          </div>
          <div
            aria-label="GeeksforGeeks submissions in the past year"
            className="gfg-calendar__grid"
            role="grid"
            style={{ '--week-count': calendar.weekCount }}
          >
            {Array.from({ length: 7 }, (_, weekday) => (
              <div
                aria-label={['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][weekday]}
                className="gfg-calendar__row"
                key={weekday}
                role="row"
              >
                {calendar.gridDays
                  .filter((day) => day.weekday === weekday)
                  .map((day) => {
                    if (!day.isInRange) {
                      return (
                        <span
                          aria-hidden="true"
                          className="gfg-calendar__blank"
                          key={day.date}
                          style={{ gridColumn: day.weekIndex + 1 }}
                        />
                      )
                    }

                    const countLabel = `${day.count} ${day.count === 1 ? 'submission' : 'submissions'}`
                    const level = getActivityLevel(day.count)
                    return (
                      <span
                        aria-label={`${day.date}: ${countLabel}`}
                        className={`gfg-calendar__cell gfg-calendar__cell--level-${level}`}
                        key={day.date}
                        onBlur={() => {
                          setFocusedDate((current) => current?.date === day.date ? null : current)
                        }}
                        onFocus={() => {
                          setRovingDate(day.date)
                          setFocusedDate(day)
                        }}
                        onKeyDown={(event) => moveFocus(event, day)}
                        onMouseEnter={() => setHoveredDate(day)}
                        onMouseLeave={() => setHoveredDate(null)}
                        ref={(element) => {
                          if (element) cellRefs.current.set(day.date, element)
                          else cellRefs.current.delete(day.date)
                        }}
                        role="gridcell"
                        style={{ gridColumn: day.weekIndex + 1 }}
                        tabIndex={day.date === activeTabDate ? 0 : -1}
                        title={`${day.date}: ${countLabel}`}
                      />
                    )
                  })}
              </div>
            ))}
          </div>
        </div>
      </div>
      <p aria-live="polite" className="gfg-calendar__status">
        {visibleDay
          ? `${visibleDay.date}: ${visibleDay.count} ${visibleDay.count === 1 ? 'submission' : 'submissions'}`
          : 'Focus or hover over a day to see its count.'}
      </p>
      <figcaption className="gfg-calendar__caption">
        <span>Daily submission levels: 1, 2 to 3, 4 to 6, and 7 or more.</span>
        <span aria-label="Submission activity levels" className="gfg-calendar__legend">
          <span>Less</span>
          {[0, 1, 2, 3, 4].map((level) => (
            <span
              aria-hidden="true"
              className={`gfg-calendar__cell gfg-calendar__cell--level-${level}`}
              key={level}
            />
          ))}
          <span>More</span>
        </span>
      </figcaption>
    </figure>
  )
}

function SubmissionsPanel({ data, errorCode, isLoading, onRetry }) {
  return (
    <section aria-labelledby="gfg-submissions-title" className="gfg-panel gfg-panel--submissions">
      <div className="gfg-submissions__header">
        <h3 className="gfg-panel__title" id="gfg-submissions-title">Submissions</h3>
        {Array.isArray(data.submissions) && (
          <div className="gfg-submissions__stats">
            <p>{displayCount(data.submissionsPastYear)} submissions in the past year</p>
            <p>Total active days: <strong>{displayCount(data.totalActiveDays)}</strong></p>
          </div>
        )}
      </div>
      <SubmissionsCalendar
        errorCode={errorCode}
        isLoading={isLoading}
        onRetry={onRetry}
        submissions={data.submissions}
      />
    </section>
  )
}

function GfgSkeleton() {
  return (
    <div aria-hidden="true" className="gfg-dashboard-skeleton">
      <PanelSkeleton solved />
      <PanelSkeleton calendar />
    </div>
  )
}

function GfgCodingScoreCard() {
  const savedProfile = useState(readSavedProfile)[0]
  const [data, setData] = useState(savedProfile ?? {})
  const dataRef = useRef(savedProfile ?? {})
  const [isSavedData, setIsSavedData] = useState(Boolean(savedProfile))
  const [savedAt, setSavedAt] = useState(savedProfile?.fetchedAt ?? null)
  const [isLoading, setIsLoading] = useState(true)
  const [errors, setErrors] = useState({})
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    async function loadProfile() {
      try {
        const response = await fetch('/api/gfg-profile', {
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        })
        let payload
        try {
          payload = await response.json()
        } catch {
          throw new Error('GeeksforGeeks data is temporarily unavailable.')
        }

        if (!response.ok || !isGfgPayload(payload)) {
          throw new Error('GeeksforGeeks data is temporarily unavailable.')
        }

        const cached = readSavedProfile()
        const usesSavedSolved = !isSolved(payload.solved) && isSolved(cached?.solved)
        const usesSavedCalendar = !isCalendar(payload.submissions) && isCalendar(cached?.submissions)
        const merged = {
          ...payload,
          solved: isSolved(payload.solved) ? payload.solved : cached?.solved ?? null,
          submissions: isCalendar(payload.submissions) ? payload.submissions : cached?.submissions ?? null,
          submissionsPastYear: isNonNegativeInteger(payload.submissionsPastYear)
            ? payload.submissionsPastYear
            : cached?.submissionsPastYear ?? null,
          totalActiveDays: isNonNegativeInteger(payload.totalActiveDays)
            ? payload.totalActiveDays
            : cached?.totalActiveDays ?? null,
        }
        const savedFallback = usesSavedSolved || usesSavedCalendar
        const nextErrors = {
          solved: isSolved(payload.solved) ? null : payload.errors?.solved ?? 'upstream_unavailable',
          calendar: isCalendar(payload.submissions) ? null : payload.errors?.calendar ?? 'upstream_unavailable',
        }

        if (!nextErrors.solved && !nextErrors.calendar) saveProfile(payload)
        dataRef.current = merged
        setData(merged)
        setErrors(nextErrors)
        setIsSavedData(savedFallback)
        setSavedAt(savedFallback ? cached?.fetchedAt ?? null : null)
      } catch {
        if (!controller.signal.aborted) {
          const cached = readSavedProfile()
          const current = dataRef.current
          const preserved = {
            ...current,
            solved: isSolved(current.solved) ? current.solved : cached?.solved ?? null,
            submissions: isCalendar(current.submissions) ? current.submissions : cached?.submissions ?? null,
            submissionsPastYear: isNonNegativeInteger(current.submissionsPastYear)
              ? current.submissionsPastYear
              : cached?.submissionsPastYear ?? null,
            totalActiveDays: isNonNegativeInteger(current.totalActiveDays)
              ? current.totalActiveDays
              : cached?.totalActiveDays ?? null,
          }
          const usedSavedData = (
            !isSolved(current.solved) && isSolved(cached?.solved)
          ) || (
            !isCalendar(current.submissions) && isCalendar(cached?.submissions)
          )
          dataRef.current = preserved
          setData(preserved)
          setErrors({
            solved: isSolved(preserved.solved) ? null : 'upstream_unavailable',
            calendar: isCalendar(preserved.submissions) ? null : 'upstream_unavailable',
          })
          setIsSavedData(usedSavedData)
          setSavedAt(usedSavedData ? cached?.fetchedAt ?? null : null)
        }
      } finally {
        if (!controller.signal.aborted) setIsLoading(false)
      }
    }

    loadProfile()
    return () => controller.abort()
  }, [retryCount])

  const retry = () => {
    setIsLoading(true)
    setRetryCount((count) => count + 1)
  }

  return (
    <section aria-labelledby="gfg-card-title" className="gfg-card">
      <header className="gfg-card__header">
        <div className="gfg-card__heading">
          <p className="gfg-card__eyebrow">GeeksforGeeks</p>
          <h2 className="gfg-card__title" id="gfg-card-title">Coding Score</h2>
        </div>
        <a
          aria-label="View GeeksforGeeks profile (opens in a new tab)"
          className="gfg-card__profile-link"
          href={PROFILE_URL}
          rel="noopener noreferrer"
          target="_blank"
        >
          <Code2 aria-hidden="true" size={18} />
          <span>View profile</span>
        </a>
      </header>

      {isSavedData && savedAt && (
        <p className="gfg-card__saved">Saved {formatSavedDate(savedAt)}</p>
      )}
      {isLoading && data.solved === undefined && data.submissions === undefined && <GfgSkeleton />}
      {isLoading && (data.solved || data.submissions) && (
        <p className="gfg-card__loading" role="status">Refreshing GeeksforGeeks profile…</p>
      )}
      {!(isLoading && data.solved === undefined && data.submissions === undefined) && (
        <div className={`gfg-dashboard${gfgBadges.length > 0 ? ' gfg-dashboard--with-badges' : ''}`}>
          <SolvedPanel
            errorCode={errors.solved}
            isLoading={isLoading}
            onRetry={retry}
            solved={data.solved}
          />
          {gfgBadges.length > 0 && <BadgesPanel badges={gfgBadges} />}
          <SubmissionsPanel
            data={data}
            errorCode={errors.calendar}
            isLoading={isLoading}
            onRetry={retry}
          />
        </div>
      )}
    </section>
  )
}

export default GfgCodingScoreCard
