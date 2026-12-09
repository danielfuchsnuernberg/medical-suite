// F20.8: near the top of the menu: what the managers pinned for everyone, one's own stars, and (managers) Archived.
// One click opens the file in its folder.
const SHOWN = 8;

function Group({ title, items, onOpen, testid }) {
  if (!items.length) return null;
  return (
    <div data-testid={testid}>
      <div className="navlabel">{title}</div>
      <nav className="shelf-list">
        {items.slice(0, SHOWN).map(i => <button type="button" key={i.id} onClick={() => onOpen(i)} title={i.name}>{i.name}</button>)}
        {items.length > SHOWN ? <span className="shelf-more">and {items.length - SHOWN} more in the Library</span> : null}
      </nav>
    </div>
  );
}

export default function PinnedShelf({ pinned, stars, archived, onOpen, onArchived }) {
  if (!pinned.length && !stars.length && !archived) return null;
  return (
    <div className="shelf" data-testid="shelf">
      <Group title="Pinned for all" items={pinned} onOpen={onOpen} testid="shelf-pinned" />
      <Group title="My stars" items={stars} onOpen={onOpen} testid="shelf-stars" />
      {archived ? <div><div className="navlabel">For managers</div><nav className="shelf-list"><button type="button" onClick={onArchived}>Archived files ({archived})</button></nav></div> : null}
    </div>
  );
}
