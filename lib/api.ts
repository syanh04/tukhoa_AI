export type ApiResult<T> =
  | { ok: true; status: number; data: T }
  | { ok: false; status: number; error: string; fieldErrors?: Record<string, string>; data?: Partial<T> }

export async function apiRequest<T>(
  url: string,
  options?: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
    body?: unknown
  }
): Promise<ApiResult<T>> {
  try {
    const response = await fetch(url, {
      method: options?.method ?? 'GET',
      headers: options?.body !== undefined ? { 'content-type': 'application/json' } : undefined,
      body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
    })

    const json = (await response.json().catch(() => ({}))) as T & {
      error?: string
      fieldErrors?: Record<string, string>
    }

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        error: json.error || 'Không thể xử lý yêu cầu lúc này. Vui lòng thử lại.',
        fieldErrors: json.fieldErrors,
        data: json,
      }
    }

    return { ok: true, status: response.status, data: json }
  } catch {
    return {
      ok: false,
      status: 0,
      error: 'Mất kết nối tới máy chủ. Vui lòng kiểm tra mạng và thử lại.',
    }
  }
}

export async function swrJsonFetcher<T>(url: string): Promise<T> {
  const response = await fetch(url)
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: string } | null
    throw new Error(body?.error || 'Không thể tải dữ liệu từ máy chủ.')
  }
  return response.json() as Promise<T>
}
