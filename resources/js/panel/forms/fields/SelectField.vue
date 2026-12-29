<script setup lang="ts">
import { Check, ChevronsUpDown } from '@lucide/vue';
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Combobox,
    ComboboxAnchor,
    ComboboxGroup,
    ComboboxInput,
    ComboboxItem,
    ComboboxItemIndicator,
    ComboboxList,
    ComboboxTrigger,
    ComboboxViewport,
} from '@/components/ui/combobox';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import FieldWrapper from '@/panel/forms/fields/FieldWrapper.vue';
import {
    fetchOptions,
    useFormValues,
    useOptionsUrl,
} from '@/panel/forms/optionsEndpoint';
import type { SelectFieldDefinition, SelectOption } from '@/panel/types/form';
import { useTranslator } from '@/composables/useTranslator';

const { t } = useTranslator();

const props = defineProps<{
    field: SelectFieldDefinition;
    modelValue: unknown;
    error?: string;
}>();

const emit = defineEmits<{
    'update:modelValue': [value: string | string[]];
}>();

/**
 * A many-to-many select holds a set of keys. Narrowed rather than asserted,
 * because the value arrives from the server as untyped JSON like every other
 * field value.
 */
const selected = computed<string[]>(() =>
    Array.isArray(props.modelValue)
        ? props.modelValue.map((entry) => String(entry))
        : [],
);

const single = computed<string | undefined>(() =>
    typeof props.modelValue === 'string' || typeof props.modelValue === 'number'
        ? String(props.modelValue)
        : undefined,
);

const optionsUrl = useOptionsUrl();
const formValues = useFormValues();

/**
 * Every label this field has been shown, by value.
 *
 * The combobox drops its search when it closes, which puts the list back to
 * the page the form arrived with — and a record found by searching is, by
 * definition, one that page did not contain. Without this the trigger would
 * lose the name of what was just chosen the moment the popup closed.
 */
const known = ref(new Map<string, string>());

function remember(list: SelectOption[]): void {
    for (const option of list) {
        known.value.set(option.value, option.label);
    }
}

watch(() => props.field.options, remember, { immediate: true });

/**
 * Falls back to the value itself: an edit form can hold a record the bounded
 * first page did not include, and a raw key is a truer answer than a
 * placeholder claiming nothing is chosen.
 */
function labelOf(value: string): string {
    return known.value.get(value) ?? value;
}

/**
 * What the remote list is currently doing.
 *
 * A failed search used to be invisible: `run()` returned without touching the
 * options, so a query for "bob" that the server refused left Alice and Alina
 * on screen with nothing to say they were the answer to a different question.
 * Somebody could pick one believing it matched what they typed.
 *
 *   idle      no search running; the list is whatever the form arrived with
 *   loading   a request is out
 *   results   the last request answered
 *   empty     the last request answered with nothing
 *   error     the last request failed and there is nothing behind it
 *   stale     the last request failed and older results are still up
 */
type SearchState = 'idle' | 'loading' | 'results' | 'empty' | 'error' | 'stale';

const search = ref('');
const state = ref<SearchState>('idle');
const searching = computed(() => state.value === 'loading');
const failed = computed(
    () => state.value === 'error' || state.value === 'stale',
);

/**
 * The options the server sent with the form, replaced by a search result once
 * there is one.
 *
 * A relation-backed select renders one bounded page of a table that may have
 * thousands of rows, so the list it arrives with is a starting point rather
 * than the whole truth. Searching is only offered when the field says it is
 * searchable *and* the form provided somewhere to ask.
 */
const searched = ref<SelectOption[] | null>(null);

const canSearch = computed(
    () => props.field.searchable && optionsUrl() !== null,
);

/**
 * Scroll pagination: which page `searched` (or, before any search, the
 * field's own bounded first page) ends at, and whether the server says there
 * is another one past it.
 *
 * Seeded from `field.hasMoreOptions` — the same flag computed for the page
 * sent with the form — so the combobox knows before anyone has scrolled or
 * typed whether reaching the bottom of what it already has should ask for
 * more.
 */
const page = ref(1);
const hasMore = ref(props.field.hasMoreOptions);
const loadingMore = ref(false);

const options = computed<SelectOption[]>(() => {
    const listed = searched.value ?? props.field.options;

    // The selected options are kept in the list whatever it currently holds,
    // or choosing one and then typing would blank the control's own label —
    // and one picked from a search would vanish from the list it was picked
    // from as soon as the combobox closed and dropped that search.
    const values =
        single.value === undefined
            ? selected.value
            : [...selected.value, single.value];

    const chosen = values
        .filter(
            (value) =>
                known.value.has(value) &&
                !listed.some((entry) => entry.value === value),
        )
        .map((value) => ({ value, label: labelOf(value) }));

    return [...chosen, ...listed];
});

/**
 * What the combobox lists. reka-ui refuses an empty string as an item's
 * value — it is how the combobox spells "nothing chosen", which the
 * placeholder already says — and throws rather than rendering, which would
 * take the whole form down over one option.
 */
const choices = computed(() =>
    options.value.filter((option) => option.value !== ''),
);

/** How many chosen values the combobox trigger names before summarising. */
const TRIGGER_BADGES = 3;

let timer: ReturnType<typeof setTimeout> | null = null;

/**
 * Debounced, because this is a keystroke and the answer is a query. An empty
 * term clears the result rather than asking for an unfiltered page the field
 * already has.
 */
watch(search, (term) => {
    if (timer !== null) {
        clearTimeout(timer);
    }

    if (!canSearch.value) {
        return;
    }

    if (term.trim() === '') {
        searched.value = null;
        state.value = 'idle';
        page.value = 1;
        hasMore.value = props.field.hasMoreOptions;

        return;
    }

    state.value = 'loading';

    timer = setTimeout(() => {
        void run(term);
    }, 250);
});

async function run(term: string): Promise<void> {
    const url = optionsUrl();

    if (url === null) {
        return;
    }

    // Only a dependent select sends the form's values. Every other search is
    // a plain GET, which is what the overwhelming majority of them are.
    const found = await fetchOptions(
        url,
        props.field.name,
        term,
        props.field.dependentOptions ? formValues() : undefined,
    );

    // A search that raced ahead of a later keystroke is stale; the later one
    // is already on its way and this answer is about a term nobody typed.
    if (search.value !== term) {
        return;
    }

    // Null means the request failed. The list is still left as it was — an
    // empty list would read as "nothing matches", which is a different and
    // wrong answer — but now the field says so, rather than letting a
    // previous query's results pass for this one's.
    if (found === null) {
        state.value = searched.value === null ? 'error' : 'stale';

        return;
    }

    remember(found.options);
    searched.value = found.options;
    page.value = 1;
    hasMore.value = found.hasMore;
    state.value = found.options.length > 0 ? 'results' : 'empty';
}

/**
 * Asks for the next page of whatever is currently listed — the term being
 * searched, or none if the field's own bounded first page is what is showing
 * — and appends what comes back rather than replacing the list with it.
 *
 * Guarded against firing while a search or an earlier "load more" is already
 * out, and against a server that claims a page is full when it is not: a
 * page that added nothing new past what the list already held ends the
 * scroll here rather than asking forever for a page that never changes (see
 * `Select::optionsUsing()`'s note on a callback that ignores pagination).
 */
async function loadMore(): Promise<void> {
    if (
        !canSearch.value ||
        !hasMore.value ||
        searching.value ||
        loadingMore.value
    ) {
        return;
    }

    const url = optionsUrl();

    if (url === null) {
        return;
    }

    const term = search.value;
    const nextPage = page.value + 1;

    loadingMore.value = true;

    const found = await fetchOptions(
        url,
        props.field.name,
        term,
        props.field.dependentOptions ? formValues() : undefined,
        nextPage,
    );

    loadingMore.value = false;

    // The term changed while this page was in flight; its answer is about a
    // search nobody is looking at any more.
    if (search.value !== term) {
        return;
    }

    // A failed page leaves the list as it was. `hasMore` stays true, so the
    // next scroll near the bottom tries again rather than giving up silently.
    if (found === null) {
        return;
    }

    const base = searched.value ?? props.field.options;
    const already = new Set(base.map((option) => option.value));
    const fresh = found.options.filter((option) => !already.has(option.value));

    remember(found.options);
    searched.value = [...base, ...fresh];
    page.value = nextPage;
    hasMore.value = fresh.length > 0 && found.hasMore;
}

/**
 * Asks again for exactly what was asked before.
 *
 * The term is read from the ref rather than captured, and `run()` reads the
 * form's values at call time, so a dependent select retries against the
 * parent's *current* value — the same state the first attempt would have used
 * had it been made now.
 */
function retry(): void {
    state.value = 'loading';

    void run(search.value);
}

/**
 * Throws away the cached search when the server re-sends this field's own
 * options.
 *
 * A dependent select's list is a function of its parent. When the parent
 * changes, the rebuild brings a new list — and a result cached from the old
 * parent would keep being shown on top of it, which is the stale-options bug
 * rather than a stale-value one. Only for a dependent field: for every other
 * select the sent list never changes, so this would never fire anyway.
 */
watch(
    () => props.field.options,
    () => {
        if (props.field.dependentOptions) {
            searched.value = null;
            page.value = 1;
            hasMore.value = props.field.hasMoreOptions;
        }
    },
);

onBeforeUnmount(() => {
    if (timer !== null) {
        clearTimeout(timer);
    }
});

/** How close to the bottom, in pixels, triggers the next page. */
const SCROLL_THRESHOLD = 48;

/**
 * Starts the next page before the reader has scrolled all the way to the end
 * of this one, so the list reads as continuous rather than as a page that
 * runs out and then, a moment later, grows.
 */
function onViewportScroll(event: Event): void {
    const viewport = event.target as HTMLElement;

    if (
        viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight <=
        SCROLL_THRESHOLD
    ) {
        void loadMore();
    }
}

function toggle(value: string, checked: boolean): void {
    const next = checked
        ? [...selected.value, value]
        : selected.value.filter((entry) => entry !== value);

    emit('update:modelValue', next);
}

/**
 * The combobox answers with whatever its items were given, which is always a
 * string here — narrowed anyway, because its emit is typed for any value.
 */
function choose(value: unknown): void {
    if (Array.isArray(value)) {
        emit(
            'update:modelValue',
            value.map((entry) => String(entry)),
        );

        return;
    }

    if (typeof value === 'string' || typeof value === 'number') {
        emit('update:modelValue', String(value));
    }
}
</script>

<template>
    <FieldWrapper
        v-slot="{ controlId, describedBy, invalid, labelledBy, labelId }"
        :name="field.name"
        :inline-label="field.inlineLabel"
        :label="field.label"
        :required="field.required"
        :helper-text="field.helperText"
        :error="error"
        :group="field.multiple && !canSearch"
    >
        <!--
            A searchable select is a combobox: the trigger reads like any other
            select, and the search lives in the popup it opens. The filtering
            is the server's — reka-ui's own filter is off, because a result the
            server matched on a column the label does not show would otherwise
            be hidden for not containing what was typed.
        -->
        <Combobox
            v-if="canSearch"
            :model-value="field.multiple ? selected : (single ?? '')"
            :multiple="field.multiple"
            :disabled="field.disabled"
            ignore-filter
            @update:model-value="choose"
        >
            <ComboboxAnchor as-child class="w-full">
                <ComboboxTrigger as-child>
                    <Button
                        :id="controlId"
                        type="button"
                        variant="outline"
                        role="combobox"
                        :aria-labelledby="labelId"
                        :aria-describedby="describedBy"
                        :aria-invalid="invalid"
                        :disabled="field.disabled"
                        :class="[
                            'w-full justify-between px-3 font-normal has-[>svg]:px-3',
                            field.multiple && 'h-auto min-h-9 py-1.5',
                        ]"
                    >
                        <span
                            v-if="field.multiple && selected.length > 0"
                            class="flex min-w-0 flex-1 flex-wrap gap-1"
                        >
                            <Badge
                                v-for="value in selected.slice(
                                    0,
                                    TRIGGER_BADGES,
                                )"
                                :key="value"
                                variant="secondary"
                                class="max-w-full"
                            >
                                <span class="truncate">
                                    {{ labelOf(value) }}
                                </span>
                            </Badge>
                            <Badge
                                v-if="selected.length > TRIGGER_BADGES"
                                variant="outline"
                            >
                                {{
                                    t('forms.select_more', {
                                        count: selected.length - TRIGGER_BADGES,
                                    })
                                }}
                            </Badge>
                        </span>
                        <span
                            v-else-if="
                                !field.multiple &&
                                single !== undefined &&
                                single !== ''
                            "
                            class="truncate"
                        >
                            {{ labelOf(single) }}
                        </span>
                        <span v-else class="truncate text-muted-foreground">
                            {{
                                field.placeholder ??
                                t('forms.select_placeholder')
                            }}
                        </span>
                        <ChevronsUpDown class="opacity-50" />
                    </Button>
                </ComboboxTrigger>
            </ComboboxAnchor>

            <ComboboxList
                align="start"
                class="w-(--reka-combobox-trigger-width) min-w-56"
            >
                <div class="relative">
                    <!--
                        `display-value` returns nothing so reka-ui never writes
                        the chosen key into the search box: it would otherwise
                        do that on every open, and the key would be sent to the
                        server as though somebody had typed it.
                    -->
                    <ComboboxInput
                        v-model="search"
                        :display-value="() => ''"
                        :aria-label="
                            t('forms.search_field', { field: field.label })
                        "
                        :placeholder="
                            t('forms.search_field_placeholder', {
                                field: field.label,
                            })
                        "
                        :aria-busy="searching ? 'true' : undefined"
                        class="pr-6"
                    />
                    <Spinner
                        v-if="searching"
                        class="absolute top-1/2 right-3 -translate-y-1/2"
                    />
                </div>

                <!--
                    A refused request is not an empty result, and results from
                    a previous query are not the answer to this one. Both were
                    silent: the list simply stayed as it was.
                -->
                <div
                    v-if="failed"
                    role="status"
                    class="flex flex-wrap items-center gap-2 border-b px-3 py-2 text-xs text-destructive"
                >
                    <span>
                        {{
                            state === 'stale'
                                ? t('forms.select_stale')
                                : t('forms.select_failed')
                        }}
                    </span>
                    <button
                        type="button"
                        class="underline underline-offset-2"
                        @click="retry"
                    >
                        {{ t('forms.retry') }}
                    </button>
                </div>

                <ComboboxViewport @scroll="onViewportScroll">
                    <p
                        v-if="state === 'empty'"
                        :class="[
                            'px-3 text-center text-sm text-muted-foreground',
                            choices.length === 0 ? 'py-6' : 'pt-3 pb-1',
                        ]"
                    >
                        {{ t('forms.select_no_matches') }}
                    </p>
                    <p
                        v-else-if="choices.length === 0 && !failed"
                        class="px-3 py-6 text-center text-sm text-muted-foreground"
                    >
                        {{
                            searching
                                ? t('forms.loading')
                                : t('forms.select_empty')
                        }}
                    </p>

                    <ComboboxGroup v-if="choices.length > 0">
                        <ComboboxItem
                            v-for="option in choices"
                            :key="option.value"
                            :value="option.value"
                            :text-value="option.label"
                        >
                            <span class="truncate">{{ option.label }}</span>
                            <ComboboxItemIndicator>
                                <Check />
                            </ComboboxItemIndicator>
                        </ComboboxItem>
                    </ComboboxGroup>

                    <!--
                        Below the list rather than replacing it: a spinner that
                        swapped out the results it was loading more of would
                        read as the search starting over, not continuing.
                    -->
                    <div
                        v-if="loadingMore"
                        class="flex items-center justify-center gap-2 px-3 py-2 text-xs text-muted-foreground"
                    >
                        <Spinner class="size-3.5" />
                        {{ t('forms.select_loading_more') }}
                    </div>
                </ComboboxViewport>
            </ComboboxList>
        </Combobox>

        <!--
            A checkbox list rather than a multi-select control: without a
            search the set is usually small, every option stays visible, and
            it needs no keyboard conventions the rest of the panel does not
            already use.
        -->
        <div
            v-else-if="field.multiple"
            role="group"
            :aria-labelledby="labelledBy"
            :aria-describedby="describedBy"
            class="flex flex-col gap-2"
        >
            <div v-if="selected.length > 0" class="flex flex-wrap gap-1">
                <Badge
                    v-for="value in selected"
                    :key="value"
                    variant="secondary"
                >
                    {{ labelOf(value) }}
                </Badge>
            </div>

            <div
                class="flex max-h-56 flex-col gap-2 overflow-y-auto rounded-md border p-3"
            >
                <div
                    v-for="option in options"
                    :key="option.value"
                    class="flex items-center gap-2"
                >
                    <Checkbox
                        :id="`${controlId}-${option.value}`"
                        :model-value="selected.includes(option.value)"
                        :disabled="field.disabled"
                        @update:model-value="
                            (checked) => toggle(option.value, checked === true)
                        "
                    />
                    <Label
                        :for="`${controlId}-${option.value}`"
                        class="font-normal"
                    >
                        {{ option.label }}
                    </Label>
                </div>

                <p
                    v-if="options.length === 0"
                    class="text-sm text-muted-foreground"
                >
                    {{ t('forms.select_empty') }}
                </p>
            </div>
        </div>

        <Select
            v-else
            :model-value="single"
            :disabled="field.disabled"
            @update:model-value="
                (value) => emit('update:modelValue', String(value))
            "
        >
            <SelectTrigger
                :id="controlId"
                :aria-describedby="describedBy"
                :aria-invalid="invalid"
                class="w-full"
            >
                <SelectValue
                    :placeholder="
                        field.placeholder ?? t('forms.select_placeholder')
                    "
                />
            </SelectTrigger>
            <SelectContent>
                <SelectItem
                    v-for="option in options"
                    :key="option.value"
                    :value="option.value"
                >
                    {{ option.label }}
                </SelectItem>
            </SelectContent>
        </Select>
    </FieldWrapper>
</template>
