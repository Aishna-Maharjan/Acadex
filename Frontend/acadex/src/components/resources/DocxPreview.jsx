import { useEffect, useRef, useState } from "react";
import { renderAsync } from "docx-preview";

export default function DocxPreview({ url }) {
  const box = useRef(null);
  const [status, setStatus] = useState("Loading preview…");

  useEffect(() => {
    let cancelled = false;

    fetch(url)
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.blob();
      })
      .then((blob) => !cancelled && renderAsync(blob, box.current))
      .then(() => !cancelled && setStatus(""))
      .catch(() => !cancelled && setStatus("Couldn’t preview this file. Use Download."));

    return () => {
      cancelled = true;
    };
  }, [url]);

  return (
    <>
      {status && <p>{status}</p>}
      <div ref={box} style={{ maxHeight: 420, overflow: "auto" }} />
    </>
  );
}
