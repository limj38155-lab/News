export function formatSignalDate(value: string) {
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Kuala_Lumpur',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(value))
}

export function todayStart() {
  const date = new Date()
  date.setHours(0, 0, 0, 0)
  return date
}

export function weekStart() {
  const date = todayStart()
  date.setDate(date.getDate() - 6)
  return date
}

export function isHttpUrl(value: string) {
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}
