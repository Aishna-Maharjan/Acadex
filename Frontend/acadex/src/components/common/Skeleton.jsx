import "./Skeleton.css";

export default function Skeleton({ count = 6 }) {
  return (
    <div className="skeleton-grid" aria-busy="true">
      {Array.from({ length: count }, (_, i) => (
        <div className="skeleton-card" key={i}>
          <div className="skeleton-line short" />
          <div className="skeleton-line" />
          <div className="skeleton-line" />
        </div>
      ))}
    </div>
  );
}
