import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import {
  FiCheck, FiX, FiClock, FiBookOpen, FiUser, FiRefreshCw,
} from 'react-icons/fi';
import { getToken, getUser, enrollmentsAPI, isHROrAbove } from '../../lib/api';
import { Layout, Loading, Badge, useToast, EmptyState, Tabs } from '../../components/components';

function statusBadge(status) {
  if (status === 'approved') return <Badge color="green">Approved</Badge>;
  if (status === 'rejected') return <Badge color="red">Rejected</Badge>;
  return <Badge color="blue">Pending</Badge>;
}

export default function EnrollmentRequests() {
  const router = useRouter();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [acting, setActing]     = useState(null); // id being approved/rejected
  const [tab, setTab]           = useState('pending');
  const { showToast, ToastComponent } = useToast();

  useEffect(() => {
    if (!getToken()) { router.push('/login'); return; }
    const u = getUser();
    if (!isHROrAbove(u?.role)) { router.push('/dashboard'); return; }
    load();
  }, []);

  const load = async () => {
    setLoading(true);
    try {
      const data = await enrollmentsAPI.getAllRequests();
      setRequests(Array.isArray(data) ? data : []);
    } catch {
      showToast('Failed to load requests', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (req) => {
    setActing(req.id);
    try {
      await enrollmentsAPI.approveRequest(req.id);
      showToast(`Approved: ${req.employee_name} → ${req.course_title}`);
      setRequests(prev => prev.map(r => r.id === req.id ? { ...r, status: 'approved' } : r));
    } catch (e) {
      showToast(e.message || 'Approve failed', 'error');
    } finally {
      setActing(null);
    }
  };

  const handleReject = async (req) => {
    setActing(req.id);
    try {
      await enrollmentsAPI.rejectRequest(req.id);
      showToast(`Rejected: ${req.employee_name} → ${req.course_title}`, 'warning');
      setRequests(prev => prev.map(r => r.id === req.id ? { ...r, status: 'rejected' } : r));
    } catch (e) {
      showToast(e.message || 'Reject failed', 'error');
    } finally {
      setActing(null);
    }
  };

  const pending  = requests.filter(r => r.status === 'pending');
  const approved = requests.filter(r => r.status === 'approved');
  const rejected = requests.filter(r => r.status === 'rejected');

  const displayed =
    tab === 'pending'  ? pending  :
    tab === 'approved' ? approved :
    tab === 'rejected' ? rejected : requests;

  const tabs = [
    { id: 'pending',  label: 'Pending',  count: pending.length  },
    { id: 'approved', label: 'Approved', count: approved.length },
    { id: 'rejected', label: 'Rejected', count: rejected.length },
    { id: 'all',      label: 'All',      count: requests.length },
  ];

  return (
    <Layout>
      {ToastComponent}

      <div className="page-header-block">
        <div className="page-header-left">
          <h1 className="page-header-title">Enrollment Requests</h1>
          <p className="page-header-desc">Review and approve employee course enrollment requests.</p>
        </div>
        <div className="page-header-right">
          <button className="btn btn-ghost btn-sm" onClick={load} title="Refresh">
            <FiRefreshCw size={14} /> Refresh
          </button>
        </div>
      </div>

      <div style={{ marginBottom: 20 }}>
        <Tabs tabs={tabs} active={tab} onChange={setTab} />
      </div>

      {loading ? <Loading /> : displayed.length === 0 ? (
        <EmptyState
          icon={<FiClock size={32} />}
          title={tab === 'pending' ? 'No pending requests' : 'No requests found'}
          description={tab === 'pending' ? 'All caught up! No employees are waiting for enrollment approval.' : 'Nothing here yet.'}
        />
      ) : (
        <div className="card" style={{ overflowX: 'auto' }}>
          <table className="table">
            <thead>
              <tr>
                <th><FiUser size={12} style={{ marginRight: 4 }} />Employee</th>
                <th><FiBookOpen size={12} style={{ marginRight: 4 }} />Course</th>
                <th>Requested</th>
                <th>Status</th>
                <th>Reviewed By</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {displayed.map(req => (
                <tr key={req.id}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{req.employee_name}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{req.employee_email}</div>
                  </td>
                  <td style={{ fontWeight: 500 }}>{req.course_title}</td>
                  <td style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                    {req.created_at ? new Date(req.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
                  </td>
                  <td>{statusBadge(req.status)}</td>
                  <td style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                    {req.reviewed_by_name || '—'}
                    {req.reviewed_at && (
                      <div style={{ fontSize: 11 }}>
                        {new Date(req.reviewed_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                      </div>
                    )}
                  </td>
                  <td>
                    {req.status === 'pending' ? (
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          className="btn btn-primary btn-sm"
                          onClick={() => handleApprove(req)}
                          disabled={acting === req.id}
                          style={{ minWidth: 80 }}
                        >
                          <FiCheck size={13} /> {acting === req.id ? '…' : 'Approve'}
                        </button>
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={() => handleReject(req)}
                          disabled={acting === req.id}
                          style={{ color: 'var(--red)', minWidth: 72 }}
                        >
                          <FiX size={13} /> Reject
                        </button>
                      </div>
                    ) : (
                      <span style={{ fontSize: 13, color: 'var(--text-dim)' }}>—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Layout>
  );
}
