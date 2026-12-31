import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import express, { NextFunction, Request, Response } from 'express';

const CLASS_ID = 'tahsin-utama';
const SESSION_COOKIE_NAME = 'tahsin_sid';
const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

// Confined server storage directory (uses /tmp on read-only serverless hosts like Vercel)
function resolveDataDir(): string {
  const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
  if (!isServerless) {
    const localDir = path.resolve(process.cwd(), 'data');
    try {
      if (!fs.existsSync(localDir)) fs.mkdirSync(localDir, { recursive: true });
      fs.accessSync(localDir, fs.constants.W_OK);
      return localDir;
    } catch {
      // fall through to tmpdir
    }
  }
  const tmpDir = path.resolve(os.tmpdir(), 'tahsin-data');
  try {
    if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });
  } catch {
    // keep in memory if filesystem is completely unavailable
  }
  return tmpDir;
}

const DATA_DIR = resolveDataDir();
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const STORE_PATH = path.resolve(DATA_DIR, 'tahsin-store.json');
const SECRET_PATH = path.resolve(DATA_DIR, '.session-secret');

try {
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
} catch {
  // ignore if read-only
}

const IS_SERVERLESS = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const KV_STORE_KEY = 'tahsin:store:v1';

function stripEnvValue(raw: string): string {
  let v = raw.replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
  if (
    v.length >= 2 &&
    ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'")))
  ) {
    v = v.slice(1, -1).trim();
  }
  return v;
}

function getEnvAdminName(): string {
  return stripEnvValue(process.env.ADMIN_NAME || '');
}

function getEnvPortalPasscode(role: 'admin' | 'ustadzah' | 'mudir'): string {
  if (role === 'admin') return stripEnvValue(process.env.ADMIN_PASSCODE || '');
  if (role === 'ustadzah') return stripEnvValue(process.env.USTADZAH_PASSCODE || '');
  return stripEnvValue(process.env.MUDIR_PASSCODE || '');
}

function getEnvAdminPasscode(): string {
  return getEnvPortalPasscode('admin');
}

function getKvConfig(): { url: string; token: string } | null {
  const url = stripEnvValue(
    process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || ''
  ).replace(/\/+$/, '');
  const token = stripEnvValue(
    process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || ''
  );
  if (!url || !token || !/^https:\/\//i.test(url)) return null;
  return { url, token };
}

function getStorageMode(): 'kv' | 'file' | 'ephemeral' {
  if (getKvConfig()) return 'kv';
  if (IS_SERVERLESS) return 'ephemeral';
  return 'file';
}

let cachedSessionSecret: string | null = null;
let cachedSessionSecretInput = '';
function getSessionSecret(): string {
  const explicit = stripEnvValue(process.env.SESSION_SECRET || '');
  if (explicit.length >= 16) {
    return explicit;
  }

  // Deterministic secret derived from server env credentials so Vercel serverless
  // containers always verify each other's tokens and cookies without random 401 logouts.
  const envName = getEnvAdminName();
  const envAdminPass = getEnvPortalPasscode('admin');
  const envUstadzahPass = getEnvPortalPasscode('ustadzah');
  const envMudirPass = getEnvPortalPasscode('mudir');
  if (envAdminPass.length >= 4 || envUstadzahPass.length >= 4 || envMudirPass.length >= 4) {
    const input = `${envName}\n${envAdminPass}\n${envUstadzahPass}\n${envMudirPass}`;
    if (cachedSessionSecret && cachedSessionSecretInput === input) {
      return cachedSessionSecret;
    }
    const derived = crypto
      .createHmac('sha256', 'tahsin-para-sahabat-session-v1')
      .update(input)
      .digest('hex');
    cachedSessionSecret = derived;
    cachedSessionSecretInput = input;
    return derived;
  }

  // When passcodes are managed strictly inside the app (no env passcodes),
  // derive deterministically from the shared KV token so all Vercel serverless
  // containers verify each other's sessions consistently without extra env vars.
  const kv = getKvConfig();
  if (kv) {
    const input = `kv:${kv.url}\n${kv.token}`;
    if (cachedSessionSecret && cachedSessionSecretInput === input) {
      return cachedSessionSecret;
    }
    const derived = crypto
      .createHmac('sha256', 'tahsin-para-sahabat-kv-session-v1')
      .update(input)
      .digest('hex');
    cachedSessionSecret = derived;
    cachedSessionSecretInput = input;
    return derived;
  }

  if (cachedSessionSecret) return cachedSessionSecret;
  try {
    if (fs.existsSync(SECRET_PATH)) {
      const existing = fs.readFileSync(SECRET_PATH, 'utf8').trim();
      if (existing.length >= 32) {
        cachedSessionSecret = existing;
        return existing;
      }
    }
  } catch {
    // regenerate below
  }
  const generated = crypto.randomBytes(32).toString('hex');
  try {
    fs.writeFileSync(SECRET_PATH, generated, { encoding: 'utf8', mode: 0o600 });
  } catch {
    // keep in memory if filesystem is read-only
  }
  cachedSessionSecret = generated;
  return generated;
}

const LIMITS = {
  displayName: 100,
  studentName: 120,
  photoUrl: 600,
  studentNotes: 500,
  attendanceNote: 300,
  activityNote: 500,
  quranReading: 500,
  weeklyField: 300,
  weeklyLong: 500,
  specialNote: 1000,
  summary: 1500,
  pondokName: 140,
  programName: 140,
  address: 300,
  personName: 120,
  academicYear: 30,
};

const VALID_ATTENDANCE_STATUS = new Set(['TEPAT_WAKTU', 'TERLAMBAT', 'ALFA', 'IZIN', 'SAKIT']);
const VALID_SESSIONS = new Set(['08:00', '10:30', '14:00']);
const VALID_ACTIVITIES = new Set([
  'SUNGGUH_SUNGGUH',
  'TIDAK_MENYIMAK',
  'TIDUR_DI_KELAS',
  'MENGOBROL',
  'MELAMUN',
]);
const VALID_EVALUATIONS = new Set(['SANGAT_BAIK', 'BAIK', 'CUKUP', 'PERLU_BIMBINGAN']);
const VALID_GENDERS = new Set(['L', 'P']);
const VALID_ROLES = new Set(['admin', 'ustadzah', 'mudir']);
type UserRole = 'admin' | 'ustadzah' | 'mudir';
const PORTAL_ROLES: UserRole[] = ['admin', 'ustadzah', 'mudir'];
const SAFE_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_RE = /^\d{4}-\d{2}$/;

const INITIAL_STUDENTS: Array<{ id: string; studentNumber: number; name: string; gender: 'L' | 'P' }> = [
  { id: 'santri-01', studentNumber: 1, name: 'AHMAD NAFIZ', gender: 'L' },
  { id: 'santri-02', studentNumber: 2, name: 'AHMAD RAIHAN', gender: 'L' },
  { id: 'santri-03', studentNumber: 3, name: 'AQILAH SALSABILA', gender: 'P' },
  { id: 'santri-04', studentNumber: 4, name: 'BILQIS HUMAIRAH', gender: 'P' },
  { id: 'santri-05', studentNumber: 5, name: 'DISA BORU SIREGAR', gender: 'P' },
  { id: 'santri-06', studentNumber: 6, name: 'ISTI FARAH HUMAIRO', gender: 'P' },
  { id: 'santri-07', studentNumber: 7, name: 'M. HAFIDZ AL FARIZI', gender: 'L' },
  { id: 'santri-08', studentNumber: 8, name: 'MUHAMMAD BAYU PRATAMA', gender: 'L' },
  { id: 'santri-09', studentNumber: 9, name: 'MUHAMMAD KHADAFI', gender: 'L' },
  { id: 'santri-10', studentNumber: 10, name: 'MUHAMMAD RASYID', gender: 'L' },
  { id: 'santri-11', studentNumber: 11, name: 'MUSTOFA AHMAD AL-JAUZIAH', gender: 'L' },
  { id: 'santri-12', studentNumber: 12, name: 'NAILAILATUL SHAKIRA', gender: 'P' },
  { id: 'santri-13', studentNumber: 13, name: 'RO IDAH NABILA MARYAM', gender: 'P' },
  { id: 'santri-14', studentNumber: 14, name: 'SUTAN AL-FATIH', gender: 'L' },
  { id: 'santri-15', studentNumber: 15, name: 'SYAKIRAH ADIBA PUTRI', gender: 'P' },
  { id: 'santri-16', studentNumber: 16, name: 'WALIYAN MURSYID', gender: 'L' },
  { id: 'santri-17', studentNumber: 17, name: 'ZAHWAN NIZAM PERDANA', gender: 'L' },
  { id: 'santri-18', studentNumber: 18, name: 'ZIKRIE MULYA ALCHOIROM', gender: 'L' },
];

interface PortalPasscodeEntry {
  salt: string;
  hash: string;
  tokenVersion: number;
  updatedAt: string;
}

interface StoredUser {
  uid: string;
  displayName: string;
  normalizedName: string;
  role: UserRole;
  isActive: boolean;
  photoUrl: string;
  passwordSalt: string;
  passwordHash: string;
  tokenVersion: number;
  createdAt: string;
  updatedAt: string;
}

interface StoreSchema {
  users: StoredUser[];
  portalPasscodes: Partial<Record<UserRole, PortalPasscodeEntry>>;
  students: Record<string, any>[];
  attendance: Record<string, any>[];
  activities: Record<string, any>[];
  weeklyRecords: Record<string, any>[];
  monthlyReports: Record<string, any>[];
  settings: {
    id: string;
    pondokName: string;
    programName: string;
    address: string;
    headmasterName: string;
    defaultUstadzahName: string;
    academicYear: string;
    semester: 'Ganjil' | 'Genap';
    updatedBy: string;
    updatedAt: string;
  };
}

function normalizeName(input: string): string {
  return input
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\u00A0/g, ' ')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function cleanPasscode(input: string): string {
  return input.replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
}

function sanitizeSafeUrl(val: unknown): string {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('/api/uploads/')) {
    return trimmed.slice(0, LIMITS.photoUrl);
  }
  return '';
}

function clampStr(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function hashPassword(password: string, existingSalt?: string): { salt: string; hash: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const actual = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function safeCompareStrings(a: string, b: string): boolean {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function defaultStore(): StoreSchema {
  const now = new Date().toISOString();
  return {
    users: [],
    portalPasscodes: {},
    students: INITIAL_STUDENTS.map((s) => ({
      ...s,
      photoUrl: '',
      isActive: true,
      notes: '',
      createdBy: 'system',
      createdAt: now,
      updatedAt: now,
    })),
    attendance: [],
    activities: [],
    weeklyRecords: [],
    monthlyReports: [],
    settings: {
      id: 'pondok',
      pondokName: "PONDOK QUR'AN PARA SAHABAT",
      programName: 'LAPORAN HARIAN KELAS TAHSIN',
      address: 'Jl. Para Sahabat No. 1, Indonesia',
      headmasterName: "Kepala Pondok Qur'an Para Sahabat",
      defaultUstadzahName: 'Ustadzah Pengampu Kelas Tahsin',
      academicYear: '2026/2027',
      semester: 'Ganjil',
      updatedBy: 'system',
      updatedAt: now,
    },
  };
}

function normalizeStoreData(parsed: Partial<StoreSchema>): StoreSchema {
  const fallback = defaultStore();
  return {
    users: Array.isArray(parsed.users) ? parsed.users : [],
    portalPasscodes:
      parsed.portalPasscodes && typeof parsed.portalPasscodes === 'object'
        ? parsed.portalPasscodes
        : {},
    students: Array.isArray(parsed.students) ? parsed.students : fallback.students,
    attendance: Array.isArray(parsed.attendance) ? parsed.attendance : [],
    activities: Array.isArray(parsed.activities) ? parsed.activities : [],
    weeklyRecords: Array.isArray(parsed.weeklyRecords) ? parsed.weeklyRecords : [],
    monthlyReports: Array.isArray(parsed.monthlyReports) ? parsed.monthlyReports : [],
    settings:
      parsed.settings && typeof parsed.settings === 'object'
        ? { ...fallback.settings, ...parsed.settings }
        : fallback.settings,
  };
}

function saveStoreToDisk(data: StoreSchema): boolean {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpPath = `${STORE_PATH}.tmp.${process.pid}.${Date.now()}`;
    fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmpPath, STORE_PATH);
    try {
      lastDiskMtimeMs = fs.statSync(STORE_PATH).mtimeMs;
    } catch {
      lastDiskMtimeMs = 0;
    }
    return true;
  } catch (err) {
    console.error('Failed saving store to disk:', err instanceof Error ? err.message : 'unknown');
    return false;
  }
}

function loadStoreFromDisk(): StoreSchema {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      const initial = defaultStore();
      saveStoreToDisk(initial);
      return initial;
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    lastDiskMtimeMs = fs.statSync(STORE_PATH).mtimeMs;
    const parsed = JSON.parse(raw) as Partial<StoreSchema>;
    return normalizeStoreData(parsed);
  } catch {
    return defaultStore();
  }
}

let lastDiskMtimeMs = 0;
let lastKvSyncAt = 0;
let store: StoreSchema = loadStoreFromDisk();

async function kvCommand(args: string[]): Promise<any> {
  const kv = getKvConfig();
  if (!kv) return null;
  const res = await fetch(kv.url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${kv.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) {
    throw new Error(`KV HTTP ${res.status}`);
  }
  const data = (await res.json()) as { result?: any; error?: string };
  if (data?.error) {
    throw new Error(data.error);
  }
  return data?.result ?? null;
}

async function ensureStoreLoaded(force = false): Promise<void> {
  const kv = getKvConfig();
  if (kv) {
    if (!force && lastKvSyncAt > 0 && Date.now() - lastKvSyncAt < 1500) {
      return;
    }
    try {
      const raw = await kvCommand(['GET', KV_STORE_KEY]);
      if (typeof raw === 'string' && raw.length > 0) {
        const parsed = JSON.parse(raw) as Partial<StoreSchema>;
        store = normalizeStoreData(parsed);
      } else {
        // First time initializing KV: seed current defaults safely
        await kvCommand(['SET', KV_STORE_KEY, JSON.stringify(store)]);
      }
      lastKvSyncAt = Date.now();
    } catch (err) {
      console.error('Failed loading store from KV:', err instanceof Error ? err.message : 'unknown');
    }
    return;
  }

  // Local / container file sync: reload if file changed externally
  try {
    if (fs.existsSync(STORE_PATH)) {
      const stat = fs.statSync(STORE_PATH);
      if (stat.mtimeMs > lastDiskMtimeMs) {
        store = loadStoreFromDisk();
      }
    }
  } catch {
    // keep current in-memory store
  }
}

async function persistStore(data: StoreSchema): Promise<void> {
  const kv = getKvConfig();
  if (kv) {
    await kvCommand(['SET', KV_STORE_KEY, JSON.stringify(data)]);
    lastKvSyncAt = Date.now();
    saveStoreToDisk(data); // best-effort local mirror
    return;
  }
  const ok = saveStoreToDisk(data);
  if (!ok && !IS_SERVERLESS) {
    throw new Error('Gagal menyimpan data ke penyimpanan server. Silakan coba kembali.');
  }
}

function toPublicUser(u: StoredUser) {
  return {
    uid: u.uid,
    displayName: u.displayName,
    role: u.role,
    isActive: u.isActive,
    photoUrl: u.photoUrl,
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
  };
}

interface SessionPayload {
  uid: string;
  role: UserRole;
  tv: number;
  exp: number;
}

function signToken(payload: SessionPayload): string {
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifyToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(body)
    .digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SessionPayload;
    if (!payload || typeof payload.uid !== 'string' || typeof payload.exp !== 'number') return null;
    if (Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

function getWibTimeString(): string {
  const formatted = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date());
  return `${formatted.replace('.', ':')} WIB`;
}

function getWeekNumberFromDateKey(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map((n) => parseInt(n, 10));
  const dt = new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1, 12, 0, 0));
  const startOfYear = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1, 12, 0, 0));
  const diffDays = Math.floor((dt.getTime() - startOfYear.getTime()) / (24 * 60 * 60 * 1000));
  return Math.min(53, Math.max(1, Math.floor(diffDays / 7) + 1));
}

function isPortalEnvEnabled(role: UserRole): boolean {
  return cleanPasscode(getEnvPortalPasscode(role)).length >= 4;
}

function isPortalConfigured(role: UserRole): boolean {
  if (isPortalEnvEnabled(role)) return true;
  const entry = store.portalPasscodes?.[role];
  return Boolean(entry && typeof entry.salt === 'string' && typeof entry.hash === 'string' && entry.hash.length > 0);
}

function getPortalStatus(): Record<UserRole, { configured: boolean; envEnabled: boolean }> {
  return {
    admin: { configured: isPortalConfigured('admin'), envEnabled: isPortalEnvEnabled('admin') },
    ustadzah: { configured: isPortalConfigured('ustadzah'), envEnabled: isPortalEnvEnabled('ustadzah') },
    mudir: { configured: isPortalConfigured('mudir'), envEnabled: isPortalEnvEnabled('mudir') },
  };
}

function isPortalUserUid(uid: string): boolean {
  return uid === 'env-admin' || uid === 'portal-admin' || uid === 'portal-ustadzah' || uid === 'portal-mudir';
}

function getPortalDisplayName(role: UserRole): string {
  if (role === 'admin') return getEnvAdminName() || 'Admin Kelas Tahsin';
  if (role === 'ustadzah') return store.settings.defaultUstadzahName || 'Ustadzah Kelas Tahsin';
  return store.settings.headmasterName || 'Mudir Pondok';
}

function buildPortalUser(role: UserRole, tv: number): StoredUser {
  const displayName = getPortalDisplayName(role);
  return {
    uid: `portal-${role}`,
    displayName,
    normalizedName: normalizeName(displayName),
    role,
    isActive: true,
    photoUrl: '',
    passwordSalt: '',
    passwordHash: '',
    tokenVersion: tv,
    createdAt: '',
    updatedAt: '',
  };
}

function isEnvAdminMisconfigured(): boolean {
  for (const role of PORTAL_ROLES) {
    const raw = getEnvPortalPasscode(role);
    if (raw && cleanPasscode(raw).length < 4) return true;
  }
  return false;
}

function isEnvAdminActive(): boolean {
  return isPortalEnvEnabled('admin');
}

interface AuthedRequest extends Request {
  authUser?: StoredUser;
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

function parseCookies(req: Request): Record<string, string> {
  const raw = req.headers.cookie;
  if (!raw) return {};
  const result: Record<string, string> = {};
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

function isSecureRequest(req: Request): boolean {
  const fwd = String(req.headers['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  return req.secure || fwd === 'https';
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${SESSION_MAX_AGE_SECONDS}`,
  ];
  if (isSecureRequest(req)) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const parts = [`${SESSION_COOKIE_NAME}=`, 'Path=/', 'HttpOnly', 'Max-Age=0'];
  if (isSecureRequest(req)) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function isSameOriginRead(req: Request): boolean {
  const secFetchSite = String(req.headers['sec-fetch-site'] || '').toLowerCase();
  if (secFetchSite && secFetchSite !== 'same-origin' && secFetchSite !== 'none') {
    return false;
  }
  const origin = req.headers.origin;
  if (typeof origin === 'string' && origin.length > 0) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      const reqHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
        .split(',')[0]
        .trim()
        .toLowerCase();
      if (reqHost && originHost !== reqHost) return false;
    } catch {
      return false;
    }
  }
  return true;
}

function resolveUserFromPayload(payload: SessionPayload): StoredUser | null {
  if (payload.uid === 'env-admin' && isEnvAdminActive()) {
    return buildPortalUser('admin', 1);
  }
  if (payload.uid === 'portal-admin' || payload.uid === 'portal-ustadzah' || payload.uid === 'portal-mudir') {
    const role = payload.uid.replace('portal-', '') as UserRole;
    if (isPortalEnvEnabled(role)) {
      if (payload.tv !== 1) return null;
      return buildPortalUser(role, 1);
    }
    const entry = store.portalPasscodes?.[role];
    if (!entry || !entry.hash || entry.tokenVersion !== payload.tv) {
      return null;
    }
    return buildPortalUser(role, entry.tokenVersion);
  }
  const found = store.users.find((u) => u.uid === payload.uid);
  if (!found || !found.isActive || found.tokenVersion !== payload.tv) {
    return null;
  }
  return found;
}

const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_FAILS = 20;

function getClientIp(req: Request): string {
  const fwd = String(req.headers['x-forwarded-for'] || '')
    .split(',')[0]
    .trim();
  return fwd || req.ip || 'unknown';
}

function checkLoginRateLimit(ip: string): boolean {
  const entry = loginAttempts.get(ip);
  if (!entry) return true;
  if (Date.now() > entry.resetAt) {
    loginAttempts.delete(ip);
    return true;
  }
  return entry.count < LOGIN_MAX_FAILS;
}

function recordLoginFailure(ip: string): void {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(ip, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
  } else {
    entry.count += 1;
  }
  if (loginAttempts.size > 500) {
    for (const [k, v] of loginAttempts.entries()) {
      if (now > v.resetAt) loginAttempts.delete(k);
    }
  }
}

function clearLoginFailures(ip: string): void {
  loginAttempts.delete(ip);
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Sesi masuk tidak ditemukan. Silakan masuk kembali.' });
    return;
  }
  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Sesi telah berakhir atau tidak valid. Silakan masuk kembali.' });
    return;
  }
  const user = resolveUserFromPayload(payload);
  if (!user) {
    res.status(401).json({ error: 'Akun tidak aktif atau sesi sudah dicabut.' });
    return;
  }
  req.authUser = user;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.authUser || req.authUser.role !== 'admin') {
    res.status(403).json({ error: 'Akses ini khusus Administrator.' });
    return;
  }
  next();
}

function requireStaff(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.authUser || (req.authUser.role !== 'admin' && req.authUser.role !== 'ustadzah')) {
    res.status(403).json({
      error: 'Akses ini khusus Admin atau Ustadzah. Akun Mudir hanya dapat melihat rekap laporan.',
    });
    return;
  }
  next();
}

export function createApiApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  const jsonParser = express.json({ limit: '4mb' });
  app.use((req, res, next) => {
    // Vercel serverless sometimes pre-parses req.body before Express runs
    if (req.body && typeof req.body === 'object' && Object.keys(req.body).length > 0) {
      next();
      return;
    }
    jsonParser(req, res, next);
  });

  app.use((err: any, _req: Request, res: Response, next: NextFunction) => {
    if (err && (err.type === 'entity.parse.failed' || err instanceof SyntaxError)) {
      res.status(400).json({ error: 'Format data permintaan tidak valid.' });
      return;
    }
    next(err);
  });

  app.use('/api', async (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    if (req.path.startsWith('/uploads/')) {
      next();
      return;
    }
    const forceSync =
      req.method !== 'GET' ||
      req.path === '/auth/login' ||
      req.path === '/auth/status' ||
      req.path === '/auth/session' ||
      req.path === '/bootstrap';
    await ensureStoreLoaded(forceSync);
    next();
  });

  // === Auth Routes ===
  app.get('/api/auth/status', (_req, res) => {
    const hasAdminUser = store.users.some((u) => u.role === 'admin' && u.isActive);
    const envActive = isEnvAdminActive();
    const envMisconfigured = isEnvAdminMisconfigured();
    const portals = getPortalStatus();
    res.json({
      needsSetup: !hasAdminUser && !portals.admin.configured && !envMisconfigured,
      envAdminEnabled: envActive,
      envAdminMisconfigured: envMisconfigured,
      portals,
      storageMode: getStorageMode(),
    });
  });

  // Read-only session restore endpoint from HttpOnly cookie (never accepted for mutations)
  app.get('/api/auth/session', (req, res) => {
    res.setHeader('Vary', 'Origin, Cookie');
    if (!isSameOriginRead(req)) {
      res.json({ authenticated: false });
      return;
    }
    const cookies = parseCookies(req);
    const cookieToken = cookies[SESSION_COOKIE_NAME];
    if (!cookieToken) {
      res.json({ authenticated: false });
      return;
    }
    const payload = verifyToken(cookieToken);
    if (!payload) {
      clearSessionCookie(req, res);
      res.json({ authenticated: false });
      return;
    }
    const user = resolveUserFromPayload(payload);
    if (!user) {
      clearSessionCookie(req, res);
      res.json({ authenticated: false });
      return;
    }
    res.json({
      authenticated: true,
      token: cookieToken,
      user: toPublicUser(user),
    });
  });

  const saveStoreOrFail = async (res: Response): Promise<boolean> => {
    try {
      await persistStore(store);
      return true;
    } catch (err) {
      res.status(500).json({
        error:
          err instanceof Error
            ? err.message
            : 'Gagal menyimpan data ke server. Silakan coba kembali.',
      });
      return false;
    }
  };

  // One-time first-run setup route: claims portal Admin passcode when none is configured yet
  app.post('/api/auth/setup', async (req, res) => {
    const hasAdmin =
      store.users.some((u) => u.role === 'admin' && u.isActive) || isPortalConfigured('admin');
    if (hasAdmin || isEnvAdminMisconfigured()) {
      res.status(403).json({
        error: 'Portal Admin sudah aktif. Silakan masuk menggunakan kata sandi Admin.',
        needsSetup: false,
      });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (cleanPasscode(password).length < 4) {
      res.status(400).json({ error: 'Kata sandi minimal 4 karakter.' });
      return;
    }

    const now = new Date().toISOString();
    const { salt, hash } = hashPassword(cleanPasscode(password));
    store.portalPasscodes = {
      ...store.portalPasscodes,
      admin: {
        salt,
        hash,
        tokenVersion: 1,
        updatedAt: now,
      },
    };
    if (!(await saveStoreOrFail(res))) {
      delete store.portalPasscodes.admin;
      return;
    }

    const portalUser = buildPortalUser('admin', 1);
    const token = signToken({
      uid: portalUser.uid,
      role: portalUser.role,
      tv: portalUser.tokenVersion,
      exp: Date.now() + SESSION_MAX_AGE_SECONDS * 1000,
    });
    setSessionCookie(req, res, token);
    res.status(201).json({
      token,
      user: toPublicUser(portalUser),
      portals: getPortalStatus(),
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const clientIp = getClientIp(req);
    if (!checkLoginRateLimit(clientIp)) {
      res.status(429).json({
        error: 'Terlalu banyak percobaan gagal. Silakan tunggu beberapa menit lalu coba kembali.',
      });
      return;
    }

    const rawRole = typeof req.body?.role === 'string' ? req.body.role.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!password) {
      res.status(400).json({ error: 'Kata sandi wajib diisi.' });
      return;
    }

    const cleanedPassword = cleanPasscode(password);

    // 1. Passcode-only portal login (admin, ustadzah, mudir)
    if (VALID_ROLES.has(rawRole)) {
      const role = rawRole as UserRole;
      const envPass = getEnvPortalPasscode(role);
      const envActive = cleanPasscode(envPass).length >= 4;

      if (envActive) {
        const exactOk = safeCompareStrings(password, envPass);
        const trimmedOk = safeCompareStrings(cleanedPassword, cleanPasscode(envPass));
        if (!exactOk && !trimmedOk) {
          recordLoginFailure(clientIp);
          res.status(401).json({ error: 'Kata sandi tidak sesuai.' });
          return;
        }
        clearLoginFailures(clientIp);
        const portalUser = buildPortalUser(role, 1);
        const token = signToken({
          uid: portalUser.uid,
          role: portalUser.role,
          tv: 1,
          exp: Date.now() + SESSION_MAX_AGE_SECONDS * 1000,
        });
        setSessionCookie(req, res, token);
        res.json({ token, user: toPublicUser(portalUser) });
        return;
      }

      const storedEntry = store.portalPasscodes?.[role];
      if (storedEntry && storedEntry.hash && storedEntry.salt) {
        const ok =
          verifyPassword(password, storedEntry.salt, storedEntry.hash) ||
          (cleanedPassword !== password &&
            verifyPassword(cleanedPassword, storedEntry.salt, storedEntry.hash));
        if (!ok) {
          recordLoginFailure(clientIp);
          res.status(401).json({ error: 'Kata sandi tidak sesuai.' });
          return;
        }
        clearLoginFailures(clientIp);
        const portalUser = buildPortalUser(role, storedEntry.tokenVersion || 1);
        const token = signToken({
          uid: portalUser.uid,
          role: portalUser.role,
          tv: storedEntry.tokenVersion || 1,
          exp: Date.now() + SESSION_MAX_AGE_SECONDS * 1000,
        });
        setSessionCookie(req, res, token);
        res.json({ token, user: toPublicUser(portalUser) });
        return;
      }

      // Allow legacy persisted admin/ustadzah users if no portal passcode is set yet
      const roleUserMatch = store.users.find((u) => {
        if (u.role !== role || !u.isActive) return false;
        return (
          verifyPassword(password, u.passwordSalt, u.passwordHash) ||
          (cleanedPassword !== password &&
            verifyPassword(cleanedPassword, u.passwordSalt, u.passwordHash))
        );
      });
      if (roleUserMatch) {
        clearLoginFailures(clientIp);
        const token = signToken({
          uid: roleUserMatch.uid,
          role: roleUserMatch.role,
          tv: roleUserMatch.tokenVersion,
          exp: Date.now() + SESSION_MAX_AGE_SECONDS * 1000,
        });
        setSessionCookie(req, res, token);
        res.json({ token, user: toPublicUser(roleUserMatch) });
        return;
      }

      res.status(403).json({
        error:
          role === 'admin'
            ? 'Kata sandi portal Admin belum diatur. Silakan atur melalui halaman pengaturan awal atau variabel ADMIN_PASSCODE di server.'
            : `Kata sandi portal ${role === 'ustadzah' ? 'Ustadzah' : 'Mudir'} belum diatur. Silakan atur melalui portal Admin → Pengaturan atau variabel server.`,
      });
      return;
    }

    // 2. Fallback: legacy name + password login for existing staff accounts
    const rawName = clampStr(req.body?.name, LIMITS.displayName);
    if (!rawName) {
      res.status(400).json({ error: 'Pilih portal login (Admin, Ustadzah, atau Mudir).' });
      return;
    }
    const normalized = normalizeName(rawName);
    const found = store.users.find((u) => u.normalizedName === normalized);
    const userPasswordOk =
      found &&
      (verifyPassword(password, found.passwordSalt, found.passwordHash) ||
        (cleanedPassword !== password &&
          verifyPassword(cleanedPassword, found.passwordSalt, found.passwordHash)));
    if (!found || !userPasswordOk) {
      recordLoginFailure(clientIp);
      res.status(401).json({ error: 'Nama atau kata sandi tidak sesuai.' });
      return;
    }
    if (!found.isActive) {
      res.status(403).json({ error: 'Akun Anda sedang dinonaktifkan oleh Administrator.' });
      return;
    }

    clearLoginFailures(clientIp);
    const token = signToken({
      uid: found.uid,
      role: found.role,
      tv: found.tokenVersion,
      exp: Date.now() + SESSION_MAX_AGE_SECONDS * 1000,
    });
    setSessionCookie(req, res, token);
    res.json({ token, user: toPublicUser(found) });
  });

  // Admin route to update portal passcodes (for roles not overridden by server env vars)
  app.put('/api/auth/portal-passcodes', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const now = new Date().toISOString();
    const nextPasscodes = { ...store.portalPasscodes };
    const updatedRoles: UserRole[] = [];

    for (const role of PORTAL_ROLES) {
      const rawVal = req.body?.[role];
      if (typeof rawVal !== 'string' || rawVal.length === 0) continue;
      if (isPortalEnvEnabled(role)) {
        res.status(400).json({
          error: `Kata sandi portal ${role} sedang dikelola oleh variabel lingkungan server (${role.toUpperCase()}_PASSCODE).`,
        });
        return;
      }
      const cleaned = cleanPasscode(rawVal);
      if (cleaned.length < 4) {
        res.status(400).json({
          error: `Kata sandi portal ${role} minimal 4 karakter.`,
        });
        return;
      }
      const prevTv = store.portalPasscodes?.[role]?.tokenVersion || 0;
      const { salt, hash } = hashPassword(cleaned);
      nextPasscodes[role] = {
        salt,
        hash,
        tokenVersion: prevTv + 1,
        updatedAt: now,
      };
      updatedRoles.push(role);
    }

    if (updatedRoles.length === 0) {
      res.status(400).json({ error: 'Masukkan minimal satu kata sandi portal baru untuk disimpan.' });
      return;
    }

    const prevPasscodes = store.portalPasscodes;
    store.portalPasscodes = nextPasscodes;
    if (!(await saveStoreOrFail(res))) {
      store.portalPasscodes = prevPasscodes;
      return;
    }

    let freshToken: string | undefined;
    if (actor.uid === 'portal-admin' && updatedRoles.includes('admin')) {
      const tv = store.portalPasscodes.admin?.tokenVersion || 1;
      freshToken = signToken({
        uid: 'portal-admin',
        role: 'admin',
        tv,
        exp: Date.now() + SESSION_MAX_AGE_SECONDS * 1000,
      });
      setSessionCookie(req, res, freshToken);
    }

    res.json({
      ok: true,
      updatedRoles,
      portals: getPortalStatus(),
      token: freshToken,
    });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({ user: toPublicUser(req.authUser!) });
  });

  app.post('/api/auth/logout', (req, res) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.post('/api/auth/change-password', requireAuth, async (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    if (isPortalUserUid(actor.uid)) {
      res.status(400).json({
        error: 'Kata sandi portal dikelola melalui Pengaturan → Kode Akses Portal atau Secrets server.',
      });
      return;
    }
    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    if (!verifyPassword(currentPassword, actor.passwordSalt, actor.passwordHash)) {
      res.status(401).json({ error: 'Kata sandi lama tidak sesuai.' });
      return;
    }
    if (newPassword.length < 5) {
      res.status(400).json({ error: 'Kata sandi baru minimal 5 karakter.' });
      return;
    }
    const { salt, hash } = hashPassword(newPassword);
    actor.passwordSalt = salt;
    actor.passwordHash = hash;
    actor.tokenVersion += 1;
    actor.updatedAt = new Date().toISOString();
    if (!(await saveStoreOrFail(res))) return;

    const token = signToken({
      uid: actor.uid,
      role: actor.role,
      tv: actor.tokenVersion,
      exp: Date.now() + SESSION_MAX_AGE_SECONDS * 1000,
    });
    setSessionCookie(req, res, token);
    res.json({ ok: true, token });
  });

  // === Bootstrap Data Route ===
  app.get('/api/bootstrap', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const monthKeyRaw = typeof req.query.monthKey === 'string' ? req.query.monthKey : '';
    const monthKey = MONTH_RE.test(monthKeyRaw) ? monthKeyRaw : '';

    const students = store.students
      .filter((s) => actor.role === 'admin' || s.isActive)
      .sort(
        (a, b) =>
          Number(a.studentNumber) - Number(b.studentNumber) ||
          String(a.name).localeCompare(String(b.name))
      );

    const attendance = monthKey
      ? store.attendance.filter((r) => r.month === monthKey)
      : store.attendance;
    const activities = monthKey
      ? store.activities.filter((r) => r.month === monthKey)
      : store.activities;
    const weeklyRecords = [...store.weeklyRecords].sort(
      (a, b) =>
        String(b.date).localeCompare(String(a.date)) ||
        String(a.studentName).localeCompare(String(b.studentName))
    );

    res.json({
      students,
      attendance,
      activities,
      weeklyRecords,
      settings: store.settings,
      storageMode: getStorageMode(),
    });
  });

  // === Student Photo Upload (Admin, confined safe filename) ===
  app.post('/api/uploads/student-photo', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
    const match = dataUrl.match(/^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
    if (!match) {
      res.status(400).json({ error: 'Format foto harus JPG, PNG, atau WEBP.' });
      return;
    }
    const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > 3 * 1024 * 1024) {
      res.status(400).json({ error: 'Ukuran foto maksimal 3 MB.' });
      return;
    }
    const filename = `foto_${crypto.randomUUID()}.${ext}`;
    const resolved = path.resolve(UPLOADS_DIR, filename);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Nama file tidak valid.' });
      return;
    }
    try {
      fs.writeFileSync(resolved, buffer);
    } catch {
      res.status(500).json({ error: 'Gagal menyimpan foto pada server ini.' });
      return;
    }
    res.status(201).json({ photoUrl: `/api/uploads/${filename}` });
  });

  app.get('/api/uploads/:filename', (req, res) => {
    const rawName = String(req.params.filename || '');
    if (!/^foto_[a-f0-9-]+\.(jpg|png|webp)$/.test(rawName)) {
      res.status(404).end();
      return;
    }
    const resolved = path.resolve(UPLOADS_DIR, rawName);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).end();
      return;
    }
    res.sendFile(resolved);
  });

  // === Students CRUD (Admin mutations) ===
  app.post('/api/students/seed', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const now = new Date().toISOString();
    let created = 0;
    for (const s of INITIAL_STUDENTS) {
      if (!store.students.some((existing) => existing.id === s.id)) {
        store.students.push({
          ...s,
          photoUrl: '',
          isActive: true,
          notes: '',
          createdBy: actor.uid,
          createdAt: now,
          updatedAt: now,
        });
        created++;
      }
    }
    if (created > 0 && !(await saveStoreOrFail(res))) return;
    res.json({ created });
  });

  app.post('/api/students', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const name = clampStr(req.body?.name, LIMITS.studentName).toUpperCase();
    const gender = VALID_GENDERS.has(req.body?.gender) ? req.body.gender : 'L';
    const studentNumber = Math.max(1, Math.min(500, Math.round(Number(req.body?.studentNumber) || 1)));
    const photoUrl = sanitizeSafeUrl(req.body?.photoUrl);
    const notes = clampStr(req.body?.notes, LIMITS.studentNotes);
    const isActive = typeof req.body?.isActive === 'boolean' ? req.body.isActive : true;

    if (name.length < 2) {
      res.status(400).json({ error: 'Nama santri minimal 2 karakter.' });
      return;
    }
    const now = new Date().toISOString();
    const id = `santri-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const record = {
      id,
      studentNumber,
      name,
      gender,
      photoUrl,
      isActive,
      notes,
      createdBy: actor.uid,
      createdAt: now,
      updatedAt: now,
    };
    store.students.push(record);
    if (!(await saveStoreOrFail(res))) return;
    res.status(201).json({ student: record });
  });

  app.put('/api/students/:id', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    const id = String(req.params.id || '');
    if (!SAFE_ID_RE.test(id)) {
      res.status(400).json({ error: 'ID santri tidak valid.' });
      return;
    }
    const idx = store.students.findIndex((s) => s.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Data santri tidak ditemukan.' });
      return;
    }
    const name = clampStr(req.body?.name, LIMITS.studentName).toUpperCase();
    if (name.length < 2) {
      res.status(400).json({ error: 'Nama santri minimal 2 karakter.' });
      return;
    }
    const existing = store.students[idx];
    const updated = {
      ...existing,
      studentNumber: Math.max(
        1,
        Math.min(500, Math.round(Number(req.body?.studentNumber) || existing.studentNumber))
      ),
      name,
      gender: VALID_GENDERS.has(req.body?.gender) ? req.body.gender : existing.gender,
      photoUrl: sanitizeSafeUrl(req.body?.photoUrl),
      isActive: typeof req.body?.isActive === 'boolean' ? req.body.isActive : existing.isActive,
      notes: clampStr(req.body?.notes, LIMITS.studentNotes),
      updatedAt: new Date().toISOString(),
    };
    store.students[idx] = updated;
    if (!(await saveStoreOrFail(res))) return;
    res.json({ student: updated });
  });

  app.patch('/api/students/:id/toggle', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    const id = String(req.params.id || '');
    const idx = store.students.findIndex((s) => s.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Data santri tidak ditemukan.' });
      return;
    }
    store.students[idx] = {
      ...store.students[idx],
      isActive: !store.students[idx].isActive,
      updatedAt: new Date().toISOString(),
    };
    if (!(await saveStoreOrFail(res))) return;
    res.json({ student: store.students[idx] });
  });

  app.delete('/api/students/:id', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    const id = String(req.params.id || '');
    const prevLen = store.students.length;
    store.students = store.students.filter((s) => s.id !== id);
    if (store.students.length === prevLen) {
      res.status(404).json({ error: 'Data santri tidak ditemukan.' });
      return;
    }
    if (!(await saveStoreOrFail(res))) return;
    res.json({ ok: true });
  });

  // === Attendance Batch (Staff) ===
  app.post('/api/attendance/batch', requireAuth, requireStaff, async (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const date = typeof req.body?.date === 'string' ? req.body.date : '';
    const session = typeof req.body?.session === 'string' ? req.body.session : '';
    const entries = Array.isArray(req.body?.entries) ? req.body.entries : [];

    if (!DATE_RE.test(date) || !VALID_SESSIONS.has(session)) {
      res.status(400).json({ error: 'Tanggal atau sesi absensi tidak valid.' });
      return;
    }

    const month = date.slice(0, 7);
    const timeWib = getWibTimeString();
    const now = new Date().toISOString();
    let savedCount = 0;

    for (const raw of entries.slice(0, 200)) {
      const studentId = typeof raw?.studentId === 'string' ? raw.studentId : '';
      const status = typeof raw?.status === 'string' ? raw.status : '';
      const note = clampStr(raw?.note, LIMITS.attendanceNote);
      const student = store.students.find((s) => s.id === studentId);
      if (!student || !VALID_ATTENDANCE_STATUS.has(status)) continue;

      const id = `${date}_${session.replace(':', '')}_${studentId}`;
      const idx = store.attendance.findIndex((r) => r.id === id);
      if (idx >= 0) {
        const prev = store.attendance[idx];
        if (prev.status === status && prev.note === note && prev.studentName === student.name) {
          continue;
        }
        store.attendance[idx] = {
          ...prev,
          status,
          note,
          studentName: student.name,
          recordedBy: actor.uid,
          recordedByName: actor.displayName,
          recordedTimeWib: timeWib,
          updatedAt: now,
        };
      } else {
        store.attendance.push({
          id,
          classId: CLASS_ID,
          date,
          month,
          session,
          studentId,
          studentName: student.name,
          status,
          note,
          recordedBy: actor.uid,
          recordedByName: actor.displayName,
          recordedTimeWib: timeWib,
          createdAt: now,
          updatedAt: now,
        });
      }
      savedCount++;
    }

    if (savedCount > 0 && !(await saveStoreOrFail(res))) return;
    res.json({ savedCount });
  });

  // === Classroom Activities Batch (Staff, 3 sessions matching attendance) ===
  app.post('/api/activities/batch', requireAuth, requireStaff, async (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const date = typeof req.body?.date === 'string' ? req.body.date : '';
    const session = typeof req.body?.session === 'string' ? req.body.session : '';
    const entries = Array.isArray(req.body?.entries) ? req.body.entries : [];

    if (!DATE_RE.test(date) || !VALID_SESSIONS.has(session)) {
      res.status(400).json({ error: 'Tanggal atau sesi aktivitas tidak valid.' });
      return;
    }

    const month = date.slice(0, 7);
    const timeWib = getWibTimeString();
    const now = new Date().toISOString();
    let savedCount = 0;

    for (const raw of entries.slice(0, 200)) {
      const studentId = typeof raw?.studentId === 'string' ? raw.studentId : '';
      const activity = typeof raw?.activity === 'string' ? raw.activity : '';
      const note = clampStr(raw?.note, LIMITS.activityNote);
      const student = store.students.find((s) => s.id === studentId);
      if (!student || !VALID_ACTIVITIES.has(activity)) continue;

      const id = `${date}_${session.replace(':', '')}_${studentId}`;
      const legacyId = `${date}_${studentId}`;
      const idx = store.activities.findIndex(
        (r) => r.id === id || (session === '08:00' && r.id === legacyId && !r.session)
      );
      if (idx >= 0) {
        const prev = store.activities[idx];
        if (
          prev.id === id &&
          prev.session === session &&
          prev.activity === activity &&
          prev.note === note &&
          prev.studentName === student.name
        ) {
          continue;
        }
        store.activities[idx] = {
          ...prev,
          id,
          session,
          activity,
          note,
          studentName: student.name,
          recordedBy: actor.uid,
          recordedByName: actor.displayName,
          recordedTimeWib: timeWib,
          updatedAt: now,
        };
      } else {
        store.activities.push({
          id,
          classId: CLASS_ID,
          date,
          month,
          session,
          studentId,
          studentName: student.name,
          activity,
          note,
          recordedBy: actor.uid,
          recordedByName: actor.displayName,
          recordedTimeWib: timeWib,
          createdAt: now,
          updatedAt: now,
        });
      }
      savedCount++;
    }

    if (savedCount > 0 && !(await saveStoreOrFail(res))) return;
    res.json({ savedCount });
  });

  // === Weekly Saturday Evaluation (Staff) ===
  app.post('/api/weekly', requireAuth, requireStaff, async (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const date = typeof req.body?.date === 'string' ? req.body.date : '';
    const studentId = typeof req.body?.studentId === 'string' ? req.body.studentId : '';
    const evaluation = typeof req.body?.evaluation === 'string' ? req.body.evaluation : '';

    if (!DATE_RE.test(date) || !VALID_EVALUATIONS.has(evaluation)) {
      res.status(400).json({ error: 'Tanggal atau predikat evaluasi tidak valid.' });
      return;
    }
    const student = store.students.find((s) => s.id === studentId);
    if (!student) {
      res.status(404).json({ error: 'Data santri tidak ditemukan.' });
      return;
    }

    const id = `${date}_${studentId}`;
    const now = new Date().toISOString();
    const fields = {
      studentName: student.name,
      quranReading: clampStr(req.body?.quranReading, LIMITS.quranReading),
      fluency: clampStr(req.body?.fluency, LIMITS.weeklyField),
      makharijulHuruf: clampStr(req.body?.makharijulHuruf, LIMITS.weeklyField),
      tajwid: clampStr(req.body?.tajwid, LIMITS.weeklyField),
      concentration: clampStr(req.body?.concentration, LIMITS.weeklyField),
      discipline: clampStr(req.body?.discipline, LIMITS.weeklyField),
      attitudeAndAdab: clampStr(req.body?.attitudeAndAdab, LIMITS.weeklyField),
      masteredSkills: clampStr(req.body?.masteredSkills, LIMITS.weeklyLong),
      needsImprovement: clampStr(req.body?.needsImprovement, LIMITS.weeklyLong),
      specialNote: clampStr(req.body?.specialNote, LIMITS.specialNote),
      nextWeekRecommendation: clampStr(req.body?.nextWeekRecommendation, LIMITS.weeklyLong),
      evaluation,
      recordedBy: actor.uid,
      recordedByName: actor.displayName,
      recordedTimeWib: getWibTimeString(),
    };

    const idx = store.weeklyRecords.findIndex((w) => w.id === id);
    if (idx >= 0) {
      store.weeklyRecords[idx] = { ...store.weeklyRecords[idx], ...fields, updatedAt: now };
    } else {
      store.weeklyRecords.push({
        id,
        classId: CLASS_ID,
        date,
        month: date.slice(0, 7),
        year: parseInt(date.slice(0, 4), 10),
        weekNumber: getWeekNumberFromDateKey(date),
        studentId,
        ...fields,
        createdAt: now,
        updatedAt: now,
      });
    }
    if (!(await saveStoreOrFail(res))) return;
    res.json({ id });
  });

  // === Monthly Report Snapshots (Staff) ===
  app.post('/api/monthly-reports', requireAuth, requireStaff, async (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const monthKey = typeof req.body?.monthKey === 'string' ? req.body.monthKey : '';
    const scopeId = typeof req.body?.scopeId === 'string' ? req.body.scopeId : '';
    if (!MONTH_RE.test(monthKey) || !SAFE_ID_RE.test(scopeId)) {
      res.status(400).json({ error: 'Data arsip rekap bulanan tidak valid.' });
      return;
    }

    const id = `${monthKey}_${scopeId}`;
    const now = new Date().toISOString();
    const payload = {
      studentName: clampStr(req.body?.studentName, LIMITS.studentName),
      totalSessionsFilled: Math.max(0, Math.round(Number(req.body?.totalSessionsFilled) || 0)),
      totalTepatWaktu: Math.max(0, Math.round(Number(req.body?.totalTepatWaktu) || 0)),
      totalTerlambat: Math.max(0, Math.round(Number(req.body?.totalTerlambat) || 0)),
      totalAlfa: Math.max(0, Math.round(Number(req.body?.totalAlfa) || 0)),
      totalIzin: Math.max(0, Math.round(Number(req.body?.totalIzin) || 0)),
      totalSakit: Math.max(0, Math.round(Number(req.body?.totalSakit) || 0)),
      attendancePct: Math.max(0, Math.min(100, Number(req.body?.attendancePct) || 0)),
      totalSungguhSungguh: Math.max(0, Math.round(Number(req.body?.totalSungguhSungguh) || 0)),
      totalTidakMenyimak: Math.max(0, Math.round(Number(req.body?.totalTidakMenyimak) || 0)),
      totalTidurDiKelas: Math.max(0, Math.round(Number(req.body?.totalTidurDiKelas) || 0)),
      totalMengobrol: Math.max(0, Math.round(Number(req.body?.totalMengobrol) || 0)),
      totalMelamun: Math.max(0, Math.round(Number(req.body?.totalMelamun) || 0)),
      weeklyCount: Math.max(0, Math.round(Number(req.body?.weeklyCount) || 0)),
      summary: clampStr(req.body?.summary, LIMITS.summary),
      generatedBy: actor.uid,
      generatedByName: actor.displayName,
    };
    const idx = store.monthlyReports.findIndex((r) => r.id === id);
    if (idx >= 0) {
      store.monthlyReports[idx] = { ...store.monthlyReports[idx], ...payload, updatedAt: now };
    } else {
      store.monthlyReports.push({
        id,
        classId: CLASS_ID,
        year: Math.round(Number(req.body?.year) || 2026),
        month: Math.round(Number(req.body?.month) || 1),
        monthKey,
        scopeId,
        ...payload,
        createdAt: now,
        updatedAt: now,
      });
    }
    if (!(await saveStoreOrFail(res))) return;
    res.json({ id });
  });

  // === Official Settings ===
  app.put('/api/settings', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const semester = req.body?.semester === 'Genap' ? 'Genap' : 'Ganjil';
    store.settings = {
      id: 'pondok',
      pondokName: clampStr(req.body?.pondokName, LIMITS.pondokName) || store.settings.pondokName,
      programName: clampStr(req.body?.programName, LIMITS.programName) || store.settings.programName,
      address: clampStr(req.body?.address, LIMITS.address),
      headmasterName: clampStr(req.body?.headmasterName, LIMITS.personName),
      defaultUstadzahName: clampStr(req.body?.defaultUstadzahName, LIMITS.personName),
      academicYear:
        clampStr(req.body?.academicYear, LIMITS.academicYear) || store.settings.academicYear,
      semester,
      updatedBy: actor.uid,
      updatedAt: new Date().toISOString(),
    };
    if (!(await saveStoreOrFail(res))) return;
    res.json({ settings: store.settings });
  });

  // === Users Management (Admin & Self Profile) ===
  app.get('/api/users', requireAuth, requireAdmin, (_req, res) => {
    res.json({ users: store.users.map(toPublicUser) });
  });

  app.post('/api/users', requireAuth, requireAdmin, async (req, res) => {
    const displayName = clampStr(req.body?.displayName, LIMITS.displayName);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const role = VALID_ROLES.has(req.body?.role) ? req.body.role : 'ustadzah';
    if (displayName.length < 2) {
      res.status(400).json({ error: 'Nama minimal 2 karakter.' });
      return;
    }
    if (password.length < 5) {
      res.status(400).json({ error: 'Kata sandi minimal 5 karakter.' });
      return;
    }
    const normalized = normalizeName(displayName);
    if (store.users.some((u) => u.normalizedName === normalized)) {
      res.status(409).json({ error: 'Nama pengguna tersebut sudah terdaftar.' });
      return;
    }
    const now = new Date().toISOString();
    const { salt, hash } = hashPassword(password);
    const newUser: StoredUser = {
      uid: `usr-${crypto.randomUUID()}`,
      displayName,
      normalizedName: normalized,
      role,
      isActive: true,
      photoUrl: '',
      passwordSalt: salt,
      passwordHash: hash,
      tokenVersion: 1,
      createdAt: now,
      updatedAt: now,
    };
    store.users.push(newUser);
    if (!(await saveStoreOrFail(res))) {
      store.users = store.users.filter((u) => u.uid !== newUser.uid);
      return;
    }
    res.status(201).json({ user: toPublicUser(newUser) });
  });

  app.patch('/api/users/me', requireAuth, async (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    if (isPortalUserUid(actor.uid)) {
      res
        .status(400)
        .json({ error: 'Profil portal dikelola melalui menu Pengaturan identitas pondok.' });
      return;
    }
    const displayName = clampStr(req.body?.displayName, LIMITS.displayName);
    if (displayName.length < 2) {
      res.status(400).json({ error: 'Nama minimal 2 karakter.' });
      return;
    }
    const normalized = normalizeName(displayName);
    if (store.users.some((u) => u.uid !== actor.uid && u.normalizedName === normalized)) {
      res.status(409).json({ error: 'Nama tersebut sudah digunakan pengguna lain.' });
      return;
    }
    actor.displayName = displayName;
    actor.normalizedName = normalized;
    actor.updatedAt = new Date().toISOString();
    if (!(await saveStoreOrFail(res))) return;
    res.json({ user: toPublicUser(actor) });
  });

  app.patch('/api/users/:uid', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    const uid = String(req.params.uid || '');
    const target = store.users.find((u) => u.uid === uid);
    if (!target) {
      res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
      return;
    }
    if (uid === req.authUser!.uid) {
      res
        .status(400)
        .json({ error: 'Tidak dapat mengubah peran atau status akun Anda sendiri.' });
      return;
    }
    if (VALID_ROLES.has(req.body?.role)) target.role = req.body.role;
    if (typeof req.body?.isActive === 'boolean') {
      target.isActive = req.body.isActive;
      if (!target.isActive) target.tokenVersion += 1;
    }
    if (typeof req.body?.newPassword === 'string' && req.body.newPassword.length >= 5) {
      const { salt, hash } = hashPassword(req.body.newPassword);
      target.passwordSalt = salt;
      target.passwordHash = hash;
      target.tokenVersion += 1;
    }
    target.updatedAt = new Date().toISOString();
    if (!(await saveStoreOrFail(res))) return;
    res.json({ user: toPublicUser(target) });
  });

  // Unknown API routes return JSON 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Endpoint tidak ditemukan.' });
  });

  // Final JSON error handler for API errors
  app.use('/api', (err: any, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Unhandled API error:', err instanceof Error ? err.message : 'unknown');
    if (res.headersSent) return;
    res.status(500).json({ error: 'Terjadi gangguan pada server. Silakan coba kembali.' });
  });

  return app;
}

const app = createApiApp();
export default app;
