export const COLORS = {
  yellow: "#FFE722",
  red: "#DC3545",
  green: "#16A34A",
  dark: "#0F172A",
  text: "#1E293B",
  muted: "#64748B",
  border: "#E2E8F0",
  surface: "#F8FAFC",
  white: "#FFFFFF",
};

// Veritabanından farklı tiplerde gelen boolean değerler
export const checkTrue = (val: unknown) =>
  val === true ||
  val === "true" ||
  val === 1 ||
  val === "1";

// Katalog bileşenine özel stiller (<style> etiketi içinde render edilir)
export const PRODUCT_GRID_STYLES = `
        /* KATALOG BİLEŞENİNE ÖZEL STILLER */

        .pg-catalog {
          --pg-yellow: #FFE722;
          --pg-red: #DC3545;
          --pg-dark: #0F172A;
          --pg-border: #E2E8F0;
        }

        .pg-card {
          position: relative;
          isolation: isolate;
          border: 1px solid var(--pg-border);
          border-radius: 4px;
          overflow: hidden;
          background: #FFFFFF;
          transition:
            border-color .25s ease,
            box-shadow .25s ease,
            transform .25s ease;
        }

        .pg-card::before {
          content: "";
          position: absolute;
          left: 0;
          top: 0;
          width: 100%;
          height: 3px;
          background: var(--pg-yellow);
          transform: scaleX(0);
          transform-origin: left;
          transition: transform .3s ease;
          z-index: 5;
        }

        .pg-card:hover {
          border-color: #E6C900;
          transform: translateY(-4px);
          box-shadow:
            0 10px 24px rgba(15,23,42,.08);
        }

        .pg-card:hover::before {
          transform: scaleX(1);
        }

        .pg-card:focus-within {
          border-color: #E6C900;
        }

        .pg-product-image {
          transition: transform .35s ease;
        }

        .pg-card:hover .pg-product-image {
          transform: scale(1.045);
        }

        /* ADET ALANI */
        .pg-quantity-input {
          appearance: textfield;
          -moz-appearance: textfield;
        }

        .pg-quantity-input::-webkit-outer-spin-button,
        .pg-quantity-input::-webkit-inner-spin-button {
          -webkit-appearance: none;
          margin: 0;
        }

        .pg-qty-button {
          transition: background-color .2s ease;
        }

        .pg-qty-button:hover:not(:disabled) {
          background-color: #E2E8F0 !important;
        }

        .pg-qty-button:focus-visible,
        .pg-quantity-input:focus-visible,
        .pg-add-button:focus-visible,
        .pg-lego-link:focus-visible {
          outline: 2px solid #0F172A;
          outline-offset: 2px;
        }

        /* TALEP BUTONU */
        .pg-add-button {
          transition:
            filter .2s ease,
            transform .2s ease;
        }

        .pg-add-button:hover:not(:disabled) {
          filter: brightness(.92);
        }

        .pg-add-button:active:not(:disabled) {
          transform: scale(.97);
        }

        /* LEGO.TR BUTONU */
        .pg-lego-link {
          transition:
            filter .2s ease,
            transform .2s ease;
        }

        .pg-lego-link:hover {
          filter: brightness(.96);
        }

        .pg-lego-link:hover .pg-external-icon {
          transform: translate(2px, -2px);
        }

        .pg-external-icon {
          transition: transform .2s ease;
        }

        /* SABİT BUTONLAR */
        .pg-floating-cart,
        .pg-scroll-top {
          transition: transform .2s ease, filter .2s ease;
        }

        .pg-floating-cart:hover,
        .pg-scroll-top:hover {
          transform: translateY(-3px);
        }

        @media (prefers-reduced-motion: reduce) {
          .pg-card,
          .pg-card::before,
          .pg-product-image,
          .pg-add-button,
          .pg-lego-link,
          .pg-floating-cart,
          .pg-scroll-top {
            transition: none;
          }

          .pg-card:hover,
          .pg-card:hover .pg-product-image {
            transform: none;
          }
        }
      `;
