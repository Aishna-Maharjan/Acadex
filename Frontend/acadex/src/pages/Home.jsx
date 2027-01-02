import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "../components/layout/Navbar";
import { apiFetch, API_URL } from "../utils/api";
import { readCache, writeCache } from "../utils/cache";
import "./Home.css";

export default function Home() {
  const userId = Number(localStorage.getItem("userId"));
  const [subjects, setSubjects] = useState(() => readCache("subjects"));
  const [posts, setPosts] = useState(() => readCache("posts"));
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    async function load(url, field, name, setter) {
      try {
        const response = await apiFetch(url);
        if (!response.ok) throw new Error("Request failed");
        const data = await response.json();
        setter(data[field]);
        writeCache(name, data[field]);
      } catch (error) {
        console.error(error);
        setFailed(true);
      }
    }

    load(`${API_URL}/subjects/${userId}`, "subjects", "subjects", setSubjects);
    load(`${API_URL}/community`, "posts", "posts", setPosts);
  }, [userId]);

  const loading = !failed && (!subjects || !posts);

  const lastUsed = (s) =>
    Math.max(
      ...[s, ...(s.resources || [])].map(
        (item) => new Date(item.created_at || 0),
      ),
    );

  const continueSubjects = [...(subjects || [])]
    .sort((a, b) => lastUsed(b) - lastUsed(a))
    .slice(0, 3);

  const activity = [
    ...(subjects || []).flatMap((s) =>
      (s.resources || []).map((r) => ({
        key: `resource-${r.id}`,
        text: `Added "${r.title}" to ${s.name}`,
        to: `/subject/${s.id}`,
        date: r.created_at,
      })),
    ),
    ...(posts || [])
      .filter((p) => p.user_id === userId)
      .map((p) => ({
        key: `post-${p.id}`,
        text: `Shared "${p.title}" with the community`,
        to: `/community/resource/${p.id}`,
        date: p.created_at,
      })),
  ]
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, 5);

  return (
    <div className="dashboard-page">
      <Navbar />

      <main className="home-main">
        <header className="home-header">
          <h1>Welcome back, {localStorage.getItem("userName") || "Student"}</h1>
          <p>Pick up where you left off.</p>
        </header>
        {failed && (
          <p role="alert">Couldn’t refresh your data. Try reloading.</p>
        )}

        <div className="home-grid">
          <Link to="/personal" className="home-card home-space">
            <h3>Personal Space</h3>
            <p>Organize your subjects and resources.</p>
          </Link>
          <Link to="/community" className="home-card home-space">
            <h3>Community Space</h3>
            <p>Discover and share academic resources.</p>
          </Link>
        </div>

        <h2>Continue studying</h2>
        {continueSubjects.length > 0 ? (
          <div className="home-grid">
            {continueSubjects.map((s) => (
              <Link to={`/subject/${s.id}`} className="home-card" key={s.id}>
                <h3>{s.name}</h3>
                <p>{s.resources?.length || 0} resources</p>

                <div className="home-progress-info">
                  <span>Study progress</span>
                  <span>{s.progress_percentage || 0}%</span>
                </div>

                <div className="home-progress-track">
                  <div
                    className="home-progress-fill"
                    style={{
                      width: `${s.progress_percentage || 0}%`,
                    }}
                  />
                </div>

                <p className="home-progress-count">
                  {s.completed_tasks || 0} of {s.total_tasks || 0} tasks
                  completed
                </p>
              </Link>
            ))}
          </div>
        ) : (
          <p>{loading ? "Loading…" : "No subjects yet."}</p>
        )}

        <h2>Recent activity</h2>
        {activity.length > 0 ? (
          <ul className="home-activity">
            {activity.map((a) => (
              <li key={a.key}>
                <Link to={a.to}>{a.text}</Link>
                <span>{new Date(a.date).toLocaleDateString()}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p>{loading ? "Loading…" : "No recent activity."}</p>
        )}
      </main>
    </div>
  );
}
