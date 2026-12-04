import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { LEARNING_DSA } from '../data/learning.js'
import '../styles/leetcode.css'

const STORAGE_KEY = 'leetcode-profile'
const DIFFICULTIES = ['easy', 'medium', 'hard']
const MILLISECONDS_PER_DAY = 86_400_000

function isNonNegativeInteger(value) {
  return Number.isSafeInteger(value) && value >= 0
}

function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

function isValidContestValue(value, integerOnly = false) {
  return value === null || (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= 0 &&
    (!integerOnly || Number.isSafeInteger(value))
  )
}

function isValidContestDate(value) {
  return typeof value === 'string' && !Number.isNaN(new Date(value).getTime())
}

function isProfilePayload(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  if (typeof value.fetchedAt !== 'string' || Number.isNaN(new Date(value.fetchedAt).getTime())) return false

  if (value.solved !== undefined) {
    if (!value.solved || typeof value.solved !== 'object' || Array.isArray(value.solved)) return false
    for (const difficulty of DIFFICULTIES) {
      const metric = value.solved[difficulty]
      if (metric !== undefined && (
        !metric ||
        typeof metric !== 'object' ||
        !isNonNegativeInteger(metric.solved) ||
        !isNonNegativeInteger(metric.total)
      )) return false
    }
  }

  if (value.submissionCalendar !== undefined && (
    !Array.isArray(value.submissionCalendar) ||
    !value.submissionCalendar.every((day) =>
      isValidDate(day?.date) && isNonNegativeInteger(day.count)
    )
  )) return false

  if (
    (value.submissionsPastYear !== undefined && !isNonNegativeInteger(value.submissionsPastYear)) ||
    (value.totalActiveDays !== undefined && value.totalActiveDays !== null && !isNonNegativeInteger(value.totalActiveDays)) ||
    (value.streak !== undefined && value.streak !== null && !isNonNegativeInteger(value.streak))
  ) return false

  if (value.contest !== undefined && value.contest !== null) {
    const contest = value.contest
    if (!contest || typeof contest !== 'object' || Array.isArray(contest)) return false
    if (
      (contest.rating !== undefined && !isValidContestValue(contest.rating)) ||
      (contest.attended !== undefined && !isValidContestValue(contest.attended, true)) ||
      (contest.globalRanking !== undefined && !isValidContestValue(contest.globalRanking, true)) ||
      (contest.topPercentage !== undefined && !isValidContestValue(contest.topPercentage))
    ) return false
    if (contest.latestContest !== undefined && contest.latestContest !== null && (
      !contest.latestContest ||
      typeof contest.latestContest !== 'object' ||
      Array.isArray(contest.latestContest) ||
      typeof contest.latestContest.title !== 'string' ||
      !contest.latestContest.title.trim() ||
      !isValidContestDate(contest.latestContest.startedAt)
    )) return false
  }

  if (value.badges !== undefined && (
    !value.badges ||
    typeof value.badges !== 'object' ||
    Array.isArray(value.badges) ||
    (value.badges.count !== undefined && !isNonNegativeInteger(value.badges.count)) ||
    (value.badges.mostRecentName !== undefined &&
      value.badges.mostRecentName !== null &&
      typeof value.badges.mostRecentName !== 'string')
  )) return false

  return true
}

function readSavedProfile() {
  if (typeof window === 'undefined') return null

  try {
    const savedValue = window.localStorage.getItem(STORAGE_KEY)
    if (!savedValue) return null
    const parsedValue = JSON.parse(savedValue)
    return isProfilePayload(parsedValue) ? parsedValue : null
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

function formatSavedDate(fetchedAt) {
  const date = new Date(fetchedAt)
  return Number.isNaN(date.getTime())
    ? 'an earlier date'
    : date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

function displayCount(value) {
  return isNonNegativeInteger(value) ? value.toLocaleString() : '—'
}

function displayRating(value) {
  return typeof value === 'number' && Number.isFinite(value)
    ? value.toLocaleString(undefined, { maximumFractionDigits: 2 })
    : '—'
}

function formatContestDate(value) {
  if (!isValidContestDate(value)) return null
  return new Date(value).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

function getActivityLevel(count) {
  if (count < 1) return 0
  if (count === 1) return 1
  if (count <= 3) return 2
  if (count <= 6) return 3
  return 4
}

function buildCalendar(submissions) {
  const end = new Date()
  const endTime = Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate())
  const startTime = endTime - 364 * MILLISECONDS_PER_DAY
  const firstGridTime = startTime - new Date(startTime).getUTCDay() * MILLISECONDS_PER_DAY
  const gridDays = []
  const gridDayCount = (endTime - firstGridTime) / MILLISECONDS_PER_DAY + 1
  const weekCount = Math.ceil(gridDayCount / 7)
  const countByDate = new Map((submissions ?? []).map(({ date, count }) => [date, count]))
  const monthLabels = []
  let latestDate = null
  let lastMonth = null

  for (let index = 0; index < weekCount * 7; index += 1) {
    const timestamp = firstGridTime + index * MILLISECONDS_PER_DAY
    const date = new Date(timestamp)
    const dateString = date.toISOString().slice(0, 10)
    const isInRange = timestamp >= startTime && timestamp <= endTime
    const count = isInRange ? countByDate.get(dateString) : undefined
    const day = {
      date: dateString,
      count,
      weekday: date.getUTCDay(),
      weekIndex: Math.floor(index / 7),
      isInRange,
    }
    gridDays.push(day)
    if (isInRange) latestDate = dateString

    if (isInRange && date.getUTCDate() === 1 && date.getUTCMonth() !== lastMonth) {
      monthLabels.push({
        label: date.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' }),
        week: day.weekIndex + 1,
      })
      lastMonth = date.getUTCMonth()
    }
  }

  return {
    gridDays,
    monthLabels,
    weekCount,
    latestDate,
  }
}

function SubmissionCalendar({ data }) {
  const scrollRef = useRef(null)
  const cellRefs = useRef(new Map())
  const [rovingDate, setRovingDate] = useState(null)
  const [focusedDate, setFocusedDate] = useState(null)
  const [hoveredDate, setHoveredDate] = useState(null)
  const hasCalendar = Array.isArray(data?.submissionCalendar)
  const calendar = buildCalendar(hasCalendar ? data.submissionCalendar : [])
  const activeTabDate = calendar.gridDays.some((day) => day.isInRange && day.date === rovingDate)
    ? rovingDate
    : calendar.latestDate
  const visibleDay = hoveredDate ?? focusedDate

  useLayoutEffect(() => {
    if (hasCalendar && scrollRef.current) {
      scrollRef.current.scrollLeft = scrollRef.current.scrollWidth
    }
  }, [data, hasCalendar])

  const moveCalendarFocus = (event, currentDay) => {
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
        day.isInRange && day.weekIndex === weekIndex && day.weekday === weekday
      )
      if (targetDay) break
      weekIndex += direction[0]
      weekday += direction[1]
    }

    if (!targetDay) return
    setRovingDate(targetDay.date)
    setFocusedDate(targetDay)
    const targetCell = cellRefs.current.get(targetDay.date)
    targetCell?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    targetCell?.focus()
  }

  if (!hasCalendar) {
    return <p className="leetcode-calendar__empty" role="status">Submission calendar unavailable.</p>
  }

  return (
    <figure className="leetcode-calendar">
      <div className="leetcode-calendar__scroll" ref={scrollRef}>
        <div className="leetcode-calendar__content">
          <div
            aria-hidden="true"
            className="leetcode-calendar__months"
            style={{ '--week-count': calendar.weekCount }}
          >
            {calendar.monthLabels.map((month) => (
              <span key={`${month.week}-${month.label}`} style={{ gridColumn: month.week }}>
                {month.label}
              </span>
            ))}
          </div>
          <div
            aria-label="LeetCode submissions in the past year"
            className="leetcode-calendar__grid"
            role="grid"
            style={{ '--week-count': calendar.weekCount }}
          >
            {Array.from({ length: 7 }, (_, weekday) => (
              <div aria-label={['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][weekday]} className="leetcode-calendar__row" key={weekday} role="row">
                {calendar.gridDays
                  .filter((day) => day.weekday === weekday)
                  .map((day) => {
                    if (!day.isInRange) {
                      return (
                        <span
                          aria-hidden="true"
                          className="leetcode-calendar__blank"
                          key={day.date}
                          style={{ gridColumn: day.weekIndex + 1 }}
                        />
                      )
                    }

                    const hasActivity = day.count > 0
                    const count = day.count ?? 0
                    const countLabel = `${count} ${count === 1 ? 'submission' : 'submissions'}`

                    return (
                      <span
                        aria-label={`${day.date}: ${countLabel}`}
                        className={hasActivity
                          ? `leetcode-calendar__cell leetcode-calendar__cell--level-${getActivityLevel(count)}`
                          : 'leetcode-calendar__cell leetcode-calendar__cell--empty'}
                        key={day.date}
                        onBlur={() => {
                          setFocusedDate((currentDay) => currentDay?.date === day.date ? null : currentDay)
                        }}
                        onFocus={() => {
                          setRovingDate(day.date)
                          setFocusedDate({ ...day, count })
                        }}
                        onKeyDown={(event) => moveCalendarFocus(event, day)}
                        onMouseEnter={hasActivity ? () => setHoveredDate({ ...day, count }) : undefined}
                        onMouseLeave={hasActivity ? () => setHoveredDate(null) : undefined}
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
      <p aria-live="polite" className="leetcode-calendar__status">
        {visibleDay
          ? `${visibleDay.date}: ${visibleDay.count} ${visibleDay.count === 1 ? 'submission' : 'submissions'}`
          : 'Focus or hover over a day to see its count.'}
      </p>
      <figcaption className="leetcode-calendar__caption">
        Activity levels use daily counts: 1, 2 to 3, 4 to 6, and 7 or more submissions.
        <span className="leetcode-calendar__legend" aria-hidden="true">
          {[1, 2, 3, 4].map((level) => (
            <span className={`leetcode-calendar__cell leetcode-calendar__cell--level-${level}`} key={level} />
          ))}
        </span>
      </figcaption>
    </figure>
  )
}

function SolvedPanel({ solved }) {
  const metrics = DIFFICULTIES.map((difficulty) => solved?.[difficulty])
  const hasAllMetrics = metrics.every((metric) => metric !== undefined)
  const totalSolved = hasAllMetrics
    ? metrics.reduce((total, metric) => total + metric.solved, 0)
    : null
  const totalQuestions = hasAllMetrics
    ? metrics.reduce((total, metric) => total + metric.total, 0)
    : null
  const ringColors = ['#42d6bd', '#ffc36b', '#ff8378']

  return (
    <section aria-labelledby="leetcode-solved-title" className="leetcode-panel leetcode-panel--solved">
      <h3 className="leetcode-panel__title" id="leetcode-solved-title">Problems solved</h3>
      <div className="leetcode-solved__summary">
        <div aria-hidden="true" className="leetcode-solved__ring">
          <svg className="leetcode-solved__svg" viewBox="0 0 100 100">
            <circle className="leetcode-solved__track" cx="50" cy="50" r="40" pathLength="100" />
            {metrics.map((metric, index) => {
              if (!metric) return null
              const progress = metric.total > 0
                ? (100 / 3) * Math.min(metric.solved / metric.total, 1)
                : 0
              return (
                <circle
                  className="leetcode-solved__arc"
                  cx="50"
                  cy="50"
                  key={DIFFICULTIES[index]}
                  pathLength="100"
                  r="40"
                  stroke={ringColors[index]}
                  strokeDasharray={`${progress} 100`}
                  strokeDashoffset={-(100 / 3) * index}
                />
              )
            })}
          </svg>
          <div className="leetcode-solved__ring-center">
            <strong>{hasAllMetrics ? displayCount(totalSolved) : '—'}</strong>
            <span>solved / {hasAllMetrics ? displayCount(totalQuestions) : '—'}</span>
          </div>
        </div>
        <p className="leetcode-solved__summary-text">
          <span>Easy, Medium, and Hard</span>
          <strong>{hasAllMetrics ? `${displayCount(totalSolved)} / ${displayCount(totalQuestions)}` : '— / —'}</strong>
        </p>
      </div>
      <div className="leetcode-solved__tiles">
        {DIFFICULTIES.map((difficulty, index) => {
          const metric = solved?.[difficulty]
          const label = difficulty[0].toUpperCase() + difficulty.slice(1)
          return (
            <div className="leetcode-solved__tile" key={difficulty}>
              <span className={`leetcode-solved__label leetcode-solved__label--${difficulty}`}>
                {label}
              </span>
              <strong>{metric ? `${displayCount(metric.solved)} / ${displayCount(metric.total)}` : '— / —'}</strong>
              <span className="leetcode-solved__color-name">{['Teal', 'Amber', 'Red'][index]} arc</span>
            </div>
          )
        })}
      </div>
    </section>
  )
}

function ContestPanel({ contest }) {
  const latestContest = contest?.latestContest
  const latestContestDate = formatContestDate(latestContest?.startedAt)
  const hasLatestContest = typeof latestContest?.title === 'string' &&
    latestContest.title.trim() &&
    latestContestDate

  return (
    <section aria-labelledby="leetcode-contest-title" className="leetcode-panel leetcode-panel--contest">
      <h3 className="leetcode-panel__title" id="leetcode-contest-title">Contest</h3>
      <dl className="leetcode-metrics">
        <div className="leetcode-metrics__item">
          <dt>Contest Rating</dt>
          <dd>{displayRating(contest?.rating)}</dd>
        </div>
        <div className="leetcode-metrics__item">
          <dt>Attended</dt>
          <dd>{displayCount(contest?.attended)}</dd>
        </div>
        <div className="leetcode-metrics__item">
          <dt>Global Ranking</dt>
          <dd>—</dd>
        </div>
      </dl>
      {hasLatestContest && (
        <p className="leetcode-contest__latest">
          <span>{latestContest.title}</span>
          <time dateTime={latestContest.startedAt}>{latestContestDate}</time>
        </p>
      )}
    </section>
  )
}

function BadgesPanel({ badges }) {
  return (
    <section aria-labelledby="leetcode-badges-title" className="leetcode-panel">
      <h3 className="leetcode-panel__title" id="leetcode-badges-title">Badges</h3>
      <dl className="leetcode-badges">
        <div>
          <dt>Badge count</dt>
          <dd>{displayCount(badges?.count)}</dd>
        </div>
        <div>
          <dt>Most recent</dt>
          <dd>{badges?.mostRecentName || '—'}</dd>
        </div>
      </dl>
    </section>
  )
}

function SubmissionsPanel({ data }) {
  const total = data?.submissionsPastYear
  const totalLabel = isNonNegativeInteger(total)
    ? `${displayCount(total)} ${total === 1 ? 'submission' : 'submissions'} in the past year`
    : '— submissions in the past year'

  return (
    <section aria-labelledby="leetcode-submissions-title" className="leetcode-panel leetcode-panel--submissions">
      <div className="leetcode-submissions__header">
        <div>
          <h3 className="leetcode-panel__title" id="leetcode-submissions-title">Submissions</h3>
          <p className="leetcode-submissions__total">{totalLabel}</p>
        </div>
        <div className="leetcode-submissions__stats">
          <p>Total active days: <strong>{displayCount(data?.totalActiveDays)}</strong></p>
          {data?.streak !== undefined && (
            <p>Streak: <strong>{data.streak === null
              ? '—'
              : `${displayCount(data.streak)} ${data.streak === 1 ? 'day' : 'days'}`}</strong></p>
          )}
        </div>
      </div>
      <SubmissionCalendar data={data} />
    </section>
  )
}

function DashboardSkeleton() {
  return (
    <div aria-hidden="true" className="leetcode-dashboard-skeleton">
      {Array.from({ length: 4 }, (_, index) => (
        <div className={index === 3 ? 'leetcode-dashboard-skeleton__panel leetcode-dashboard-skeleton__panel--wide' : 'leetcode-dashboard-skeleton__panel'} key={index}>
          <span />
          <span />
          <span />
        </div>
      ))}
    </div>
  )
}

function LearningCard() {
  const [data, setData] = useState(readSavedProfile)
  const [isSavedData, setIsSavedData] = useState(() => Boolean(data))
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    async function loadProfile() {
      try {
        const response = await fetch('/api/leetcode-profile', {
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        })
        let payload
        try {
          payload = await response.json()
        } catch {
          throw new Error('LeetCode data is temporarily unavailable.')
        }

        if (!response.ok) {
          throw new Error(
            typeof payload.error === 'string'
              ? payload.error
              : 'LeetCode data is temporarily unavailable.',
          )
        }

        if (!isProfilePayload(payload)) {
          throw new Error('LeetCode returned data in an unexpected format.')
        }

        saveProfile(payload)
        setData(payload)
        setIsSavedData(false)
        setError('')
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : 'LeetCode data is temporarily unavailable.',
          )
        }
      } finally {
        if (!controller.signal.aborted) setIsLoading(false)
      }
    }

    loadProfile()
    return () => controller.abort()
  }, [retryCount])

  const retry = () => {
    setError('')
    setIsLoading(true)
    setRetryCount((count) => count + 1)
  }

  return (
    <section aria-labelledby="learning-card-title" className="overview-card leetcode-card">
      <header className="leetcode-card__header">
        <div className="leetcode-card__heading">
          <p className="leetcode-card__eyebrow">{LEARNING_DSA.eyebrow}</p>
          <h2 className="overview-card__title leetcode-card__title" id="learning-card-title">{LEARNING_DSA.title}</h2>
          <p className="leetcode-card__subtitle">{LEARNING_DSA.subtitle}</p>
        </div>
        <a
          aria-label="View LeetCode profile (opens in a new tab)"
          className="leetcode-card__profile-link"
          href={LEARNING_DSA.url}
          rel="noopener noreferrer"
          target="_blank"
        >
          <img alt="" aria-hidden="true" className="leetcode-card__icon" src="/assets/icons/code.png" />
          <span>View profile</span>
        </a>
      </header>

      {isSavedData && data && (
        <p className="leetcode-card__saved">Saved {formatSavedDate(data.fetchedAt)}</p>
      )}

      {error && (
        <div className="leetcode-card__error" role="alert">
          <p>{error}</p>
          <button className="leetcode-card__retry" onClick={retry} type="button">Retry</button>
        </div>
      )}

      {isLoading && !data && (
        <p className="leetcode-card__loading" role="status">Loading LeetCode profile…</p>
      )}
      {isLoading && data && !error && (
        <p className="leetcode-card__loading" role="status">Refreshing LeetCode profile…</p>
      )}
      {isLoading && !data && <DashboardSkeleton />}

      {data && (
        <div className="leetcode-dashboard">
          <ContestPanel contest={data.contest} />
          <SolvedPanel solved={data.solved} />
          <BadgesPanel badges={data.badges} />
          <SubmissionsPanel data={data} />
        </div>
      )}
    </section>
  )
}

export default LearningCard
