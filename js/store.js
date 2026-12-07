/**
 * Cilan Goldthred — Shared Store & Data Layer
 * Persists studio config, categories, products, orders, reviews, and admin auth
 * cleanly in localStorage, with optional Firebase Realtime Database sync and JSON backup.
 */
(function (global) {
  "use strict";

  const STORAGE_KEY = "cilan_goldthred_store_v1";
  const SESSION_KEY = "cilan_goldthred_admin_session_v1";
  const CART_KEY = "cilan_goldthred_cart_v1";

  // Pure-JS SHA-256 so admin password hashing works even on file:// or non-HTTPS origins
  function sha256(ascii) {
    function rightRotate(value, amount) {
      return (value >>> amount) | (value << (32 - amount));
    }
    const mathPow = Math.pow;
    const maxWord = mathPow(2, 32);
    const lengthProperty = "length";
    let i, j;
    let result = "";
    const words = [];
    const asciiBitLength = ascii[lengthProperty] * 8;
    let hash = (sha256.h = sha256.h || []);
    let k = (sha256.k = sha256.k || []);
    let primeCounter = k[lengthProperty];
    const isComposite = {};

    for (let candidate = 2; primeCounter < 64; candidate++) {
      if (!isComposite[candidate]) {
        for (i = 0; i < 313; i += candidate) isComposite[i] = candidate;
        hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
        k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
      }
    }

    ascii += "\x80";
    while ((ascii[lengthProperty] % 64) - 56) ascii += "\x00";
    for (i = 0; i < ascii[lengthProperty]; i++) {
      j = ascii.charCodeAt(i);
      if (j >> 8) return "";
      words[i >> 2] |= j << (((3 - i) % 4) * 8);
    }
    words[words[lengthProperty]] = (asciiBitLength / maxWord) | 0;
    words[words[lengthProperty]] = asciiBitLength;

    for (j = 0; j < words[lengthProperty]; ) {
      const w = words.slice(j, (j += 16));
      const oldHash = hash;
      hash = hash.slice(0, 8);
      for (i = 0; i < 64; i++) {
        const w15 = w[i - 15];
        const w2 = w[i - 2];
        const a = hash[0];
        const e = hash[4];
        const temp1 =
          hash[7] +
          (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
          ((e & hash[5]) ^ (~e & hash[6])) +
          k[i] +
          (w[i] =
            i < 16
              ? w[i]
              : (w[i - 16] +
                  (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                  w[i - 7] +
                  (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
                0);
        const temp2 =
          (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
          ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
        hash = [(temp1 + temp2) | 0].concat(hash);
        hash[4] = (hash[4] + temp1) | 0;
      }
      for (i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
    }

    for (i = 0; i < 8; i++) {
      for (j = 3; j + 1; j--) {
        const b = (hash[i] >> (j * 8)) & 255;
        result += (b < 16 ? 0 : "") + b.toString(16);
      }
    }
    return result;
  }

  function hashCredential(username, password) {
    const raw = `cilan-salt-2026::${String(username).trim().toLowerCase()}::${String(password)}`;
    return sha256(unescape(encodeURIComponent(raw)));
  }

  const DEFAULT_DATA = {
    version: 1,
    nextOrderSeq: 1004,
    config: {
      shopName: "Cilan Goldthred",
      tagline: "Handmade Crochet",
      announcement: "Hand-stitched in small batches with 100% soft cotton & merino yarns",
      announcementHighlight: "Custom colors & gift wrapping available",
      heroEyebrow: "Slow-crafted with love • Made to order",
      heroTitle: "Heirloom crochet, stitched with a mother’s warmth.",
      heroLead:
        "From huggable amigurumi companions and heirloom baby blankets to sunny market totes and cozy home accents — every piece is crocheted by hand, one gentle loop at a time.",
      whatsappNumber: "94766479752",
      whatsappDisplay: "076 647 9752",
      email: "kaveesharashmika0045@gmail.com",
      currency: "Rs. ",
      currencyCode: "LKR",
      hours: "All prices in LKR (Rs.) • Mon – Sat, 9 AM – 7 PM",
      firebaseDbUrl: "",
    },
    adminAuth: {
      username: "admin",
      passwordHash: hashCredential("admin", "cilan2026"),
      updatedAt: "2026-12-07T00:00:00.000Z",
    },
    categories: [
      {
        id: "dresses",
        name: "Baby Dresses",
        description: "Heirloom frocks & matching daisy booties",
        image: "assets/images/spotlight-baby-dresses.jpg",
        featured: true,
        sortOrder: 1,
      },
      {
        id: "tops",
        name: "Crochet Tops",
        description: "Granny-square & boho summer tops",
        image: "assets/images/spotlight-crochet-tops.jpg",
        featured: true,
        sortOrder: 2,
      },
      {
        id: "baby-sets",
        name: "Baby Sets & Hats",
        description: "4-piece sets, beanies & heirloom blankets",
        image: "assets/images/spotlight-sets-hats.jpg",
        featured: true,
        sortOrder: 3,
      },
      {
        id: "accessories",
        name: "Bags & Decor",
        description: "Market totes, carriers, bears & coasters",
        image: "assets/images/product-bag-tote.jpg",
        featured: false,
        sortOrder: 4,
      },
    ],
    products: [
      {
        id: "blush-daisy-frock-set",
        title: "Blush Daisy Frock & Booties Set",
        category: "dresses",
        badge: "Bestseller",
        price: 5400,
        status: "made-to-order",
        featured: true,
        image: "assets/images/baby-dress-blush-daisy.jpg",
        shortDesc: "White pleated crochet frock with blush daisy yoke and matching booties.",
        description:
          "Soft breathable cotton baby frock featuring delicate blush-pink daisy granny squares at the bodice, tie-back straps, scalloped edging, and a matching pair of daisy booties.",
        specs: {
          Material: "100% Soft Baby Cotton",
          Size: "0–3m, 3–6m, 6–12m (customizable)",
          LeadTime: "7–10 days made to order",
          Care: "Gentle hand wash, dry flat",
        },
      },
      {
        id: "peach-shell-frock",
        title: "Peach & Ivory Shell Baby Frock",
        category: "dresses",
        badge: "Gift Favorite",
        price: 4200,
        status: "made-to-order",
        featured: false,
        image: "assets/images/baby-dress-peach-shell.jpg",
        shortDesc: "Airy shell-stitch ivory skirt paired with a warm coral-peach yoke.",
        description:
          "Timeless textured shell-stitch baby frock in creamy ivory and soft peach. Lightweight, gentle on delicate newborn skin, and easy to dress for special gatherings or portraits.",
        specs: {
          Material: "100% Combed Baby Cotton",
          Size: "Newborn to 18 months",
          LeadTime: "6–8 days made to order",
          Care: "Cold gentle hand wash",
        },
      },
      {
        id: "emerald-orchid-frock",
        title: "Emerald & Orchid Tiered Baby Frock",
        category: "dresses",
        badge: "Vibrant Pick",
        price: 4400,
        status: "made-to-order",
        featured: false,
        image: "assets/images/baby-dress-emerald-orchid.jpg",
        shortDesc: "Two-tone leaf green scalloped skirt with magenta-orchid yoke & button back.",
        description:
          "Cheerful color-blocked frock crocheted with breezy lace-shell stitches, flutter sleeves, and a neat back button closure for effortless dressing.",
        specs: {
          Material: "Soft Breathable Cotton Yarn",
          Size: "3–6m, 6–12m, 1–2 yrs",
          LeadTime: "6–9 days made to order",
          Care: "Gentle cool wash, lay flat",
        },
      },
      {
        id: "berry-rose-ombre-set",
        title: "Berry Ombré Rose Dress Set",
        category: "dresses",
        badge: "3-Piece Set",
        price: 5800,
        status: "made-to-order",
        featured: false,
        image: "assets/images/baby-dress-berry-rose.jpg",
        shortDesc: "Berry-plum ombré frock with 3D crochet roses, headband & booties.",
        description:
          "A showstopping 3-piece gift set showcasing tiered pink-to-plum stripes, hand-sewn dimensional roses along the waist, matching rose headband, and coordinating booties.",
        specs: {
          Material: "Soft Acrylic-Cotton Baby Blend",
          Size: "0–12 months (made to measure)",
          LeadTime: "8–11 days made to order",
          Care: "Hand wash cold, air dry",
        },
      },
      {
        id: "sunshine-daisy-set",
        title: "Sunshine Daisy Dress & Braid Hat Set",
        category: "dresses",
        badge: "Full Gift Set",
        price: 6200,
        status: "made-to-order",
        featured: false,
        image: "assets/images/baby-dress-sunshine-daisy.jpg",
        shortDesc: "Sunny yellow daisy dress with braided bonnet, headband & booties.",
        description:
          "Joyful sunshine-yellow baby dress adorned with white daisy appliqués, paired with a ruffled Rapunzel-braid bonnet, matching daisy headband, and booties.",
        specs: {
          Material: "Soft Baby Yarn",
          Size: "0–12 months",
          LeadTime: "10–12 days made to order",
          Care: "Gentle hand wash, dry flat",
        },
      },
      {
        id: "pink-rose-ruffle-dress",
        title: "Rose Ruffle Princess Baby Dress",
        category: "dresses",
        badge: "Party Favorite",
        price: 4600,
        status: "made-to-order",
        featured: false,
        image: "assets/images/baby-dress-pink-rose.jpg",
        shortDesc: "Blush-pink flutter-sleeve frock with hot-pink scalloped hem & headband.",
        description:
          "Sweet shell-stitch party dress featuring ruffled flutter sleeves, a hand-crocheted rose corsage, deep pink scalloped trim, and matching rose headband.",
        specs: {
          Material: "Soft Baby Cotton Blend",
          Size: "3–18 months",
          LeadTime: "7–9 days made to order",
          Care: "Cold hand wash, dry flat",
        },
      },
      {
        id: "blue-elephant-4pc-set",
        title: "Sky Blue Elephant 4-Piece Baby Set",
        category: "baby-sets",
        badge: "4-Piece Set",
        price: 7200,
        status: "made-to-order",
        featured: false,
        image: "assets/images/baby-set-blue-elephant.jpg",
        shortDesc: "Cozy sky-blue sweater, drawstring pants, pom-pom beanie & booties.",
        description:
          "Complete heirloom winter-warmth set featuring an adorable textured crochet elephant appliqué sweater, soft ribbed pants, matching white-pom beanie, and cozy booties.",
        specs: {
          Material: "Ultra-Soft Baby Yarn",
          Size: "0–3m, 3–6m, 6–12m",
          LeadTime: "10–14 days made to order",
          Care: "Gentle cool wash, lay flat",
        },
      },
      {
        id: "crimson-bunny-4pc-set",
        title: "Crimson & Charcoal Bunny 4-Piece Set",
        category: "baby-sets",
        badge: "4-Piece Set",
        price: 7200,
        status: "made-to-order",
        featured: false,
        image: "assets/images/baby-set-crimson-bunny.jpg",
        shortDesc: "Deep crimson bunny-appliqué sweater with bow beanie, pants & booties.",
        description:
          "Striking crimson and charcoal 4-piece baby outfit starring a tactile bunny silhouette with fluffy pom-pom tail, bow-accented beanie, striped cuffs, and matching booties.",
        specs: {
          Material: "Soft Baby-Safe Yarn",
          Size: "0–12 months",
          LeadTime: "10–14 days made to order",
          Care: "Gentle hand wash, dry flat",
        },
      },
      {
        id: "pastel-pink-bunny-set",
        title: "Pastel Pink Bunny 4-Piece Set",
        category: "baby-sets",
        badge: "4-Piece Set",
        price: 6900,
        status: "made-to-order",
        featured: false,
        image: "assets/images/baby-set-pink-bunny.jpg",
        shortDesc: "Sweet pastel pink bunny-motif sweater, pants, beanie & booties.",
        description:
          "Warm and cuddly baby set in soft pastel pink with a floppy-eared bunny appliqué, fluffy pom-pom tail, ribbed cuffed trousers, beanie, and matching booties.",
        specs: {
          Material: "Soft Baby-Safe Yarn",
          Size: "0–12 months",
          LeadTime: "10–14 days made to order",
          Care: "Gentle hand wash, dry flat",
        },
      },
      {
        id: "snowflake-pom-beanie",
        title: "Snowflake Pom-Pom Baby Beanie",
        category: "baby-sets",
        badge: "Ready to Order",
        price: 1850,
        status: "available",
        featured: true,
        image: "assets/images/baby-beanie-white.jpg",
        shortDesc: "Classic ribbed snow-white baby beanie topped with a fluffy yarn pom.",
        description:
          "Snug ribbed-brim baby beanie crafted in pure snow-white soft yarn with a generous hand-trimmed pom-pom. Stretchy, breathable, and gentle for newborns and toddlers.",
        specs: {
          Material: "Soft Baby Acrylic-Cotton",
          Size: "0–6m, 6–12m, 1–3 yrs",
          LeadTime: "3–4 days made to order",
          Care: "Hand wash cool, dry flat",
        },
      },
      {
        id: "magenta-ruffle-sunhat",
        title: "Magenta Ruffle Sun Hat",
        category: "baby-sets",
        badge: "Bestseller",
        price: 2400,
        status: "made-to-order",
        featured: false,
        image: "assets/images/baby-hat-magenta-ruffle.jpg",
        shortDesc: "Bright berry-pink crown with a breezy white & pink ruffled brim.",
        description:
          "Playful wavy-brim sun hat crocheted in vibrant magenta and crisp white cotton yarn. Shades little eyes on sunny outings and packs flat for travel.",
        specs: {
          Material: "100% Breathable Cotton",
          Size: "6m–4 yrs (custom sizing)",
          LeadTime: "3–5 days made to order",
          Care: "Cold hand wash, reshape & dry",
        },
      },
      {
        id: "heirloom-baby-blanket",
        title: "Heirloom Bobble Baby Blanket",
        category: "baby-sets",
        badge: "Gift Favorite",
        price: 9500,
        status: "made-to-order",
        featured: true,
        image: "assets/images/product-baby-blanket.jpg",
        shortDesc: "Textured bobble-stitch stripes in cream, dusty rose, and sage.",
        description:
          "An heirloom-weight crib and stroller blanket stitched in ultra-soft, baby-gentle combed cotton. Wrapped with a natural cotton ribbon bow ready for baby showers.",
        specs: {
          Material: "Baby-Safe Combed Cotton",
          Size: "80 × 100 cm (31 × 39 in)",
          LeadTime: "12–16 days made to order",
          Care: "Gentle cold wash, lay flat",
        },
      },
      {
        id: "sage-granny-crop-top",
        title: "Sage Meadow Granny Crop Top",
        category: "tops",
        badge: "Bestseller",
        price: 4900,
        status: "made-to-order",
        featured: true,
        image: "assets/images/top-sage-granny.jpg",
        imagePosition: "center top",
        shortDesc: "Square-neck sage green & cream floral granny top with scalloped hem.",
        description:
          "Hand-joined sage and ivory granny squares finished with wide comfortable straps and a dainty cream picot-scalloped hem. Pairs effortlessly with high-waisted denim or linen.",
        specs: {
          Material: "100% Soft Combed Cotton",
          Size: "XS – XL (made to measurements)",
          LeadTime: "6–9 days made to order",
          Care: "Hand wash cold, dry flat",
        },
      },
      {
        id: "coral-sunset-ruffle-top",
        title: "Coral Sunset Ruffle Top",
        category: "tops",
        badge: "Summer Pick",
        price: 5200,
        status: "made-to-order",
        featured: false,
        image: "assets/images/top-coral-ruffle.jpg",
        imagePosition: "center top",
        shortDesc: "Striped peach-coral & cream square-neck top with ruffled straps.",
        description:
          "Breezy eyelet-stripe crochet camisole accented with feminine fluted ruffle straps in sunset coral and soft cream. Custom-fitted to your bust and length preferences.",
        specs: {
          Material: "100% Breathable Cotton",
          Size: "XS – XL (custom fit)",
          LeadTime: "6–9 days made to order",
          Care: "Gentle cold wash, dry flat",
        },
      },
      {
        id: "azure-granny-fringe-top",
        title: "Azure Granny-Square Fringe Top",
        category: "tops",
        badge: "Boho Style",
        price: 4800,
        status: "made-to-order",
        featured: false,
        image: "assets/images/top-azure-fringe.jpg",
        imagePosition: "center top",
        shortDesc: "Crisp white & cornflower-blue diamond granny top with playful fringe.",
        description:
          "Festival-ready diamond granny-square halter/cami featuring serene cornflower-blue floral medallions and hand-knotted white cotton fringe along the V-hem.",
        specs: {
          Material: "100% Natural Cotton",
          Size: "XS – L (adjustable ties)",
          LeadTime: "5–8 days made to order",
          Care: "Hand wash cool, air dry",
        },
      },
      {
        id: "caramel-bottle-carrier",
        title: "Caramel Mesh Bottle Carrier",
        category: "accessories",
        badge: "Everyday Favorite",
        price: 2200,
        status: "available",
        featured: false,
        image: "assets/images/bag-bottle-carrier.jpg",
        imagePosition: "center top",
        shortDesc: "Striped caramel & cream mesh water-bottle cozy with sturdy loop handle.",
        description:
          "Keep your reusable tumbler or water bottle hands-free on walks, errands, and commutes. Crocheted in sturdy caramel and cream cotton mesh—custom strap lengths available.",
        specs: {
          Material: "Strong Cotton Yarn",
          Size: "Fits 500 ml – 1 L bottles",
          LeadTime: "3–4 days made to order",
          Care: "Cold hand wash, air dry",
        },
      },
      {
        id: "sunbeam-market-tote",
        title: "Terracotta Market Mesh Tote",
        category: "accessories",
        badge: "Bestseller",
        price: 4500,
        status: "available",
        featured: true,
        image: "assets/images/product-bag-tote.jpg",
        shortDesc: "Breathable stretch-weave market bag with sturdy braided shoulder handles.",
        description:
          "Crocheted from strong mercerized cotton cord in warm toasted terracotta. Expands generously for market produce, books, or beach essentials.",
        specs: {
          Material: "100% Mercerized Cotton Cord",
          Size: "38 × 36 cm (expands with load)",
          LeadTime: "5–7 days made to order",
          Care: "Cold gentle wash, dry flat",
        },
      },
      {
        id: "barnaby-bear",
        title: "Barnaby Knit-Scarf Bear",
        category: "accessories",
        badge: "Amigurumi",
        price: 4800,
        status: "made-to-order",
        featured: true,
        image: "assets/images/product-amigurumi-bear.jpg",
        shortDesc: "Huggable matte cotton teddy wearing a removable sage knit scarf.",
        description:
          "Hand-crocheted in tight, soft matte cotton yarn and stuffed with cloud-soft hypoallergenic fiberfill. Child-safe embroidered eyes available on request.",
        specs: {
          Material: "100% Combed Cotton & Poly-fill",
          Size: "Approx. 22 cm (8.5 in) tall",
          LeadTime: "6–8 days made to order",
          Care: "Spot clean or gentle hand wash",
        },
      },
      {
        id: "meadow-floral-coasters",
        title: "Meadow Scalloped Coasters (Set of 4)",
        category: "accessories",
        badge: "Home Decor",
        price: 2800,
        status: "available",
        featured: false,
        image: "assets/images/product-decor-coasters.jpg",
        shortDesc: "Four absorbent cotton coasters in sage, terracotta, cream, and ochre.",
        description:
          "Bring handmade warmth to morning tea and coffee rituals. Thick double-layered floral stitch absorbs condensation while protecting wooden tables.",
        specs: {
          Material: "100% Natural Cotton Yarn",
          Size: "11 cm (4.3 in) diameter each",
          LeadTime: "3–5 days made to order",
          Care: "Hand wash cold, air dry",
        },
      },
    ],
    orders: [
      {
        id: "CG-1001",
        type: "product",
        customerName: "Nethmi Perera",
        customerPhone: "077 412 8890",
        customerEmail: "",
        deliveryMethod: "Delivery",
        deliveryAddress: "No. 42, Nawala Road, Rajagiriya",
        items: [
          {
            productId: "blush-daisy-frock-set",
            title: "Blush Daisy Frock & Booties Set",
            category: "dresses",
            price: 5400,
            qty: 1,
            note: "3–6m size, gift ribbon",
            image: "assets/images/baby-dress-blush-daisy.jpg",
          },
          {
            productId: "snowflake-pom-beanie",
            title: "Snowflake Pom-Pom Baby Beanie",
            category: "baby-sets",
            price: 1850,
            qty: 1,
            note: "0–6m",
            image: "assets/images/baby-beanie-white.jpg",
          },
        ],
        total: 7250,
        status: "in-progress",
        adminNotes: "Yarn matched; booties ready, finishing scalloped skirt trim.",
        createdAt: "2026-12-05T09:15:00.000Z",
        updatedAt: "2026-12-06T14:20:00.000Z",
      },
      {
        id: "CG-1002",
        type: "custom",
        customerName: "Kavindi Silva",
        customerPhone: "071 884 3210",
        customerEmail: "",
        deliveryMethod: "Studio Pickup",
        deliveryAddress: "Studio Pickup",
        items: [
          {
            productId: "custom-request",
            title: "Custom Request: Women's Crochet Top",
            category: "tops",
            price: 5200,
            qty: 1,
            note: "Sage Meadow & Linen, Size M with 2cm longer body",
            image: "assets/images/inspire-custom-tops.jpg",
          },
        ],
        customDetails: {
          category: "Women's Crochet Top",
          palette: "Sage Meadow & Linen",
          notes: "Size M, square neck with slightly longer torso for high-waisted linen pants.",
        },
        total: 5200,
        status: "pending",
        adminNotes: "Send cotton shade card photo on WhatsApp to confirm.",
        createdAt: "2026-12-06T16:40:00.000Z",
        updatedAt: "2026-12-06T16:40:00.000Z",
      },
      {
        id: "CG-1003",
        type: "product",
        customerName: "Dilshan & Amaya",
        customerPhone: "076 903 1142",
        customerEmail: "",
        deliveryMethod: "Delivery",
        deliveryAddress: "18/3 Temple Lane, Kandy",
        items: [
          {
            productId: "heirloom-baby-blanket",
            title: "Heirloom Bobble Baby Blanket",
            category: "baby-sets",
            price: 9500,
            qty: 1,
            note: "Gift note: Welcome baby Aarav",
            image: "assets/images/product-baby-blanket.jpg",
          },
        ],
        total: 9500,
        status: "completed",
        adminNotes: "Couriered via PromptXP, customer confirmed receipt.",
        createdAt: "2026-12-01T11:05:00.000Z",
        updatedAt: "2026-12-04T17:30:00.000Z",
      },
    ],
    reviews: [
      {
        id: "rev-1",
        author: "Priya S.",
        item: "Custom Baby Blanket",
        rating: 5,
        quote: "The bobble baby blanket was the softest gift at my sister’s baby shower. Everyone asked where it was made.",
        visible: true,
      },
      {
        id: "rev-2",
        author: "Hannah L.",
        item: "Sunbeam Daisy Tote",
        rating: 5,
        quote: "My daisy tote has carried farmers’ market hauls all summer and still holds its shape beautifully.",
        visible: true,
      },
      {
        id: "rev-3",
        author: "Daniel & Noor",
        item: "Amigurumi Bunny",
        rating: 5,
        quote: "Ordering over WhatsApp felt so personal. She sent yarn shade photos so we could match our nursery.",
        visible: true,
      },
    ],
  };

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function slugify(text) {
    return String(text || "")
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "item";
  }

  function loadStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const seeded = deepClone(DEFAULT_DATA);
        saveStore(seeded);
        return seeded;
      }
      const parsed = JSON.parse(raw);
      return mergeDefaults(parsed);
    } catch {
      return deepClone(DEFAULT_DATA);
    }
  }

  function mergeDefaults(parsed) {
    const base = deepClone(DEFAULT_DATA);
    if (!parsed || typeof parsed !== "object") return base;
    return {
      version: parsed.version || base.version,
      nextOrderSeq: Number(parsed.nextOrderSeq) || base.nextOrderSeq,
      config: Object.assign({}, base.config, parsed.config || {}),
      adminAuth: Object.assign({}, base.adminAuth, parsed.adminAuth || {}),
      categories: Array.isArray(parsed.categories) ? parsed.categories : base.categories,
      products: Array.isArray(parsed.products) ? parsed.products : base.products,
      orders: Array.isArray(parsed.orders) ? parsed.orders : base.orders,
      reviews: Array.isArray(parsed.reviews) ? parsed.reviews : base.reviews,
    };
  }

  function saveStore(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    // Optional Firebase RTDB push if configured
    const dbUrl = (data.config && data.config.firebaseDbUrl || "").trim().replace(/\/+$/, "");
    if (dbUrl && /^https:\/\/.+\.firebaseio\.com$/i.test(dbUrl)) {
      const payload = Object.assign({}, data);
      delete payload.adminAuth; // Never push admin auth hash publicly unless handled by rules
      fetch(`${dbUrl}/cilanStore.json`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }).catch(() => {});
    }
    return data;
  }

  async function pullFromCloud() {
    const current = loadStore();
    const dbUrl = (current.config && current.config.firebaseDbUrl || "").trim().replace(/\/+$/, "");
    if (!dbUrl) return null;
    const res = await fetch(`${dbUrl}/cilanStore.json`);
    if (!res.ok) throw new Error(`Cloud sync HTTP ${res.status}`);
    const remote = await res.json();
    if (!remote || typeof remote !== "object") return null;
    const merged = mergeDefaults(Object.assign({}, remote, { adminAuth: current.adminAuth }));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
    return merged;
  }

  function resetToDefaults() {
    const fresh = deepClone(DEFAULT_DATA);
    saveStore(fresh);
    return fresh;
  }

  // ---- Config & Auth ----
  function getConfig() {
    return loadStore().config;
  }

  function updateConfig(partial) {
    const store = loadStore();
    store.config = Object.assign({}, store.config, partial);
    saveStore(store);
    return store.config;
  }

  function verifyAdminLogin(username, password) {
    const store = loadStore();
    const auth = store.adminAuth || DEFAULT_DATA.adminAuth;
    const targetUser = String(auth.username || "admin").trim().toLowerCase();
    const givenUser = String(username || "").trim().toLowerCase();
    if (givenUser !== targetUser) return false;
    return hashCredential(givenUser, password) === auth.passwordHash;
  }

  function updateAdminCredentials(currentPassword, newUsername, newPassword) {
    const store = loadStore();
    const currentUser = store.adminAuth.username || "admin";
    if (!verifyAdminLogin(currentUser, currentPassword)) {
      throw new Error("Current password is incorrect.");
    }
    const cleanUser = String(newUsername || currentUser).trim() || "admin";
    const passToUse = String(newPassword || "").trim() || currentPassword;
    store.adminAuth = {
      username: cleanUser,
      passwordHash: hashCredential(cleanUser, passToUse),
      updatedAt: new Date().toISOString(),
    };
    saveStore(store);
    return { username: cleanUser };
  }

  function getSession() {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.loggedIn ? parsed : null;
    } catch {
      return null;
    }
  }

  function setSession(username, remember) {
    const payload = JSON.stringify({
      loggedIn: true,
      username,
      loginAt: new Date().toISOString(),
    });
    sessionStorage.setItem(SESSION_KEY, payload);
    if (remember) {
      localStorage.setItem(SESSION_KEY, payload);
    } else {
      localStorage.removeItem(SESSION_KEY);
    }
  }

  function clearSession() {
    sessionStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(SESSION_KEY);
  }

  // ---- Categories CRUD ----
  function getCategories() {
    return loadStore().categories
      .slice()
      .sort((a, b) => (Number(a.sortOrder) || 99) - (Number(b.sortOrder) || 99));
  }

  function getCategoryMap() {
    const map = {};
    getCategories().forEach((c) => {
      map[c.id] = c.name;
    });
    return map;
  }

  function saveCategory(catInput, editingId) {
    const store = loadStore();
    const name = String(catInput.name || "").trim();
    if (!name) throw new Error("Category name is required.");
    const desiredId = slugify(catInput.id || name);

    if (editingId) {
      const idx = store.categories.findIndex((c) => c.id === editingId);
      if (idx === -1) throw new Error("Category not found.");
      const newId = desiredId;
      if (newId !== editingId && store.categories.some((c) => c.id === newId)) {
        throw new Error(`Category ID "${newId}" already exists.`);
      }
      store.categories[idx] = {
        id: newId,
        name,
        description: String(catInput.description || "").trim(),
        image: String(catInput.image || "assets/images/hero-crochet.jpg").trim(),
        featured: Boolean(catInput.featured),
        sortOrder: Number(catInput.sortOrder) || idx + 1,
      };
      // Re-link products if slug changed
      if (newId !== editingId) {
        store.products.forEach((p) => {
          if (p.category === editingId) p.category = newId;
        });
      }
    } else {
      let uniqueId = desiredId;
      let counter = 2;
      while (store.categories.some((c) => c.id === uniqueId)) {
        uniqueId = `${desiredId}-${counter++}`;
      }
      store.categories.push({
        id: uniqueId,
        name,
        description: String(catInput.description || "").trim(),
        image: String(catInput.image || "assets/images/hero-crochet.jpg").trim(),
        featured: Boolean(catInput.featured),
        sortOrder: Number(catInput.sortOrder) || store.categories.length + 1,
      });
    }
    saveStore(store);
    return store.categories;
  }

  function deleteCategory(categoryId, reassignToId) {
    const store = loadStore();
    const remaining = store.categories.filter((c) => c.id !== categoryId);
    if (remaining.length === store.categories.length) {
      throw new Error("Category not found.");
    }
    if (remaining.length === 0) {
      throw new Error("At least one category must remain.");
    }
    const targetCat = reassignToId && remaining.some((c) => c.id === reassignToId)
      ? reassignToId
      : remaining[0].id;

    store.products.forEach((p) => {
      if (p.category === categoryId) {
        p.category = targetCat;
      }
    });
    store.categories = remaining;
    saveStore(store);
    return store.categories;
  }

  // ---- Products CRUD ----
  function getProducts(options) {
    const opts = options || {};
    const list = loadStore().products.slice();
    if (opts.publicOnly) {
      return list.filter((p) => p.status !== "hidden");
    }
    return list;
  }

  function saveProduct(prodInput, editingId) {
    const store = loadStore();
    const title = String(prodInput.title || "").trim();
    if (!title) throw new Error("Product title is required.");
    const price = Number(prodInput.price);
    if (!Number.isFinite(price) || price < 0) throw new Error("Valid LKR price is required.");

    const now = new Date().toISOString();
    const cleanSpecs = {};
    if (prodInput.specs && typeof prodInput.specs === "object") {
      Object.entries(prodInput.specs).forEach(([k, v]) => {
        if (String(k).trim() && String(v).trim()) {
          cleanSpecs[String(k).trim()] = String(v).trim();
        }
      });
    }

    if (editingId) {
      const idx = store.products.findIndex((p) => p.id === editingId);
      if (idx === -1) throw new Error("Product not found.");
      const existing = store.products[idx];
      store.products[idx] = Object.assign({}, existing, {
        title,
        category: prodInput.category || existing.category,
        badge: String(prodInput.badge || "").trim() || "Handmade",
        price,
        status: prodInput.status || "made-to-order",
        featured: Boolean(prodInput.featured),
        image: String(prodInput.image || existing.image).trim(),
        imagePosition: String(prodInput.imagePosition || "center").trim(),
        shortDesc: String(prodInput.shortDesc || "").trim(),
        description: String(prodInput.description || prodInput.shortDesc || "").trim(),
        specs: Object.keys(cleanSpecs).length ? cleanSpecs : existing.specs || {},
        updatedAt: now,
      });
    } else {
      const baseSlug = slugify(title);
      let uniqueId = baseSlug;
      let counter = 2;
      while (store.products.some((p) => p.id === uniqueId)) {
        uniqueId = `${baseSlug}-${counter++}`;
      }
      store.products.unshift({
        id: uniqueId,
        title,
        category: prodInput.category || (store.categories[0] && store.categories[0].id) || "dresses",
        badge: String(prodInput.badge || "").trim() || "New Piece",
        price,
        status: prodInput.status || "made-to-order",
        featured: Boolean(prodInput.featured),
        image: String(prodInput.image || "assets/images/hero-crochet.jpg").trim(),
        imagePosition: String(prodInput.imagePosition || "center").trim(),
        shortDesc: String(prodInput.shortDesc || "").trim(),
        description: String(prodInput.description || prodInput.shortDesc || "").trim(),
        specs: Object.keys(cleanSpecs).length
          ? cleanSpecs
          : {
              Material: "100% Soft Cotton",
              Size: "Made to order",
              LeadTime: "5–8 days",
              Care: "Gentle hand wash, dry flat",
            },
        createdAt: now,
        updatedAt: now,
      });
    }
    saveStore(store);
    return store.products;
  }

  function duplicateProduct(productId) {
    const store = loadStore();
    const src = store.products.find((p) => p.id === productId);
    if (!src) throw new Error("Product not found.");
    const copy = deepClone(src);
    copy.title = `${src.title} (Copy)`;
    let uniqueId = `${src.id}-copy`;
    let n = 2;
    while (store.products.some((p) => p.id === uniqueId)) {
      uniqueId = `${src.id}-copy-${n++}`;
    }
    copy.id = uniqueId;
    copy.createdAt = new Date().toISOString();
    copy.updatedAt = copy.createdAt;
    store.products.unshift(copy);
    saveStore(store);
    return copy;
  }

  function deleteProduct(productId) {
    const store = loadStore();
    store.products = store.products.filter((p) => p.id !== productId);
    saveStore(store);
    return store.products;
  }

  // ---- Orders CRUD ----
  function getOrders() {
    return loadStore().orders
      .slice()
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  function createOrder(orderInput) {
    const store = loadStore();
    const seq = Number(store.nextOrderSeq) || 1004;
    store.nextOrderSeq = seq + 1;
    const now = new Date().toISOString();
    const items = Array.isArray(orderInput.items) ? orderInput.items : [];
    const computedTotal =
      typeof orderInput.total === "number" && !Number.isNaN(orderInput.total)
        ? orderInput.total
        : items.reduce((sum, item) => sum + (Number(item.price) || 0) * (Number(item.qty) || 1), 0);

    const newOrder = {
      id: `CG-${seq}`,
      type: orderInput.type || "product",
      customerName: String(orderInput.customerName || "Customer").trim(),
      customerPhone: String(orderInput.customerPhone || "").trim(),
      customerEmail: String(orderInput.customerEmail || "").trim(),
      deliveryMethod: orderInput.deliveryMethod || "Delivery",
      deliveryAddress: String(orderInput.deliveryAddress || "").trim(),
      items,
      customDetails: orderInput.customDetails || null,
      total: computedTotal,
      status: orderInput.status || "pending",
      adminNotes: String(orderInput.adminNotes || "").trim(),
      createdAt: now,
      updatedAt: now,
    };

    store.orders.unshift(newOrder);
    saveStore(store);
    return newOrder;
  }

  function updateOrder(orderId, updates) {
    const store = loadStore();
    const idx = store.orders.findIndex((o) => o.id === orderId);
    if (idx === -1) throw new Error("Order not found.");
    store.orders[idx] = Object.assign({}, store.orders[idx], updates, {
      updatedAt: new Date().toISOString(),
    });
    saveStore(store);
    return store.orders[idx];
  }

  function deleteOrder(orderId) {
    const store = loadStore();
    store.orders = store.orders.filter((o) => o.id !== orderId);
    saveStore(store);
    return store.orders;
  }

  // ---- Reviews CRUD ----
  function getReviews(visibleOnly) {
    const list = loadStore().reviews.slice();
    return visibleOnly ? list.filter((r) => r.visible !== false) : list;
  }

  function saveReview(revInput, editingId) {
    const store = loadStore();
    const quote = String(revInput.quote || "").trim();
    const author = String(revInput.author || "").trim();
    if (!quote || !author) throw new Error("Author and review quote are required.");
    if (editingId) {
      const idx = store.reviews.findIndex((r) => r.id === editingId);
      if (idx === -1) throw new Error("Review not found.");
      store.reviews[idx] = Object.assign({}, store.reviews[idx], {
        author,
        item: String(revInput.item || "").trim(),
        rating: Math.min(5, Math.max(1, Number(revInput.rating) || 5)),
        quote,
        visible: revInput.visible !== false,
      });
    } else {
      store.reviews.unshift({
        id: `rev-${Date.now()}`,
        author,
        item: String(revInput.item || "").trim(),
        rating: Math.min(5, Math.max(1, Number(revInput.rating) || 5)),
        quote,
        visible: revInput.visible !== false,
      });
    }
    saveStore(store);
    return store.reviews;
  }

  function deleteReview(reviewId) {
    const store = loadStore();
    store.reviews = store.reviews.filter((r) => r.id !== reviewId);
    saveStore(store);
    return store.reviews;
  }

  // ---- Cart Helpers ----
  function getCart() {
    try {
      const raw = localStorage.getItem(CART_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveCart(cart) {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
    return cart;
  }

  // ---- Image Compression Helper for Admin File Upload ----
  function compressImageFile(file, maxSize = 900, quality = 0.82) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type.startsWith("image/")) {
        reject(new Error("Please select a valid image file."));
        return;
      }
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          let { width, height } = img;
          if (width > maxSize || height > maxSize) {
            if (width >= height) {
              height = Math.round((height * maxSize) / width);
              width = maxSize;
            } else {
              width = Math.round((width * maxSize) / height);
              height = maxSize;
            }
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL("image/jpeg", quality));
        };
        img.onerror = () => reject(new Error("Could not decode image."));
        img.src = e.target.result;
      };
      reader.onerror = () => reject(new Error("Failed to read file."));
      reader.readAsDataURL(file);
    });
  }

  // ---- Backup Export / Import ----
  function exportBackupJson() {
    const data = loadStore();
    const copy = deepClone(data);
    delete copy.adminAuth;
    return JSON.stringify(copy, null, 2);
  }

  function importBackupJson(jsonText) {
    const parsed = JSON.parse(jsonText);
    const current = loadStore();
    const merged = mergeDefaults(Object.assign({}, parsed, { adminAuth: current.adminAuth }));
    saveStore(merged);
    return merged;
  }

  // ---- Formatting Helpers ----
  function formatPrice(amount, configOverride) {
    const cfg = configOverride || getConfig();
    return `${cfg.currency}${Number(amount || 0).toLocaleString("en-US")}`;
  }

  function formatPriceWithCode(amount, configOverride) {
    const cfg = configOverride || getConfig();
    return `${formatPrice(amount, cfg)} (${cfg.currencyCode})`;
  }

  function buildWhatsAppUrl(message, configOverride) {
    const cfg = configOverride || getConfig();
    const digitsOnly = String(cfg.whatsappNumber || "").replace(/\D/g, "");
    return `https://wa.me/${digitsOnly}?text=${encodeURIComponent(message)}`;
  }

  const STUDIO_IMAGE_PRESETS = [
    "assets/images/spotlight-baby-dresses.jpg",
    "assets/images/spotlight-crochet-tops.jpg",
    "assets/images/spotlight-sets-hats.jpg",
    "assets/images/inspire-custom-frocks.jpg",
    "assets/images/inspire-custom-tops.jpg",
    "assets/images/inspire-everyday-carriers.jpg",
    "assets/images/hero-crochet.jpg",
    "assets/images/product-baby-blanket.jpg",
    "assets/images/product-bag-tote.jpg",
    "assets/images/product-amigurumi-bear.jpg",
    "assets/images/product-decor-coasters.jpg",
    "assets/images/baby-dress-blush-daisy.jpg",
    "assets/images/baby-dress-peach-shell.jpg",
    "assets/images/baby-dress-emerald-orchid.jpg",
    "assets/images/baby-dress-berry-rose.jpg",
    "assets/images/baby-dress-sunshine-daisy.jpg",
    "assets/images/baby-dress-pink-rose.jpg",
    "assets/images/baby-set-blue-elephant.jpg",
    "assets/images/baby-set-crimson-bunny.jpg",
    "assets/images/baby-set-pink-bunny.jpg",
    "assets/images/baby-beanie-white.jpg",
    "assets/images/baby-hat-magenta-ruffle.jpg",
    "assets/images/top-sage-granny.jpg",
    "assets/images/top-coral-ruffle.jpg",
    "assets/images/top-azure-fringe.jpg",
    "assets/images/bag-bottle-carrier.jpg",
  ];

  global.CilanStore = {
    STORAGE_KEY,
    STUDIO_IMAGE_PRESETS,
    escapeHtml,
    slugify,
    loadStore,
    saveStore,
    pullFromCloud,
    resetToDefaults,
    getConfig,
    updateConfig,
    verifyAdminLogin,
    updateAdminCredentials,
    getSession,
    setSession,
    clearSession,
    getCategories,
    getCategoryMap,
    saveCategory,
    deleteCategory,
    getProducts,
    saveProduct,
    duplicateProduct,
    deleteProduct,
    getOrders,
    createOrder,
    updateOrder,
    deleteOrder,
    getReviews,
    saveReview,
    deleteReview,
    getCart,
    saveCart,
    compressImageFile,
    exportBackupJson,
    importBackupJson,
    formatPrice,
    formatPriceWithCode,
    buildWhatsAppUrl,
  };
})(window);
