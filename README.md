# The Kneedy Loaf

A one-page site for The Kneedy Loaf, Maria's cottage sourdough bakery in Deltona, Florida. It is plain HTML, CSS, and JavaScript. There is no build step.

## Run it locally

From this folder:

```bash
python3 -m http.server 8741
```

Open the site at the root of that server. On a phone, use the computer's address on the same Wi-Fi. Paths inside the site are relative, so the folder can also be uploaded as-is to any static host.

## Edit prices and items

All prices, names, and the pickup minimum live in [`data/menu.json`](data/menu.json). `priceCents` is cents, so `$10` is `1000`, `$3.50` is `350`, and `$3.75` is `375`.

Current figures:

| Item | Price |
| --- | --- |
| Plain sourdough loaf | $10 |
| Mix-in loaves: 3 cheese blend, jalapeño cheddar, cranberry pecan, guava and cream cheese, strawberry white chocolate, pepperoni and mozzarella | $14 |
| Sandwich bread, unsliced | $10 |
| Plain bagels | $3 each / $16 half dozen / $30 dozen |
| Mix-in bagels (everything, cheddar jalapeño, cinnamon raisin) | $3.75 each / $20 half dozen / $38 dozen |
| Browned butter chocolate chip cookies | $3.50 each / $18 half dozen |
| Large stuffed cookies (such as marshmallow) | $4.50 each / $24 half dozen |
| Spanish-style rolls | $10 half dozen / $18 dozen |
| Dried sourdough starter, with instructions | $10 |
| Seasonal shaped loaf (such as pumpkin) | $15 |
| Bundle: a loaf plus a half dozen cookies | $27 |
| Minimum pickup order | $10 |

Each mix-in loaf is its own entry in `items`. Add an object to offer a new flavor, or delete one to retire it. Set `"hidden": true` to take an item off the page without deleting it. `maxQty` caps each stepper.

The free-cookie offer is also in that file. A qualifying loaf adds one free cookie per order (`freeCookie.mode` is `"once"`). Change the mode to `"per-loaf"` if Maria gives one cookie for every loaf. Items with `grantsFreeCookie` are the plain loaf, the mix-in loaves, sandwich bread, and the seasonal shaped loaf. The $27 bundle does not add a second cookie, because it already includes cookies. Flip `grantsFreeCookie` on any item to change that.

**Confirm with Maria:** whether sandwich bread should include the free cookie, whether the bundle should include an extra one, and whether the cookie is once per order or once per loaf. The bundle does not name which loaf or which cookies; customers put that in the notes.

Do not put a street address anywhere on the site. Pickup copy stays: "Home pickup in Deltona, FL, exact address sent after your order is confirmed."

## Photos

The bakery photos live in `assets/`. Cards and the photo gallery read paths from `data/menu.json`.

- Plain sourdough: `scored-loaf.jpg`, `two-loaves.jpg`, `plain-crumb.jpg` (also the hero)
- 3 cheese blend: `three-cheese.jpg`
- Jalapeño cheddar: `jalapeno-cheddar.jpg`
- Cranberry pecan: `cranberry-pecan.jpg`
- Pepperoni and mozzarella: `pepperoni-loaf.jpg`. The caption says pepperoni only.
- Seasonal pumpkin-shaped loaf: `pumpkin-loaf.jpg`
- Bagels: `bagels.jpg`, shown once above the bagel list, not on a single flavor
- Large stuffed cookies: `cookies.jpg` (marshmallow in the center)
- Spanish-style rolls: `rolls.jpg`
- Gallery only: `cheesy-loaf-crumb.jpg`, `loaf-crumb-golden.jpg`, and `sundried-tomato.jpg`. Those are not for sale.

## How orders work

The pickup cart lets someone add items with + and −, see a running total, and enter their name, phone, preferred pickup day, and notes. The page will not send an order under the $10 minimum. Payment is at pickup. Nothing on the page charges a card.

Sending uses [FormSubmit](https://formsubmit.co) (no backend). The message goes to `thekneedyloaf@gmail.com`. That address is not written in the page text; `js/main.js` assembles it only for the form request. The email body is the order summary: items, quantities, line prices, free cookie, total, and the prepaid payment note.

FormSubmit needs a one-time activation. The first submission emails `thekneedyloaf@gmail.com` an "Activate Form" link (check Spam and Promotions if it is not in the inbox). FormSubmit holds submissions for 30 days and delivers them after someone clicks that link. The page treats that activation response as received, not as a failed order. Other FormSubmit errors still show the fallback to Instagram or the phone.

After activation, FormSubmit can give you a random address hash. Replace the inbox in `js/main.js` with that hash if you want the Gmail address out of the script too.

The other path is the **Order on Instagram** button, which opens `https://ig.me/m/thekneedyloaf`. The profile is `https://instagram.com/thekneedyloaf`. The phone number `+1 (386) 331-7118` is a tap-to-call and tap-to-text link.

## QR code

`qr/qrcode.png` and `qr/qrcode.svg` open https://thekneedyloaf.com. They use high error correction and a quiet zone.

To regenerate:

```bash
python3 -m pip install segno
python3 scripts/generate-qr.py https://thekneedyloaf.com
```

## Publish

The site is the folder itself. It is served on GitHub Pages at https://thekneedyloaf.com (custom domain; `CNAME` in the repo root). Paths inside the site are relative, so the folder can also be uploaded as-is to any static host.

- **GitHub Pages:** push the folder and set Pages to the branch root, with the custom domain `thekneedyloaf.com`.
- **Netlify:** deploy the folder. Build command stays empty. Publish directory is the root.
- **Vercel:** import the folder as a static site. No framework preset and no build command.

## Check the cart math

```bash
node --test tests/formsubmit.test.mjs
```
