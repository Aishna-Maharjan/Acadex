
import { useEffect, useMemo, useState } from "react";
import { apiFetch } from "./utils/api";
import Navbar from "./components/layout/Navbar";
import "./Tasks.css";

const EMPTY_FORM = {
  title: "",
  due_date: "",
  subject_id: "",
  priority: "medium",
};

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function dateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseDate(value) {
  if (!value) return null;

  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatDate(value) {
  const date = parseDate(value);

  if (!date) return "No date";

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function Tasks() {
  const userId = localStorage.getItem("userId");

  const [tasks, setTasks] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const today = new Date();

  const [selectedDate, setSelectedDate] = useState(dateKey(today));
  const [currentMonth, setCurrentMonth] = useState(
    new Date(today.getFullYear(), today.getMonth(), 1)
  );

  async function loadData() {
    try {
      setError("");

      const [taskResponse, subjectResponse] = await Promise.all([
        apiFetch("/tasks"),
        apiFetch(`/subjects/${userId}`),
      ]);

      if (!taskResponse.ok) {
        throw new Error(`Tasks request failed: ${taskResponse.status}`);
      }

      if (!subjectResponse.ok) {
        throw new Error(`Subjects request failed: ${subjectResponse.status}`);
      }

      const taskData = await taskResponse.json();
      const subjectData = await subjectResponse.json();

      setTasks(Array.isArray(taskData) ? taskData : []);
      setSubjects(subjectData.subjects || []);
    } catch (err) {
      setError(err.message || "Could not load study planner.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  function updateForm(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  async function addTask(event) {
    event.preventDefault();

    try {
      setSaving(true);
      setError("");

      const response = await apiFetch("/tasks", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          subject_id: form.subject_id
            ? Number(form.subject_id)
            : null,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.detail || "Could not create task.");
      }

      setSelectedDate(form.due_date);
      const selected = parseDate(form.due_date);

      if (selected) {
        setCurrentMonth(
          new Date(selected.getFullYear(), selected.getMonth(), 1)
        );
      }

      setForm(EMPTY_FORM);
      await loadData();
    } catch (err) {
      setError(err.message || "Could not create task.");
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(task, status) {
    try {
      setError("");

      const response = await apiFetch(`/tasks/${task.id}`, {
        method: "PUT",
        body: JSON.stringify({
          title: task.title,
          due_date: task.due_date,
          subject_id: task.subject_id,
          priority: task.priority,
          status,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.detail || "Could not update task.");
      }

      await loadData();
    } catch (err) {
      setError(err.message || "Could not update task.");
    }
  }

  async function deleteTask(taskId) {
    if (!window.confirm("Delete this task?")) return;

    try {
      setError("");

      const response = await apiFetch(`/tasks/${taskId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.detail || "Could not delete task.");
      }

      await loadData();
    } catch (err) {
      setError(err.message || "Could not delete task.");
    }
  }

  function getSubjectName(subjectId) {
    return (
      subjects.find(
        (subject) => Number(subject.id) === Number(subjectId)
      )?.name || "No subject"
    );
  }

  const completed = tasks.filter(
    (task) => task.status === "completed"
  ).length;

  const pending = tasks.filter(
    (task) => task.status === "pending"
  ).length;

  const inProgress = tasks.filter(
    (task) => task.status === "in_progress"
  ).length;

  const progress = tasks.length
    ? Math.round((completed / tasks.length) * 100)
    : 0;

  const calendarDays = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();

    const firstDay = new Date(year, month, 1);
    const start = new Date(year, month, 1 - firstDay.getDay());

    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(start);
      date.setDate(start.getDate() + index);

      return {
        date,
        key: dateKey(date),
        isCurrentMonth: date.getMonth() === month,
      };
    });
  }, [currentMonth]);

  const selectedTasks = tasks.filter(
    (task) => String(task.due_date).slice(0, 10) === selectedDate
  );

  const upcomingTasks = [...tasks]
    .filter((task) => task.status !== "completed")
    .sort((a, b) =>
      String(a.due_date).localeCompare(String(b.due_date))
    )
    .slice(0, 5);

  function changeMonth(amount) {
    setCurrentMonth(
      (previous) =>
        new Date(
          previous.getFullYear(),
          previous.getMonth() + amount,
          1
        )
    );
  }

  function selectToday() {
    setSelectedDate(dateKey(today));
    setCurrentMonth(
      new Date(today.getFullYear(), today.getMonth(), 1)
    );
  }

  return (
    <>
      <Navbar />

      <main className="tasks-page">
        <header className="planner-header">
          <div>
            <span className="tasks-eyebrow">PERSONAL WORKSPACE</span>
            <h1>Study Planner</h1>
            <p>Organise your study schedule and stay on top of deadlines.</p>
          </div>

          <button
            type="button"
            className="today-button"
            onClick={selectToday}
          >
            Today
          </button>
        </header>

        {error && <div className="tasks-error">{error}</div>}

        <section className="planner-stats">
          <article className="planner-stat">
            <div className="stat-icon blue">▤</div>
            <div>
              <span>Total tasks</span>
              <strong>{tasks.length}</strong>
              <small>All your academic activities</small>
            </div>
          </article>

          <article className="planner-stat">
            <div className="stat-icon green">✓</div>
            <div>
              <span>Completed</span>
              <strong>{completed}</strong>
              <small>Tasks finished</small>
            </div>
          </article>

          <article className="planner-stat">
            <div className="stat-icon orange">◷</div>
            <div>
              <span>In progress</span>
              <strong>{inProgress}</strong>
              <small>Currently working on</small>
            </div>
          </article>

          <article className="planner-stat">
            <div className="stat-icon purple">◌</div>
            <div>
              <span>Pending</span>
              <strong>{pending}</strong>
              <small>Waiting to be started</small>
            </div>
          </article>
        </section>

        <div className="planner-layout">
          <section className="calendar-panel">
            <div className="calendar-heading">
              <div>
                <span className="tasks-eyebrow">YOUR SCHEDULE</span>
                <h2>
                  {currentMonth.toLocaleDateString("en-US", {
                    month: "long",
                    year: "numeric",
                  })}
                </h2>
              </div>

              <div className="calendar-navigation">
                <button
                  type="button"
                  onClick={() => changeMonth(-1)}
                  aria-label="Previous month"
                >
                  ‹
                </button>
                <button
                  type="button"
                  onClick={() => changeMonth(1)}
                  aria-label="Next month"
                >
                  ›
                </button>
              </div>
            </div>

            <div className="calendar-grid">
              {WEEKDAYS.map((day) => (
                <div className="calendar-weekday" key={day}>
                  {day}
                </div>
              ))}

              {calendarDays.map(({ date, key, isCurrentMonth }) => {
                const dayTasks = tasks.filter(
                  (task) =>
                    String(task.due_date).slice(0, 10) === key
                );

                const isToday = key === dateKey(today);
                const isSelected = key === selectedDate;

                return (
                  <button
                    type="button"
                    key={key}
                    className={[
                      "calendar-day",
                      !isCurrentMonth ? "outside-month" : "",
                      isToday ? "is-today" : "",
                      isSelected ? "is-selected" : "",
                    ].join(" ")}
                    onClick={() => setSelectedDate(key)}
                  >
                    <span className="calendar-day-number">
                      {date.getDate()}
                    </span>

                    {dayTasks.length > 0 && (
                      <span className="calendar-dots">
                        {dayTasks.slice(0, 3).map((task, index) => (
                          <i
                            key={task.id}
                            className={
                              task.status === "completed"
                                ? "dot-completed"
                                : task.priority === "high"
                                  ? "dot-high"
                                  : "dot-normal"
                            }
                          />
                        ))}
                        {dayTasks.length > 3 && (
                          <small>+{dayTasks.length - 3}</small>
                        )}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="calendar-legend">
              <span><i className="dot-normal" /> Task</span>
              <span><i className="dot-high" /> High priority</span>
              <span><i className="dot-completed" /> Completed</span>
            </div>
          </section>

          <aside className="planner-sidebar">
            <section className="selected-day-panel">
              <div className="sidebar-heading">
                <div>
                  <span className="tasks-eyebrow">DAILY SCHEDULE</span>
                  <h2>{formatDate(selectedDate)}</h2>
                </div>
                <span className="day-task-count">
                  {selectedTasks.length}
                </span>
              </div>

              {selectedTasks.length === 0 ? (
                <div className="no-day-tasks">
                  <span className="empty-calendar-icon">▤</span>
                  <strong>No tasks scheduled</strong>
                  <p>Enjoy the free time or add a new task.</p>
                </div>
              ) : (
                <div className="selected-task-list">
                  {selectedTasks.map((task) => (
                    <article className="day-task" key={task.id}>
                      <div className="day-task-top">
                        <strong>{task.title}</strong>
                        <span className={`priority ${task.priority}`}>
                          {task.priority}
                        </span>
                      </div>

                      <p>{getSubjectName(task.subject_id)}</p>

                      <select
                        value={task.status}
                        onChange={(event) =>
                          changeStatus(task, event.target.value)
                        }
                        aria-label={`Status of ${task.title}`}
                      >
                        <option value="pending">Pending</option>
                        <option value="in_progress">In Progress</option>
                        <option value="completed">Completed</option>
                      </select>

                      <button
                        type="button"
                        className="day-task-delete"
                        onClick={() => deleteTask(task.id)}
                      >
                        Delete task
                      </button>
                    </article>
                  ))}
                </div>
              )}
            </section>

            <section className="progress-panel">
              <span className="tasks-eyebrow">YOUR PROGRESS</span>
              <div className="progress-summary">
                <strong>{progress}%</strong>
                <span>completed</span>
              </div>

              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{ width: `${progress}%` }}
                />
              </div>

              <p>{completed} of {tasks.length} tasks completed</p>
            </section>
          </aside>
        </div>

        <section className="planner-bottom-grid">
          <section className="quick-add-panel">
            <div className="section-heading">
              <div>
                <span className="tasks-eyebrow">PLAN AHEAD</span>
                <h2>Quick add task</h2>
              </div>
            </div>

            <form className="quick-task-form" onSubmit={addTask}>
              <label>
                Task title
                <input
                  name="title"
                  value={form.title}
                  onChange={updateForm}
                  placeholder="What do you need to study?"
                  maxLength={150}
                  required
                />
              </label>

              <div className="quick-form-row">
                <label>
                  Due date
                  <input
                    name="due_date"
                    type="date"
                    value={form.due_date}
                    onChange={updateForm}
                    required
                  />
                </label>

                <label>
                  Priority
                  <select
                    name="priority"
                    value={form.priority}
                    onChange={updateForm}
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </label>
              </div>

              <label>
                Subject
                <select
                  name="subject_id"
                  value={form.subject_id}
                  onChange={updateForm}
                >
                  <option value="">No subject</option>
                  {subjects.map((subject) => (
                    <option key={subject.id} value={subject.id}>
                      {subject.name}
                    </option>
                  ))}
                </select>
              </label>

              <button type="submit" disabled={saving}>
                {saving ? "Adding task..." : "+ Add task"}
              </button>
            </form>
          </section>

          <section className="upcoming-panel">
            <div className="section-heading">
              <div>
                <span className="tasks-eyebrow">STAY PREPARED</span>
                <h2>Upcoming deadlines</h2>
              </div>
              <span className="upcoming-count">
                {upcomingTasks.length}
              </span>
            </div>

            {upcomingTasks.length === 0 ? (
              <div className="upcoming-empty">
                No upcoming tasks. You're all caught up!
              </div>
            ) : (
              <div className="upcoming-list">
                {upcomingTasks.map((task) => (
                  <button
                    type="button"
                    className="upcoming-task"
                    key={task.id}
                    onClick={() => {
                      const date = parseDate(task.due_date);

                      setSelectedDate(
                        date ? dateKey(date) : selectedDate
                      );

                      if (date) {
                        setCurrentMonth(
                          new Date(
                            date.getFullYear(),
                            date.getMonth(),
                            1
                          )
                        );
                      }
                    }}
                  >
                    <span className="upcoming-date">
                      {parseDate(task.due_date)?.getDate() ?? "—"}
                    </span>

                    <span className="upcoming-information">
                      <strong>{task.title}</strong>
                      <small>{formatDate(task.due_date)}</small>
                    </span>

                    <span className={`priority ${task.priority}`}>
                      {task.priority}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>
        </section>

        {loading && (
          <div className="planner-loading">Loading your study planner...</div>
        )}
      </main>
    </>
  );
}
