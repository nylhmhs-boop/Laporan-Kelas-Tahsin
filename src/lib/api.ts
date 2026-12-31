// Session token kept strictly in JS memory (never localStorage/sessionStorage).
let memoryToken: string | null = null;

export function setSessionToken(token: string | null): void {
  memoryToken = token;
}

export function getSessionToken(): string | null {
  return memoryToken;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiRequest<T = any>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> | undefined),
  };
  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (memoryToken) {
    headers.Authorization = `Bearer ${memoryToken}`;
  }

  let res: Response;
  try {
    res = await fetch(url, {
      ...options,
      credentials: 'same-origin',
      headers,
    });
  } catch {
    throw new ApiError(
      'Tidak dapat terhubung ke server. Periksa koneksi internet lalu coba beberapa detik lagi.',
      0
    );
  }

  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  const isJson = contentType.includes('application/json');
  let data: any = null;
  if (isJson) {
    try {
      data = await res.json();
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    if (res.status === 502 || res.status === 503 || res.status === 504) {
      throw new ApiError(
        `Server sedang memuat ulang (${res.status}). Silakan coba masuk kembali dalam beberapa detik.`,
        res.status
      );
    }
    if (res.status >= 500) {
      throw new ApiError(
        data?.error ||
          `Terjadi gangguan pada server (${res.status}). Pastikan Environment Variables ADMIN_PASSCODE, USTADZAH_PASSCODE, dan MUDIR_PASSCODE sudah diatur di hosting lalu redeploy.`,
        res.status
      );
    }
    if (res.status === 404) {
      throw new ApiError(
        data?.error ||
          'Server API tidak ditemukan (404). Pastikan backend api/ dan vercel.json sudah ter-deploy di hosting.',
        res.status
      );
    }
    if (res.status === 401 || res.status === 403) {
      throw new ApiError(
        data?.error ||
          'Akses ditolak oleh server. Pastikan Anda membuka tautan aplikasi yang benar melalui browser Chrome atau Safari.',
        res.status
      );
    }
    throw new ApiError(
      data?.error || `Permintaan gagal (${res.status}).`,
      res.status
    );
  }

  if (!isJson || data === null) {
    if (res.redirected || res.url.includes('__cookie_check') || contentType.includes('text/html')) {
      throw new ApiError(
        'Halaman perlu verifikasi cookie browser terlebih dahulu. Muat ulang halaman atau buka tautan langsung di browser Chrome/Safari (bukan browser dalam WhatsApp).',
        401
      );
    }
    throw new ApiError('Respons server tidak valid. Silakan muat ulang halaman.', 500);
  }
  return data as T;
}
