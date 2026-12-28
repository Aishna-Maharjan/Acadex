import { apiFetch, API_URL } from "./api";

function isYouTube(url) {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    return [
      "youtube.com",
      "m.youtube.com",
      "music.youtube.com",
      "youtu.be",
      "youtube-nocookie.com",
    ].includes(host);
  } catch {
    return false;
  }
}

export function isDownloadable(post) {
  const url = post?.resource_url;
  if (!url || isYouTube(url)) return false;
  return url.startsWith(`${API_URL}/uploads/`);
}

export async function downloadPostFile(post) {
  const response = await apiFetch(`/community/${post.id}/download`);

  if (!response.ok) {
    let message = "Download failed.";
    try {
      const data = await response.json();
      if (typeof data.detail === "string") message = data.detail;
    } catch {
      // keep default message
    }
    throw new Error(message);
  }

  // Pull the filename the server chose from Content-Disposition.
  const disposition = response.headers.get("Content-Disposition") || "";
  const match = disposition.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i);
  const filename = match ? decodeURIComponent(match[1]) : "resource";

  const blob = await response.blob();
  const blobUrl = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = blobUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(blobUrl);
}

export async function downloadUploadedFile(url, title) {
  const response = await fetch(url);
  if (!response.ok) throw new Error("Download failed.");

  const blobUrl = URL.createObjectURL(await response.blob());
  const a = document.createElement("a");
  a.href = blobUrl;
  a.download = `${title}.${url.split(".").pop()}`;
  a.click();
  URL.revokeObjectURL(blobUrl);
}
