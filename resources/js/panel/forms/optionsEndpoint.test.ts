/**
 * @vitest-environment happy-dom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchOptions } from '@/panel/forms/optionsEndpoint';

/**
 * `fetchOptions()` builds its request on top of a URL the server already
 * built — one that, for a create or edit form, already carries its own
 * `page=create`/`page=edit` (see `FormContext`). Scroll pagination needed a
 * second, unrelated "which page" and could not spell it `page` too:
 * `URLSearchParams.set('page', ...)` on a URL that already has one silently
 * replaces it rather than adding a second value, which would have sent a
 * scrolled request's `page=2` in place of the `page=create`/`page=edit` the
 * rest of the request depends on.
 */
describe('fetchOptions', () => {
    const originalFetch = global.fetch;

    beforeEach(() => {
        global.fetch = vi.fn();
    });

    afterEach(() => {
        global.fetch = originalFetch;
        vi.restoreAllMocks();
    });

    it('does not collide with an existing page=create query parameter', async () => {
        vi.mocked(global.fetch).mockResolvedValue(
            new Response(JSON.stringify({ options: [], hasMore: false }), {
                status: 200,
            }),
        );

        await fetchOptions(
            '/admin/options?resource=posts&page=create',
            'author',
            'ada',
            undefined,
            2,
        );

        const requested = new URL(
            vi.mocked(global.fetch).mock.calls[0]?.[0] as string,
        );

        expect(requested.searchParams.get('page')).toBe('create');
        expect(requested.searchParams.get('optionsPage')).toBe('2');
    });

    it('omits optionsPage for the first page, same as every call before pagination existed', async () => {
        vi.mocked(global.fetch).mockResolvedValue(
            new Response(JSON.stringify({ options: [], hasMore: false }), {
                status: 200,
            }),
        );

        await fetchOptions(
            '/admin/options?resource=posts&page=edit&record=1',
            'author',
            '',
        );

        const requested = new URL(
            vi.mocked(global.fetch).mock.calls[0]?.[0] as string,
        );

        expect(requested.searchParams.get('page')).toBe('edit');
        expect(requested.searchParams.has('optionsPage')).toBe(false);
    });

    it('parses the options and hasMore from the response', async () => {
        vi.mocked(global.fetch).mockResolvedValue(
            new Response(
                JSON.stringify({
                    options: [{ value: '1', label: 'Ada Lovelace' }],
                    hasMore: true,
                }),
                { status: 200 },
            ),
        );

        const page = await fetchOptions(
            '/admin/options?resource=posts&page=create',
            'author',
            'ada',
        );

        expect(page).toEqual({
            options: [{ value: '1', label: 'Ada Lovelace' }],
            hasMore: true,
        });
    });

    it('returns null when the response is not ok', async () => {
        vi.mocked(global.fetch).mockResolvedValue(
            new Response(null, { status: 500 }),
        );

        const page = await fetchOptions(
            '/admin/options?resource=posts&page=create',
            'author',
            'ada',
        );

        expect(page).toBeNull();
    });
});
