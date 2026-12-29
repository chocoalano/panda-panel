<?php

declare(strict_types=1);

use PandaPanel\Forms\Components\Select;

/**
 * A select built from a plain `options()` array used to ignore its own search
 * term: `resolveOptions()` had no branch for "no relation, no optionsUsing,
 * but searchable" and fell through to the relation-less default, which simply
 * returns the whole list. The combobox showed a search box, a spinner, and
 * then the exact same unfiltered list back, whatever was typed.
 */
test('a static-options searchable select filters by the search term', function () {
    $select = Select::make('status')
        ->options(['open' => 'Open', 'closed' => 'Closed', 'pending' => 'Pending'])
        ->searchable();

    $all = $select->resolveOptions(null, null, null);
    $filtered = $select->resolveOptions(null, 'clo', null);

    expect($all)->toHaveCount(3)
        ->and($filtered)->toHaveCount(1)
        ->and($filtered[0]['value'])->toBe('closed');
});

test('a static-options select search is case-insensitive and matches by label', function () {
    $select = Select::make('status')
        ->options(['draft' => 'Draft', 'published' => 'Published', 'archived' => 'Archived'])
        ->searchable();

    $filtered = $select->resolveOptions(null, 'PUBLI', null);

    expect($filtered)->toHaveCount(1)
        ->and($filtered[0]['value'])->toBe('published');
});

test('an empty search term on a static-options select returns the whole list', function () {
    $select = Select::make('status')
        ->options(['open' => 'Open', 'closed' => 'Closed'])
        ->searchable();

    expect($select->resolveOptions(null, '', null))->toHaveCount(2);
});

test('a static-options select search that matches nothing returns an empty list', function () {
    $select = Select::make('status')
        ->options(['open' => 'Open', 'closed' => 'Closed'])
        ->searchable();

    expect($select->resolveOptions(null, 'zzz', null))->toBe([]);
});
