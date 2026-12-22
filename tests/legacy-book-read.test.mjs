import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../index.js', import.meta.url), 'utf8');
const read = source.match(/function openBookOptions\(book\) \{[\s\S]*?\n\}/)?.[0];
const fallback = source.match(/function bookOptions\(book\) \{[\s\S]*?\n\}/)?.[0];
assert.ok(read && fallback);

test('opening legacy and migrated books never writes and never shares mutable options', () => {
    const book = { stlo: { priority: 2, characterOverrides: { a: 1 } } };
    let writes = 0;
    const sandbox = { book, EXTENSION_NAME:'sloth_lo', structuredClone, setLorebookSettings: () => writes++ };
    const result = runInNewContext(fallback + '\n' + read + '\nopenBookOptions(book)', sandbox);
    assert.deepEqual(result,book.stlo);
    result.characterOverrides.a = 4;
    assert.equal(book.stlo.characterOverrides.a,1);
    assert.equal(writes,0);
    assert.equal(Object.hasOwn(book,'sloth_lo'),false);
    // Explicit reset (empty independent namespace) never revives legacy values.
    book.sloth_lo = {};
    assert.deepEqual(runInNewContext(fallback + '\n' + read + '\nopenBookOptions(book)', sandbox),{});
    assert.equal(writes,0);
});

test('global migration module loads only for a legacy-only settings namespace', () => {
    assert.doesNotMatch(source, /^import .*from ['"]\.\/settingsMigration\.js['"]/m);
    assert.match(source,/if \(!Object\.hasOwn\(extension_settings, EXTENSION_NAME\) && extension_settings\.stlo\) \{\s*const \{ importLegacySettings \} = await import\('\.\/settingsMigration\.js'\)/);
});
