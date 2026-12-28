import { useState } from "react";
import { apiFetch, API_URL } from "../../utils/api";

const TYPES = {
  pdf: "PDF", doc: "DOC", docx: "DOC",
  mp4: "VIDEO", webm: "VIDEO", mov: "VIDEO", avi: "VIDEO", mkv: "VIDEO", m4v: "VIDEO",
};

async function send(path, options) {
  const response = await apiFetch(`${API_URL}${path}`, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.detail || "Request failed");
  return data;
}

export default function BulkUpload({ subjectId, onDone }) {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleFiles(event) {
    const input = event.target;
    const files = [...input.files];
    const failed = [];
    setBusy(true);

    // One at a time, so one bad file doesn't stop the rest.
    for (const [index, file] of files.entries()) {
      setStatus(`Uploading ${index + 1} of ${files.length}…`);
      try {
        const type = TYPES[file.name.split(".").pop().toLowerCase()];
        if (!type) throw new Error("Unsupported file type");

        const form = new FormData();
        form.append("file", file);
        form.append("subject_id", subjectId);
        const { url } = await send("/upload-resource", { method: "POST", body: form });

        await send("/resources", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            subject_id: Number(subjectId),
            title: file.name
              .replace(/\.[^.]+$/, "")
              .replace(/[ _-]*[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i, "")
              .slice(0, 200) || "Untitled",
            description: "",
            resource_type: type,
            resource_url: url,
          }),
        });
      } catch (error) {
        failed.push(`${file.name} (${error.message})`);
      }
    }

    setStatus(
      `Added ${files.length - failed.length} of ${files.length}.` +
        (failed.length ? ` Failed: ${failed.join(", ")}` : ""),
    );
    setBusy(false);
    input.value = "";
    onDone();
  }

  return (
    <div style={{ marginTop: 12 }}>
      <label>
        Add several files:{" "}
        <input
          type="file"
          multiple
          accept={Object.keys(TYPES).map((e) => `.${e}`).join(",")}
          onChange={handleFiles}
          disabled={busy}
        />
      </label>
      <p role="status">{status}</p>
    </div>
  );
}
