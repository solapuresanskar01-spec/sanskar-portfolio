const LEETCODE_USERNAME = 'sanskarsolapure'
const LEETCODE_GRAPHQL_URL = 'https://leetcode.com/graphql'
const CACHE_CONTROL = 'public, s-maxage=3600, stale-while-revalidate=86400'
const DIFFICULTIES = ['Easy', 'Medium', 'Hard']

const PROFILE_QUERY = `
  query LeetCodeProfile($username: String!) {
    matchedUser(username: $username) {
      submitStatsGlobal {
        acSubmissionNum {
          difficulty
          count
        }
      }
      userCalendar {
        streak
        totalActiveDays
        submissionCalendar
      }
      badges {
        id
        displayName
      }
    }
    allQuestionsCount {
      difficulty
      count
    }
  }
`

const CONTEST_HISTORY_QUERY = `
  query {
    userContestRankingHistory(username: "${LEETCODE_USERNAME}") {
      attended
      rating
      ranking
      contest {
        title
        startTime
      }
    }
  }
`

function sendJson(response, statusCode, body, cacheControl = 'no-store') {
  response.setHeader('Content-Type', 'application/json; charset=utf-8')
  response.setHeader('Cache-Control', cacheControl)
  return response.status(statusCode).json(body)
}

function isNonNegativeInteger(value) {
  return Number.isSafeInteger(value) && value >= 0
}

function optionalInteger(value) {
  if (value === null || value === undefined) return null
  if (!isNonNegativeInteger(value)) throw new Error('Invalid numeric data')
  return value
}

function optionalNumber(value) {
  if (value === null || value === undefined) return null
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new Error('Invalid numeric data')
  }
  return value
}

function isChallenge(response, text) {
  const contentType = response.headers?.get?.('content-type') ?? ''
  const challengeHeader = response.headers?.get?.('cf-mitigated') === 'challenge'
  const challengeBody = hasChallengeMarker(text)
  const htmlBody = !/json/i.test(contentType) && /<!doctype|<html/i.test(text)
  return challengeHeader || challengeBody || htmlBody
}

function hasChallengeMarker(text) {
  return /cloudflare|cf-chl|challenge-platform|just a moment|attention required/i.test(text)
}

function parseCalendar(submissionCalendar) {
  if (typeof submissionCalendar !== 'string') return null

  let calendar
  try {
    calendar = JSON.parse(submissionCalendar)
  } catch {
    throw new Error('Invalid calendar data')
  }

  if (!calendar || typeof calendar !== 'object' || Array.isArray(calendar)) {
    throw new Error('Invalid calendar data')
  }

  const countsByDate = new Map()
  for (const [epochText, count] of Object.entries(calendar)) {
    const epochSeconds = Number(epochText)
    if (!/^\d+$/.test(epochText) || !isNonNegativeInteger(epochSeconds) || !isNonNegativeInteger(count)) {
      throw new Error('Invalid calendar data')
    }

    const date = new Date(epochSeconds * 1000)
    if (Number.isNaN(date.getTime())) throw new Error('Invalid calendar date')
    const utcDate = date.toISOString().slice(0, 10)
    const dailyCount = (countsByDate.get(utcDate) ?? 0) + count
    if (!isNonNegativeInteger(dailyCount)) throw new Error('Invalid calendar count')
    countsByDate.set(utcDate, dailyCount)
  }

  return [...countsByDate.entries()]
    .sort(([firstDate], [secondDate]) => firstDate.localeCompare(secondDate))
    .map(([date, count]) => ({ date, count }))
}

function normalizeSolved(user, allQuestionsCount) {
  const acceptedCounts = user?.submitStatsGlobal?.acSubmissionNum
  if (!Array.isArray(acceptedCounts) || !Array.isArray(allQuestionsCount)) return undefined

  const solvedByDifficulty = new Map()
  for (const item of acceptedCounts) {
    if (typeof item?.difficulty !== 'string') throw new Error('Invalid solved data')
    if (!isNonNegativeInteger(item.count)) throw new Error('Invalid solved data')
    solvedByDifficulty.set(item.difficulty.toLowerCase(), item.count)
  }

  const totalByDifficulty = new Map()
  for (const item of allQuestionsCount) {
    if (typeof item?.difficulty !== 'string') throw new Error('Invalid total data')
    if (!isNonNegativeInteger(item.count)) throw new Error('Invalid total data')
    totalByDifficulty.set(item.difficulty.toLowerCase(), item.count)
  }

  const solved = {}
  for (const difficulty of DIFFICULTIES) {
    const key = difficulty.toLowerCase()
    if (solvedByDifficulty.has(key) && totalByDifficulty.has(key)) {
      solved[key] = {
        solved: solvedByDifficulty.get(key),
        total: totalByDifficulty.get(key),
      }
    }
  }

  return solved
}

function normalizeContestHistory(history) {
  if (!Array.isArray(history)) throw new Error('Invalid contest history')

  const attendedContests = []
  for (const entry of history) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry) ||
      typeof entry.attended !== 'boolean') {
      throw new Error('Invalid contest history')
    }
    if (!entry.attended) continue

    const contest = entry.contest
    if (!contest || typeof contest !== 'object' || Array.isArray(contest) ||
      typeof contest.title !== 'string' ||
      typeof contest.startTime !== 'number' ||
      !Number.isFinite(contest.startTime) ||
      contest.startTime < 0) {
      throw new Error('Invalid contest history')
    }

    const startedAt = new Date(contest.startTime * 1000)
    if (Number.isNaN(startedAt.getTime())) throw new Error('Invalid contest date')

    attendedContests.push({
      rating: optionalNumber(entry.rating),
      ranking: optionalInteger(entry.ranking),
      title: contest.title,
      startTime: contest.startTime,
      startedAt: startedAt.toISOString(),
    })
  }

  const latestContest = attendedContests.reduce((latest, contest) =>
    !latest || contest.startTime > latest.startTime ? contest : latest
  , null)

  return {
    rating: latestContest?.rating === null || latestContest === null
      ? null
      : Math.round(latestContest.rating),
    attended: attendedContests.length,
    globalRanking: null,
    topPercentage: null,
    ...(latestContest && latestContest.title.trim()
      ? {
          latestContest: {
            title: latestContest.title,
            startedAt: latestContest.startedAt,
          },
        }
      : {}),
  }
}

function normalizeBadges(badges) {
  if (!Array.isArray(badges)) return undefined
  if (badges.some((badge) =>
    typeof badge?.id !== 'string' || typeof badge?.displayName !== 'string'
  )) {
    throw new Error('Invalid badge data')
  }

  return {
    count: badges.length,
    mostRecentName: badges[0]?.displayName ?? null,
  }
}

function normalizeProfile(result, contest) {
  const user = result?.data?.matchedUser
  if (!user) return null

  const output = {}
  const solved = normalizeSolved(user, result.data.allQuestionsCount)
  if (solved !== undefined) output.solved = solved

  const calendar = user.userCalendar
  if (calendar && typeof calendar === 'object') {
    const submissionCalendar = parseCalendar(calendar.submissionCalendar)
    if (submissionCalendar) {
      output.submissionCalendar = submissionCalendar
      output.submissionsPastYear = submissionCalendar.reduce((sum, day) => {
        const total = sum + day.count
        if (!isNonNegativeInteger(total)) throw new Error('Invalid calendar total')
        return total
      }, 0)
    }
    if (calendar.totalActiveDays !== undefined) {
      output.totalActiveDays = optionalInteger(calendar.totalActiveDays)
    }
    if (calendar.streak !== undefined) output.streak = optionalInteger(calendar.streak)
  }

  output.contest = contest

  const badges = normalizeBadges(user.badges)
  if (badges) output.badges = badges

  output.fetchedAt = new Date().toISOString()
  return output
}

function upstreamError(code) {
  const error = new Error(code)
  error.code = code
  return error
}

async function fetchGraphql(query) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 8000)
  let upstreamResponse
  let responseText

  try {
    upstreamResponse = await fetch(LEETCODE_GRAPHQL_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Referer: 'https://leetcode.com',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      },
      body: JSON.stringify({ query, variables: { username: LEETCODE_USERNAME } }),
      signal: controller.signal,
    })
    responseText = await upstreamResponse.text()
  } catch {
    throw upstreamError(controller.signal.aborted ? 'timeout' : 'unavailable')
  } finally {
    clearTimeout(timeout)
  }

  if (isChallenge(upstreamResponse, responseText)) throw upstreamError('blocked')
  if (!upstreamResponse.ok) throw upstreamError('unavailable')

  let result
  try {
    result = JSON.parse(responseText)
  } catch {
    throw upstreamError('unavailable')
  }

  if (!result || typeof result !== 'object' || Array.isArray(result)) {
    throw upstreamError('unavailable')
  }
  if (Array.isArray(result.errors) && result.errors.length > 0) {
    throw upstreamError('query_failed')
  }

  return result
}

export default async function handler(request, response) {
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET')
    return sendJson(response, 405, { code: 'method_not_allowed', error: 'Method not allowed.' })
  }

  const contestPromise = fetchGraphql(CONTEST_HISTORY_QUERY)
    .then((result) => normalizeContestHistory(result?.data?.userContestRankingHistory))
    .catch(() => null)

  try {
    const [result, contest] = await Promise.all([
      fetchGraphql(PROFILE_QUERY),
      contestPromise,
    ])
    const profile = normalizeProfile(result, contest)
    if (!profile) {
      return sendJson(response, 404, {
        code: 'profile_unavailable',
        error: 'Public LeetCode profile data is unavailable.',
      })
    }

    return sendJson(response, 200, profile, CACHE_CONTROL)
  } catch (error) {
    if (error?.code === 'blocked') {
      return sendJson(response, 502, {
        code: 'upstream_blocked',
        error: 'LeetCode data is temporarily unavailable.',
      })
    }

    if (error?.code === 'timeout') {
      return sendJson(response, 504, {
        code: 'upstream_timeout',
        error: 'LeetCode data is taking too long to respond.',
      })
    }

    return sendJson(response, 502, {
      code: error?.code === 'query_failed' ? 'upstream_query_failed' : 'upstream_unavailable',
      error: 'LeetCode data is temporarily unavailable.',
    })
  }
}
