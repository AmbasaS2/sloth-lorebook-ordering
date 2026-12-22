// SPDX-License-Identifier: AGPL-3.0-only
// Never share nested settings with an independently running installation.
export async function importLegacySettings(settings,save,headers) {
    if (Object.hasOwn(settings,'sloth_lo')) return;
    const previous = settings.stlo;
    if (!previous || typeof previous !== 'object' || Array.isArray(previous)) return;
    const copy = structuredClone(previous);
    settings.sloth_lo = copy;
    await save();
    const result = await fetch('/api/settings/get',{method:'POST',headers:headers(),cache:'no-store'});
    if (!result.ok) throw Error('Cannot verify imported sloth_lo settings.');
    const document = JSON.parse((await result.json()).settings);
    if (JSON.stringify(document?.extension_settings?.sloth_lo) !== JSON.stringify(copy)) {
        throw Error('Could not verify imported sloth_lo settings. Reload before editing.');
    }
}
