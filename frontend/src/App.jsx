import { useEffect, useState, useCallback } from 'react';
import Sidebar from './components/Sidebar';
import TaskList from './components/TaskList';
import DagGraph from './components/DagGraph';
import RetryHistoryModal from './components/RetryHistoryModal';
import { getLatestWorkflow, getDashboardData, retryTask, getTaskHistory } from './api/client';

export default function App() {
  const [workflowId, setWorkflowId] = useState(null);
  const [data, setData] = useState(null);
  const [activeTab, setActiveTab] = useState('tasks');
  const [modalTaskId, setModalTaskId] = useState(null);
  const [modalHistory, setModalHistory] = useState([]);

  useEffect(() => {
    getLatestWorkflow().then((res) => setWorkflowId(res.workflow_id));
  }, []);

  useEffect(() => {
    if (!workflowId) return;
    let cancelled = false;
    const poll = () => {
      getDashboardData(workflowId)
        .then((res) => {
          if (!cancelled) setData(res);
        })
        .catch(() => {});
    };
    poll();
    const interval = setInterval(poll, 2000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [workflowId]);

  const handleRetry = useCallback(
    (taskId) => {
      if (!workflowId) return;
      retryTask(workflowId, taskId).catch(() => {});
    },
    [workflowId]
  );

  const handleOpenHistory = useCallback(
    (taskId) => {
      setModalTaskId(taskId);
      if (workflowId) {
        getTaskHistory(workflowId, taskId)
          .then((res) => setModalHistory(res.history))
          .catch(() => setModalHistory([]));
      }
    },
    [workflowId]
  );

  const handleCloseModal = useCallback(() => {
    setModalTaskId(null);
    setModalHistory([]);
  }, []);

  const nodes = data?.nodes ?? [];
  const modalNode = nodes.find((n) => n.id === modalTaskId) || null;

  return (
    <>
      <Sidebar activeTab={activeTab} onSelect={setActiveTab} />
      <div className="content">
        <h1 className="page-title">Workflow Dashboard</h1>
        <div className="meta">
          {data
            ? `workflow ${data.workflow_id} — ${data.nodes.length} tasks, ${data.levels.length} levels`
            : 'loading…'}
        </div>
        {activeTab === 'tasks' ? (
          <TaskList nodes={nodes} onRetry={handleRetry} onOpenHistory={handleOpenHistory} />
        ) : (
          <DagGraph nodes={nodes} onOpenHistory={handleOpenHistory} />
        )}
      </div>
      <RetryHistoryModal
        node={modalNode}
        history={modalHistory}
        onClose={handleCloseModal}
        onRetry={handleRetry}
      />
    </>
  );
}
