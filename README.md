# Cilan Goldthred — Handmade Crochet Studio

A warm, responsive static website (`HTML`, `CSS`, `JS`) with an integrated **Admin Studio Portal** (`admin.html`) for **Cilan Goldthred**, ready to host directly on **GitHub Pages** with zero build steps or external server dependencies.

## Folder Structure

```text
.
├── index.html              # Storefront: hero showcase, gallery, custom orders & order bag
├── admin.html              # Admin Studio: login, orders, categories, products, reviews & settings
├── .nojekyll                # Ensures GitHub Pages serves static assets directly
├── README.md
├── css/
│   ├── styles.css          # Warm artisanal storefront styling
│   └── admin.css           # Admin Studio dashboard & modal styling
├── js/
│   ├── store.js            # Shared localStorage data layer (+ optional Firebase RTDB sync)
│   ├── main.js             # Storefront rendering, cart/checkout & custom order builder
│   └── admin.js            # Admin auth, order management, category/product/review CRUD
└── assets/
    └── images/             # Brand logo (logo.png), studio showcase & product imagery
```

## Studio Details

- **Shop Name**: Cilan Goldthred
- **WhatsApp**: `076 647 9752` (`https://wa.me/94766479752`)
- **Email**: `kaveesharashmika0045@gmail.com`
- **Currency**: LKR (`Rs.`)

## Admin Studio Login

Open [admin.html](admin.html) (or click **Admin Login** in the footer):
- **Default Username**: `admin`
- **Default Password**: `cilan2026`
- Update credentials anytime inside **Studio Settings → Admin Login Security**.
- Changes to categories, products, reviews, and settings persist in `localStorage` and immediately update the storefront (`index.html`). To sync across multiple browsers/devices on static hosting, connect an optional **Firebase Realtime Database URL** inside **Studio Settings**, or export/import JSON backups.

## Hosting on GitHub Pages

1. Push this repository to GitHub.
2. Open your repository **Settings → Pages**.
3. Under **Build and deployment**, select **Deploy from a branch**, choose your `main` branch and `/ (root)` folder, and click **Save**.
4. Your site will be live at `https://<your-username>.github.io/<repo-name>/`.
