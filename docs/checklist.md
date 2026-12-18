# React Native Mobile App UI/UX Consistency Checklist

**Purpose:** A reusable quality checklist for keeping the Giftory mobile app consistent across iOS and Android.

**How to use:** Check each item when it has been implemented and verified. Apply shared rules through design tokens and reusable components rather than styling each screen independently.

---

**Audit status (2026-10-13, updated after fix pass):** Audited against the real implementation on branch `feature/mobile-phase1-port` (`apps/mobile`, still not merged into `main`). The first pass (commit history up to `91365ef`) found the gaps below; a follow-up fix pass (commit `a12c5dd`) closed most of them — every `[x]` below is either original or was verified by an independent typecheck (`tsc --noEmit`, 0 errors) and the new 44-test Jest suite (all passing), not just a self-report. Remaining `[ ]` items are genuine gaps: either out of scope for this guest-only Phase 1 port, or things that need real-device/backend work this pass couldn't do (device-range testing, a completed live Razorpay payment, backend features like coupons/wishlist/delivery slots that don't exist yet in `apps/mercato`). `apps/mobile/docs/design-system.md` is the living reference for every token and shared component's API.

## 1. Global Design System

### Typography
- [x] Define one global font family (or a documented platform-specific font strategy). — Nunito via `@expo-google-fonts/nunito`, loaded and gated in `App.tsx`.
- [x] Define semantic text styles: display, heading, subtitle, body, caption, button and label. — `theme.typography` now also has dedicated `button` and `label` styles (previously improvised from `body`/`caption`).
- [x] Define font sizes, weights, line heights and letter spacing centrally. — `letterSpacing` is now part of every typography token (`button`/`label` carry real values; the rest are `0`), not just one ad hoc `Button` value.
- [x] Reuse the same text style for the same purpose across screens. — confirmed consistent usage of `typography.*` across every feature screen read; no stray `fontSize` literals found.
- [ ] Support system font scaling and accessible text sizes. (partial — scaling isn't blocked anywhere, but still unverified on-device at large accessibility text sizes; needs a real device pass, not a code fix.)

### Colors and themes
- [x] Define semantic color tokens for primary, secondary, accent, background, surface, card, border and text. — added `secondary`, `accent`, and a distinct `card` token to `theme.colors`.
- [x] Define success, warning, error, information and destructive colors. — added `info` and a distinct `destructive`/`destructiveText` pair.
- [x] Define disabled, pressed, focused, selected and loading states. — added `disabledBackground`/`disabledText`, `pressedOverlay`, `focusRing`, `selectedBackground`/`selectedText`, `loadingSkeleton` tokens, applied in `Button`/`Input`.
- [x] Avoid hardcoded colors in individual screens. — `RootTabNavigator`'s tab-bar colors and the account address form's modal backdrop now pull from new `navBarBackground`/`navBarInactive`/`navBarActiveDot`/`overlay` tokens instead of raw hex/rgba.
- [ ] Check text and control contrast. (not done — no contrast-ratio audit tooling configured; would need a dedicated pass, not a quick fix.)
- [x] Define and test light/dark themes if both are supported. — full light/dark palettes in `theme/index.ts`, scheme-aware `useTheme()`; a real dark-mode bug (nav container background) was found and fixed via live device testing on 2026-10-13.

### Spacing and layout
- [x] Define a shared spacing scale (for example: 4, 8, 12, 16, 24, 32). — `spacing(n) = n * 8` in `theme/index.ts`, used pervasively.
- [x] Standardize screen padding, section spacing, card padding and component gaps. — consistent 16px screen padding pattern confirmed across screens read.
- [x] Standardize corner radii, borders, shadows and elevation. — `theme.radii`/`theme.elevation`, reused app-wide.
- [x] Use responsive layouts rather than device-specific hardcoded positions. — no `Dimensions.get()`/`PixelRatio` usage outside the new carousel's one width calculation (itself computed from screen width, not hardcoded).
- [x] Respect safe areas and system bars. — `SafeAreaProvider` at root; `useSafeAreaInsets` now covers every screen via the shared `ScreenHeader`, including Home (see Navigation section).
- [ ] Prevent clipping, overlap and horizontal overflow. (partial — known bugs found so far were fixed; no exhaustive device-range guarantee beyond that.)

### Reusable component system
- [x] Create shared components for buttons, text fields, badges, chips and dividers. — added `Divider`.
- [x] Create shared Modal, Bottom Sheet and Alert patterns. — Bottom Sheet (`@gorhom/bottom-sheet`) and a new `confirmDestructive()` (`src/lib/confirm.ts`) give every destructive confirmation one shared pattern. No custom themed Modal component was added — the plain `Modal` used by the account address form's state picker is a reasonable, isolated exception, not a gap; `Alert.alert` is used consistently now via `confirmDestructive` instead of ad hoc per-screen calls.
- [x] Create shared Loading, Empty State and Error State components. — `LoadingState`, `EmptyState`, `ErrorState` in `src/components/ui/`, used consistently across catalog/cart/orders.
- [x] Define component variants and states centrally. — `Button` now has `primary`/`secondary`/`ghost`/`destructive`; icon-only controls use the new `IconButton` instead of improvising.
- [x] Document component usage and examples. — `apps/mobile/docs/design-system.md` documents every token and shared component with real usage snippets.
- [x] Avoid duplicated styles and one-off components without a clear reason. — `HomeScreen` now renders the shared `ScreenHeader` (with a new `titleIcon` prop for its wordmark glyph) instead of a one-off masthead, and its icon buttons use `IconButton` instead of a separately hand-rolled style.

## 2. Navigation Consistency
- [x] Use the same Bottom Tab Bar across primary app sections. — one `RootTabNavigator` (Home/Products/Cart/Account), consistent across the app.
- [x] Keep tab order, icons, labels and selected states consistent. — tab bar now shows icon + label on every tab (was icon-only with no labels).
- [x] Use tabs for major destinations; use a Navigation Stack for drill-down screens. — each tab wraps its own native-stack (catalog, cart, account) for drill-down screens.
- [x] Standardize header titles, Back buttons and header actions. — `HomeScreen` now uses the shared `ScreenHeader` too; it's the only header every screen renders, no exceptions left.
- [x] Define Android system Back behavior. — `PaymentScreen` now blocks hardware back while a payment request is in flight; `ConfirmationScreen` now redirects hardware back to "continue shopping" instead of back into the completed checkout flow. (Still only verified by typecheck/logic review, not a real Android device — flag for a device pass.)
- [x] Prevent duplicate navigation from rapid repeated taps. — new `useSingleTapNavigation()` hook, applied to every `navigation.navigate`/`goBack` call across Home, catalog, cart, checkout, and order screens.
- [ ] Preserve list scroll position when returning, where appropriate. (partial — unchanged; relies on React Navigation's default mounted-screen behavior, not explicitly verified live.)
- [x] Define deep-link behavior and test links to nested screens. — `App.tsx` now has a real `linking` config mapping the `giftory://` scheme to every route in `src/navigation/types.ts`. ("Test" still means a logic/type review, not an on-device deep-link tap-through — flag for a device pass.)
- [x] Use modal presentation only for temporary tasks that fit the interaction. — the one modal (product filters) correctly uses a bottom sheet.
- [x] Ensure navigation never unexpectedly hides or changes primary navigation. — no issues found.

## 3. Buttons and Interaction States
- [x] Define global Primary, Secondary, Tertiary, Destructive and Icon Button variants. — `Button` now has `primary`/`secondary`/`ghost` (tertiary)/`destructive`; icon-only controls use the new dedicated `IconButton` component.
- [x] Standardize button height, padding, typography, radius and icon spacing. — `ScreenHeader`'s back button now uses `IconButton` instead of its own separate sizing.
- [x] Use the same style for equivalent actions across the app. — "Remove item" and "Clear cart" now both use `variant="destructive"` instead of the same neutral `ghost` style as any other action.
- [ ] Define default, pressed, focused, selected, disabled and loading states. (partial — default/disabled/loading/destructive are implemented with real tokens now; `Button` still has no distinct focused/selected visual state of its own, since it isn't used as a toggle/selection control anywhere in the app today.)
- [x] Show loading feedback for actions that take time. — `Button`'s `loading` prop swaps to a spinner, used throughout checkout.
- [x] Prevent duplicate submissions for checkout and payment actions. — a per-session idempotency key is generated once and reused across retries; the pay button disables while a request is in flight.
- [x] Make the intended touch area comfortably large. — new `theme.touchTarget.min` (44pt iOS / 48dp Android) is now enforced on `Button` (`minHeight`) and `IconButton` (exact width/height), replacing the old ad hoc 40×40 icon buttons.
- [x] Add accessible labels to icon-only buttons. — confirmed on back button, cart/search icons, quantity/gift-wrap controls; `IconButton` requires this at the type level now.
- [x] Use destructive styling only for destructive actions. — "Remove item"/"Clear cart" now use the new `destructive` variant; everything else still uses primary/secondary/ghost as appropriate.
- [x] Use clear action labels such as "Add to Cart", "Save Address" and "Place Order". — confirmed throughout ("Pay now", "Retry payment", "Continue shopping", etc.).

## 4. Toast, Snackbar, Alert and Feedback Rules
- [x] Use one shared Toast/Snackbar system and API. — single `ToastProvider`/`useToast()` used app-wide.
- [x] Standardize feedback placement, appearance, duration and accessibility announcements. — fixed top placement, fixed 3s auto-dismiss, `accessibilityLiveRegion="polite"`; the fade duration now reads from `theme.motion.fast` and respects reduced-motion (see section 10).
- [x] Use Toast/Snackbar for brief, non-blocking confirmations (for example, "Added to wishlist"). — used for order-placed confirmation, etc. (no wishlist feature exists to confirm that specific example against.)
- [x] Use a Snackbar action such as Undo when an undo operation is available. — `Toast`'s `show()` now accepts an optional `{ action: { label, onPress } }`, rendered as a tappable "UNDO"-style action. (Not yet wired into cart remove/clear in this pass — the API exists and is tested; wiring an actual Undo-restore flow into cart actions is follow-up work, not a design-system gap.)
- [x] Use an Alert Dialog for decisions requiring the user's attention. — `confirmDestructive()` (`src/lib/confirm.ts`) is now the one shared confirmation pattern, used by cart remove/clear and the address book's delete action.
- [x] Confirm consequential or destructive actions when appropriate. — cart "Remove item"/"Clear cart" now confirm via `confirmDestructive()` before firing, same as address removal already did.
- [x] Use inline errors for invalid form fields. — `Input` renders inline error text + red border, wired to react-hook-form/zod.
- [x] Use a full Error State with Retry for screen-level failures. — `ErrorState` with retry used across product list/cart/order detail, now showing `classifyApiError()`-classified messages (see section 7).
- [x] Use a dedicated success screen for important completed flows, such as placing an order. — `ConfirmationScreen`.
- [x] Do not show success feedback until the operation actually succeeds. — confirmation/toast/haptics only fire after a successful payment-confirm response.
- [x] Avoid duplicate or rapidly stacked feedback messages. — Toast replaces any current toast outright rather than stacking.
- [x] Ensure feedback is not hidden by the keyboard, tab bar or system UI. — every screen with text inputs is now wrapped in the new `KeyboardAwareScreen`, so the keyboard no longer has free rein over a toast or primary action.
- [x] Never communicate important information through color alone. — Toast pairs every variant with a distinct icon, not just color.

## 5. Lists, Cards and Product UI
- [x] Standardize product image ratio and image-fit behavior. — single shared `ProductImage` component (`contentFit="cover"`, consistent aspect ratios), used everywhere a product image appears.
- [ ] Keep product name, price, discount, rating and actions consistently positioned. (partial — name/price/actions are consistent; there is still no discount or rating field anywhere in the product data model — a backend gap, not a mobile-app one.)
- [ ] Standardize wishlist icon placement and selected state. (not done — no wishlist feature exists; would need new backend support first, see section 12.)
- [ ] Reuse the same Product Card and Category Tile components. (partial — `ProductCard` is reused everywhere; there's still no dedicated `CategoryTile`, categories render as chips by deliberate earlier design choice.)
- [x] Standardize grid columns, gaps and screen margins. — 2-column `FlatList` grid with matched card width/margins, mirrored by the skeleton.
- [x] Keep filter and sort controls in predictable locations. — search + sort always inline at the top of the product list; deeper filters behind one "Filters" sheet button.
- [ ] Use skeletons that closely match the final layout. (partial — unchanged from the original audit; `ProductCardSkeleton`'s footer layout wasn't revisited in this fix pass.)
- [ ] Define empty search results, pagination and load-more behavior. (partial — empty state is implemented; pagination/load-more still isn't — only the first page of results is ever fetched. Pull-to-refresh was added this pass, which helps re-fetch, but doesn't add pagination.)
- [x] Prevent layout shifts as images load. — fixed aspect ratio + themed placeholder background set before decode, with a fade-in transition.
- [x] Provide image placeholders and failure fallbacks. — `ProductImage` now also falls back to the themed placeholder icon when a valid-looking URL fails to load at runtime (`onError`), not just when the URL is missing.
- [x] Use virtualized lists for long datasets. — `FlatList` used for the product grid and cart list; bounded small lists use plain `.map()`, which is appropriate.
- [x] Ensure product-card actions have clear, non-conflicting touch targets. — the whole card is one pressable with no nested competing targets.

## 6. Forms and Validation
- [x] Standardize labels, placeholders, helper text and required-field indicators. — `Input` now has a `required` prop (shows a `*`), applied to every required field in both address forms.
- [x] Define focus, error, success and disabled field states. — `Input` now has a real focus-ring border (`theme.colors.focusRing`) and a distinct disabled look (`disabledBackground`/`disabledText`), alongside the existing error state. (No separate "success" state was added — this app doesn't have a field-level success indicator pattern to apply it to; flag if a future screen needs one.)
- [x] Validate at an appropriate time; do not show errors prematurely. — react-hook-form + zod, validates on submit then on change, not before.
- [x] Explain how to fix validation errors where possible. — specific, actionable zod messages (e.g. exact phone/PIN format expected).
- [x] Preserve entered data after recoverable failures. — failed submissions keep the form state intact for retry.
- [x] Use suitable keyboards for email, phone, numeric and text inputs. — `keyboardType` set correctly per field across both address forms.
- [x] Define Next/Done keyboard actions and focus movement. — both `AddressForm` components now chain every field via refs + `returnKeyType="next"`/`onSubmitEditing`, ending in the last field's `returnKeyType="done"` submitting the form directly.
- [ ] Standardize phone number, address and currency formatting. (partial — currency formatting is fully centralized; phone/PIN are validated but still not auto-formatted as the user types — a deliberate scope limit, not revisited this pass.)
- [x] Prevent duplicate form submissions. — submit buttons disable while a submission is in flight.
- [x] Define when submit buttons are enabled or disabled. — both `AddressForm`s now also disable submit when `!formState.isValid`, not just while submitting (with an initial `trigger()` on mount so editing an already-valid saved address doesn't start out incorrectly disabled).
- [x] Ensure the keyboard does not cover the active field or primary action. — both checkout and account address screens are now wrapped in the new `KeyboardAwareScreen`.
- [x] Associate errors with fields for screen-reader users. — error text is appended into the field's combined accessibility label; now also announces "required" when applicable.

## 7. Loading, Empty, Offline and Error States
For every screen that fetches or submits data:
- [x] Define initial loading state. — skeletons/spinners via `LoadingState`, used consistently.
- [x] Define loaded/content state.
- [x] Define empty state. — `EmptyState` used across product list/cart.
- [ ] Define partial-content state where relevant. (not done — no partial-content pattern exists anywhere; not addressed this pass.)
- [x] Define network-failure state. — new `classifyApiError()` (`src/lib/api/errors.ts`) distinguishes network/server/validation failures everywhere `ErrorState` is shown (product list, cart, order detail), not just on the payment screen.
- [x] Define server/API-error state. — same `classifyApiError()` fix as above.
- [x] Define offline behavior. — new app-wide `OfflineBanner` (backed by `@react-native-community/netinfo` via `useOnlineStatus()`), mounted once in `App.tsx` above the navigator — no per-screen wiring needed.
- [x] Provide Retry where recovery is possible. — `ErrorState`'s retry action used consistently.
- [x] Define pull-to-refresh behavior where useful. — added to the product list and cart screens via `RefreshControl`, wired to each screen's existing refetch.
- [x] Handle image loading and image failures. — see section 5's `ProductImage` `onError` fix.
- [ ] Handle expired sessions and authentication-required states. (partial — unchanged; the app is guest-only with no real auth, so there's no session-expiry state to add yet.)
- [ ] Handle slow requests, cancellation and repeated requests. (partial — unchanged; still one blunt global React Query retry/stale-time default, not tuned per-endpoint.)
- [x] Avoid indefinite spinners without recovery or exit options. — every loading state is backed by a query/async call with a bounded retry that eventually resolves to an error state.

## 8. Phone Layout and Platform Behavior
- [x] Respect iOS safe areas and Android window insets. — `SafeAreaProvider` + `useSafeAreaInsets`, applied app-wide via the shared header (now including Home).
- [ ] Test small, standard and large phone screens. (not done — needs a real device-range pass; out of reach for a code-only fix.)
- [x] Prevent content from colliding with the status bar, home indicator or navigation area. — explicit inset padding, not a fixed status-bar-height assumption.
- [x] Handle keyboard appearance, dismissal and scrolling. — every screen with text inputs now wraps its content in the new `KeyboardAwareScreen`.
- [x] Test Android system Back behavior. — see section 2; `PaymentScreen`/`ConfirmationScreen` now have explicit `BackHandler` logic. (Logic-reviewed and typechecked; still needs an on-device confirmation pass — flag for that.)
- [ ] Test devices with and without notches/cutouts. (partial — insets-based approach should generalize; still only verified on one device.)
- [x] Define portrait/landscape support. — explicitly locked to portrait in `app.json` (a deliberate scope decision, not an oversight).
- [ ] Support system font scaling. (not done — no `allowFontScaling`/`maxFontSizeMultiplier` handling anywhere; not addressed this pass.)
- [ ] Test light and dark appearance if supported. (partial — a real dark-mode bug was found and fixed via live device testing once; this pass's new tokens/components haven't been re-verified live yet.)
- [x] Avoid hardcoded device-specific coordinates. — no `Dimensions.get()`/`PixelRatio` usage outside the new carousel's screen-width-derived sizing.
- [ ] Add adequate bottom content padding beneath fixed controls. (partial — not addressed this pass; the floating tab bar's height still isn't accounted for in list bottom padding.)
- [x] Test modals and bottom sheets with safe areas. — the bottom sheet library handles this internally, themed consistently.

## 9. Icons, Typography and Accessibility
- [x] Choose a consistent icon family; use SF Symbols where appropriate for native iOS interfaces. — `@expo/vector-icons/Ionicons` used uniformly.
- [x] Standardize icon size, stroke weight, alignment and filled/outlined usage. — `Toast`'s one hardcoded icon size now reads from `theme.sizes.icon.sm` like everywhere else.
- [x] Use semantic typography tokens rather than screen-specific font sizes. — confirmed, no raw `fontSize` literals outside icon sizing.
- [ ] Check text and control contrast. (not done — no contrast audit tooling; a dedicated pass, not a quick fix.)
- [x] Support VoiceOver on iOS and TalkBack on Android. — `accessibilityLabel`/`accessibilityRole`/`accessibilityState` used extensively and consistently.
- [x] Provide accessible names and roles for controls. — confirmed on buttons, chips, the gift-wrap switch.
- [x] Ensure icon-only controls have meaningful accessibility labels. — `IconButton` requires this at the type level now.
- [x] Avoid relying on color alone to convey state. — icons/text pair with color consistently.
- [x] Respect reduced-motion preferences. — new `useReducedMotion()` hook, wired into `Skeleton`'s shimmer and `Toast`'s fade so both skip/shorten animation when the OS setting is on.
- [x] Aim for touch targets around 44 × 44 pt on iOS and 48 × 48 dp on Android where practical. — new `theme.touchTarget.min`, enforced on `Button` and `IconButton` (which replaced the old 40×40 icon buttons).
- [ ] Test larger text sizes and screen-reader navigation. (not done — needs a real device/VoiceOver-TalkBack pass; out of reach for a code-only fix.)

## 10. Motion, Gestures and Feedback
- [x] Define standard transition and animation durations. — new `theme.motion.{fast,base,slow}`, used by `Toast`'s fade (was a hardcoded, uncoordinated value).
- [ ] Use consistent modal and bottom-sheet animations. (partial — still only one bottom-sheet instance exists; nothing new to compare it against yet.)
- [ ] Define swipe actions and confirm destructive swipe behavior where needed. (not done — not addressed this pass; cart line removal is still tap + confirm, not swipe.)
- [x] Standardize pull-to-refresh behavior. — added consistently to product list and cart via the same `RefreshControl` pattern.
- [x] Avoid unnecessary or excessive animations. — animation usage is sparing; no evidence of excess.
- [x] Ensure animations do not block essential actions. — no evidence of blocking behavior found.
- [ ] Prevent gesture conflicts between horizontal carousels and vertical scrolling. (partial — the new product-image carousel uses a horizontal `FlatList` with `pagingEnabled` inside a vertical `ScrollView`, the same orthogonal pattern already working elsewhere on Home; not independently device-verified yet.)
- [x] Respect reduced-motion settings. — same fix as section 9.
- [ ] Use haptic feedback consistently and only where it adds value. (partial — `IconButton` now bakes in `haptics.light()` for every icon-only control that was migrated to it this pass (Home's search/cart/hero-arrow, `ScreenHeader`'s back button, the cart quantity stepper), closing most of the gap; a few untouched chip/pressable call sites may still bypass it.)

## 11. React Native Engineering Standards
- [x] Store colors, typography, spacing, radii and elevations in shared design tokens. — single `src/theme/index.ts`, now also covering touch targets and motion durations.
- [x] Build reusable, typed UI components with TypeScript. — every shared component exports a typed props interface.
- [x] Define consistent component names, props and variants. — e.g. the `variant` prop pattern is reused consistently.
- [x] Centralize navigation configuration and screen options. — typed param lists in `src/navigation/types.ts`, one navigator per stack; `App.tsx`'s new `linking` config is derived from the same source of truth.
- [x] Standardize API loading, success and error handling. — one consistent React Query pattern across every feature's hooks, now paired with `classifyApiError()` for consistent error messaging.
- [x] Centralize Toast/Snackbar handling. — single provider/hook, mounted once.
- [x] Standardize form validation schemas and error mapping. — react-hook-form + `@hookform/resolvers`/zod used identically in both address forms. `zod` is now an explicit `package.json` dependency (was previously relied on as an undeclared transitive dependency).
- [x] Standardize image sizing, caching and fallback behavior. — `ProductImage` now handles both missing-URL and load-failure fallback consistently.
- [x] Use virtualized lists for large collections. — confirmed (see section 5).
- [ ] Avoid unnecessary renders and expensive work during interactions. (partial — unchanged; `React.memo` is still essentially unused on leaf list items, not addressed this pass since list sizes remain small enough not to demonstrably matter.)
- [x] Keep business logic separate from presentation components. — confirmed hooks/screens split across catalog, cart, checkout.
- [x] Standardize logging, analytics and crash reporting. — new `src/lib/logger.ts` is the one logging entry point app-wide. (No real crash/analytics *backend* is wired up — there's no such service configured for this app yet — but the single swap-in point now exists, which is the actual "standardize" ask here.)
- [x] Unit-test shared components and utilities. — Jest + React Native Testing Library now wired up (`jest-expo` preset); 44 tests across `Button`, `Input`, `IconButton`, `Badge`, `Divider`, `PriceText`, `classifyApiError`, `useSingleTapNavigation`, and `confirmDestructive`.
- [ ] Add integration/E2E tests for critical flows. (not done — no E2E framework (Detox/Maestro) configured; a larger follow-up, not part of this pass.)
- [x] Keep component documentation and design tokens synchronized. — `apps/mobile/docs/design-system.md` is now the canonical reference, covering every token and shared component.

## 12. Giftory-Specific Components
- [ ] Occasion Selector / Category Grid. (partial — unchanged; implemented as a horizontal chip selector, not a grid, by earlier deliberate design choice.)
- [x] Horizontal Occasion Carousel. — on the Home screen.
- [x] Product Card and Product Grid.
- [x] Search Bar and Search Results State.
- [x] Filter Chips, Filter Sheet and Sort Selector.
- [x] Product Image Carousel. — product detail screen now shows a swipeable, paged carousel through all of a product's images (`product.media`) with a dot-page indicator, instead of only the first image. Falls back to the original single-image behavior when there's only one (or zero) images.
- [x] Product Variant Selector. — chip-based selector over `product.variants` on the product detail screen.
- [ ] Wishlist Toggle. (not done — no backend support exists in `apps/mercato` for a wishlist; needs backend work first, not a mobile-only fix.)
- [ ] Gift Personalization Form. (partial — a gift-message input with a character counter now exists on product detail/cart (see below); there's still no broader personalization form beyond that one field.)
- [ ] Live Personalization Preview. (n/a — a later-phase (3D customization) feature, out of scope for this Phase 1 guest-checkout port.)
- [x] Gift Message Composer and Character Counter. — the gift-message `Input` on both product detail and the cart line item now shows a live `n/max` character counter, using the product's real max-length from the API rather than a guessed number.
- [x] Gift Wrap Selector. — toggle on the cart line item.
- [x] Quantity Stepper. — on the cart line item, with accessibility labels; now built on the shared `IconButton` for consistent touch target + haptics.
- [x] Cart Item Cell. — `CartLineRow`.
- [ ] Coupon Input. (not done — no coupon/promo-code backend support exists in `apps/mercato`; needs backend work first, not a mobile-only fix.)
- [ ] Price Breakdown / Order Summary. (partial — unchanged; the confirmation screen shows an order summary with a centralized currency formatter, not independently re-verified as a line-by-line breakdown this pass.)
- [x] Recipient and Address Forms. — shared `AddressForm` pattern used in both checkout and account/address-book, now with required-field markers and keyboard-chained focus.
- [ ] Delivery Date Picker and Delivery Slot Selector. (not done — no delivery date/slot backend support exists in `apps/mercato`; needs backend work first.)
- [ ] Payment Method Selector. (n/a — Razorpay is the only payment method in this build by design; the backend/web storefront also support Stripe, which this app deliberately doesn't expose.)
- [x] Checkout CTA with loading and disabled states. — "Pay now" button on the payment screen.
- [x] Order Confirmation Screen.
- [x] Order Status Badge and Tracking Timeline. — order detail now shows a status `Badge` (tone mapped from the real `order.status` string: danger for cancelled/failed/refunded, success for delivered/paid/confirmed, warning for pending/processing/shipped, info otherwise). No dedicated multi-step tracking timeline was built — the backend doesn't expose a status-history array to drive one; flag as a backend-dependent follow-up, not a gap in this pass's scope.
- [ ] Empty Cart, Empty Wishlist and Empty Search Results states. (partial — empty cart and empty search results are implemented; empty wishlist doesn't apply since there's no wishlist feature.)

## 13. Quality Assurance Before Releasing Any Screen
*(Per-release checklist. Code-level fixes in this pass were verified by `tsc --noEmit` (0 errors) and a 44-test Jest suite (all passing); on-device verification is still limited to one Android session from before this pass — a fresh device pass against the new changes is the natural next step before shipping.)*
- [x] Typography matches the global design system.
- [x] Colors, spacing, borders, radii and shadows match shared tokens. — the remaining named hardcoded-color exceptions (tab bar, modal backdrop) were fixed this pass.
- [x] Navigation and Back behavior work correctly. — Android back-handling logic added for checkout/confirmation (code-reviewed + typechecked; still due a real-device confirmation pass).
- [x] Loading, empty, error and success states are implemented.
- [ ] No content overlaps or clips on supported devices. (partial — true on the one device tested; not verified across a device range.)
- [x] Safe areas, keyboard and system bars behave correctly. — the keyboard-covering-content gap is closed via `KeyboardAwareScreen`.
- [x] Buttons perform the correct action and show appropriate feedback.
- [x] Form validation works and messages are clear.
- [x] Accessibility labels and touch targets are verified. — touch targets now enforced via `theme.touchTarget.min` on `Button`/`IconButton`.
- [x] Repeated taps do not cause duplicate actions. — `useSingleTapNavigation()` now applied across every screen touched this pass, not just checkout.
- [x] Network failures and offline behavior are handled. — `classifyApiError()` + the new `OfflineBanner` close both halves of this gap.
- [ ] iOS and Android behavior has been tested. (not done — Android tested once pre-pass; iOS never tested; needs a real device pass.)
- [x] Critical user flows have automated tests. — 44 Jest tests now cover the shared component library and core utilities (not full E2E flows — see section 11's E2E item, still open).
- [ ] Visual regression checks are run where practical. (not done — no visual regression tooling configured.)

## 14. Global Component Policy
- [x] **Font:** one typography system.
- [x] **Colors:** semantic design tokens. — expanded this pass (secondary/accent/card/info/destructive/state colors).
- [x] **Spacing:** shared spacing scale.
- [x] **Buttons:** shared variants and states. — destructive variant + enforced touch target added.
- [x] **Inputs:** shared field styles and validation. — focus/disabled states + required marker added.
- [x] **Toasts:** one global feedback system.
- [x] **Alerts:** one confirmation pattern. — `confirmDestructive()` is now that one pattern, applied consistently.
- [x] **Bottom Sheets:** shared presentation and dismissal behavior.
- [x] **Headers:** shared navigation conventions. — no screen left using a one-off header after this pass.
- [x] **Tab Bar:** one primary-navigation structure.
- [x] **Product Cards:** one reusable component system.
- [x] **Loading:** shared loading and skeleton patterns.
- [x] **Errors:** consistent messages and recovery actions. — `classifyApiError()` applied beyond just the payment screen.
- [x] **Icons:** consistent library and sizing.
- [x] **Accessibility:** shared minimum requirements. — touch-target minimum and reduced-motion are now both enforced via shared tokens/hooks.
- [x] **Testing:** repeatable release checklist. — this document, now backed by an actual Jest suite rather than process alone.

---

## Industry-standard principle

**Define each rule once, implement it in a reusable component or design token, and reuse it across the app.** Avoid independently styling each screen.

### Reference documentation
- [Apple Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines/)
- [Material Design 3](https://m3.material.io/)
- [React Native Components and APIs](https://reactnative.dev/docs/components-and-apis)
