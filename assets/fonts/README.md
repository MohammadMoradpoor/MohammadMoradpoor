# Profile typography

The generator reads the Latin WOFF files from the exact Fontsource versions locked in `package-lock.json`.

- [Inter](https://fontsource.org/fonts/inter/about) 400, 500, 600 and 700 cover the given name, headings, body and labels. Bold numbers use the font's `tnum` substitutions for equal advances.
- [Source Serif 4](https://fontsource.org/fonts/source-serif-4/about) 500 italic supplies the surname and period.

Both packages include the SIL Open Font License. [The SVG helpers](../../scripts/lib/svg.mjs) measure the same advances used to position each glyph and convert the outlines to absolute paths. Unsupported glyphs fail validation. No operating-system font, web font request or font installation is required.

Keep the WOFF files available when upgrading dependencies. The current OpenType.js loader cannot read a WOFF2-only distribution. Run `npm run verify` after changing fonts and inspect both sizes.
