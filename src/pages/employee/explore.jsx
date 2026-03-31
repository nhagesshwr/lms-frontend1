import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { FiSearch, FiBookOpen } from 'react-icons/fi';
import { getToken, getUser, coursesAPI, enrollmentsAPI } from '../../lib/api';
import { Layout, Loading, EmptyState } from '../../components/components';
import CourseModernCard from '../../components/CourseModernCard';

const CATEGORIES = ['All', 'MFT', 'ServiceNow', 'SAP', 'Frontend', 'Backend', 'UI/UX', 'AWS', 'Testing', 'HR', 'Other'];

export default function Explore() {
  const router = useRouter();
  const [courses, setCourses]         = useState([]);
  const [enrolledMap, setEnrolledMap] = useState({});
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
      
      const map = {};
      if (Array.isArray(enrolled)) {
        enrolled.forEach(e => {
          map[e.course_id] = e.progress_pct || 0;
        });
      }
      setEnrolledMap(map);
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
          <div className="page-header-block">
            <h1 className="page-header-title">Explore</h1>
            <p className="page-header-desc">Discover new courses and expand your skills.</p>
          </div>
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

          <div className="section-heading" style={{ marginBottom: 16 }}>
            <h2>{filtered.length} Course{filtered.length !== 1 ? 's' : ''} Available</h2>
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
                const progress = enrolledMap[c.id];
                return (
                  <CourseModernCard 
                    key={c.id}
                    course={c}
                    progress={progress} // will be undefined if not enrolled
                    onClick={() => router.push(`/courses/${c.id}`)}
                  />
                );
              })}
            </div>
          )}
        </>
      )}
    </Layout>
  );
}
