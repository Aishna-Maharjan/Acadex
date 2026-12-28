import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch, API_URL } from "../../utils/api";
import { writeCache } from "../../utils/cache";
import "./MyShares.css";

export default function MyShares() {
  const userId = Number(localStorage.getItem("userId"));
  const [allPosts, setAllPosts] = useState(null);
  const [error, setError] = useState("");
  const posts = allPosts?.filter((p) => p.user_id === userId);

  useEffect(() => {
    apiFetch(`${API_URL}/community`)
      .then((response) => (response.ok ? response.json() : Promise.reject()))
      .then((data) => setAllPosts(data.posts))
      .catch(() => setError("Couldn’t load your shared resources."));
  }, []);

  async function handleDelete(post) {
    if (!window.confirm(`Remove "${post.title}" from Community?`)) return;

    try {
      const response = await apiFetch(
        `${API_URL}/community/${post.id}?user_id=${userId}`,
        { method: "DELETE" },
      );
      if (!response.ok) throw new Error();

      const remaining = allPosts.filter((p) => p.id !== post.id);
      setAllPosts(remaining);
      writeCache("posts", remaining);
      setError("");
    } catch {
      setError("Couldn’t delete that post. Try again.");
    }
  }

  return (
    <section className="personal-section my-shares">
      <h2>My shared resources</h2>
      {error && <p role="alert">{error}</p>}
      {!posts && !error && <p>Loading…</p>}
      {posts?.length === 0 && <p>Nothing shared yet.</p>}

      <div className="my-shares-grid">
        {posts?.map((p) => (
          <article className="my-share-card" key={p.id}>
            <span className="my-share-type">{p.resource_type}</span>
            <h3 title={p.title}>{p.title}</h3>
            <p>{p.likes ?? 0} likes · {p.comment_count ?? 0} comments</p>
            <div className="my-share-actions">
              <Link to={`/community/resource/${p.id}`}>View</Link>
              <button type="button" onClick={() => handleDelete(p)}>
                Delete
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
