/**
 * The arrow that ends a link to another page (DESIGN.md §5), drawn once for the whole home page: a thin shaft and an open
 * head on the same horizontal axis (the middle of its 20-unit square), a flat end and a sharp tip, one stroke of 1.5 like
 * the menu's signs. It takes the colour of the text (`currentColor`), so it follows the hover and the forced colours. A
 * vector, so it stays sharp at every density, and the same in every key and plate. Decorative: the link's name is its
 * text. Its size is in the HTML: the layout never moves.
 */
export function Fleche() {
  return (
    <svg className="entree-fleche" viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" focusable="false">
      <path d="M1 10H18.9M13.9 5 18.9 10l-5 5" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}
