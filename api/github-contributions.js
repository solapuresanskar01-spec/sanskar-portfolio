const GITHUB_LOGIN = 'solapuresanskar01-spec'
const GITHUB_GRAPHQL_URL = 'https://api.github.com/graphql'
const CACHE_CONTROL = 'public, s-maxage=3600, stale-while-revalidate=86400'
const CONTRIBUTION_LEVELS = new Set([
  'NONE',
  'FIRST_QUARTILE',
  'SECOND_QUARTILE',
  'THIRD_QUARTILE',
  'FOURTH_QUARTILE',
])

const CONTRIBUTIONS_QUERY = `
  query ContributionCalendar($login: String!) {
    user(login: $login) {
      publicRepos: repositories(
        first: 1
        ownerAffiliations: OWNER
        privacy: PUBLIC
      ) {
        totalCount
      }
      followers(first: 1) {
        totalCount
      }
      contributionsCollection {
        totalCommitContributions
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              weekday
              contributionCount
              contributionLevel
            }
          }
        }
      }
    }
  }
`

function sendJson(response, statusCode, body, cacheControl = 'no-store') {
  response.setHeader('Content-Type', 'application/json; charset=utf-8')
  response.setHeader('Cache-Control', cacheControl)
  return response.status(statusCode).json(body)
}

function hasRateLimitError(errors = []) {
  return errors.some(({ message = '' }) => /rate limit|secondary rate/i.test(message))
}

function hasValidCalendar(calendar) {
  return (
    Number.isInteger(calendar?.totalContributions) &&
    calendar.totalContributions >= 0 &&
    Array.isArray(calendar.weeks) &&
    calendar.weeks.every((week) =>
      Array.isArray(week?.contributionDays) &&
      week.contributionDays.every((day) =>
        /^\d{4}-\d{2}-\d{2}$/.test(day.date) &&
        Number.isInteger(day.weekday) &&
        day.weekday >= 0 &&
        day.weekday <= 6 &&
        Number.isInteger(day.contributionCount) &&
        day.contributionCount >= 0 &&
        CONTRIBUTION_LEVELS.has(day.contributionLevel),
      ),
    )
  )
}

function hasValidMetrics(user) {
  const contributions = user?.contributionsCollection
  const calendar = contributions?.contributionCalendar

  return (
    Number.isInteger(user?.publicRepos?.totalCount) &&
    user.publicRepos.totalCount >= 0 &&
    Number.isInteger(user?.followers?.totalCount) &&
    user.followers.totalCount >= 0 &&
    Number.isInteger(contributions?.totalCommitContributions) &&
    contributions.totalCommitContributions >= 0 &&
    hasValidCalendar(calendar)
  )
}

export default async function handler(request, response) {
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET')
    return sendJson(response, 405, { code: 'method_not_allowed', error: 'Method not allowed.' })
  }

  const token = globalThis.process?.env?.GITHUB_TOKEN

  if (!token) {
    return sendJson(response, 503, {
      code: 'missing_token',
      error: 'GitHub contribution data is not configured on this server.',
    })
  }

  try {
    const githubResponse = await fetch(GITHUB_GRAPHQL_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'X-GitHub-Api-Version': '2022-11-28',
      },
      body: JSON.stringify({
        query: CONTRIBUTIONS_QUERY,
        variables: { login: GITHUB_LOGIN },
      }),
      signal: AbortSignal.timeout(10000),
    })

    if (!githubResponse.ok) {
      if (
        githubResponse.status === 429 ||
        (githubResponse.status === 403 && githubResponse.headers.get('x-ratelimit-remaining') === '0')
      ) {
        return sendJson(response, 503, {
          code: 'github_rate_limited',
          error: 'GitHub is temporarily rate-limiting contribution requests. Try again later.',
        })
      }

      return sendJson(response, 502, {
        code: 'github_unavailable',
        error: 'GitHub did not return contribution data. Check server configuration and try again later.',
      })
    }

    const result = await githubResponse.json()

    if (result.errors?.length) {
      if (hasRateLimitError(result.errors)) {
        return sendJson(response, 503, {
          code: 'github_rate_limited',
          error: 'GitHub is temporarily rate-limiting contribution requests. Try again later.',
        })
      }

      return sendJson(response, 502, {
        code: 'github_query_failed',
        error: 'GitHub could not provide contribution data. Check server configuration and try again later.',
      })
    }

    const user = result.data?.user
    if (!user) {
      return sendJson(response, 404, {
        code: 'profile_unavailable',
        error: 'GitHub did not return this public profile.',
      })
    }

    if (!hasValidMetrics(user)) {
      return sendJson(response, 502, {
        code: 'invalid_contribution_data',
        error: 'GitHub returned contribution data in an unexpected format.',
      })
    }

    const { contributionsCollection } = user
    const { contributionCalendar } = contributionsCollection
    const weeks = contributionCalendar.weeks.map(({ contributionDays }) => ({
      contributionDays: contributionDays.map(({ date, weekday, contributionCount, contributionLevel }) => ({
        date,
        weekday,
        contributionCount,
        contributionLevel,
      })),
    }))

    return sendJson(response, 200, {
      profile: {
        publicRepos: user.publicRepos.totalCount,
        followers: user.followers.totalCount,
      },
      commits: contributionsCollection.totalCommitContributions,
      totalContributions: contributionCalendar.totalContributions,
      weeks,
      fetchedAt: new Date().toISOString(),
    }, CACHE_CONTROL)
  } catch {
    return sendJson(response, 502, {
      code: 'github_request_failed',
      error: 'GitHub contribution history is temporarily unavailable.',
    })
  }
}
