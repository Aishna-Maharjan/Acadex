import { useEffect, useMemo, useState } from "react";
import Navbar from "../components/layout/Navbar";
import SubjectGrid from "../components/subjects/SubjectGrid";
import "./Personal.css";

import sub from "../assets/sub.png";
import resources from "../assets/resources.png";
import search from "../assets/search.png";
import { apiFetch, API_URL } from "../utils/api";

export default function Personal() {
  const [showModal, setShowModal] = useState(false);
  const [subjects, setSubjects] = useState([]);
  const [subjectName, setSubjectName] = useState("");
  const [description, setDescription] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);

  const userId = localStorage.getItem("userId");

  useEffect(() => {
    const fetchSubjects = async () => {
      if (!userId) {
        console.log("No logged-in user found.");
        setLoading(false);
        return;
      }

      try {
        const response = await apiFetch(`${API_URL}/subjects/${userId}`);
        const data = await response.json();

        if (!response.ok) {
          console.error("Failed to fetch subjects:", data);
          setLoading(false);
          return;
        }

        const subjectsWithResources = await Promise.all(
          data.subjects.map(async (subject) => {
            try {
              const resourceResponse = await apiFetch(
                `${API_URL}/resources/${subject.id}`
              );

              const resourceData = await resourceResponse.json();

              if (!resourceResponse.ok) {
                return {
                  ...subject,
                  color: "#E8C97A",
                  resources: [],
                };
              }

              return {
                ...subject,
                color: "#E8C97A",
                resources: resourceData.resources || [],
              };
            } catch (error) {
              console.error(
                `Error fetching resources for subject ${subject.id}:`,
                error
              );

              return {
                ...subject,
                color: "#E8C97A",
                resources: [],
              };
            }
          })
        );
console.table(
  subjectsWithResources.map((subject) => ({
    id: subject.id,
    name: subject.name,
    resources: subject.resources?.length || 0,
  }))
);
        setSubjects(subjectsWithResources);
      } catch (error) {
        console.error("Error fetching subjects:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchSubjects();
  }, [userId]);

  const handleAddSubject = async (e) => {
    e.preventDefault();

    if (!userId) {
      alert("Please log in first.");
      return;
    }

    if (!subjectName.trim()) {
      return;
    }

    try {
      const response = await apiFetch(`${API_URL}/subjects`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          user_id: parseInt(userId),
          name: subjectName.trim(),
          description: description.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        console.error("Failed to add subject:", data);
        alert(data.detail || data.error || "Failed to add subject.");
        return;
      }

      const newSubject = {
        ...data.subject,
        color: "#E8C97A",
        resources: [],
      };

      setSubjects((prevSubjects) => [
        newSubject,
        ...prevSubjects,
      ]);

      setSubjectName("");
      setDescription("");
      setShowModal(false);
    } catch (error) {
      console.error("Error adding subject:", error);
      alert("Could not connect to the server.");
    }
  };

  const handleDeleteSubject = async (id) => {
    if (!userId) {
      alert("Please log in first.");
      return;
    }

    try {
      const response = await apiFetch(
        `${API_URL}/subjects/${id}?user_id=${userId}`,
        {
          method: "DELETE",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        console.error("Failed to delete subject:", data);

        alert(
          data.detail ||
            data.error ||
            "Failed to delete subject."
        );

        return;
      }

      setSubjects((prevSubjects) =>
        prevSubjects.filter((subject) => subject.id !== id)
      );
    } catch (error) {
      console.error("Error deleting subject:", error);
      alert("Could not connect to the server.");
    }
  };

  const filteredSubjects = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    if (!query) {
      return subjects;
    }

    return subjects.filter((subject) => {
      const subjectMatch =
        subject.name?.toLowerCase().includes(query) ||
        subject.description?.toLowerCase().includes(query);

      const resourceMatch = subject.resources?.some(
        (resource) =>
          resource.title?.toLowerCase().includes(query) ||
          resource.description?.toLowerCase().includes(query) ||
          resource.resource_type?.toLowerCase().includes(query)
      );

      return subjectMatch || resourceMatch;
    });
  }, [subjects, searchQuery]);

  const totalResources = subjects.reduce(
    (total, subject) =>
      total + (subject.resources?.length || 0),
    0
  );

  const totalFavorites = subjects.reduce(
    (total, subject) =>
      total +
      (subject.resources?.filter(
        (resource) =>
          resource.is_favorite === true ||
          resource.is_favorite === 1
      ).length || 0),
    0
  );

  return (
    <div className="personal-page">
      <Navbar />

      <main className="personal-main">

        {/* Header */}
        <section className="personal-header">
          <h1>Study smarter.</h1>

          <p>
            Organize your subjects, notes, documents and
            academic resources in one simple space.
          </p>
        </section>

        {/* Search */}
        <section className="personal-search-section">
          <div className="personal-search">
            <span>
              <img src={search} alt="Search" />
            </span>

            <input
              type="text"
              value={searchQuery}
              onChange={(e) =>
                setSearchQuery(e.target.value)
              }
              placeholder="Search subjects, resources..."
            />
          </div>
        </section>

        {/* Overview */}
        <section className="personal-section personal-overview-section">
          <div className="personal-section-heading">
            <div>
              <span className="personal-section-label">
                OVERVIEW
              </span>

              <h2>Your Study Space</h2>
            </div>
          </div>

          <div className="personal-stats">

            {/* Subjects */}
            <div className="personal-stat">
              <div className="personal-stat-icon">
                <img src={sub} alt="" />
              </div>

              <div>
                <span className="personal-stat-number">
                  {subjects.length
                    .toString()
                    .padStart(2, "0")}
                </span>

                <span className="personal-stat-label">
                  Subjects
                </span>
              </div>
            </div>

            {/* Resources */}
            <div className="personal-stat">
              <div className="personal-stat-icon">
                <img src={resources} alt="" />
              </div>

              <div>
                <span className="personal-stat-number">
                  {totalResources
                    .toString()
                    .padStart(2, "0")}
                </span>

                <span className="personal-stat-label">
                  Resources
                </span>
              </div>
            </div>

            {/* Favorites */}
            <div className="personal-stat">
              <div className="personal-stat-icon personal-stat-star">
                ★
              </div>

              <div>
                <span className="personal-stat-number">
                  {totalFavorites
                    .toString()
                    .padStart(2, "0")}
                </span>

                <span className="personal-stat-label">
                  Favorites
                </span>
              </div>
            </div>

          </div>
        </section>

        {/* Subjects */}
        <section className="personal-section">
          <div className="personal-section-heading">

            <div>
              <span className="personal-section-label">
                YOUR SPACE
              </span>

              <h2>Your Subjects</h2>
            </div>

            <button
              type="button"
              className="add-subject-btn"
              onClick={() => setShowModal(true)}
            >
              + Add Subject
            </button>

          </div>

          {loading ? (
            <div className="personal-loading">
              <p>Loading your subjects...</p>
            </div>
          ) : filteredSubjects.length === 0 ? (
            <div className="personal-empty">

              <div className="personal-empty-icon">
                <img src={sub} alt="" />
              </div>

              <h3>
                {searchQuery
                  ? "No subjects found"
                  : "No subjects yet"}
              </h3>

              <p>
                {searchQuery
                  ? "Try a different search."
                  : "Add your first subject to start organizing your study space."}
              </p>

            </div>
          ) : (
            <SubjectGrid
              subjects={filteredSubjects}
              onDelete={handleDeleteSubject}
            />
          )}
        </section>

      </main>

      {/* Add Subject Modal */}
      {showModal && (
        <div
          className="modal-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setShowModal(false);
            }
          }}
        >
          <div className="subject-modal">

            <button
              className="modal-close"
              type="button"
              onClick={() => setShowModal(false)}
              aria-label="Close"
            >
              ×
            </button>

            <h2>Add Subject</h2>

            <form onSubmit={handleAddSubject}>

              <label htmlFor="subject-name">
                Subject Name
              </label>

              <input
                id="subject-name"
                type="text"
                placeholder="e.g. Web Technology"
                value={subjectName}
                onChange={(e) =>
                  setSubjectName(e.target.value)
                }
                required
              />

              <label htmlFor="subject-description">
                Description
              </label>

              <textarea
                id="subject-description"
                placeholder="Describe your subject..."
                value={description}
                onChange={(e) =>
                  setDescription(e.target.value)
                }
              />

              <div className="modal-actions">

                <button
                  type="button"
                  className="modal-cancel"
                  onClick={() => setShowModal(false)}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="modal-add"
                >
                  Add Subject
                </button>

              </div>

            </form>
          </div>
        </div>
      )}

    </div>
  );
}