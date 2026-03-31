import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { FiCompass, FiSearch, FiBookOpen, FiCheckCircle } from 'react-icons/fi';
import { getToken, getUser, coursesAPI, enrollmentsAPI } from '../../lib/api';
import { Layout, Loading, EmptyState } from '../../components/components';

const CATEGORIES = ['All', 'MFT', 'ServiceNow', 'SAP', 'Frontend', 'Backend', 'UI/UX', 'AWS', 'Testing', 'HR', 'Other'];

export default function Explore() {
  const router = useRouter();
  const [courses, setCourses]         = useState([]);
  const [enrolledIds, setEnrolledIds] = useState(new Set());
  const [search, setSearch]           = useState('');
  const [category, setCategory]       = useState('All');
  const [loading, setLoading]         = useState(true);

  useEffect(() => {
    if (!getToken()) { router.push('/login'); return; }
    const u = getUser();
    if (u?.role !== 'employee') { router.push('/dashboard'); return; }
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [all, enrolled] = await Promise.all([
        coursesAPI.getPublished().catch(() => []),
        enrollmentsAPI.getMy().catch(() => []),
      ]);
      setCourses(Array.isArray(all) ? all : []);
      setEnrolledIds(new Set((Array.isArray(enrolled) ? enrolled : []).map(e => e.course_id)));
    } finally {
      setLoading(false);
    }
  };

  const filtered = courses.filter(c => {
    const q = search.toLowerCase();
    const matchSearch   = !search || c.title.toLowerCase().includes(q) || (c.description || '').toLowerCase().includes(q);
    const matchCategory = category === 'All' || (c.category || '').toLowerCase() === category.toLowerCase();
    return matchSearch && matchCategory;
  });

  return (
    <Layout>
      {loading ? <Loading /> : (
        <>
          {/* Header */}
          <div className="page-header-block">
            <div className="page-header-left">
              <h1 className="page-header-title">Explore Courses</h1>
              <p className="page-header-desc">
                Discover all available courses. Request enrollment to start learning.
              </p>
            </div>
          </div>

          {/* Search bar */}
          <div className="explore-hero">
            <div className="explore-search-wrap">
              <FiSearch size={20} color="var(--text-dim)" />
              <input
                className="explore-search-input"
                placeholder="Search for courses, skills, topics…"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
          </div>

          {/* Category chips */}
          <div className="explore-categories">
            {CATEGORIES.map(cat => (
              <button
                key={cat}
                className={`category-chip ${category === cat ? 'active' : ''}`}
                onClick={() => setCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Results count */}
          <div className="section-heading" style={{ marginBottom: 16 }}>
            <h2>{filtered.length} Course{filtered.length !== 1 ? 's' : ''} Available</h2>
            {enrolledIds.size > 0 && (
              <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                You are enrolled in <strong style={{ color: 'var(--green)' }}>{enrolledIds.size}</strong> of these
              </span>
            )}
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={<FiBookOpen size={28} />}
              title="No courses found"
              description="Try searching for something else or clear the category filter."
            />
          ) : (
            <div className="grid-3">
              {filtered.map(c => {
                const isEnrolled = enrolledIds.has(c.id);
                const hue = (c.id * 67) % 360;
                return (
                  <div
                    key={c.id}
                    className="course-card-new"
                    style={{ cursor: 'pointer' }}
                    onClick={() => router.push(`/courses/${c.id}`)}
                  >
                    {/* Thumbnail */}
                    <div
                      className="course-thumb-new"
                      style={{ background: c.thumbnail_url ? undefined : `linear-gradient(135deg, hsl(${hue},65%,88%), hsl(${hue + 40},55%,82%))` }}
                    >
                      {c.thumbnail_url
                        ? <img src={c.thumbnail_url} alt={c.title} className="course-thumb-img" />
                        : <span className="course-thumb-letter-new" style={{ color: `hsl(${hue},55%,45%)` }}>
                            {c.title.charAt(0).toUpperCase()}
                          </span>
                      }
                      {/* Enrolled badge */}
                      {isEnrolled && (
                        <div style={{
                          position: 'absolute', top: 10, right: 10,
                          background: 'var(--green)', color: '#fff',
                          fontSize: '0.7rem', fontWeight: 700,
                          padding: '3px 10px', borderRadius: 99,
                          display: 'flex', alignItems: 'center', gap: 4,
                        }}>
                          <FiCheckCircle size={11} /> Enrolled
                        </div>
                      )}
                      {!c.is_published && (
                        <div className="course-draft-badge">Draft</div>
                      )}
                    </div>

                    {/* Body */}
                    <div className="course-card-body">
                      {c.category && (
                        <div className="course-category-tag">{c.category}</div>
                      )}
                      <div className="course-card-title">{c.title}</div>
                      {c.description && (
                        <div className="course-card-desc">{c.description}</div>
                      )}

                      <div className="course-card-meta">
                        <span className="course-lesson-count">
                          <FiBookOpen size={12} style={{ marginRight: 4 }} />
                          {(c.lessons?.length ?? c.lesson_count ?? 0)} lesson{(c.lessons?.length ?? c.lesson_count ?? 0) !== 1 ? 's' : ''}
                        </span>
                        <button
                          className={isEnrolled ? 'btn btn-success btn-sm' : 'btn btn-primary btn-sm'}
                          onClick={e => { e.stopPropagation(); router.push(`/courses/${c.id}`); }}
                          style={{ padding: '5px 14px', fontSize: '0.78rem' }}
                        >
                          {isEnrolled ? 'Continue' : 'View Course'}
                        </button>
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
