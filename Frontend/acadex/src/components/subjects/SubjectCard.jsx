import { useNavigate } from "react-router-dom";

export default function SubjectCard({
  id,
  name,
  color,
  resourceCount = 0,
  totalTasks = 0,
  completedTasks = 0,
  pendingTasks = 0,
  progress = 0,
  onDelete,
}) {
  const navigate = useNavigate();

  const initial = (name || "").charAt(0).toUpperCase();

  function handleDelete(e) {
    e.stopPropagation();

    if (
      window.confirm(
        `Delete subject "${name}"? All its resources will be lost.`,
      )
    ) {
      onDelete(id);
    }
  }

  return (
    <div className="subject-card">
      <div className="subject-card-top">
        <div
          className="subject-card-initial"
          style={{ background: color || "#1A1A2E" }}
        >
          {initial}
        </div>

        <button
          className="subject-card-delete"
          onClick={handleDelete}
          title="Delete subject"
          aria-label={`Delete ${name}`}
        >
          x
        </button>
      </div>

      <div className="subject-card-content">
        <h3>{name}</h3>

        <p>
          {resourceCount} resource
          {resourceCount !== 1 ? "s" : ""}
        </p>
        <div className="subject-progress">
          <div className="subject-progress-info">
            <span>Study Progress</span>
            <span>{progress}%</span>
          </div>

          <div className="subject-progress-track">
            <div
              className="subject-progress-fill"
              style={{ width: `${progress}%` }}
            />
          </div>

          <div className="subject-progress-details">
            <span>{completedTasks} completed</span>
            <span>{pendingTasks} pending</span>
          </div>

          <small>{totalTasks} total tasks</small>
        </div>
      </div>

      <button
        className="subject-card-view"
        onClick={() => {
          console.log("CLICKED SUBJECT:", { id, name });
          navigate(`/subject/${id}`);
        }}
      >
        View Subject →
      </button>
    </div>
  );
}
