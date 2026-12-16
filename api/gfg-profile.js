const HANDLE = 'solapuresanskar'
const ENDPOINT = 'https://practiceapi.geeksforgeeks.org/api/v1/user/problems/submissions/'
const CACHE_CONTROL = 'public, s-maxage=3600, stale-while-revalidate=86400'
const DIFFICULTIES = ['School', 'Basic', 'Easy', 'Medium', 'Hard']
const DAY_MS = 86_400_000
const ERROR_CODES = new Set([
  'upstream_blocked',
  'upstream_timeout',
  'upstream_unavailable',
  'upstream_invalid_response',
])

function sendJson(response, statusCode, body, cacheControl = 'no-store') {
  response.setHeader('Content-Type', 'application/json; charset=utf-8')
  response.setHeader('Cache-Control', cacheControl)
  return response.status(statusCode).json(body)
}

function isNonNegativeInteger(value) {
  return Number.isSafeInteger(value) && value >= 0
}

function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

function createUpstreamError(code) {
  const error = new Error(code)
  error.code = code
  return error
}

function isChallenge(response, text) {
  const contentType = response.headers?.get?.('content-type') ?? ''
  return (
    response.headers?.get?.('cf-mitigated') === 'challenge' ||
    response.status === 403 ||
    response.status === 429 ||
    /captcha|challenge-platform|cloudflare|verify you are human|access denied/i.test(text) ||
    (!/json/i.test(contentType) && /<!doctype|<html/i.test(text))
  )
}

function hasUpstreamErrors(errors) {
  if (errors === undefined || errors === null || errors === false || errors === '') return false
  if (Array.isArray(errors)) return errors.length > 0
  if (typeof errors === 'object') return Object.keys(errors).length > 0
  return true
}

function getErrorCode(error) {
  if (ERROR_CODES.has(error?.code)) return error.code
  return 'upstream_unavailable'
}

async function fetchUpstream(body) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 8000)
  let upstreamResponse
  let responseText

  try {
    upstreamResponse = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Origin: 'https://www.geeksforgeeks.org',
        Referer: 'https://www.geeksforgeeks.org/',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    })
    responseText = await upstreamResponse.text()
  } catch {
    throw createUpstreamError(controller.signal.aborted ? 'upstream_timeout' : 'upstream_unavailable')
  } finally {
    clearTimeout(timeout)
  }

  if (isChallenge(upstreamResponse, responseText)) {
    throw createUpstreamError('upstream_blocked')
  }
  if (!upstreamResponse.ok) throw createUpstreamError('upstream_unavailable')

  let result
  try {
    result = JSON.parse(responseText)
  } catch {
    throw createUpstreamError('upstream_invalid_response')
  }

  if (!result || typeof result !== 'object' || Array.isArray(result)) {
    throw createUpstreamError('upstream_invalid_response')
  }
  if (
    hasUpstreamErrors(result.errors) ||
    (result.error !== undefined && result.error !== null && result.error !== '')
  ) {
    throw createUpstreamError('upstream_unavailable')
  }
  if (result.status !== 'success' || !isNonNegativeInteger(result.count)) {
    throw createUpstreamError('upstream_invalid_response')
  }

  return result
}

function normalizeSolved(result) {
  const groups = result.result
  if (!groups || typeof groups !== 'object' || Array.isArray(groups)) {
    throw createUpstreamError('upstream_invalid_response')
  }

  const counts = {}
  for (const difficulty of DIFFICULTIES) {
    const entries = groups[difficulty]
    if (entries === undefined) {
      counts[difficulty.toLowerCase()] = 0
      continue
    }
    if (!entries || typeof entries !== 'object' || Array.isArray(entries)) {
      throw createUpstreamError('upstream_invalid_response')
    }
    counts[difficulty.toLowerCase()] = Object.keys(entries).length
  }

  const total = DIFFICULTIES.reduce((sum, difficulty) => (
    sum + counts[difficulty.toLowerCase()]
  ), 0)
  if (!isNonNegativeInteger(total) || total !== result.count) {
    throw createUpstreamError('upstream_invalid_response')
  }

  return { total, ...counts }
}

function normalizeYearCalendar(result) {
  const calendar = result.result
  if (!calendar || typeof calendar !== 'object' || Array.isArray(calendar)) {
    throw createUpstreamError('upstream_invalid_response')
  }

  const dates = new Map()
  for (const [date, count] of Object.entries(calendar)) {
    if (!isValidDate(date) || !isNonNegativeInteger(count)) {
      throw createUpstreamError('upstream_invalid_response')
    }
    dates.set(date, count)
  }

  const sum = [...dates.values()].reduce((total, count) => total + count, 0)
  if (!isNonNegativeInteger(sum) || sum !== result.count) {
    throw createUpstreamError('upstream_invalid_response')
  }
  return dates
}

function normalizeCalendar(yearResults, currentDate) {
  const countsByDate = new Map()
  for (const result of yearResults) {
    for (const [date, count] of result) countsByDate.set(date, count)
  }

  const endTime = Date.UTC(
    currentDate.getUTCFullYear(),
    currentDate.getUTCMonth(),
    currentDate.getUTCDate(),
  )
  const startTime = endTime - 364 * DAY_MS
  const submissions = [...countsByDate.entries()]
    .filter(([date]) => {
      const timestamp = Date.parse(`${date}T00:00:00.000Z`)
      return timestamp >= startTime && timestamp <= endTime
    })
    .sort(([firstDate], [secondDate]) => firstDate.localeCompare(secondDate))
    .map(([date, count]) => ({ date, count }))

  const submissionsPastYear = submissions.reduce((sum, day) => sum + day.count, 0)
  if (!isNonNegativeInteger(submissionsPastYear)) {
    throw createUpstreamError('upstream_invalid_response')
  }

  return {
    submissions,
    submissionsPastYear,
    totalActiveDays: submissions.filter((day) => day.count > 0).length,
  }
}

function yearwiseBody(year) {
  return {
    handle: HANDLE,
    requestType: 'getYearwiseUserSubmissions',
    year,
    month: '',
  }
}

async function settle(promise, normalize) {
  try {
    return { data: normalize(await promise), error: null }
  } catch (error) {
    return { data: null, error: getErrorCode(error) }
  }
}

export default async function handler(request, response) {
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET')
    return sendJson(response, 405, { code: 'method_not_allowed', error: 'Method not allowed.' })
  }

  const now = new Date()
  const currentYear = String(now.getUTCFullYear())
  const previousYear = String(now.getUTCFullYear() - 1)

  const solvedPromise = settle(
    fetchUpstream({ handle: HANDLE, requestType: '', year: '', month: '' }),
    normalizeSolved,
  )
  const currentCalendarPromise = settle(
    fetchUpstream(yearwiseBody(currentYear)),
    normalizeYearCalendar,
  )
  const previousCalendarPromise = settle(
    fetchUpstream(yearwiseBody(previousYear)),
    normalizeYearCalendar,
  )

  const [solvedResult, currentCalendar, previousCalendar] = await Promise.all([
    solvedPromise,
    currentCalendarPromise,
    previousCalendarPromise,
  ])
  const calendarError = currentCalendar.error ?? previousCalendar.error
  let calendar = null
  let normalizedCalendarError = calendarError
  if (!calendarError) {
    try {
      calendar = normalizeCalendar([currentCalendar.data, previousCalendar.data], now)
    } catch (error) {
      normalizedCalendarError = getErrorCode(error)
    }
  }

  return sendJson(response, 200, {
    solved: solvedResult.data,
    submissions: calendar?.submissions ?? null,
    submissionsPastYear: calendar?.submissionsPastYear ?? null,
    totalActiveDays: calendar?.totalActiveDays ?? null,
    fetchedAt: new Date().toISOString(),
    errors: {
      solved: solvedResult.error,
      calendar: normalizedCalendarError,
    },
  }, CACHE_CONTROL)
}
