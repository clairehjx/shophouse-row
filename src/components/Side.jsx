// A panel beside the 3D model (below it on a phone).
export default function Side({ title, onClose, children }) {
  return (
    <section className="side panel" aria-label={title}>
      <div className="side-head"><h2 className="heading mr-auto">{title}</h2>{onClose && <button type="button" className="btn" onClick={onClose}>Close</button>}</div>
      <div className="side-body">{children}</div>
    </section>
  );
}
