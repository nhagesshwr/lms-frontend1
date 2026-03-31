/**
 * LMS API layer
 * Live APIs connected to backend
 */

export const API_BASE = '/api';
export const API_URL  = API_BASE;
const TIMEOUT = 90_000;
const CACHE_DURATION = 30_000; // 30s cache for deduplication

// ─── Request Deduplication Cache ─────────────────────────────────────────────
const requestCache = new Map();
const pendingRequests = new Map();

function getCacheKey(endpoint, options = {}) {
  return `${endpoint}:${JSON.stringify(options)}`;
}

function getCachedOrPending(cacheKey) {
  // Return pending request if one exists
  if (pendingRequests.has(cacheKey)) {
    return pendingRequests.get(cacheKey);
  }
  // Return cached data if fresh
  const cached = requestCache.get(cacheKey);
  if (cached && Date.now() - cached.time < CACHE_DURATION) {
    return Promise.resolve(cached.data);
  }
  return null;
}

function clearCacheFor(endpointPrefix) {
  for (const key of requestCache.keys()) {
    if (key.startsWith(endpointPrefix)) requestCache.delete(key);
  }
}

// ─── Token / User helpers ─────────────────────────────────────────────────────
export const getToken    = () => typeof window !== 'undefined' ? localStorage.getItem('lms_token')  : null;
export const setToken    = (t) => localStorage.setItem('lms_token', t);
export const removeToken = () => localStorage.removeItem('lms_token');

export const getRefreshToken    = () => typeof window !== 'undefined' ? localStorage.getItem('lms_refresh_token') : null;
export const setRefreshToken    = (t) => localStorage.setItem('lms_refresh_token', t);
export const removeRefreshToken = () => localStorage.removeItem('lms_refresh_token');

export const getUser = () => {
  if (typeof window === 'undefined') return null;
  try { const u = localStorage.getItem('lms_user'); return u ? JSON.parse(u) : null; } catch { return null; }
};
export const setUser    = (u) => localStorage.setItem('lms_user', JSON.stringify(u));
export const removeUser = () => localStorage.removeItem('lms_user');

export const wakeUpServer = () =>
  fetch(`/api/`, { signal: AbortSignal.timeout(35_000) }).catch(() => {});

// ─── Parse FastAPI errors robustly ───────────────────────────────────────────
function parseErrorDetail(detail) {
  if (!detail) return null;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    return detail.map(e => {
      const field = e.loc ? e.loc.filter(l => l !== 'body').join('.') : '';
      return field ? `${field}: ${e.msg}` : e.msg;
    }).join('; ');
  }
  if (typeof detail === 'object') return JSON.stringify(detail);
  return String(detail);
}

// ─── Token refresh (called automatically on 401) ──────────────────────────────
let _isRefreshing = false;
let _refreshQueue = [];

async function _doRefresh() {
  const refreshToken = getRefreshToken();
  if (!refreshToken) throw new Error('No refresh token');

  const res = await fetch(`${API_BASE}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh_token: refreshToken }),
    signal: AbortSignal.timeout(30_000),
  });

  if (!res.ok) {
    removeToken(); removeRefreshToken(); removeUser();
    if (typeof window !== 'undefined') window.location.href = '/login';
    throw new Error('Session expired. Please log in again.');
  }

  const data = await res.json();
  setToken(data.access_token);
  if (data.refresh_token) setRefreshToken(data.refresh_token);
  return data.access_token;
}

async function _refreshOnce() {
  if (_isRefreshing) {
    return new Promise((resolve, reject) => _refreshQueue.push({ resolve, reject }));
  }
  _isRefreshing = true;
  try {
    const token = await _doRefresh();
    _refreshQueue.forEach(p => p.resolve(token));
    return token;
  } catch (err) {
    _refreshQueue.forEach(p => p.reject(err));
    throw err;
  } finally {
    _isRefreshing = false;
    _refreshQueue = [];
  }
}

// ─── Core JSON request ────────────────────────────────────────────────────────
async function request(endpoint, options = {}) {
  const { _noCache, ...fetchOptions } = options;
  const cacheKey = getCacheKey(endpoint, fetchOptions);

  // Return cached/pending result if available (skip if _noCache)
  if (!_noCache) {
    const cached = getCachedOrPending(cacheKey);
    if (cached) return cached;
  }

  const token   = getToken();
  const headers = { 'Content-Type': 'application/json', ...fetchOptions.headers };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  // Create a new pending promise
  const promise = (async () => {
    let res;
    try {
      res = await fetch(`${API_BASE}${endpoint}`, {
        ...fetchOptions,
        headers,
        signal: AbortSignal.timeout(TIMEOUT),
      });
    } catch (err) {
      const isTimeout = err.name === 'TimeoutError' || err.name === 'AbortError';
      throw new Error(
        isTimeout
          ? 'Request timed out. The server may be waking up — please retry in a moment.'
          : 'Cannot connect. Check your internet connection and try again.'
      );
    }

    // Auto-refresh on 401 (token expired) — but not for auth endpoints themselves
    if (res.status === 401 && !endpoint.startsWith('/auth/')) {
      try {
        const newToken = await _refreshOnce();
        // Retry the original request with the new token
        res = await fetch(`${API_BASE}${endpoint}`, {
          ...fetchOptions,
          headers: { ...headers, 'Authorization': `Bearer ${newToken}` },
          signal: AbortSignal.timeout(TIMEOUT),
        });
      } catch {
        throw new Error('Session expired. Please log in again.');
      }
    }

    if (!res.ok) {
      let msg = `Server error (${res.status})`;
      try {
        const d = await res.json();
        msg = parseErrorDetail(d.detail) || msg;
      } catch { /* response wasn't JSON */ }
      throw new Error(msg);
    }

    const text = await res.text();
    if (!text || text.trim() === '') return null;
    try { return JSON.parse(text); }
    catch { throw new Error('Invalid response from server'); }
  })();

  // Track pending request to deduplicate concurrent calls
  pendingRequests.set(cacheKey, promise);

  try {
    const data = await promise;
    // Cache successful response (skip if _noCache)
    if (!_noCache) requestCache.set(cacheKey, { data, time: Date.now() });
    return data;
  } finally {
    pendingRequests.delete(cacheKey);
  }
}

// ─── File upload (multipart) ──────────────────────────────────────────────────
// Uploads go DIRECTLY to the backend — bypasses Vercel's 4.5MB serverless limit
const UPLOAD_BASE = typeof window !== 'undefined'
  ? (process.env.NEXT_PUBLIC_BACKEND_URL || 'https://lms-backend-production-e985.up.railway.app')
  : (process.env.BACKEND_URL || 'https://lms-backend-production-e985.up.railway.app');

async function uploadFile(lessonId, type, file) {
  const token = getToken();
  const headers = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const fd = new FormData();
  fd.append('file', file);

  let endpoint;
  if (type === 'video')      endpoint = `/lessons/${lessonId}/upload-video`;
  else if (type === 'pdf')   endpoint = `/lessons/${lessonId}/upload-pdf`;
  else                       endpoint = `/assignments/${lessonId}/document`;

  let res;
  try {
    res = await fetch(`${UPLOAD_BASE}${endpoint}`, {
      method: 'POST',
      headers,
      body: fd,
      signal: AbortSignal.timeout(300_000), // 5 min for large videos
    });
  } catch (err) {
    throw new Error(`Upload failed: ${err.message}`);
  }

  if (!res.ok) {
    let msg = `Upload error (${res.status})`;
    try { const d = await res.json(); msg = parseErrorDetail(d.detail) || msg; } catch {}
    throw new Error(msg);
  }

  const text = await res.text();
  if (!text || text.trim() === '') return { success: true };
  try { return JSON.parse(text); } catch { return { success: true }; }
}

// ─── Auth ─────────────────────────────────────────────────────────────────────
async function loginRequest(data) {
  const body = JSON.stringify({
    email: data.email,
    password: data.password,
  });

  let res;
  try {
    res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache',
        'Pragma': 'no-cache'
      },
      body: body,
      signal: AbortSignal.timeout(TIMEOUT),
    });
  } catch (err) {
    throw new Error('Cannot connect. Check your internet connection.');
  }

  if (!res.ok) {
    let msg = `Server error (${res.status})`;
    try { const d = await res.json(); msg = parseErrorDetail(d.detail) || msg; } catch {}
    throw new Error(msg);
  }

  const text = await res.text();
  if (!text) return null;
  try { return JSON.parse(text); } catch { throw new Error('Invalid response from server'); }
}

export const authAPI = {
  register: (data) => request('/auth/register', { method: 'POST', body: JSON.stringify(data) }),
  login: async (data) => {
    const res = await loginRequest(data);
    if (res?.access_token) {
      setToken(res.access_token);
      if (res.refresh_token) setRefreshToken(res.refresh_token);
      setUser({ name: res.name, role: res.role, id: res.id || null });
    }
    return res;
  },
  refresh: async () => {
    const refreshToken = getRefreshToken();
    if (!refreshToken) throw new Error('No refresh token');
    const res = await request('/auth/refresh', { method: 'POST', body: JSON.stringify({ refresh_token: refreshToken }) });
    if (res?.access_token) {
      setToken(res.access_token);
      if (res.refresh_token) setRefreshToken(res.refresh_token);
    }
    return res;
  },
  me:     () => request('/auth/me'),
  updateProfile: (data) => request('/auth/me', { method: 'PUT', body: JSON.stringify(data) }),
  changePassword: (data) => request('/auth/change-password', { method: 'POST', body: JSON.stringify(data) }),
  forgotPassword: (data) => request('/auth/forgot-password', { method: 'POST', body: JSON.stringify(data) }),
  resetPassword: (data) => request('/auth/reset-password', { method: 'POST', body: JSON.stringify(data) }),
  assignRole: (employeeId, role, departmentId) => request(`/auth/assign-role/${employeeId}`, { method: 'PUT', body: JSON.stringify({ role, department_id: departmentId || null }) }),
  logout: () => { removeToken(); removeRefreshToken(); removeUser(); },
};

// ─── Employees ────────────────────────────────────────────────────────────────
export const employeesAPI = {
  create:          (data)     => request('/employees/',                 { method: 'POST',   body: JSON.stringify(data) }),
  getAll:          ()         => request('/employees/'),
  getAdmins:       ()         => request('/employees/admins'),
  getById:         (id)       => request(`/employees/${id}`),
  getByDepartment: (deptId)   => request(`/employees/department/${deptId}`),
  update:          (id, data) => request(`/employees/${id}`,            { method: 'PUT',    body: JSON.stringify(data) }),
  delete:          (id)       => request(`/employees/${id}`,            { method: 'DELETE' }), // do NOT swallow — caller handles error
};

// ─── Departments ──────────────────────────────────────────────────────────────
export const departmentsAPI = {
  create:  (data)     => request('/departments/',      { method: 'POST',   body: JSON.stringify(data) }),
  getAll:  ()         => request('/departments/'),
  getById: (id)       => request(`/departments/${id}`),
  update:  (id, data) => request(`/departments/${id}`, { method: 'PUT',    body: JSON.stringify(data) }),
  delete:  (id)       => request(`/departments/${id}`, { method: 'DELETE' }),
};

// ─── Courses ──────────────────────────────────────────────────────────────────
export const coursesAPI = {
  create:          (data)     => request('/courses/', { method: 'POST', body: JSON.stringify(data) }),
  getPublished:    ()         => request('/courses/'),
  getAll:          ()         => request('/courses/all'),
  // Live backend has no /all/with_lessons — fetch /all then enrich with lessons per course
  getAllWithLessons: async () => {
    const courses = await request('/courses/all');
    return Promise.all(courses.map(async c => {
      try {
        const full = await request(`/courses/${c.id}`);
        return full;
      } catch {
        return { ...c, lessons: [] };
      }
    }));
  },
  getById:         (id)       => request(`/courses/${id}`),
  update:          (id, data) => request(`/courses/${id}`,           { method: 'PUT',    body: JSON.stringify(data) }),
  publish:         (id)       => request(`/courses/${id}/publish`,   { method: 'POST' }),
  unpublish:       (id)       => request(`/courses/${id}/unpublish`, { method: 'POST' }),
  delete:          (id)       => request(`/courses/${id}`,           { method: 'DELETE' }),
};

// ─── Lessons ──────────────────────────────────────────────────────────────────
export const lessonsAPI = {
  add:         (courseId, data) => request(`/courses/${courseId}/lessons`,  { method: 'POST', body: JSON.stringify(data) }),
  getByCourse: (courseId)       => request(`/courses/${courseId}/lessons`),
  update:      (lessonId, data) => request(`/courses/lessons/${lessonId}`,  { method: 'PUT',  body: JSON.stringify(data) }),
  delete:      (lessonId)       => request(`/courses/lessons/${lessonId}`,  { method: 'DELETE' }),
};

// ─── Files ────────────────────────────────────────────────────────────────────
export const filesAPI = {
  uploadVideo: (lessonId, file) => uploadFile(lessonId, 'video', file),
  uploadPDF:   (lessonId, file) => uploadFile(lessonId, 'pdf',   file),
  getVideoURL: (lessonId)       => request(`/lessons/${lessonId}/video`),
  getPDFURL:   (lessonId)       => request(`/lessons/${lessonId}/pdf`),
  getFiles:    (lessonId)       => request(`/lessons/${lessonId}/files`),
  deleteVideo: (lessonId)       => request(`/lessons/${lessonId}/video`, { method: 'DELETE' }),
  deletePDF:   (lessonId)       => request(`/lessons/${lessonId}/pdf`,   { method: 'DELETE' }),
};

// ─── Enrollments ─────────────────────────────────────────────────────────────
export const enrollmentsAPI = {
  enroll:          (courseId) => request('/enrollments/enroll', { method: 'POST', body: JSON.stringify({ course_id: courseId }) }).catch(() => ({})),
  assign:          (employeeId, courseId) => request('/enrollments/assign', { method: 'POST', body: JSON.stringify({ employee_id: employeeId, course_id: courseId }) }).catch(() => ({})),
  unenroll:        (courseId) => request(`/enrollments/unenroll/${courseId}`, { method: 'DELETE' }).catch(() => ({})),
  adminUnenroll:   (employeeId, courseId) => request(`/enrollments/admin/unenroll/${employeeId}/${courseId}`, { method: 'DELETE' }).catch(() => ({})),
  getMy:           () => request('/enrollments/my').catch(() => []),
  getEnrolled:     (courseId) => request(`/enrollments/course/${courseId}/employees`).catch(() => []),
  getByEmployee:   (employeeId) => request(`/enrollments/employee/${employeeId}`).catch(() => []),
  completeLesson:      (lessonId, courseId) => request(`/enrollments/complete-lesson?lesson_id=${lessonId}&course_id=${courseId}`, { method: 'POST' }).catch(() => ({})),
  checkStatus:         (courseId) => request(`/enrollments/check/${courseId}`).catch(() => ({ enrolled: false, has_certificate: false, progress_pct: 0 })),
  updateVideoProgress: (lessonId, courseId, watchedSeconds) => request(`/enrollments/video-progress?lesson_id=${lessonId}&course_id=${courseId}&watched_seconds=${watchedSeconds}`, { method: 'PUT' }).catch(() => ({})),
  // Enrollment requests
  requestEnrollment:  (courseId) => request('/enrollments/request', { method: 'POST', body: JSON.stringify({ course_id: courseId }) }),
  getMyRequests:      () => request('/enrollments/requests/my').catch(() => []),
  getAllRequests:      () => request('/enrollments/requests/all').catch(() => []),
  approveRequest:     (id) => request(`/enrollments/requests/${id}/approve`, { method: 'POST' }),
  rejectRequest:      (id) => request(`/enrollments/requests/${id}/reject`,  { method: 'POST' }),
};


export const mockAssignments = [
  { id: 1, title: 'React Final Project', course: 'Advanced React Patterns', status: 'due_today', due: '2026-03-26T23:59:00Z', points: 100 },
  { id: 2, title: 'K8s Cluster Setup', course: 'Kubernetes Foundations', status: 'overdue', due: '2026-03-20T23:59:00Z', points: 50 },
  { id: 3, title: 'CSS Grid Challenge', course: 'Advanced CSS Techniques', status: 'graded', due: '2026-03-15T23:59:00Z', points: 20 }
];

export const assignmentsAPI = {
  create:         (data) => request('/assignments/', { method: 'POST', body: JSON.stringify(data) }).catch(() => ({})),
  getAll:         () => request('/assignments/all').catch(() => []),
  getMy:          () => request('/assignments/my').catch(() => []),
  getByCourse:    (courseId) => request(`/assignments/course/${courseId}`).catch(() => []),
  getById:        (id) => request(`/assignments/${id}`).catch(() => null),
  update:         (id, data) => request(`/assignments/${id}`, { method: 'PUT', body: JSON.stringify(data) }).catch(() => ({})),
  delete:         (id) => request(`/assignments/${id}`, { method: 'DELETE' }).catch(() => ({})),
  submit:         (id, text) => request(`/assignments/${id}/submit`, { method: 'POST', body: JSON.stringify({ submission_text: text }) }).catch(() => ({})),
  getSubmissions: (id) => request(`/assignments/${id}/submissions`).catch(() => []),
  grade:          (id, employeeId, grade, feedback) => request(`/assignments/${id}/grade/${employeeId}`, { method: 'POST', body: JSON.stringify({ grade, feedback }) }).catch(() => ({})),
  uploadDocument: (id, file) => uploadFile(id, 'assignment', file)
};

// ─── Certificates ─────────────────────────────────────────────────────────────
export const mockCertificates = [
  { id: 1, title: 'React Professional Cert', course: 'Advanced React Patterns', status: 'issued', issuedAt: '2026-02-15T00:00:00Z', credentialId: 'CERT-REACT-9921', progress: 100 },
  { id: 2, title: 'K8s Base Cert', course: 'Kubernetes Foundations', status: 'in_progress', progress: 85 }
];

export const certificatesAPI = {
  getMy:    () => request('/certificates/my').catch(() => []),
  getAll:   () => request('/certificates/all').catch(() => []),
  issue:    (employeeId, courseId) => request(`/certificates/issue/${employeeId}/${courseId}`, { method: 'POST' }).catch(() => ({})),
  generate: (courseId) => request(`/certificates/generate/${courseId}`, { method: 'POST' }).catch(() => ({})),
  get:      (id) => request(`/certificates/${id}`).catch(() => null),
  revoke:   (id) => request(`/certificates/${id}`, { method: 'DELETE' }).catch(() => ({})),
  download: (id) => Promise.resolve({ url: `/api/certificates/download/${id}` })
};

export const mockMessages = [
  { id: 1, from: 'Alice Admin', role: 'HR Manager', message: 'Hello! Please complete your onboarding course.', time: '10:00 AM', avatar: 'AA', unread: true },
  { id: 2, from: 'Bob Manager', role: 'Engineering Lead', message: 'Great job on finishing the React deep dive!', time: 'Yesterday', avatar: 'BM', unread: false }
];

export const messagesAPI = {
  getAll:         () => request('/messages/').catch(() => []),
  send:           (receiverId, content) => request('/messages/', { method: 'POST', body: JSON.stringify({ receiver_id: receiverId, content }) }).catch(() => ({})),
  markRead:       (id) => request(`/messages/${id}/read`, { method: 'PUT' }).catch(() => ({})),
  markThreadRead: (senderId) => request(`/messages/read-thread/${senderId}`, { method: 'PUT' }).catch(() => ({})),
};

// ─── Doubts ───────────────────────────────────────────────────────────────────
export const doubtsAPI = {
  getByLesson: (lessonId) => request(`/doubts/lesson/${lessonId}`),
  ask:         (lessonId, question) => request(`/doubts/lesson/${lessonId}`, { method: 'POST', body: JSON.stringify({ question }) }),
  answer:      (doubtId, answer) => request(`/doubts/${doubtId}/answer`, { method: 'POST', body: JSON.stringify({ answer }) }),
};

// ─── Quizzes ──────────────────────────────────────────────────────────────────
export const quizzesAPI = {
  create:      (lessonId, data) => request(`/quizzes/lesson/${lessonId}`, { method: 'POST', body: JSON.stringify(data) })
    .then(res => { clearCacheFor(`/quizzes/lesson/${lessonId}`); return res; }),
  getByLesson: (lessonId) => request(`/quizzes/lesson/${lessonId}`, { _noCache: true }).catch(() => null),
  delete:      (lessonId) => request(`/quizzes/lesson/${lessonId}`, { method: 'DELETE' }).catch(() => ({})),
  submit:      (quizId, answers) => request(`/quizzes/${quizId}/submit`, { method: 'POST', body: JSON.stringify({ answers }) }).catch(() => ({})),
  getAttempts: (quizId) => request(`/quizzes/${quizId}/attempts`).catch(() => []),
};

// ─── Mock Data for features not in backend yet (Live Classes, Leaderboard, Study Groups)
export const mockLiveClasses = [];
export const liveClassesAPI = {
  getAll:      () => request('/live-classes/').catch(() => []),
  getMy:       () => request('/live-classes/my').catch(() => []),
  getById:     (id) => request(`/live-classes/${id}`).catch(() => null),
  create:      (data) => request('/live-classes/', { method: 'POST', body: JSON.stringify(data) }),
  update:      (id, data) => request(`/live-classes/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  delete:      (id) => request(`/live-classes/${id}`, { method: 'DELETE' }),
  getAudience: (id) => request(`/live-classes/${id}/audience`).catch(() => []),
};

export const leaderboardAPI = {
  getAll:    () => request('/leaderboard/').catch(() => []),
  getMyRank: () => request('/leaderboard/me').catch(() => null),
};

export const mockStudyGroups = [
  { id: 1, name: 'Frontend Dev Squad', course: 'React Advanced', members: 8, maxMembers: 10, nextSession: '2026-03-22', avatar: 'FD', joined: true }
];
export const studyGroupsAPI = {
  getAll: () => Promise.resolve(mockStudyGroups),
  join: () => Promise.resolve({ success: true })
};

export const mockProgress = [
  { courseId: 'c1', title: 'Kubernetes Foundations', progress: 85, lessons: 12, completed: 10, watchedMinutes: 320, totalMinutes: 400, lastAccessed: '2026-03-22T10:00:00Z', thumbnail: 'https://images.unsplash.com/photo-1667372393119-3d4c48d07fc9?w=600&q=80' },
  { courseId: 'c2', title: 'Advanced React Patterns', progress: 40, lessons: 8, completed: 3, watchedMinutes: 120, totalMinutes: 300, lastAccessed: '2026-03-21T15:30:00Z', thumbnail: 'https://images.unsplash.com/photo-1633356122544-f134324a6cee?w=600&q=80' },
  { courseId: 'c3', title: 'System Design Interview', progress: 10, lessons: 20, completed: 2, watchedMinutes: 45, totalMinutes: 450, lastAccessed: '2026-03-20T09:15:00Z', thumbnail: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=600&q=80' }
];

export const progressAPI = {
  getMy: async () => {
    // Adapter mapping our enrollment backend to old frontend progress mock structure
    const data = await enrollmentsAPI.getMy();
    return data.map(e => ({
      courseId: e.course_id,
      title: e.course?.title || '',
      progress: e.progress_pct,
      lessons: e.course?.lessons?.length || 0,
      completed: Math.round((e.progress_pct / 100) * (e.course?.lessons?.length || 0)),
      watchedMinutes: e.lesson_progress?.reduce((s, lp) => s + (lp.watched_seconds / 60), 0) || 0,
      totalMinutes: e.course?.lessons?.reduce((s, l) => s + (l.duration_minutes || 0), 0) || 0,
      lastAccessed: e.completed_at || e.enrolled_at || new Date().toISOString()
    }));
  }
};

export const notificationsAPI = {
  getAll: () => request('/notifications').catch(() => []),
  markRead: (id) => Promise.resolve(),
};

// ─── Activity ─────────────────────────────────────────────────────────────────
export const activityAPI = {
  getRecent: (limit = 20, type = null) => {
    const params = new URLSearchParams({ limit });
    if (type) params.append('type', type);
    return request(`/activity/recent?${params.toString()}`).catch(() => []);
  },
};

// ─── Role helpers ─────────────────────────────────────────────────────────────
export const ROLES = { SUPER_ADMIN: 'super_admin', HR_ADMIN: 'hr_admin', MANAGER: 'manager', EMPLOYEE: 'employee' };
export const isSuperAdmin         = (role) => role === 'super_admin';
export const isHROrAbove          = (role) => ['super_admin', 'hr_admin'].includes(role);
export const isManager            = (role) => role === 'manager';
export const isManagerOrAbove     = (role) => ['super_admin', 'hr_admin', 'manager'].includes(role);

/**
 * Dynamic permission helpers — read from the cached role_permissions table.
 * Fall back to hardcoded logic when cache is empty (e.g. first load).
 * Super admin always returns true.
 */
function _dynCan(role, resource, action, fallback) {
  if (role === 'super_admin') return true;
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem('lms_role_permissions');
    if (!raw) return fallback;
    const { role: cachedRole, data } = JSON.parse(raw);
    if (cachedRole !== role || !Array.isArray(data)) return fallback;
    const perm = data.find(p => p.resource === resource);
    if (!perm) return false;
    return perm[`can_${action}`] === true;
  } catch {
    return fallback;
  }
}

// Courses
export const canManageCourses     = (role) => _dynCan(role, 'courses',     'create', ['super_admin','hr_admin'].includes(role));
export const canAssignCourses     = (role) => _dynCan(role, 'enrollments', 'create', ['super_admin','hr_admin','manager'].includes(role));

// Employees
export const canManageEmployees   = (role) => _dynCan(role, 'users', 'create', ['super_admin','hr_admin'].includes(role));
export const canViewEmployees     = (role) => _dynCan(role, 'users', 'view',   ['super_admin','hr_admin','manager'].includes(role));

// Departments
export const canManageDepartments = (role) => _dynCan(role, 'departments', 'create', ['super_admin','hr_admin'].includes(role));
export const canViewDepartments   = (role) => _dynCan(role, 'departments', 'view',   ['super_admin','hr_admin','manager'].includes(role));

// Enrollments
export const canAssignEnrollments = (role) => _dynCan(role, 'enrollments', 'create', ['super_admin','hr_admin','manager'].includes(role));

// Quizzes & Assignments
export const canManageQuizzes     = (role) => _dynCan(role, 'assignments', 'create', ['super_admin','hr_admin'].includes(role));
export const canManageAssignments = (role) => _dynCan(role, 'assignments', 'create', ['super_admin','hr_admin'].includes(role));

// Certificates
export const canManageCertificates = (role) => _dynCan(role, 'certificates', 'create', ['super_admin','hr_admin'].includes(role));

export const getRoleLabel         = (role) => ({ super_admin: 'Super Admin', hr_admin: 'HR Admin', manager: 'Manager', employee: 'Employee' }[role] || role);

// ─── Role Permissions (super admin only to manage; all roles to read their own) ─
export const rolePermissionsAPI = {
  getAll:         ()                  => request('/role-permissions/all').catch(() => []),
  getMy:          ()                  => request('/role-permissions/my').catch(() => []),
  update:         (role, resource, d) => request(`/role-permissions/${role}/${resource}`, { method: 'PATCH', body: JSON.stringify(d) }),
  bulkUpdate:     (role, d)           => request(`/role-permissions/${role}/bulk`, { method: 'PUT', body: JSON.stringify(d) }),
  resetDefaults:  (role)              => request(`/role-permissions/reset${role ? `?role=${role}` : ''}`, { method: 'POST' }),
};

// ─── Auto-Assign Rules (super admin + hr admin) ────────────────────────────────
export const autoAssignAPI = {
  getRules:    ()           => request('/auto-assign/rules').catch(() => []),
  addRule:     (data)       => request('/auto-assign/rules', { method: 'POST', body: JSON.stringify(data) }),
  deleteRule:  (id)         => request(`/auto-assign/rules/${id}`, { method: 'DELETE' }),
  toggleRule:  (id)         => request(`/auto-assign/rules/${id}/toggle`, { method: 'PATCH' }),
};

// ─── SMTP Settings (super admin only) ─────────────────────────────────────────
export const smtpAPI = {
  get:    ()      => request('/settings/smtp'),
  save:   (data)  => request('/settings/smtp', { method: 'PUT',    body: JSON.stringify(data) }),
  delete: ()      => request('/settings/smtp', { method: 'DELETE' }),
  test:   (email) => request('/settings/smtp/test', { method: 'POST', body: JSON.stringify({ to_email: email }) }),
};
