import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { FiBookOpen, FiSearch } from 'react-icons/fi';
import { getToken, getUser, enrollmentsAPI } from '../../lib/api';
import { Layout, Loading, EmptyState, SearchBar, Tabs } from '../../components/components';
import CourseModernCard from '../../components/CourseModernCard';

export default function MyCourses() {
  const router = useRouter();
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
    id:           e.course_id,
    title:        e.course?.title        || `Course #${e.course_id}`,
    description:  e.course?.description  || '',
    category:     e.course?.category     || '',
    thumbnail_url:e.course?.thumbnail_url,
    progress:     e.progress_pct         || 0,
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
      list = list.filter(c =>
        c.title.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q)
      );
    }
    return list;
  })();

  const tabs = [
    { id: 'all',         label: 'All Courses',  count: normalized.length },
    { id: 'in_progress', label: 'In Progress',  count: inProgress.length },
    { id: 'completed',   label: 'Completed',    count: completed.length  },
    { id: 'not_started', label: 'Not Started',  count: notStarted.length },
  ];

  return (
    <Layout>
      {loading ? <Loading /> : (
        <>
          <div className="page-header-block">
            <div className="page-header-left">
              <h1 className="page-header-title">My Courses</h1>
              <p className="page-header-desc">Track your enrolled learning paths.</p>
            </div>
            <div className="page-header-right">
              <Tabs tabs={tabs} active={tab} onChange={setTab} />
              <SearchBar value={search} onChange={setSearch} placeholder="Search courses…" />
            </div>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={<FiBookOpen size={28} />}
              title={normalized.length === 0 ? 'No enrolled courses yet' : 'No courses match your filter'}
              description={
                normalized.length === 0
                  ? 'Visit the Explore page to browse available courses and request enrollment.'
                  : 'Try a different filter or search term.'
              }
              action={normalized.length === 0 ? (
                <button className="btn btn-primary" onClick={() => router.push('/employee/explore')}>
                  Explore Courses
                </button>
              ) : null}
            />
          ) : (
            <div className="grid-3">
              {filtered.map(course => (
                <CourseModernCard 
                  key={course.id}
                  course={course} 
                  progress={course.progress} 
                  onClick={() => router.push(`/courses/${course.id}`)}
                />
              ))}
            </div>
          )}
        </>
      )}
    </Layout>
  );
}
