# Brand assets

Every place the Hakeem logo appears reads one of the three files in this folder. To use the official logo, **replace the files and keep the names**. No code changes are needed.

| File                      | Used for                                                  | Shape                             |
| ------------------------- | --------------------------------------------------------- | --------------------------------- |
| `logo-mark.svg`           | Header, chat avatar, thinking indicator, browser tab icon | The ح symbol only, roughly 4:5    |
| `logo-lockup.svg`         | Opening screen on the light background                    | Symbol + HAKEEM + حكيم, dark text |
| `logo-lockup-on-dark.svg` | Sign-in screen and other dark backgrounds                 | Same, white text                  |

Notes:

- These files are a redraw from a photograph, not the official artwork.
- SVG is preferred. If you only have PNG files, save them as `logo-mark.png` and so on, and change the three import lines at the top of `src/components/Logo.tsx`.
- Trim empty space around the artwork before saving; the layout sizes the logo by its height.
