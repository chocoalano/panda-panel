<?php

declare(strict_types=1);

use App\Models\User;
use PandaPanel\Forms\Components\Select;
use PandaPanel\Forms\FormSchema;
use PandaPanel\Forms\Support\FormState;
use Tests\Fixtures\Panel\Relations\Project;
use Tests\Fixtures\Panel\Relations\RelationPanel;
use Tests\Fixtures\Panel\Relations\Task;

/**
 * Scroll pagination: a searchable select's combobox asks for a numbered page
 * rather than the whole list at once, and `Select::lastResolveHadMore()`
 * says, right after `resolveOptions()` returns, whether another page exists
 * past it. Covers all three ways a select gets its options — a static list,
 * a relation, and `optionsUsing()` — since each applies paging differently.
 */
beforeEach(function (): void {
    RelationPanel::boot();
    RelationPanel::reset();

    $this->actingAs(User::factory()->admin()->create());
});

describe('a static-options select', function (): void {
    it('pages the list and reports a page past the one it returned', function (): void {
        $select = Select::make('letter')
            ->options(['a' => 'Alfa', 'b' => 'Bravo', 'c' => 'Charlie', 'd' => 'Delta', 'e' => 'Echo'])
            ->searchable()
            ->optionLimit(2);

        $first = $select->resolveOptions(null, null, null, 1);

        expect($first)->toHaveCount(2)
            ->and(array_column($first, 'value'))->toBe(['a', 'b'])
            ->and($select->lastResolveHadMore())->toBeTrue();

        $second = $select->resolveOptions(null, null, null, 2);

        expect(array_column($second, 'value'))->toBe(['c', 'd'])
            ->and($select->lastResolveHadMore())->toBeTrue();

        $third = $select->resolveOptions(null, null, null, 3);

        expect(array_column($third, 'value'))->toBe(['e'])
            ->and($select->lastResolveHadMore())->toBeFalse();
    });

    it('paginates within the search-narrowed list, not the whole one', function (): void {
        $select = Select::make('letter')
            ->options(['a1' => 'Alfa One', 'a2' => 'Alfa Two', 'b1' => 'Bravo One'])
            ->searchable()
            ->optionLimit(1);

        $first = $select->resolveOptions(null, 'alfa', null, 1);

        expect(array_column($first, 'value'))->toBe(['a1'])
            ->and($select->lastResolveHadMore())->toBeTrue();

        $second = $select->resolveOptions(null, 'alfa', null, 2);

        expect(array_column($second, 'value'))->toBe(['a2'])
            ->and($select->lastResolveHadMore())->toBeFalse();
    });
});

describe('a relationship select', function (): void {
    it('pages the related table and reports whether another page exists', function (): void {
        foreach (range(1, 5) as $n) {
            Project::query()->create(['name' => sprintf('Project %d', $n)]);
        }

        $field = Select::make('project')->relationship('project', 'name')->optionLimit(2);

        $schema = FormSchema::make()->model(Task::class)->schema([$field]);
        $resolved = $schema->field('project', null);

        $first = $resolved->resolveOptions(Task::class, null, null, 1);

        expect($first)->toHaveCount(2)
            ->and($resolved->lastResolveHadMore())->toBeTrue();

        $resolved->resolveOptions(Task::class, null, null, 3);

        expect($resolved->lastResolveHadMore())->toBeFalse();
    });
});

describe('an optionsUsing select', function (): void {
    it('hands the callback the page and the page size, and reports whether a page was full', function (): void {
        $all = ['x' => 'Xray', 'y' => 'Yankee', 'z' => 'Zulu'];

        $select = Select::make('phonetic')
            ->searchable()
            ->optionsUsing(function (FormState $state, ?string $search, int $page, int $limit) use ($all): array {
                return array_slice($all, ($page - 1) * $limit, $limit, preserve_keys: true);
            })
            ->optionLimit(2);

        $first = $select->resolveOptions(null, null, null, 1);

        expect(array_column($first, 'value'))->toBe(['x', 'y'])
            ->and($select->lastResolveHadMore())->toBeTrue();

        $second = $select->resolveOptions(null, null, null, 2);

        expect(array_column($second, 'value'))->toBe(['z'])
            ->and($select->lastResolveHadMore())->toBeFalse();
    });

    it('still works when the callback ignores paging entirely', function (): void {
        // The backward-compatibility case: an existing `optionsUsing()`
        // callback written before pagination existed, which answers the same
        // small list whatever page is asked for.
        $select = Select::make('status')
            ->searchable()
            ->optionsUsing(fn (): array => ['open' => 'Open', 'closed' => 'Closed']);

        $resolved = $select->resolveOptions(null, null, null, 1);

        expect($resolved)->toHaveCount(2)
            // Fewer than the default optionLimit (50), so there is nothing to
            // suggest a second page exists.
            ->and($select->lastResolveHadMore())->toBeFalse();
    });
});

it('serializes the first page\'s hasMore alongside its options', function (): void {
    foreach (range(1, 3) as $n) {
        Project::query()->create(['name' => sprintf('Project %d', $n)]);
    }

    $field = Select::make('project')->relationship('project', 'name')->optionLimit(2);

    $schema = FormSchema::make()->model(Task::class)->schema([$field]);

    $serialized = $schema->toArray()['schema'][0];

    expect($serialized['options'])->toHaveCount(2)
        ->and($serialized['hasMoreOptions'])->toBeTrue();
});

it('never reports more pages for a plain static select, which ships its whole list up front', function (): void {
    $field = Select::make('status')->options(['open' => 'Open', 'closed' => 'Closed']);

    $schema = FormSchema::make()->model(Task::class)->schema([$field]);

    $serialized = $schema->toArray()['schema'][0];

    expect($serialized['hasMoreOptions'])->toBeFalse();
});
