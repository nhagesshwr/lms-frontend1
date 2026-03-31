import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { FiBookOpen, FiPlay, FiCheck, FiLink, FiFileText, FiMonitor } from 'react-icons/fi';
import { getToken, getUser, enrollmentsAPI } from '../../lib/api';
import { Layout, Loading, EmptyState, SearchBar, Tabs } from '../../components/components';

export default function MyCourses() {
  const router  = useRouter();
  const [enrollments, setEnrollments] = useState([]);
  const [search, setSearch]           = useState('');
  const [tab, setTab]                 = useState('all');
  const [loading, setLoading]         = useState(true);

  useEffect(() => {
    if (!getToken()) { router.push('/login'); return; }
    const u = getUser();
    if (u?.role !== 'employee') { router.push('/dashboard'); return; }
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const data = await enrollmentsAPI.getMy();
      setEnrollments(Array.isArray(data) ? data : []);
    } catch {
      setEnrollments([]);
    } finally {
      setLoading(false);
    }
  };

  const normalized = enrollments.map(e => ({
    enrollmentId: e.id,
    courseId:     e.course_id,
    title:        e.course?.title        || `Course #${e.course_id}`,
    description:  e.course?.description  || 'Embark on a journey to master this subject with our expert-led content.',
    category:     e.course?.category     || '',
    thumbnail:    e.course?.thumbnail_url,
    lessons:      e.course?.lessons      || [],
    progress:     e.progress_pct         || 0,
    enrolledAt:   e.enrolled_at,
  }));

  const inProgress = normalized.filter(c => c.progress > 0 && c.progress < 100);
  const completed  = normalized.filter(c => c.progress >= 100);
  const notStarted = normalized.filter(c => c.progress === 0);

  const filtered = (() => {
    let list =
      tab === 'in_progress' ? inProgress :
      tab === 'completed'   ? completed  :
      tab === 'not_started' ? notStarted :
      normalized;
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(c => c.title.toLowerCase().includes(q) || c.description.toLowerCase().includes(q));
    }
    return list;
  })();

  const tabs = [
    { id: 'all',         label: 'All',         count: normalized.length },
    { id: 'in_progress', label: 'In Progress',  count: inProgress.length },
    { id: 'completed',   label: 'Completed',    count: completed.length  },
    { id: 'not_started', label: 'Not Started',  count: notStarted.length },
  ];

  return (
    <Layout>
      <style>{`
        .mc-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 24px; }
        @media(max-width:1200px) { .mc-grid { grid-template-columns: repeat(2,1fr); } }
        @media(max-width:700px)  { .mc-grid { grid-template-columns: 1fr; } }

        /* Card */
        .mc-card {
          background: #fff;
          border-radius: 20px;
          box-shadow: 0 2px 16px rgba(0,0,0,0.06);
          overflow: hidden;
          cursor: pointer;
          transition: transform 0.22s ease, box-shadow 0.22s ease;
          border: 1px solid rgba(0,0,0,0.06);
          display: flex;
          flex-direction: column;
        }
        .mc-card:hover {
          transform: translateY(-5px);
          box-shadow: 0 12px 40px rgba(99,82,241,0.14);
        }

        /* Visual area on top */
        .mc-card-visual {
          position: relative;
          height: 190px;
          background: #f4f5f9;
          overflow: hidden;
          flex-shrink: 0;
        }
        .mc-card-visual.gradient-purple { background: linear-gradient(135deg,#7c6ef7 0%,#a78bfa 100%); }
        .mc-card-visual.gradient-blue   { background: linear-gradient(135deg,#60a5fa 0%,#818cf8 100%); }
        .mc-card-visual.gradient-done   { background: linear-gradient(135deg,#34d399 0%,#10b981 100%); }

        /* Circle blobs decoration */
        .mc-visual-blob {
          position: absolute;
          border-radius: 50%;
          background: rgba(255,255,255,0.18);
        }

        /* Floating lesson chips */
        .mc-chip {
          position: absolute;
          background: rgba(255,255,255,0.92);
          backdrop-filter: blur(8px);
          border-radius: 10px;
          padding: 6px 12px;
          display: flex;
          align-items: center;
          gap: 7px;
          font-size: 0.75rem;
          font-weight: 600;
          color: #1a1a2e;
          box-shadow: 0 4px 14px rgba(0,0,0,0.10);
          white-space: nowrap;
        }
        .mc-chip-icon {
          width: 22px; height: 22px;
          border-radius: 6px;
          background: #f1f5f9;
          display: flex; align-items: center; justify-content: center;
          flex-shrink: 0;
        }
        .mc-chip-sub { font-size: 0.65rem; font-weight: 500; color: #888; margin-top: 1px; }

        /* Quiz badge */
        .mc-quiz-badge {
          position: absolute;
          background: rgba(255,255,255,0.88);
          backdrop-filter: blur(8px);
          border-radius: 10px;
          padding: 5px 10px;
          font-size: 0.7rem;
          font-weight: 600;
          color: #1a1a2e;
          box-shadow: 0 4px 14px rgba(0,0,0,0.10);
          display: flex; align-items: center; gap: 5px;
        }
        .mc-quiz-dot { width: 8px; height: 8px; border-radius: 50%; background: #10b981; }

        /* Action button floating */
        .mc-action-btn {
          position: absolute;
          left: 50%; top: 50%;
          transform: translate(-50%, -50%);
          background: linear-gradient(135deg, #7c6ef7, #5b4ff5);
          color: #fff;
          border: none;
          border-radius: 999px;
          padding: 11px 28px;
          font-size: 0.9rem;
          font-weight: 700;
          cursor: pointer;
          display: flex; align-items: center; gap: 9px;
          box-shadow: 0 8px 24px rgba(99,82,241,0.4);
          transition: transform 0.18s ease, box-shadow 0.18s ease;
          z-index: 2;
          white-space: nowrap;
        }
        .mc-action-btn:hover { transform: translate(-50%,-50%) scale(1.05); box-shadow: 0 12px 32px rgba(99,82,241,0.55); }
        .mc-action-btn-icon {
          width: 22px; height: 22px; border-radius: 6px;
          background: rgba(255,255,255,0.22);
          display: flex; align-items: center; justify-content: center;
        }

        /* Card body */
        .mc-card-body { padding: 20px 22px 22px; display: flex; flex-direction: column; gap: 6px; flex: 1; }
        .mc-card-title { font-size: 1.15rem; font-weight: 800; color: #0f172a; line-height: 1.25; }
        .mc-card-desc  { font-size: 0.82rem; color: #64748b; line-height: 1.55;
          display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }

        /* Progress row */
        .mc-progress-row { display: flex; align-items: center; justify-content: space-between; margin-top: auto; padding-top: 14px; border-top: 1px solid #f1f5f9; }
        .mc-progress-label { font-size: 0.78rem; font-weight: 600; color: #94a3b8; }
        .mc-progress-pct   { font-size: 0.9rem; font-weight: 800; color: #7c6ef7; }
        .mc-progress-bar-wrap { width: 100%; height: 5px; background: #eef2ff; border-radius: 5px; overflow: hidden; margin-top: 8px; }
        .mc-progress-bar-fill { height: 100%; border-radius: 5px; transition: width 0.7s ease; }
      `}</style>

      {loading ? <Loading /> : (
        <>
          <div className="page-header-block">
            <div className="page-header-left">
              <h1 className="page-header-title">My Courses</h1>
              <p className="page-header-desc">
                {normalized.length > 0
                  ? `You're enrolled in ${normalized.length} course${normalized.length !== 1 ? 's' : ''}.`
                  : 'Your enrolled courses will appear here.'}
              </p>
            </div>
            <div className="page-header-right">
              <Tabs tabs={tabs} active={tab} onChange={setTab} />
              <SearchBar value={search} onChange={setSearch} placeholder="Search my courses…" />
            </div>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={<FiBookOpen size={28} />}
              title={normalized.length === 0 ? 'No enrolled courses yet' : 'No courses match your filter'}
              description={normalized.length === 0
                ? 'Visit Explore to browse available courses and request enrollment.'
                : 'Try a different filter or search term.'}
              action={normalized.length === 0 ? (
                <button className="btn btn-primary" onClick={() => router.push('/employee/explore')}>
                  Explore Courses
                </button>
              ) : null}
            />
          ) : (
            <div className="mc-grid">
              {filtered.map((course, idx) => {
                const pct        = Math.round(course.progress);
                const isDone     = pct >= 100;
                const isStarted  = pct > 0 && pct < 100;
                const totalL     = course.lessons.length;
                const completedL = Math.round((pct / 100) * totalL);
                const nextLesson = course.lessons[completedL] || course.lessons[0];
                const hue        = (course.courseId * 53) % 360;

                // Alternate visual gradient style
                const visualClass = isDone ? 'gradient-done' : idx % 3 === 0 ? 'gradient-purple' : idx % 3 === 1 ? 'gradient-blue' : '';
                const isColored   = isDone || idx % 3 <= 1;

                const btnLabel = isDone ? 'Review' : isStarted ? 'Continue' : 'Start';

                return (
                  <div key={course.enrollmentId} className="mc-card" onClick={() => router.push(`/courses/${course.courseId}`)}>
                    {/* ── Visual top area ── */}
                    <div className={`mc-card-visual ${visualClass}`}>
                      {/* Decoration blobs */}
                      <div className="mc-visual-blob" style={{ width:120,height:120, top:-30, right:-30, opacity: isColored ? 0.3 : 0.5, background: isColored ? 'rgba(255,255,255,0.2)' : `hsl(${hue},70%,88%)` }} />
                      <div className="mc-visual-blob" style={{ width:70,height:70, bottom:-10, left:20, opacity: isColored ? 0.2 : 0.4, background: isColored ? 'rgba(255,255,255,0.15)' : `hsl(${hue+40},60%,80%)` }} />

                      {/* Top-left chip: current/next lesson title */}
                      {nextLesson && (
                        <div className="mc-chip" style={{ top: 18, left: 18 }}>
                          <div className="mc-chip-icon" style={{ color: isColored ? '#7c6ef7' : `hsl(${hue},55%,45%)` }}>
                            <FiFileText size={12} />
                          </div>
                          <div>
                            <div>{nextLesson.title?.length > 16 ? nextLesson.title.slice(0,16)+'…' : nextLesson.title}</div>
                            <div className="mc-chip-sub">Draft · {new Date().toLocaleDateString('en-US',{month:'short',day:'numeric'})}</div>
                          </div>
                        </div>
                      )}

                      {/* Top-right icon chip */}
                      <div style={{ position:'absolute', top:18, right:18, background:'rgba(255,255,255,0.88)', backdropFilter:'blur(8px)', borderRadius:10, padding:'7px', boxShadow:'0 4px 14px rgba(0,0,0,0.10)', display:'flex', alignItems:'center', justifyContent:'center' }}>
                        <FiMonitor size={16} color={isColored ? '#7c6ef7' : `hsl(${hue},55%,45%)`} />
                      </div>

                      {/* Bottom-left icon chips (decorative, simulating floating file icons) */}
                      <div className="mc-chip" style={{ bottom:48, left:18, fontSize:'0.68rem', padding:'5px 10px' }}>
                        <FiFileText size={12} color="#94a3b8" />
                      </div>
                      <div className="mc-chip" style={{ bottom:18, left:18, fontSize:'0.68rem', padding:'5px 10px' }}>
                        <FiLink size={12} color="#94a3b8" />
                      </div>

                      {/* Quiz unlocked badge */}
                      <div className="mc-quiz-badge" style={{ bottom:18, right:18 }}>
                        <div className="mc-quiz-dot" />
                        <div>
                          <div style={{fontSize:'0.72rem',fontWeight:700}}>Final Quiz</div>
                          <div style={{fontSize:'0.62rem',color:'#94a3b8'}}>Unlocked</div>
                        </div>
                      </div>

                      {/* Central CTA button */}
                      <button
                        className="mc-action-btn"
                        onClick={e => { e.stopPropagation(); router.push(`/courses/${course.courseId}`); }}
                      >
                        <div className="mc-action-btn-icon">
                          {isDone ? <FiCheck size={12} /> : <FiPlay size={12} style={{ marginLeft:1 }} />}
                        </div>
                        {btnLabel}
                      </button>
                    </div>

                    {/* ── Card body ── */}
                    <div className="mc-card-body">
                      <div className="mc-card-title">{course.title}</div>
                      <div className="mc-card-desc">{course.description}</div>

                      <div className="mc-progress-row">
                        <span className="mc-progress-label">Progress</span>
                        <span className="mc-progress-pct" style={{ color: isDone ? '#10b981' : '#7c6ef7' }}>{pct}%</span>
                      </div>
                      <div className="mc-progress-bar-wrap">
                        <div
                          className="mc-progress-bar-fill"
                          style={{
                            width: `${pct}%`,
                            background: isDone
                              ? 'linear-gradient(90deg,#10b981,#34d399)'
                              : 'linear-gradient(90deg,#7c6ef7,#a78bfa)',
                          }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </Layout>
  );
}
