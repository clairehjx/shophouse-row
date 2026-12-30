// A panel beside the 3D model (below it on a phone).
// `tray` is the low version for a phone, so you can still see the room you're arranging. `head` goes where the title would be.
export default function Side({ title, head, tray, onClose, children }) {
  return (
    <section className={`side panel${tray ? ' tray' : ''}`} aria-label={title}>
      <div className="side-head">{head ? <><h2 className="heading side-title">{title}</h2>{head}</> : <h2 className="heading mr-auto">{title}</h2>}{onClose && <button type="button" className="btn" onClick={onClose}>Close</button>}</div>
      <div className="side-body">{children}</div>
    </section>
  );
}
