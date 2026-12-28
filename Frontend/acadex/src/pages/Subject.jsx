import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import Navbar from "../components/layout/Navbar";
import ResourceCard from "../components/resources/ResourceCard";
import BulkUpload from "../components/resources/BulkUpload";

import "./Subject.css";
import fav from "../assets/fav.png";
import empty from "../assets/empty.png";
import device from "../assets/device.png";
import link from "../assets/link.png";
import { apiFetch, API_URL } from "../utils/api";

function Subject() {
  const { id } = useParams();
  const navigate = useNavigate();

  const userId = localStorage.getItem("userId");

  const [subject, setSubject] = useState(null);
  const [resources, setResources] = useState([]);
  const [allResources, setAllResources] = useState([]);

  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  const [resourceTitle, setResourceTitle] = useState("");
  const [resourceDescription, setResourceDescription] = useState("");
  const [resourceType, setResourceType] = useState("LINK");
  const [resourceUrl, setResourceUrl] = useState("");
  const [resourceFile, setResourceFile] = useState(null);
  const [addingResource, setAddingResource] = useState(false);

  const [activeView, setActiveView] = useState("dashboard");
  const [filterType, setFilterType] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const [editingSubject, setEditingSubject] = useState(false);
  const [subjectName, setSubjectName] = useState("");
  const [subjectDescription, setSubjectDescription] = useState("");

  const [showShareModal, setShowShareModal] = useState(false);
  const [resourceToShare, setResourceToShare] = useState(null);
  const [sharingResource, setSharingResource] = useState(false);
  const [caption, setCaption] = useState("");

  const [communityPosts, setCommunityPosts] = useState([]);

  useEffect(() => {
    fetchSubject();
    fetchResources();
    fetchCommunityPosts();
  }, [id]);
  async function fetchSubject() {
    console.log("URL subject ID:", id);
    console.log("Logged-in user ID:", userId);

    try {
      const response = await apiFetch(`${API_URL}/subjects/${userId}`);

      console.log("Subject API URL:", `${API_URL}/subjects/${userId}`);

      if (!response.ok) {
        throw new Error("Failed to fetch subjects");
      }

      const data = await response.json();

      console.log("Subjects returned:", data.subjects);

      const foundSubject = (data.subjects || []).find(
        (item) => item.id.toString() === id.toString(),
      );

      console.log("Found subject:", foundSubject);

      if (foundSubject) {
        setSubject(foundSubject);
        setSubjectName(foundSubject.name || "");
        setSubjectDescription(foundSubject.description || "");
      }
    } catch (error) {
      console.error("Error fetching subject:", error);
    }
  }

  async function fetchResources() {
    try {
      const response = await apiFetch(`${API_URL}/resources/${id}`);

      if (!response.ok) {
        throw new Error("Failed to fetch resources");
      }

      const data = await response.json();

      const resourceList = data.resources || [];

      setResources(resourceList);
      setAllResources(resourceList);
    } catch (error) {
      console.error("Error fetching resources:", error);
    } finally {
      setLoading(false);
    }
  }
  async function handleSearch(value) {
    setSearchQuery(value);

    if (!value.trim()) {
      fetchResources();
      return;
    }

    try {
      const response = await apiFetch(
        `${API_URL}/resources/${id}/search?keyword=${encodeURIComponent(
          value,
        )}`,
      );

      if (!response.ok) {
        throw new Error("Search failed");
      }

      const data = await response.json();

      const resourceList = data.resources || [];

      setResources(resourceList);
      setAllResources(resourceList);
    } catch (error) {
      console.error("Search error:", error);
    }
  }

  async function handleUpdateSubject(e) {
    e.preventDefault();

    try {
      const response = await apiFetch(`${API_URL}/subjects/${id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          user_id: Number(userId),
          name: subjectName,
          description: subjectDescription,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to update subject");
      }

      setSubject((prev) => ({
        ...prev,
        name: subjectName,
        description: subjectDescription,
      }));

      setEditingSubject(false);
    } catch (error) {
      console.error("Error updating subject:", error);
    }
  }

  async function handleDeleteSubject() {
    const confirmed = window.confirm(
      `Delete subject "${subject?.name}"? All its resources will be lost.`,
    );

    if (!confirmed) return;

    try {
      const response = await apiFetch(
        `${API_URL}/subjects/${id}?user_id=${userId}`,
        {
          method: "DELETE",
        },
      );

      if (!response.ok) {
        throw new Error("Failed to delete subject");
      }

      navigate("/personal");
    } catch (error) {
      console.error("Error deleting subject:", error);
    }
  }
  async function handleDeleteResource(resourceId) {
    const confirmed = window.confirm("Delete this resource?");

    if (!confirmed) return;

    try {
      const response = await apiFetch(
        `${API_URL}/resources/${resourceId}?subject_id=${id}`,
        {
          method: "DELETE",
        },
      );

      if (!response.ok) {
        throw new Error("Failed to delete resource");
      }

      setResources((prev) =>
        prev.filter((resource) => resource.id !== resourceId),
      );

      setAllResources((prev) =>
        prev.filter((resource) => resource.id !== resourceId),
      );
    } catch (error) {
      console.error("Error deleting resource:", error);
    }
  }

  async function handleToggleFavorite(resourceId) {
    try {
      const response = await apiFetch(
        `${API_URL}/resources/${resourceId}/favorite?subject_id=${id}`,
        {
          method: "PUT",
        },
      );

      if (!response.ok) {
        throw new Error("Failed to update favorite");
      }

      setResources((prev) =>
        prev.map((resource) =>
          resource.id === resourceId
            ? {
                ...resource,
                is_favorite: !resource.is_favorite,
              }
            : resource,
        ),
      );

      setAllResources((prev) =>
        prev.map((resource) =>
          resource.id === resourceId
            ? {
                ...resource,
                is_favorite: !resource.is_favorite,
              }
            : resource,
        ),
      );
    } catch (error) {
      console.error("Error updating favorite:", error);
    }
  }
  async function handleUpdateResource(resourceId, updatedData) {
    try {
      const response = await apiFetch(`${API_URL}/resources/${resourceId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          subject_id: Number(id),
          ...updatedData,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to update resource");
      }

      const updatedResource = await response.json();

      setResources((prev) =>
        prev.map((resource) =>
          resource.id === resourceId ? updatedResource : resource,
        ),
      );

      setAllResources((prev) =>
        prev.map((resource) =>
          resource.id === resourceId ? updatedResource : resource,
        ),
      );
    } catch (error) {
      console.error("Error updating resource:", error);
    }
  }

  async function handleAddResource(e) {
    e.preventDefault();

    if (addingResource) return;

    setAddingResource(true);

    try {
      let finalResourceUrl = resourceUrl;
      if (!resourceTitle.trim()) {
        throw new Error("Please enter a resource title.");
      }
      if (resourceType === "PDF") {
        if (!resourceFile) {
          throw new Error("Please select a PDF file.");
        }

        const formData = new FormData();
        formData.append("file", resourceFile);
        formData.append("subject_id", id);

        console.log("Uploading PDF:", resourceFile.name);

        const uploadResponse = await apiFetch(
          `${API_URL}/upload-resource`,
          {
            method: "POST",
            body: formData,
          },
        );

        const uploadData = await uploadResponse.json();

        console.log("PDF upload response:", uploadData);

        if (!uploadResponse.ok) {
          const errorMessage =
            typeof uploadData.detail === "string"
              ? uploadData.detail
              : JSON.stringify(uploadData.detail || uploadData);

          throw new Error(errorMessage);
        }

        if (!uploadData.url) {
          throw new Error("PDF upload succeeded but no URL was returned.");
        }

        finalResourceUrl = uploadData.url;
      }

      if (resourceType === "DOC") {
        if (!resourceFile) {
          throw new Error("Please select a document file.");
        }

        const formData = new FormData();
        formData.append("file", resourceFile);
        formData.append("subject_id", id);

        console.log("Uploading document:", resourceFile.name);

        const uploadResponse = await apiFetch(
          `${API_URL}/upload-resource`,
          {
            method: "POST",
            body: formData,
          },
        );

        const uploadData = await uploadResponse.json();

        console.log("DOC upload response:", uploadData);

        if (!uploadResponse.ok) {
          const errorMessage =
            typeof uploadData.detail === "string"
              ? uploadData.detail
              : JSON.stringify(uploadData.detail || uploadData);

          throw new Error(errorMessage);
        }

        if (!uploadData.url) {
          throw new Error(
            "Document upload succeeded but no URL was returned.",
          );
        }

        finalResourceUrl = uploadData.url;
      }

      if (resourceType === "LINK") {
        if (!resourceUrl.trim()) {
          throw new Error("Please enter a website URL.");
        }

        finalResourceUrl = resourceUrl.trim();
      }

      if (resourceType === "Notes") {
        if (!resourceDescription.trim()) {
          throw new Error("Please enter your notes.");
        }

        finalResourceUrl = "";
      }

      if (
        resourceType === "Video" &&
        resourceUrl.startsWith("youtube:")
      ) {
        finalResourceUrl = resourceUrl
          .replace("youtube:", "")
          .trim();

        if (!finalResourceUrl) {
          throw new Error("Please enter a YouTube URL.");
        }
      }

      if (
        resourceType === "Video" &&
        resourceUrl === "device:"
      ) {
        if (!resourceFile) {
          throw new Error("Please select a video file.");
        }

        const formData = new FormData();
        formData.append("file", resourceFile);
        formData.append("subject_id", id);

        console.log("Uploading video:", resourceFile.name);

        const uploadResponse = await apiFetch(
          `${API_URL}/upload-resource`,
          {
            method: "POST",
            body: formData,
          },
        );

        const uploadData = await uploadResponse.json();

        console.log("Video upload response:", uploadData);

        if (!uploadResponse.ok) {
          const errorMessage =
            typeof uploadData.detail === "string"
              ? uploadData.detail
              : JSON.stringify(uploadData.detail || uploadData);

          throw new Error(errorMessage);
        }

        if (!uploadData.url) {
          throw new Error(
            "Video upload succeeded but no URL was returned.",
          );
        }

        finalResourceUrl = uploadData.url;
      }

      if (
        resourceType !== "Notes" &&
        !finalResourceUrl
      ) {
        throw new Error("Resource URL is missing.");
      }

      console.log("Saving resource:", {
        subject_id: Number(id),
        title: resourceTitle,
        description: resourceDescription,
        resource_type: resourceType,
        resource_url: finalResourceUrl,
      });

      // -----------------------------------------------------
      // SAVE RESOURCE IN DATABASE
      // -----------------------------------------------------

      const response = await apiFetch(`${API_URL}/resources`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          subject_id: Number(id),
          title: resourceTitle.trim(),
          description: resourceDescription,
          resource_type: resourceType,
          resource_url: finalResourceUrl,
        }),
      });

      const responseData = await response.json();

      console.log("Save resource response:", responseData);

      if (!response.ok) {
        const errorMessage =
          typeof responseData.detail === "string"
            ? responseData.detail
            : JSON.stringify(
                responseData.detail || responseData,
              );

        throw new Error(errorMessage);
      }
      setResourceTitle("");
      setResourceDescription("");
      setResourceType("LINK");
      setResourceUrl("");
      setResourceFile(null);

      setShowModal(false);

      await fetchResources();
    } catch (error) {
      console.error("Complete resource error:", error);

      let message = "Something went wrong.";

      if (error instanceof Error) {
        message = error.message;
      } else if (typeof error === "string") {
        message = error;
      } else if (error?.detail) {
        message =
          typeof error.detail === "string"
            ? error.detail
            : JSON.stringify(error.detail);
      } else if (error) {
        message = JSON.stringify(error);
      }

      alert(message);
    } finally {
      setAddingResource(false);
    }
  }

  async function handleShareToCommunity() {
    if (!resourceToShare) return;

    setSharingResource(true);

    try {
      const response = await apiFetch(`${API_URL}/community`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          user_id: Number(userId),
          title: resourceToShare.title,
          description: caption.trim() || resourceToShare.description || "",
          resource_type: resourceToShare.resource_type,
          resource_url: resourceToShare.resource_url || "",
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();

        const errorMessage =
          typeof errorData.detail === "string"
            ? errorData.detail
            : JSON.stringify(errorData.detail || errorData);

        throw new Error(errorMessage);
      }

      const data = await response.json();

      setCommunityPosts((prev) => [...prev, data.post]);

      alert("Resource shared to Community successfully!");

      setShowShareModal(false);
      setResourceToShare(null);
      setCaption("");
    } catch (error) {
      console.error("Error sharing resource:", error);

      alert(
        error instanceof Error
          ? error.message
          : String(error),
      );
    } finally {
      setSharingResource(false);
    }
  }

  async function fetchCommunityPosts() {
    try {
      const response = await apiFetch(`${API_URL}/community`);

      if (!response.ok) {
        throw new Error("Failed to fetch community posts");
      }

      const data = await response.json();

      setCommunityPosts(data.posts || []);
    } catch (error) {
      console.error("Error fetching community posts:", error);
    }
  }

  const totalResources = allResources.length;

  const recentResources = [...allResources]
    .sort((a, b) => {
      const dateA = new Date(
        a.created_at || a.createdAt || 0,
      );

      const dateB = new Date(
        b.created_at || b.createdAt || 0,
      );

      return dateB - dateA;
    })
    .slice(0, 5);

  const favoriteResources = allResources.filter(
    (resource) => resource.is_favorite,
  );

  const filteredResources = resources.filter((resource) => {
    const type = resource.resource_type || "";

    return (
      filterType === "ALL" ||
      type.toUpperCase() === filterType.toUpperCase()
    );
  });

  if (loading) {
    return (
      <>
        <Navbar />

        <div className="subject-loading">
          Loading subject...
        </div>
      </>
    );
  }

  if (!subject) {
    return (
      <>
        <Navbar />

        <div className="subject-not-found">
          <h1>Subject not found</h1>

          <p>It may have been deleted.</p>

          <button
            onClick={() => navigate("/personal")}
          >
            Go to Personal →
          </button>
        </div>
      </>
    );
  }

  function renderResourceCards(resourceList) {
    if (resourceList.length === 0) {
      return (
        <div className="resource-empty">
          <span>
            <img src={device} alt="device" />
          </span>

          <h3>No resources here yet</h3>

          <p>
            Add your first study resource to this subject.
          </p>

          <button
            className="save-btn"
            onClick={() => setShowModal(true)}
          >
            + Add a resource
          </button>
        </div>
      );
    }

    return (
      <div className="resource-grid">
        {resourceList.map((resource) => {
          const alreadyShared = communityPosts.some(
            (post) =>
              post.user_id === Number(userId) &&
              post.title === resource.title &&
              (post.resource_url || "") ===
                (resource.resource_url || ""),
          );

          return (
            <ResourceCard
              key={resource.id}
              resource={resource}
              onDelete={handleDeleteResource}
              onUpdate={handleUpdateResource}
              onToggleFavorite={handleToggleFavorite}
              alreadyShared={alreadyShared}
              onShare={(resource) => {
                setCaption("");
                setResourceToShare(resource);
                setShowShareModal(true);
              }}
            />
          );
        })}
      </div>
    );
  }
  return (
    <div className="subject-page">
      <Navbar />

      <section className="subject-hero">
        <div className="subject-hero-inner">
          <button
            className="back-button"
            onClick={() => navigate("/personal")}
          >
            ← All Subjects
          </button>

          {editingSubject ? (
            <form
              className="subject-edit-form"
              onSubmit={handleUpdateSubject}
            >
              <input
                type="text"
                value={subjectName}
                onChange={(e) =>
                  setSubjectName(e.target.value)
                }
                required
              />

              <textarea
                value={subjectDescription}
                onChange={(e) =>
                  setSubjectDescription(e.target.value)
                }
                placeholder="Subject description"
              />

              <div className="subject-edit-actions">
                <button type="submit">
                  Save Changes
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setEditingSubject(false)
                  }
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <>
              <div className="subject-title-row">
                <div
                  className="subject-hero-dot"
                  style={{
                    background:
                      subject.color || "#E8C97A",
                  }}
                />

                <div>
                  <span className="subject-label">
                    Subject
                  </span>

                  <h1>{subject.name}</h1>
                </div>
              </div>

              <p>
                {subject.description ||
                  "Organize your study resources in one place."}
              </p>

              <div className="subject-actions">
                <button
                  onClick={() =>
                    setEditingSubject(true)
                  }
                >
                  Edit Subject
                </button>

                <button
                  onClick={handleDeleteSubject}
                >
                  Delete Subject
                </button>
              </div>
            </>
          )}
        </div>
      </section>

      <main className="subject-content">
        {/* DASHBOARD CARDS */}

        <section className="subject-dashboard">
          <button
            className="dashboard-card"
            onClick={() => {
              setActiveView("filtered");
              setFilterType("ALL");
              setSearchQuery("");
              fetchResources();
            }}
          >
            <div>
              <h2>Total Resources</h2>

              <p>
                {totalResources} resource
                {totalResources !== 1 ? "s" : ""} saved
              </p>
            </div>

            <span>→</span>
          </button>

          <button
            className="dashboard-card"
            onClick={() =>
              setActiveView("recent")
            }
          >
            <div>
              <h2>Recently Added</h2>

              <p>
                {recentResources.length} recent
                resource
                {recentResources.length !== 1
                  ? "s"
                  : ""}
              </p>
            </div>

            <span>→</span>
          </button>

          <button
            className="dashboard-card"
            onClick={() =>
              setActiveView("favorites")
            }
          >
            <div>
              <h2>Favorites</h2>

              <p>
                {favoriteResources.length} favorite
                {favoriteResources.length !== 1
                  ? "s"
                  : ""}
              </p>
            </div>

            <span>
              <img src={fav} alt="Fav" />
            </span>
          </button>

          <div className="dashboard-card add-resource-card">
            <div>
              <h2>Add Resource</h2>

              <p>
                Add PDFs, notes, links, and study
                materials
              </p>
            </div>

            <button
              onClick={() => setShowModal(true)}
            >
              + Add
            </button>
          </div>
        </section>

        {activeView === "dashboard" && (
          <section className="resource-section dashboard-resource-section">
            <div className="resource-section-header">
              <div>
                <span className="resource-section-label">
                  Your study materials
                </span>

                <h2>Resources</h2>
              </div>

              <span className="resource-count">
                {totalResources} total
              </span>
            </div>

            {renderResourceCards(resources)}
          </section>
        )}

        {activeView === "recent" && (
          <section className="resource-section">
            <button
              className="section-back-button"
              onClick={() =>
                setActiveView("dashboard")
              }
            >
              ← Back
            </button>

            <div className="resource-section-header">
              <div>
                <span className="resource-section-label">
                  Latest additions
                </span>

                <h2>Recently Added</h2>
              </div>
            </div>

            {renderResourceCards(recentResources)}
          </section>
        )}

        {activeView === "filtered" && (
          <section className="resource-section">
            <button
              className="section-back-button"
              onClick={() =>
                setActiveView("dashboard")
              }
            >
              ← Back
            </button>

            <div className="resource-section-header">
              <div>
                <span className="resource-section-label">
                  Your study materials
                </span>

                <h2>All Resources</h2>
              </div>

              <span className="resource-count">
                {filteredResources.length} found
              </span>
            </div>

            <div className="resource-toolbar">
              <input
                value={searchQuery}
                onChange={(e) =>
                  handleSearch(e.target.value)
                }
                placeholder="Search resources..."
              />
            </div>

            <div className="filter-buttons">
              {[
                "ALL",
                "PDF",
                "LINK",
                "DOC",
                "Notes",
                "Video",
              ].map((type) => (
                <button
                  key={type}
                  onClick={() =>
                    setFilterType(type)
                  }
                  className={
                    filterType === type
                      ? "active"
                      : ""
                  }
                >
                  {type}
                </button>
              ))}
            </div>

            {renderResourceCards(
              filteredResources,
            )}
          </section>
        )}

        {activeView === "favorites" && (
          <section className="resource-section">
            <button
              className="section-back-button"
              onClick={() =>
                setActiveView("dashboard")
              }
            >
              ← Back
            </button>

            <div className="resource-section-header">
              <div>
                <span className="resource-section-label">
                  Saved resources
                </span>

                <h2>Favorites</h2>
              </div>

              <span className="resource-count">
                {favoriteResources.length} saved
              </span>
            </div>

            {favoriteResources.length === 0 ? (
              <div className="resource-empty">
                <span>☆</span>

                <h3>No favorites yet</h3>

                <p>
                  Click ☆ on a resource to save it
                  here.
                </p>
              </div>
            ) : (
              <div className="resource-grid">
                {favoriteResources.map(
                  (resource) => (
                    <ResourceCard
                      key={resource.id}
                      resource={resource}
                      onDelete={
                        handleDeleteResource
                      }
                      onUpdate={
                        handleUpdateResource
                      }
                      onToggleFavorite={
                        handleToggleFavorite
                      }
                    />
                  ),
                )}
              </div>
            )}
          </section>
        )}
      </main>

      {showModal && (
        <div className="resource-modal-overlay">
          <div className="resource-modal">
            <div className="resource-modal-header">
              <div>
                <span className="resource-section-label">
                  New resource
                </span>

                <h2>Add Resource</h2>
              </div>

              <button
                type="button"
                className="modal-close-button"
                onClick={() => {
                  if (!addingResource) {
                    setShowModal(false);
                  }
                }}
              >
                ×
              </button>
            </div>

            <BulkUpload subjectId={id} onDone={fetchResources} />
            <p>Or add a single resource:</p>

            <form onSubmit={handleAddResource}>

              <div className="form-group">
                <label>Title</label>

                <input
                  type="text"
                  value={resourceTitle}
                  onChange={(e) =>
                    setResourceTitle(e.target.value)
                  }
                  placeholder="Resource title"
                  required
                />
              </div>

              <div className="form-group">
                <label>Description</label>

                <textarea
                  value={resourceDescription}
                  onChange={(e) =>
                    setResourceDescription(
                      e.target.value,
                    )
                  }
                  placeholder="What is this resource about?"
                />
              </div>
              <div className="form-group">
                <label>Resource Type</label>

                <div className="resource-type-options">
                  {[
                    "PDF",
                    "LINK",
                    "DOC",
                    "Notes",
                    "Video",
                  ].map((type) => (
                    <button
                      key={type}
                      type="button"
                      className={`resource-type-button ${
                        resourceType === type
                          ? "active"
                          : ""
                      }`}
                      onClick={() => {
                        setResourceType(type);
                        setResourceUrl("");
                        setResourceFile(null);
                      }}
                    >
                      {type === "PDF" && "PDF"}
                      {type === "LINK" && "Link"}
                      {type === "DOC" && "Doc"}
                      {type === "Notes" && "Notes"}
                      {type === "Video" && "Video"}
                    </button>
                  ))}
                </div>
              </div>

              {resourceType === "PDF" && (
                <div className="form-group">
                  <label htmlFor="resource-pdf">
                    PDF File
                  </label>

                  <input
                    id="resource-pdf"
                    type="file"
                    accept=".pdf,application/pdf"
                    onChange={(e) => {
                      const file =
                        e.target.files?.[0];

                      if (file) {
                        setResourceFile(file);
                        setResourceUrl("");
                      }
                    }}
                  />

                  {resourceFile && (
                    <p className="form-help">
                      Selected file:{" "}
                      {resourceFile.name}
                    </p>
                  )}

                  {!resourceFile && (
                    <p className="form-help">
                      Choose a PDF from your
                      device.
                    </p>
                  )}
                </div>
              )}

              {resourceType === "DOC" && (
                <div className="form-group">
                  <label htmlFor="resource-doc">
                    Document File
                  </label>

                  <input
                    id="resource-doc"
                    type="file"
                    accept=".doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    onChange={(e) => {
                      const file =
                        e.target.files?.[0];

                      if (file) {
                        setResourceFile(file);

                        // Actual file stays in resourceFile
                        setResourceUrl("");
                      }
                    }}
                  />

                  {resourceFile && (
                    <p className="form-help">
                      Selected file:{" "}
                      {resourceFile.name}
                    </p>
                  )}

                  {!resourceFile && (
                    <p className="form-help">
                      Choose a Word document from
                      your device.
                    </p>
                  )}
                </div>
              )}

              {resourceType === "Notes" && (
                <div className="form-group">
                  <label htmlFor="resource-notes">
                    Notes
                  </label>

                  <textarea
                    id="resource-notes"
                    value={resourceDescription}
                    onChange={(e) =>
                      setResourceDescription(
                        e.target.value,
                      )
                    }
                    placeholder="Write your study notes here..."
                    className="resource-notes-input"
                    required
                  />
                </div>
              )}

              {resourceType === "LINK" && (
                <div className="form-group">
                  <label htmlFor="resource-link">
                    Website URL
                  </label>

                  <input
                    id="resource-link"
                    type="url"
                    value={resourceUrl}
                    onChange={(e) => {
                      setResourceUrl(
                        e.target.value,
                      );
                      setResourceFile(null);
                    }}
                    placeholder="https://example.com"
                    required
                  />

                  <p className="form-help">
                    Add a website, article,
                    documentation, or other online
                    resource.
                  </p>
                </div>
              )}

              {resourceType === "Video" && (
                <div className="form-group">
                  <label>Video Source</label>

                  <div className="video-source-options">

                    <button
                      type="button"
                      className={`video-source-button ${
                        resourceUrl.startsWith(
                          "youtube:",
                        )
                          ? "active"
                          : ""
                      }`}
                      onClick={() => {
                        setResourceUrl(
                          "youtube:",
                        );
                        setResourceFile(null);
                      }}
                    >
                      <img
                        src={link}
                        alt="YouTube link"
                      />

                      YouTube Link
                    </button>

                    <button
                      type="button"
                      className={`video-source-button ${
                        resourceUrl ===
                        "device:"
                          ? "active"
                          : ""
                      }`}
                      onClick={() => {
                        setResourceUrl(
                          "device:",
                        );
                        setResourceFile(null);
                      }}
                    >
                      <img
                        src={device}
                        alt="Device"
                      />

                      Device Video
                    </button>
                  </div>

                  {resourceUrl.startsWith(
                    "youtube:",
                  ) && (
                    <input
                      type="url"
                      value={resourceUrl.replace(
                        "youtube:",
                        "",
                      )}
                      onChange={(e) => {
                        setResourceUrl(
                          `youtube:${e.target.value}`,
                        );
                        setResourceFile(null);
                      }}
                      placeholder="https://www.youtube.com/watch?v=..."
                      required
                    />
                  )}

                  {resourceUrl ===
                    "device:" && (
                    <>
                      <input
                        type="file"
                        accept="video/*"
                        onChange={(e) => {
                          const file =
                            e.target.files?.[0];

                          if (file) {
                            // IMPORTANT:
                            // Keep "device:" so the
                            // upload condition knows
                            // this is a device video.
                            setResourceFile(file);
                            setResourceUrl(
                              "device:",
                            );
                          }
                        }}
                      />

                      {resourceFile && (
                        <p className="form-help">
                          Selected video:{" "}
                          {resourceFile.name}
                        </p>
                      )}

                      {!resourceFile && (
                        <p className="form-help">
                          Choose a video from your
                          device.
                        </p>
                      )}
                    </>
                  )}

                  <p className="form-help">
                    Choose a YouTube video or upload
                    a video from your device.
                  </p>
                </div>
              )}

              <div className="resource-modal-actions">
                <button
                  type="button"
                  onClick={() => {
                    if (!addingResource) {
                      setShowModal(false);
                    }
                  }}
                  disabled={addingResource}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={addingResource}
                >
                  {addingResource
                    ? "Adding..."
                    : "Add Resource"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {showShareModal && resourceToShare && (
        <div className="share-modal-overlay">
          <div className="share-modal">
            <div className="share-modal-header">
              <h2>Share to Community</h2>

              <button
                type="button"
                className="share-modal-close"
                onClick={() => {
                  setShowShareModal(false);
                  setResourceToShare(null);
                }}
              >
                x
              </button>
            </div>

            <div className="share-modal-content">
              <div className="share-preview-icon">
                <img
                  src={empty}
                  alt="No resources"
                />
              </div>

              <div>
                <span className="share-preview-type">
                  {resourceToShare.resource_type}
                </span>

                <h3>{resourceToShare.title}</h3>

                <p>
                  {resourceToShare.description ||
                    "Share this academic resource with the Acadex community."}
                </p>
              </div>
            </div>

            <textarea
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Add a caption (optional)"
              maxLength={300}
              rows={3}
              style={{ width: "100%", boxSizing: "border-box", padding: 10, font: "inherit" }}
            />

            <p className="share-modal-info">
              This resource will be shared with
              other Acadex students.
            </p>

            <div className="share-modal-actions">
              <button
                type="button"
                className="share-cancel-btn"
                onClick={() => {
                  setShowShareModal(false);
                  setResourceToShare(null);
                }}
                disabled={sharingResource}
              >
                Cancel
              </button>

              <button
                type="button"
                className="share-confirm-btn"
                onClick={handleShareToCommunity}
                disabled={sharingResource}
              >
                {sharingResource
                  ? "Sharing..."
                  : "Share Resource"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Subject;