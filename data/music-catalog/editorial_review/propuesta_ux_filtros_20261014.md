# Proposed changes to the /music/ filters (not implemented)

Date: 2026-10-14. Status: **proposal for approval**. No code was changed during this mission. The references describe `js/music-page.js` in its current local version, which is uncommitted.

## Adjustment 1 · OR within a group, AND between groups

### Current behaviour

`matchesFacets` requires **every** selected chip, across all groups (AND everywhere):

```js
function matchesFacets(x){return Object.keys(chosen).every(group=>[...chosen[group]].every(id=>FACETS[group](x).includes(id)))}
```

So choosing «Melancholic» and «Bright» returns only works that have both moods. Each new chip narrows the list. Once there are more classified works, that makes exploring hard.

### Proposed behaviour

- **Within moods:** OR. «Melancholic» + «Bright» returns works that have either one.
- **Within genres:** OR. «Pop» + «Rock» returns works with either genre.
- **Between moods and genres:** AND. («Melancholic» or «Bright») and («Rock»).
- **Unchanged:** artist, Luis Guinea credit and search keep combining with AND.

Minimal change:

```js
function matchesFacets(x){return Object.keys(chosen).every(group=>!chosen[group].size||[...chosen[group]].some(id=>FACETS[group](x).includes(id)))}
```

### Knock-on changes

1. **Chip counts.** Each chip must show how many works would match if that chip were added.
   - Count each group against the list filtered by **every other group**, plus artist, credit and search, but not by its own group.
   - The current count over `visible` would show 0 for alternatives that do add results under OR.
   - In `updateChips`, `base` would be computed separately for each group.
2. **Disabled chips.** A chip is disabled only if adding it would add nothing (count 0 under the rule above).
3. **Accessibility.**
   - Each group's visible label should say how it combines. Proposed text:
     - Spanish: «Mood (cualquiera)» / «Género (cualquiera)».
     - English: «Mood (any)» / «Genre (any)».
   - Alternatively, add a hint linked with `aria-describedby`.
   - The live counter (`role="status"`) needs no changes.
4. **Works with no classification.** The rule does not change: they appear in the general catalogue and only drop out when a mood or genre chip is active.
5. **Tests to update.** `test_artist_mood_and_genre_filters_combine_and_clear` in `data/music-catalog/test_music_preview_frontend.py` asserts AND within a group. It would need:
   - one case of two moods returning the union;
   - one case of mood plus genre returning the intersection;
   - chip counts under OR.

### Risks

- The list grows as the user marks more chips. That is the expected OR behaviour, but it differs from today.
- It must be visible in the interface, which is why the group labels change.

## Adjustment 2 · «Clear filters» also resets the sort

### Current behaviour

`resetFilters()` clears search, credit, artist and chips, but **keeps the sort**:

```js
function resetFilters(){
  search.value='';role.value='';if(artistFilter)artistFilter.value='';
  chosen.mood.clear();chosen.genre.clear();
  renderList();
}
```

The «Show all recordings» button in the empty state uses the same function.

`#clear` is disabled when nothing is filtered (`filtering()`), even if the sort differs from «Curated selection».

### Proposed behaviour

«Clear filters» returns the catalogue to its initial state:

- empty search;
- all credits;
- all artists;
- no chips selected;
- sort set to **Curated selection** (`curated`).

Minimal change:

1. In `resetFilters()`, add `if(sort)sort.value='curated';`.
2. In `filtering()`, add `||(sort&&sort.value!=='curated')`, so the button is enabled when only the sort has changed.

### Decisions this needs

1. **Button name.** Since it now also resets the sort, «Clear filters» describes it imprecisely.
   - Options: «Restablecer» / «Reset», or «Limpiar filtros y orden» / «Clear filters and sort».
   - Recommendation: «Restablecer» / «Reset all».
2. **«Show all recordings» in the empty state.** Should it also reset the sort?
   - Recommendation: no. Its purpose is to recover results, and keeping the sort the user chose is less surprising.
   - This needs two functions, `resetFilters()` and `resetAll()`, instead of one.
3. **Focus after resetting.** Keep the current behaviour: focus goes to the first enabled chip.

### Tests to update

- `test_artist_mood_and_genre_filters_combine_and_clear` today checks that the sort survives clearing. It would need to assert that `#sort` returns to `curated` after `#clear`, and stays unchanged after `#reset`.

## Verification plan, after approval

- ES and EN.
- 1440 px and 390 px.
- Keyboard (Tab, Enter and Space on chips).
- Playback after filtering and resetting.
- Counter announced by the screen reader.
- The focused front-end music tests.
