/**
 * Persistent footer displayed on every screen.
 */

export function renderFooter() {
  return `
    <footer class="site-footer">
      <div class="container site-footer__inner">
        <div class="site-footer__brand">
          <strong>VERGE.</strong>
          <span>Curated Footwear Archive &bull; Demo Storefront</span>
        </div>

        <nav class="site-footer__links" aria-label="Footer navigation">
          <a href="#/">Collection</a>
          <a href="#/bag">Bag</a>
          <a href="#/coupons">Coupons</a>
        </nav>

        <p class="site-footer__credit">
          Made with <span class="site-footer__heart" aria-label="love">&hearts;</span> by Adwitiya Mishra.
        </p>
      </div>
    </footer>
  `;
}
