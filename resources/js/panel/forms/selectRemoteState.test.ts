/**
 * @vitest-environment happy-dom
 */
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
    FieldDefinition,
    FormComponentDefinition,
} from '@/panel/types/form';

/**
 * What a searchable Select says when the list cannot be fetched.
 *
 * It said nothing. `run()` returned without touching the options when the
 * request failed, and the comment explained why — an empty list would read as
 * "nothing matches", which is a different and wrong answer. That reasoning is
 * right and the outcome was still wrong: a search for "bob" that the server
 * refused left Alice and Alina on screen, settled and unlabelled, and somebody
 * could pick one believing it matched what they typed.
 */
const { fetchOptions } = vi.hoisted(() => ({
    fetchOptions: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
}));

vi.mock('@/panel/forms/optionsEndpoint', async (original) => ({
    ...(await original<Record<string, unknown>>()),
    fetchOptions: (...args: unknown[]) => fetchOptions(...args),
}));

vi.mock('@inertiajs/vue3', () => ({
    router: {
        visit: vi.fn(),
        post: vi.fn(),
        reload: vi.fn(),
        on: () => () => {},
    },
    usePage: () => ({
        props: {
            translations: {
                forms: {
                    select_placeholder: 'Select...',
                    select_empty: 'Nothing to choose from.',
                    select_more: '+:count more',
                    select_no_matches: 'Nothing matches that search.',
                    select_failed: 'The list could not be loaded.',
                    select_stale:
                        'Showing earlier results — the update failed.',
                    select_loading_more: 'Loading more…',
                    search_field: 'Search :field',
                    retry: 'Try again',
                },
            },
        },
        url: '/',
        component: '',
        version: null,
    }),
    Link: { name: 'Link', template: '<a><slot /></a>' },
}));

const { default: FormRenderer } =
    await import('@/panel/forms/FormRenderer.vue');

const mounted: Array<{ unmount: () => void }> = [];

beforeEach(() => {
    fetchOptions.mockReset();
});

afterEach(() => {
    while (mounted.length > 0) {
        mounted.pop()?.unmount();
    }

    document.body.innerHTML = '';
});

function select(overrides: Record<string, unknown> = {}): FieldDefinition {
    return {
        component: 'field',
        name: 'owner',
        label: 'Owner',
        type: 'select',
        value: null,
        placeholder: null,
        helperText: null,
        required: false,
        disabled: false,
        inlineLabel: false,
        columnSpan: 'full',
        conditions: { visibleWhen: [], hiddenWhen: [] },
        live: null,
        validation: { required: false },
        multiple: true,
        searchable: true,
        dependentOptions: false,
        hasMoreOptions: false,
        options: [
            { value: 'alice', label: 'Alice' },
            { value: 'alina', label: 'Alina' },
        ],
        ...overrides,
    } as unknown as FieldDefinition;
}

function render(field: FieldDefinition, props: Record<string, unknown> = {}) {
    const wrapper = mount(FormRenderer, {
        attachTo: document.body,
        props: {
            form: {
                schema: [field as unknown as FormComponentDefinition],
                columns: 1,
            },
            submitUrl: '/panel/things',
            optionsUrl: '/panel/options',
            ...props,
        },
    });

    mounted.push(wrapper);

    return wrapper;
}

/*
 * The search lives in the combobox's popup, which is portalled to the body:
 * everything inside it is read from `document`, not from the wrapper.
 */
function trigger(wrapper: ReturnType<typeof render>) {
    return wrapper.get('button[role="combobox"]');
}

function searchBox(): HTMLInputElement | null {
    return document.querySelector<HTMLInputElement>('input[role="combobox"]');
}

async function open(wrapper: ReturnType<typeof render>) {
    if (searchBox() === null) {
        await trigger(wrapper).trigger('click');
        await flushPromises();
    }
}

async function type(wrapper: ReturnType<typeof render>, term: string) {
    await open(wrapper);

    const input = searchBox() as HTMLInputElement;

    input.value = term;
    input.dispatchEvent(new Event('input'));

    await flushPromises();
    await new Promise((resolve) => setTimeout(resolve, 300));
    await flushPromises();
}

function options(): HTMLElement[] {
    return [...document.querySelectorAll<HTMLElement>('[role="option"]')];
}

function labels(): string[] {
    return options().map((option) => option.textContent?.trim() ?? '');
}

function viewport(): HTMLElement {
    const element = document.querySelector<HTMLElement>(
        '[data-slot="combobox-viewport"]',
    );

    if (element === null) {
        throw new Error('No combobox viewport is rendered.');
    }

    return element;
}

/**
 * Stands in for a reader dragging the scrollbar to the end of the list: the
 * layout numbers happy-dom never computes, set directly, then the native
 * event the component's own `@scroll` listener reacts to.
 */
function scrollToEnd(): void {
    const element = viewport();

    Object.defineProperty(element, 'scrollHeight', {
        value: 1000,
        configurable: true,
    });
    Object.defineProperty(element, 'clientHeight', {
        value: 300,
        configurable: true,
    });
    Object.defineProperty(element, 'scrollTop', {
        value: 700,
        configurable: true,
    });

    element.dispatchEvent(new Event('scroll'));
}

function button(text: string): HTMLButtonElement {
    const found = [...document.querySelectorAll('button')].find(
        (candidate) => candidate.textContent?.trim() === text,
    );

    if (found === undefined) {
        throw new Error(`No button reads "${text}".`);
    }

    return found;
}

/*
 * T26 / T27 / T28 / T29 / T30 / T31
 */

describe('a searchable select', () => {
    it('says it is working while it asks', async () => {
        let settle: (value: unknown) => void = () => {};

        fetchOptions.mockImplementation(
            () => new Promise((resolve) => (settle = resolve)),
        );

        const wrapper = render(select());

        await type(wrapper, 'bo');

        expect(searchBox()?.getAttribute('aria-busy')).toBe('true');

        settle({ options: [{ value: 'bob', label: 'Bob' }], hasMore: false });
        await flushPromises();

        expect(searchBox()?.hasAttribute('aria-busy')).toBe(false);
    });

    it('separates a search that matched nothing from one that failed', async () => {
        fetchOptions.mockResolvedValue({ options: [], hasMore: false });

        const wrapper = render(select());

        await type(wrapper, 'zz');

        expect(document.body.textContent).toContain(
            'Nothing matches that search.',
        );
        expect(document.body.textContent).not.toContain('could not be loaded');
    });

    it("does not present an earlier query's options as this one's", async () => {
        fetchOptions.mockResolvedValueOnce({
            options: [
                { value: 'alice', label: 'Alice' },
                { value: 'alina', label: 'Alina' },
            ],
            hasMore: false,
        });

        const wrapper = render(select());

        await type(wrapper, 'ali');

        expect(labels()).toEqual(['Alice', 'Alina']);

        fetchOptions.mockResolvedValueOnce(null);

        await type(wrapper, 'bob');

        // Alice and Alina are still readable — blanking the list would read as
        // "nothing matches bob", which is a claim nobody made — but the field
        // now says they are not the answer to this query.
        expect(labels()).toEqual(['Alice', 'Alina']);
        expect(document.body.textContent).toContain('Showing earlier results');
    });

    it('offers a retry that asks for the same term', async () => {
        fetchOptions.mockResolvedValueOnce(null);

        const wrapper = render(select());

        await type(wrapper, 'bob');

        expect(document.body.textContent).toContain(
            'The list could not be loaded.',
        );

        fetchOptions.mockResolvedValueOnce({
            options: [{ value: 'bob', label: 'Bob' }],
            hasMore: false,
        });

        button('Try again').click();
        await flushPromises();

        expect(fetchOptions.mock.calls.at(-1)?.[2]).toBe('bob');
        expect(labels()).toContain('Bob');
    });

    it('keeps a chosen value when the list fails to load', async () => {
        fetchOptions.mockResolvedValueOnce(null);

        const wrapper = render(select({ value: ['alice'] }));

        await type(wrapper, 'bob');

        // A network failure must not quietly unpick what the user already
        // chose: the selection and the option list are different things.
        const checked = options().filter(
            (option) => option.getAttribute('aria-selected') === 'true',
        );

        expect(checked).toHaveLength(1);
        // And the chosen option stays in the list whatever the search did, or
        // the control would lose its own label.
        expect(labels()).toContain('Alice');
        expect(trigger(wrapper).text()).toContain('Alice');
    });

    it('retries a dependent search against the current form state', async () => {
        fetchOptions.mockResolvedValueOnce(null);

        const wrapper = render({
            component: 'grid',
            columns: 1,
            schema: [
                {
                    component: 'field',
                    name: 'team',
                    label: 'Team',
                    type: 'text',
                    inputType: 'text',
                    maxLength: null,
                    value: 'blue',
                    placeholder: null,
                    helperText: null,
                    required: false,
                    disabled: false,
                    inlineLabel: false,
                    columnSpan: 'full',
                    conditions: { visibleWhen: [], hiddenWhen: [] },
                    live: null,
                    validation: { required: false },
                },
                select({ dependentOptions: true }),
            ],
        } as unknown as FieldDefinition);

        await type(wrapper, 'bob');

        fetchOptions.mockResolvedValueOnce({
            options: [{ value: 'bob', label: 'Bob' }],
            hasMore: false,
        });

        // The parent changed between the failure and the retry. The retry must
        // ask with what the form holds now, not with what it held when the
        // first attempt was made — this is the PP-20 dependent-select contract.
        await wrapper.get('input[type="text"]').setValue('red');
        await flushPromises();

        button('Try again').click();
        await flushPromises();

        expect(fetchOptions.mock.calls.at(-1)?.[3]).toMatchObject({
            team: 'red',
        });
    });
});

/*
 * The combobox: a searchable select reads like any other select until it is
 * opened, and the search it opens onto is still the server's.
 */

describe('a searchable select as a combobox', () => {
    it('lists what the server matched, even when the label does not contain the term', async () => {
        // The server searched a column the label does not show. reka-ui's
        // own filter would hide Bob for not containing "bob@"; it is off.
        fetchOptions.mockResolvedValueOnce({
            options: [{ value: 'bob', label: 'Bob' }],
            hasMore: false,
        });

        const wrapper = render(select({ multiple: false }));

        await type(wrapper, 'bob@example.test');

        expect(fetchOptions.mock.calls.at(-1)?.[2]).toBe('bob@example.test');
        expect(labels()).toEqual(['Bob']);
    });

    it('keeps the name of a record found by searching once the popup closes', async () => {
        fetchOptions.mockResolvedValueOnce({
            options: [{ value: 'zed', label: 'Zed' }],
            hasMore: false,
        });

        const wrapper = render(select({ multiple: false }));

        await type(wrapper, 'ze');

        options()[0].click();
        await flushPromises();

        // Zed was never in the page the form arrived with. Closing dropped
        // the search and put that page back — the trigger still has to say
        // what was chosen, not fall back to the placeholder.
        expect(searchBox()).toBeNull();
        expect(trigger(wrapper).text()).toContain('Zed');
        expect(trigger(wrapper).text()).not.toContain('Select...');

        // And reopening lists it, marked as the choice, above the first page.
        await open(wrapper);

        expect(labels()).toEqual(['Zed', 'Alice', 'Alina']);
        expect(options()[0].getAttribute('aria-selected')).toBe('true');
    });

    it('never sends the chosen key to the server as a search', async () => {
        const wrapper = render(select({ multiple: false, value: 'alice' }));

        await open(wrapper);
        await new Promise((resolve) => setTimeout(resolve, 300));
        await flushPromises();

        expect(searchBox()?.value).toBe('');
        expect(fetchOptions).not.toHaveBeenCalled();
    });

    it('is named by the field label, not by reka-ui', () => {
        const wrapper = render(select({ multiple: false }));

        const labelledBy = trigger(wrapper).attributes('aria-labelledby');

        expect(labelledBy).toBeDefined();
        expect(
            document.getElementById(labelledBy as string)?.textContent?.trim(),
        ).toBe('Owner');
    });

    it('summarises a long selection on the trigger', () => {
        const wrapper = render(
            select({
                value: ['a', 'b', 'c', 'd', 'e'],
                options: ['a', 'b', 'c', 'd', 'e'].map((value) => ({
                    value,
                    label: value.toUpperCase(),
                })),
            }),
        );

        const text = trigger(wrapper).text();

        expect(text).toContain('A');
        expect(text).toContain('C');
        expect(text).not.toContain('D');
        expect(text).toContain('+2 more');
    });

    it('stays open while several values are picked', async () => {
        fetchOptions.mockResolvedValueOnce({
            options: [
                { value: 'bob', label: 'Bob' },
                { value: 'bea', label: 'Bea' },
            ],
            hasMore: false,
        });

        const wrapper = render(select());

        await type(wrapper, 'b');

        options()[0].click();
        await flushPromises();

        // A multiple select keeps both the popup and the search open, so the
        // second pick comes from the same results as the first.
        expect(searchBox()?.value).toBe('b');
        expect(labels()).toContain('Bea');

        options()
            .find((option) => option.textContent?.trim() === 'Bea')
            ?.click();
        await flushPromises();

        expect(trigger(wrapper).text()).toContain('Bob');
        expect(trigger(wrapper).text()).toContain('Bea');
    });
});

/*
 * Scroll pagination: a page that comes back full offers a next one, reached
 * by scrolling rather than by a button, and the next page's rows are added to
 * what is already listed rather than replacing it.
 */
describe('a searchable select scrolled to the end of a page', () => {
    it('asks for the next page and appends what it returns', async () => {
        fetchOptions.mockResolvedValueOnce({
            options: [
                { value: 'bob', label: 'Bob' },
                { value: 'bea', label: 'Bea' },
            ],
            hasMore: true,
        });

        const wrapper = render(select());

        await type(wrapper, 'b');

        expect(labels()).toEqual(['Bob', 'Bea']);

        fetchOptions.mockResolvedValueOnce({
            options: [{ value: 'ben', label: 'Ben' }],
            hasMore: false,
        });

        scrollToEnd();
        await flushPromises();

        expect(labels()).toEqual(['Bob', 'Bea', 'Ben']);

        const call = fetchOptions.mock.calls.at(-1) as unknown[];

        expect(call[2]).toBe('b');
        expect(call[4]).toBe(2);
    });

    it('stops asking once a page adds nothing new', async () => {
        fetchOptions.mockResolvedValueOnce({
            options: [
                { value: 'bob', label: 'Bob' },
                { value: 'bea', label: 'Bea' },
            ],
            hasMore: true,
        });

        const wrapper = render(select());

        await type(wrapper, 'b');

        // The server still claims a full page, but every row it names is
        // already on screen — the same page asked for twice, which is what a
        // pagination-unaware `optionsUsing()` callback answers with.
        fetchOptions.mockResolvedValueOnce({
            options: [
                { value: 'bob', label: 'Bob' },
                { value: 'bea', label: 'Bea' },
            ],
            hasMore: true,
        });

        scrollToEnd();
        await flushPromises();

        expect(labels()).toEqual(['Bob', 'Bea']);

        const askedBefore = fetchOptions.mock.calls.length;

        scrollToEnd();
        await flushPromises();

        expect(fetchOptions.mock.calls.length).toBe(askedBefore);
    });

    it('does not ask for a second page once the first says there is none', async () => {
        fetchOptions.mockResolvedValueOnce({
            options: [{ value: 'bob', label: 'Bob' }],
            hasMore: false,
        });

        const wrapper = render(select());

        await type(wrapper, 'b');

        const askedBefore = fetchOptions.mock.calls.length;

        scrollToEnd();
        await flushPromises();

        expect(fetchOptions.mock.calls.length).toBe(askedBefore);
    });

    it('pages the field’s own first page before anything has been typed', async () => {
        const wrapper = render(select({ hasMoreOptions: true }));

        await open(wrapper);

        expect(labels()).toEqual(['Alice', 'Alina']);

        fetchOptions.mockResolvedValueOnce({
            options: [{ value: 'amir', label: 'Amir' }],
            hasMore: false,
        });

        scrollToEnd();
        await flushPromises();

        expect(labels()).toEqual(['Alice', 'Alina', 'Amir']);

        const call = fetchOptions.mock.calls.at(-1) as unknown[];

        // Nothing has been typed, so the page asked for is of the empty term
        // — the same list the form arrived with, continued.
        expect(call[2]).toBe('');
        expect(call[4]).toBe(2);
    });

    it('resets to the first page when a dependent select’s parent changes', async () => {
        fetchOptions.mockResolvedValueOnce({
            options: [
                { value: 'bob', label: 'Bob' },
                { value: 'bea', label: 'Bea' },
            ],
            hasMore: true,
        });

        const wrapper = render(select({ dependentOptions: true }));

        await type(wrapper, 'b');

        expect(labels()).toEqual(['Bob', 'Bea']);

        // The parent rebuilds this field with a fresh first page, same as a
        // `live()` sibling changing underneath it.
        await wrapper.setProps({
            form: {
                schema: [
                    select({
                        dependentOptions: true,
                        options: [{ value: 'carl', label: 'Carl' }],
                        hasMoreOptions: true,
                    }) as unknown as FormComponentDefinition,
                ],
                columns: 1,
            },
        });
        await flushPromises();

        // The rebuild closes the popup along with everything else the old
        // render held open; reopening is what a reader does next, not a
        // special case this test invents for itself.
        await open(wrapper);

        expect(labels()).toEqual(['Carl']);

        fetchOptions.mockResolvedValueOnce({
            options: [{ value: 'cara', label: 'Cara' }],
            hasMore: false,
        });

        scrollToEnd();
        await flushPromises();

        // Scrolling after the rebuild continues the new parent's list, not
        // the old one's.
        expect(labels()).toEqual(['Carl', 'Cara']);
    });
});
