# KABHI Mobile Responsive QA Report

## Scope

This audit addresses the reported fixed-navigation, sticky-header, menu-category, and AI-assistant issues without changing routes, cart calculations, or API behavior. Shared responsive styles were reviewed for customer and portal navigation. Browser measurements were taken on the customer home page and AI assistant at the viewport sizes below.

## Findings and fixes

| Screen / element | Before and root cause | Fix | After |
| --- | --- | --- | --- |
| Customer bottom navigation | The fixed navigation sat at the viewport edge without accounting for device safe-area insets; icons were also visually small. | Added `viewport-fit=cover`, safe-area bottom padding, an accurate shared mobile-nav height token, 24px icons, and 48px minimum navigation targets. The same nav layout is enabled for short landscape viewports. | Navigation and icons remain within the viewport and clear the assistant launcher at tested mobile sizes. Nonzero physical-device insets were not available for verification. |
| Floating AI launcher | At 320–430px, its former bottom offset allowed it to overlap the bottom navigation. | Positioned the closed launcher above the mobile-nav height plus a 12px gap and assigned it a lower z-index than the nav. | Measured a 12px gap at 320×740 and 390×844; the nav remains above the launcher. |
| Mobile restaurant cart summary | The mobile summary consumed menu space while the header already exposes cart access. | Hide the cart summary on mobile; retain the top-header cart button and item count. The desktop summary remains available. | Header cart access remains present. Cart calculations and `openCart()` behavior were not changed. A restaurant menu/cart flow could not be reliably exercised with the local API unavailable. |
| Mobile checkout navigation | The fixed checkout action dock was positioned 12px above the screen bottom for guests, overlapping the bottom navigation. Its nav offset and clearance had only applied to signed-in customers. | Apply checkout navigation spacing to all checkout sessions, position the action dock above the nav, and reserve enough page-bottom space for both fixed elements. | The bottom navigation remains accessible in guest and signed-in checkout; the checkout action dock sits above it with a 12px gap. Verified in the browser at 320×740 and 390×844. |
| Public header | The inner header was sticky inside a same-height Angular component host, so the host scrolled away and took the header with it. | Bind a host class and make the public-header component host sticky; keep its inner header in normal positioning. Raise the host while its mobile menu is open. | After scrolling, header top measured 0px at 320×740, 390×844, 768×1024, and 667×375. Opening the mobile menu applied z-index 60 and displayed the navigation. |
| Menu category navigation | A duplicate sticky category indicator was reported. The reviewed menu tabs are horizontally scrollable and category headings are in normal flow; no sticky category rule remains. | Keep category tabs in normal flow and horizontally scrollable; do not add a second sticky title. | No additional sticky category indicator is used by the reviewed styles. Restaurant-menu runtime behavior was not verified. |
| AI assistant panel | The longer title could wrap on narrow screens; chips and controls risked crowding the panel. | Use the single-line “KABHI AI” title with ellipsis support, constrain the panel to the safe viewport, horizontally scroll context/prompt chips, and maintain 44px controls. | At 320×740, the panel measured 281×651px and fit within the viewport; the title remained on one line and visible controls measured at least 44px high. |
| Layering and safe areas | Fixed elements used scattered numeric layers and did not consistently account for device insets. | Centralize navigation, sticky-header, assistant, drawer, modal, toast, and loader z-index tokens; apply safe-area insets to the relevant header, footer, nav, drawer, and assistant rules. | The closed assistant is below the bottom nav; an open menu is above the assistant. Safe-area behavior with real device insets remains unverified. |
| Horizontal overflow | No document-width overflow was measured in the baseline checks. | No broad overflow override was added; preserve existing responsive layouts and verify the measured customer page widths after the changes. | `documentElement.scrollWidth` did not exceed `innerWidth` at the tested sizes. |

## Viewports checked

| Viewport | Coverage |
| --- | --- |
| 320×740, 360×800, 375×812, 390×844, 412×915, 430×932 | Portrait customer page layout and launcher/nav spacing; AI panel opened at 320×740; checkout nav/dock overlap checked at 320×740. |
| 667×375, 844×390 | Short landscape responsive rules and mobile navigation; sticky header rechecked at 667×375. |
| 768×1024 | Tablet customer page and sticky header. |

## Coverage limits

- Browser QA was performed in the integrated browser, not on physical iOS or Android devices or multiple mobile browsers.
- The local API was unavailable or returned errors for some requests. Restaurant menu/cart interactions and authenticated flows could therefore not be treated as verified.
- Admin, restaurant, checkout, order tracking/history, profile, favorites, and authentication routes were not individually exercised at every viewport. Their shared styles were reviewed, but this report does not claim complete route-by-route runtime validation.
- The customer bottom navigation is mounted outside the changing ordering-page content and remains present across guest/customer views. The checkout action dock was the only normal-flow ordering control found to overlap it; other full-screen modal backdrops intentionally take precedence while open.
- Existing local analytics and image/API request errors are unrelated to the responsive CSS and were not changed.

## Validation

- `npm.cmd run build` — passed; existing blog and SEO component CSS budget warnings remain.
- `git diff --check` — passed.
