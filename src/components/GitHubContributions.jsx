import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import '../styles/github.css'

const STORAGE_KEY = 'github-contributions'
const GITHUB_LOGIN = 'solapuresanskar01-spec'

const LEVEL_CLASS = {
  NONE: 'none',
  FIRST_QUARTILE: 'low',
  SECOND_QUARTILE: 'medium',
  THIRD_QUARTILE: 'high',
  FOURTH_QUARTILE: 'highest',
}
const CONTRIBUTION_LEVELS = new Set(Object.keys(LEVEL_CLASS))

function isContributionsPayload(value) {
  const isNonNegativeInteger = (number) => Number.isInteger(number) && number >= 0
  const profileIsValid = value?.profile === undefined || (
    value.profile &&
    typeof value.profile === 'object' &&
    (value.profile.publicRepos === undefined || isNonNegativeInteger(value.profile.publicRepos)) &&
    (value.profile.followers === undefined || isNonNegativeInteger(value.profile.followers))
  )

  return (
    isNonNegativeInteger(value?.totalContributions) &&
    typeof value.fetchedAt === 'string' &&
    profileIsValid &&
    (value.commits === undefined || isNonNegativeInteger(value.commits)) &&
    Array.isArray(value.weeks) &&
    value.weeks.every((week) =>
      Array.isArray(week?.contributionDays) &&
      week.contributionDays.every((day) =>
        /^\d{4}-\d{2}-\d{2}$/.test(day.date) &&
        isNonNegativeInteger(day.contributionCount) &&
        (day.weekday === undefined || (Number.isInteger(day.weekday) && day.weekday >= 0 && day.weekday <= 6)) &&
        CONTRIBUTION_LEVELS.has(day.contributionLevel),
      ),
    )
  )
}

function readSavedContributions() {
  if (typeof window === 'undefined') return null

  try {
    const savedValue = window.localStorage.getItem(STORAGE_KEY)
    if (!savedValue) return null

    const parsedValue = JSON.parse(savedValue)
    return isContributionsPayload(parsedValue) ? parsedValue : null
  } catch {
    return null
  }
}

function saveContributions(data) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch {
    // The live response remains usable when browser storage is unavailable.
  }
}

function getDayOfWeek(date) {
  const parsedDate = new Date(`${date}T00:00:00Z`)
  return Number.isNaN(parsedDate.getTime()) ? null : parsedDate.getUTCDay()
}

function getWeekday(day) {
  return Number.isInteger(day.weekday) ? day.weekday : getDayOfWeek(day.date)
}

function getMonthLabels(weeks) {
  let previousMonth = -1

  return weeks.map((week, index) => {
    const days = week.contributionDays
    const referenceDay = days[Math.floor(days.length / 2)]
    if (!referenceDay) return null

    const date = new Date(`${referenceDay.date}T00:00:00Z`)
    const month = date.getUTCMonth()
    if (Number.isNaN(date.getTime()) || month === previousMonth) return null

    previousMonth = month
    return {
      label: date.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' }),
      week: index + 1,
    }
  })
}

function formatSavedDate(fetchedAt) {
  const date = new Date(fetchedAt)
  return Number.isNaN(date.getTime())
    ? 'an earlier date'
    : date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

function ContributionLegend() {
  return (
    <div aria-label="Contribution level legend" className="github-card__legend">
      <span>Less</span>
      {['none', 'low', 'medium', 'high', 'highest'].map((level) => (
        <span
          aria-hidden="true"
          className={`github-card__cell github-card__cell--${level}`}
          key={level}
        />
      ))}
      <span>More</span>
    </div>
  )
}

function GitHubContributions() {
  const [data, setData] = useState(readSavedContributions)
  const [isSavedData, setIsSavedData] = useState(() => Boolean(data))
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [retryCount, setRetryCount] = useState(0)
  const graphScrollRef = useRef(null)
  const cellRefs = useRef(new Map())
  const [rovingDate, setRovingDate] = useState(null)
  const [focusedDay, setFocusedDay] = useState(null)
  const [hoveredDay, setHoveredDay] = useState(null)

  useEffect(() => {
    const controller = new AbortController()

    async function loadContributions() {
      try {
        const response = await fetch('/api/github-contributions', {
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        })
        let payload
        try {
          payload = await response.json()
        } catch {
          throw new Error('GitHub contribution history is temporarily unavailable.')
        }

        if (!response.ok) {
          throw new Error(
            typeof payload.error === 'string'
              ? payload.error
              : 'GitHub contribution history is temporarily unavailable.',
          )
        }

        if (!isContributionsPayload(payload)) {
          throw new Error('GitHub returned contribution data in an unexpected format.')
        }

        saveContributions(payload)
        setData(payload)
        setIsSavedData(false)
        setError('')
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : 'GitHub contribution history is temporarily unavailable.',
          )
        }
      } finally {
        if (!controller.signal.aborted) setIsLoading(false)
      }
    }

    loadContributions()
    return () => controller.abort()
  }, [retryCount])

  useLayoutEffect(() => {
    if (data && graphScrollRef.current) {
      graphScrollRef.current.scrollLeft = graphScrollRef.current.scrollWidth
    }
  }, [data])

  const weeks = data?.weeks ?? []
  const dayCount = weeks.reduce((count, week) => count + week.contributionDays.length, 0)
  const calendarDays = weeks.flatMap((week, weekIndex) =>
    week.contributionDays.map((day) => ({
      day,
      weekIndex,
      weekday: getWeekday(day),
    })),
  ).filter(({ weekday }) => weekday !== null)
  const daysByPosition = new Map(
    calendarDays.map((entry) => [`${entry.weekIndex}:${entry.weekday}`, entry]),
  )
  const lastCalendarDate = calendarDays[calendarDays.length - 1]?.day.date
  const activeTabDate = calendarDays.some(({ day }) => day.date === rovingDate)
    ? rovingDate
    : lastCalendarDate
  const monthLabels = getMonthLabels(weeks)
  const retry = () => {
    setError('')
    setIsLoading(true)
    setRetryCount((count) => count + 1)
  }
  const moveCalendarFocus = (event, currentEntry) => {
    const directions = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    }
    const direction = directions[event.key]
    if (!direction) return

    event.preventDefault()
    let weekIndex = currentEntry.weekIndex + direction[0]
    let weekday = currentEntry.weekday + direction[1]
    let targetEntry = null

    while (
      weekIndex >= 0 &&
      weekIndex < weeks.length &&
      weekday >= 0 &&
      weekday <= 6
    ) {
      targetEntry = daysByPosition.get(`${weekIndex}:${weekday}`)
      if (targetEntry) break
      weekIndex += direction[0]
      weekday += direction[1]
    }

    if (!targetEntry) return

    setRovingDate(targetEntry.day.date)
    setFocusedDay(targetEntry.day)
    const targetCell = cellRefs.current.get(targetEntry.day.date)
    targetCell?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    targetCell?.focus()
  }
  const visibleDay = hoveredDay ?? focusedDay

  return (
    <section aria-labelledby="github-card-title" className="github-card">
      <header className="github-card__header">
        <div className="github-card__heading">
          <p className="github-card__eyebrow">OPEN SOURCE ACTIVITY</p>
          <h2 className="github-card__title" id="github-card-title">GitHub Contributions</h2>
        </div>
        <p className="github-card__total">
          <strong aria-label={!data && isLoading ? 'Contributions loading' : undefined}>
            {!data && isLoading
              ? <span aria-hidden="true" className="github-card__total-skeleton" />
              : data
                ? data.totalContributions.toLocaleString()
                : '—'}
          </strong>{' '}
          contributions in the last year
        </p>
      </header>

      {isSavedData && data && (
        <p className="github-card__saved">Saved {formatSavedDate(data.fetchedAt)}</p>
      )}

      {error && (
        <div className="github-card__error" role="alert">
          <p>{error}</p>
          <button className="github-card__retry" onClick={retry} type="button">
            Retry
          </button>
        </div>
      )}

      {isLoading && !data && (
        <p className="github-card__loading" role="status">Loading GitHub activity…</p>
      )}

      {data && isLoading && !error && (
        <p className="github-card__loading" role="status">Refreshing GitHub activity…</p>
      )}

      {data && dayCount === 0 && !isLoading && (
        <p className="github-card__empty" role="status">No contribution days were returned.</p>
      )}

      {isLoading && !data && (
        <div aria-hidden="true" className="github-card__calendar-skeleton">
          {Array.from({ length: 84 }, (_, index) => (
            <span key={index} />
          ))}
        </div>
      )}

      {data && dayCount > 0 && (
        <figure className="github-card__figure">
          <div
            className="github-card__scroll"
            ref={graphScrollRef}
          >
            <div className="github-card__calendar-content">
              <div
                aria-hidden="true"
                className="github-card__months"
                style={{ '--week-count': weeks.length }}
              >
                {monthLabels.map((month, index) => month && (
                  <span key={`${month.week}-${index}`} style={{ gridColumn: month.week }}>
                    {month.label}
                  </span>
                ))}
              </div>
              <div className="github-card__calendar-layout">
                <div
                  aria-label={`Contribution calendar for @${GITHUB_LOGIN}, ${data.totalContributions.toLocaleString()} contributions in the past year.`}
                  className="github-card__grid"
                  role="grid"
                  style={{ '--week-count': weeks.length }}
                >
                  <div className="github-card__rows" role="rowgroup">
                    {Array.from({ length: 7 }, (_, weekday) => (
                      <div
                        aria-label={['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][weekday]}
                        className="github-card__row"
                        key={weekday}
                        role="row"
                      >
                        {calendarDays
                          .filter((entry) => entry.weekday === weekday)
                          .map((entry) => {
                            const { day, weekIndex } = entry
                            const level = LEVEL_CLASS[day.contributionLevel] ?? 'none'
                            const countLabel = `${day.contributionCount} ${day.contributionCount === 1 ? 'contribution' : 'contributions'}`

                            return (
                              <span
                                aria-label={`${day.date}: ${countLabel}`}
                                className={`github-card__cell github-card__cell--${level}`}
                                key={day.date}
                                onBlur={() => {
                                  setFocusedDay((currentDay) =>
                                    currentDay?.date === day.date ? null : currentDay,
                                  )
                                }}
                                onFocus={() => {
                                  setRovingDate(day.date)
                                  setFocusedDay(day)
                                }}
                                onKeyDown={(event) => moveCalendarFocus(event, entry)}
                                onMouseEnter={() => setHoveredDay(day)}
                                onMouseLeave={() => setHoveredDay(null)}
                                ref={(element) => {
                                  if (element) {
                                    cellRefs.current.set(day.date, element)
                                  } else {
                                    cellRefs.current.delete(day.date)
                                  }
                                }}
                                role="gridcell"
                                style={{ gridColumn: weekIndex + 1 }}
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
            </div>
          </div>
          <p aria-live="polite" className="github-card__day-status">
            {visibleDay
              ? `${visibleDay.date}: ${visibleDay.contributionCount} ${visibleDay.contributionCount === 1 ? 'contribution' : 'contributions'}`
              : 'Focus or hover over a day to see its count.'}
          </p>
          <figcaption className="github-card__caption">
            <p className="github-card__activity-caption">
              Daily activity from GitHub for @{GITHUB_LOGIN}
            </p>
            <ContributionLegend />
          </figcaption>
        </figure>
      )}

      <a
        aria-label="View GitHub profile (opens in a new tab)"
        className="github-card__action"
        data-cursor-light="green"
        href={`https://github.com/${GITHUB_LOGIN}`}
        rel="noopener noreferrer"
        target="_blank"
      >
        <img alt="" className="black-card__icon" src="/assets/icons/github.png" />
        <span>View GitHub</span>
      </a>
    </section>
  )
}

export default GitHubContributions
