// Give the Windows program its own name and icon
const fs = require('fs'), [src, out, png] = process.argv.slice(2);
(async () => {
  const R = await import(require.resolve('resedit').replace(/\\/g, '/')).catch(() => require('resedit')), L = R.NtExecutable ? R : R.default, exe = L.NtExecutable.from(fs.readFileSync(src)), res = L.NtExecutableResource.from(exe), img = fs.readFileSync(png), v = L.Resource.VersionInfo.fromEntries(res.entries)[0], [lang] = v.getAllLanguagesForStringValues();
  const icon = L.Data.RawIconItem.from(img.buffer.slice(img.byteOffset, img.byteOffset + img.length), 256, 256, 32); for (const g of L.Resource.IconGroupEntry.fromEntries(res.entries)) L.Resource.IconGroupEntry.replaceIconsForResource(res.entries, g.id, g.lang, [icon]);
  v.setStringValues(lang, { ProductName: 'Sunken Crown', FileDescription: 'Sunken Crown', CompanyName: '', LegalCopyright: '', OriginalFilename: 'Sunken Crown.exe', InternalName: 'Sunken Crown' }); v.setFileVersion(1, 0, 0, 0, lang); v.setProductVersion(1, 0, 0, 0, lang); v.outputToResourceEntries(res.entries); res.outputResource(exe); fs.writeFileSync(out, Buffer.from(exe.generate()));
})().catch(e => { console.error(e); process.exit(1); });
